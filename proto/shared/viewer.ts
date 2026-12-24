import { PerspectiveCamera, Vector3, WebGLRenderer } from 'three';
import { QUALITY } from '../../src/render/hours';
import { type PassName, Pipeline } from '../../src/render/pipeline';

/** An eye, what it looks at, and the horizontal field of view in degrees. */
export interface View {
  eye: Vector3;
  at: Vector3;
  fov: number;
}

export type Hear = (from: number, seconds: number, when: number, camera: PerspectiveCamera) => void;
/** Seconds the sound is set down before it is heard. */
const AHEAD = 0.15;
/** Seconds of the world's sound that ring on into a film's first frame. */
const BEFORE = 6;

type Craft = Parameters<Pipeline['render']>[3];

/** What a world's page gives the viewer. */
export interface Exhibit {
  views: Readonly<Record<string, View>>;
  /** Puts the world at the clock's time. The camera stands where the frame will be seen from unless `chase` moves it. */
  update(time: number, dt: number, view: string | null): Craft;
  /** With no view named: puts the camera behind the Voyager. */
  chase?(camera: PerspectiveCamera, time: number, dt: number): void;
  /** The page's own keys. The viewer has W A S D, Q, E, Shift, the mouse, V for the next view and C for the chase. */
  key?(key: string): void;
  /** Builds the world's sound on a context. What it returns is given every stretch of the world's time once, a little ahead: from when, how long, when that is on the context's clock, and where the ear is. */
  sound?(ctx: BaseAudioContext, out: AudioNode): Hear;
  /** False while the world still waits for a file of its own. */
  ready?(): boolean;
  /** Called with each named view as it is framed, for a scene that needs the world in a certain state. */
  entered?(view: string): void;
}

/**
 * The page every world is looked at through: ?q=high|medium&view=name&t=seconds. Named views, a free camera, a chase
 * camera, and `window.viewer`, by which a script steps the clock, frames views and reads GPU time.
 */
