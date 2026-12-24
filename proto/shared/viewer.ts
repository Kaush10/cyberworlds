import { PerspectiveCamera, Vector3, WebGLRenderer } from 'three';
import { QUALITY } from '../../src/render/hours';
import { type PassName, Pipeline } from '../../src/render/pipeline';

/** An eye, what it looks at, and the horizontal field of view in degrees. */
export interface View {
  eye: Vector3;
  at: Vector3;
  fov: number;
}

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
  }

  private script() {
    const { pipeline, renderer, camera } = this;
    const self = this;
    const rest = () => new Promise((r) => requestAnimationFrame(r));
    return {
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