export class Viewer {
  readonly renderer: WebGLRenderer;
  readonly pipeline: Pipeline;
  readonly camera = new PerspectiveCamera(52, innerWidth / innerHeight, 0.3, 120000);
  private readonly params = new URLSearchParams(location.search);
  private view: string | null = null;
  private free = false;
  private time = Number(this.params.get('t') ?? 0);
  private auto = !this.params.has('script');
  private exhibit!: Exhibit;
  private live: { ctx: AudioContext; hear: Hear; to: number } | null = null;
  /** While a film is made: when each frame was, and where its eye stood. */
  private filmed: { time: number; camera: PerspectiveCamera }[] | null = null;
  private readonly held = new Set<string>();
  private yaw = 0;
  private pitch = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', reversedDepthBuffer: true });
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.autoClear = false;
    this.pipeline = new Pipeline(this.renderer, QUALITY[this.params.get('q') === 'medium' ? 'medium' : 'high']);
  }

  param(name: string): string | null {
    return this.params.get(name);
  }

  show(exhibit: Exhibit) {
    this.exhibit = exhibit;
    this.enter(this.params.get('view'));
    const resize = () => {
      this.renderer.setSize(innerWidth, innerHeight, false);
      this.pipeline.setSize(innerWidth * this.renderer.getPixelRatio(), innerHeight * this.renderer.getPixelRatio());
      this.camera.aspect = innerWidth / innerHeight;
      this.camera.updateProjectionMatrix();
      if (this.view && !this.free) this.frameView(this.view);
    };
    resize();
    addEventListener('resize', resize);
    this.listen();
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (this.auto) this.frame(dt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    (window as unknown as { viewer: unknown }).viewer = this.script();
  }

  private enter(name: string | null) {
    if (name && !this.exhibit.views[name]) throw new Error(`No view called "${name}". There are: ${Object.keys(this.exhibit.views).join(', ')}.`);
    this.view = name;
    this.free = false;
    if (!name) return;
    this.exhibit.entered?.(name);
    this.frameView(name);
  }

  private frameView(name: string) {
    const v = this.exhibit.views[name]!;
    this.camera.fov = (2 * Math.atan(Math.tan((v.fov * Math.PI) / 360) / (innerWidth / innerHeight)) * 180) / Math.PI;
    this.camera.position.copy(v.eye);
    this.camera.lookAt(v.at);
    this.camera.updateProjectionMatrix();
  }

  private listen() {
    const names = Object.keys(this.exhibit.views);
    // A browser lets a page be heard only once somebody has touched it.
    const wake = () => this.wake();
    addEventListener('keydown', wake, { once: true });
    addEventListener('pointerdown', wake, { once: true });
    addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      this.held.add(k);
      if ('wasdqe'.includes(k) && k.length === 1 && !this.free) this.letGo();
      if (k === 'v') this.enter(names[(names.indexOf(this.view ?? '') + 1) % names.length]!);
      if (k === 'c') this.enter(null);
      this.exhibit.key?.(k);
    });
    addEventListener('keyup', (e) => this.held.delete(e.key.toLowerCase()));
    addEventListener('blur', () => this.held.clear());
    addEventListener('pointermove', (e) => {
      if (!(e.buttons & 1)) return;
      if (!this.free) this.letGo();
      this.yaw -= e.movementX * 0.003;
      this.pitch = Math.max(-1.5, Math.min(1.5, this.pitch - e.movementY * 0.003));
    });
  }

  private wake() {
    if (this.live || !this.auto || !this.exhibit.sound) return;
    const ctx = new AudioContext();
    this.live = { ctx, hear: this.exhibit.sound(ctx, ctx.destination), to: this.time + AHEAD };
  }

  private listenOn() {
    const { live, camera, time } = this;
    if (live && time + AHEAD > live.to) {
      live.hear(live.to, time + AHEAD - live.to, live.ctx.currentTime + live.to - time, camera);
      live.to = time + AHEAD;
    }
    this.filmed?.push({ time, camera: camera.clone() });
  }

  /** What a film's frames were filmed to, as a wave file in base64. */
  private async soundtrack(fps: number): Promise<string | null> {
    const frames = this.filmed!;
    this.filmed = null;
    if (!this.exhibit.sound || !frames.length) return null;
    const rate = 48000;
    const long = frames.length / fps;
    const ctx = new OfflineAudioContext(2, Math.ceil((BEFORE + long) * rate), rate);
    const hear = this.exhibit.sound(ctx, ctx.destination);
    hear(frames[0]!.time - BEFORE, BEFORE, 0, frames[0]!.camera);
    frames.forEach((f, i) => hear(f.time, 1 / fps, BEFORE + i / fps, f.camera));
    const heard = await ctx.startRendering();
    return wave([heard.getChannelData(0), heard.getChannelData(1)].map((c) => c.subarray(BEFORE * rate)), rate);
  }

  /** Hands the camera to the keys and the mouse from where it stands. */
  private letGo() {
    this.free = true;
    const d = this.camera.getWorldDirection(new Vector3());
    this.yaw = Math.atan2(-d.x, -d.z);
    this.pitch = Math.asin(d.y);
  }

  private walk(dt: number) {
    const on = (k: string) => (this.held.has(k) ? 1 : 0);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    const go = new Vector3(on('d') - on('a'), 0, on('s') - on('w')).applyEuler(this.camera.rotation);
    go.y += on('e') - on('q');
    this.camera.position.addScaledVector(go, dt * (on('shift') ? 400 : 40));
  }

  private frame(dt: number) {
    this.time += dt;
    if (this.free) this.walk(dt);
    else if (!this.view) this.exhibit.chase?.(this.camera, this.time, dt);
    const craft = this.exhibit.update(this.time, dt, this.view);
    this.pipeline.render(this.camera, this.time, dt, craft);
    this.listenOn();
  }

  private script() {
    const { pipeline, renderer, camera } = this;
    const self = this;
    const rest = () => new Promise((r) => requestAnimationFrame(r));
    return {
      pipeline,
      get ready() {
        return pipeline.ready && (self.exhibit.ready?.() ?? true);
      },
      views: Object.keys(this.exhibit.views),
      view: (name: string | null) => this.enter(name),
      /** Puts the eye anywhere: metres, and the horizontal field of view in degrees. */
      look: (eye: [number, number, number], at: [number, number, number], fov = 70) => {
        this.free = false;
        this.view = 'anywhere';
        camera.fov = (2 * Math.atan(Math.tan((fov * Math.PI) / 360) / camera.aspect) * 180) / Math.PI;
        camera.position.set(...eye);
        camera.lookAt(...at);
        camera.updateProjectionMatrix();
      },
      key: (k: string) => this.exhibit.key?.(k),
      /** Advances the world by `seconds` in steps of `dt`, drawing each. */
      step: (seconds: number, dt = 1 / 60) => {
        for (let t = 0; t < seconds - 1e-6; t += dt) this.frame(dt);
      },
      /** Begins to note what the frames that follow sound like. */
      record: () => void (this.filmed = []),
      soundtrack: (fps: number) => this.soundtrack(fps),
      play: (on: boolean) => void (this.auto = on),
      set time(t: number) {
        self.time = t;
      },
      read: () => ({ time: this.time, eye: camera.position.toArray().map((x) => +x.toFixed(1)) }),
      /** Draws `frames` frames and gives the middle GPU time of each pass in ms, with the draws and triangles of one. */
      profile: async (frames = 60) => {
        const { timers } = pipeline;
        timers.enabled = true;
        timers.reset();
        for (let i = 0; i < frames; i++) {
          this.frame(1 / 60);
          await rest();
        }
        for (let i = 0; i < 10; i++) {
          await rest();
          timers.poll();
        }
        timers.enabled = false;
        const middle = (a: number[]) => (a.length ? [...a].sort((x, y) => x - y)[a.length >> 1]! : 0);
        const ms: Partial<Record<PassName | 'total', number>> = {};
        let total = 0;
        for (const [pass, all] of Object.entries(timers.samples)) {
          ms[pass as PassName] = +middle(all).toFixed(2);
          total += middle(all);
        }
        ms.total = +total.toFixed(2);
        renderer.info.autoReset = false;
        renderer.info.reset();
        this.frame(1 / 60);
        renderer.info.autoReset = true;
        return { available: timers.available, ms, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
      },
    };
  }
}

/** Sixteen-bit stereo as a wave file, in base64 so that a script can carry it out of the page. */
function wave(channels: readonly Float32Array[], rate: number): string {
  const n = channels[0]!.length;
  const bytes = new DataView(new ArrayBuffer(44 + n * 4));
  const text = (at: number, s: string) => [...s].forEach((c, i) => bytes.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  bytes.setUint32(4, 36 + n * 4, true);
  text(8, 'WAVEfmt ');
  [[16, 16, 4], [20, 1, 2], [22, 2, 2], [24, rate, 4], [28, rate * 4, 4], [32, 4, 2], [34, 16, 2], [40, n * 4, 4]].forEach(([at, v, size]) => (size === 4 ? bytes.setUint32(at!, v!, true) : bytes.setUint16(at!, v!, true)));
  text(36, 'data');
  for (let i = 0; i < n; i++) channels.forEach((c, k) => bytes.setInt16(44 + i * 4 + k * 2, Math.max(-1, Math.min(1, c[i]!)) * 32767, true));
  const all = new Uint8Array(bytes.buffer);
  let out = '';
  for (let i = 0; i < all.length; i += 0x8000) out += String.fromCharCode(...all.subarray(i, i + 0x8000));
  return btoa(out);
}
