import {
  BatchedMesh,
  type BufferGeometry,
  Color,
  DepthTexture,
  FloatType,
  HalfFloatType,
  InstancedMesh,
  Mesh,
  NoToneMapping,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { SunLight } from 'three/addons/lights/SunLight.js';
import { RELAY_MODEL } from '../realms/relay';
import { WAYMARK_MODEL } from '../realms/waymarks';
import type { Mood, Rgb } from '../realms/types';
import type { Game, GameEvent } from '../sim/game';
import { lerp, smoothstep } from '../sim/math';
import { PULSE_RANGE } from '../sim/world';
import { createAir } from './air';
import { disposeModels, loadModels, type Model, releaseModel, releaseOnUpload } from './assets';
import { SHADOW_LAYER } from './batch';
import { LAYER, PROFILES, type Piece, type Profile, type RenderContext, type RenderFrame, type Shared } from './contract';
import { buildLand, createLand } from './land';
import { levelsReady } from './levels';
import { prepareLevels } from './levels-pool';
import { createMonuments } from './monuments';
import { createPost, type Post } from './post';
import { createRay, RAY_MODEL } from './ray';
import { createResonance } from './resonance';
import { createSkiff } from './skiff';
import { createSky } from './sky';
import { createSpray } from './spray';
import { createSurfaces } from './surfaces';
import { breathe, dry, linked, precompile } from './warm';
import { createWater, type Water } from './water';
import { createWaymarks } from './waymarks';

const NEAR = 0.6;
/** Longest stretch of build work between breaths. */
const SLICE_MS = 40;
const FAR = 9000;
const SHADOW_REACH = 950;

/** Each part of the build, weighted by how long it takes on a busy machine. Parts that overlap all count. */
const BUILD_STEPS = { models: 0.2, pieces: 0.15, land: 0.15, clouds: 0.15, programs: 0.3, frame: 0.05 };

/** Reports the share of the build done, from how far each part has got. */
function honestProgress(onProgress: (ratio: number) => void) {
  const done = { models: 0, pieces: 0, land: 0, clouds: 0, programs: 0, frame: 0 };
  onProgress(0);
  return (step: keyof typeof BUILD_STEPS, ratio: number) => {
    done[step] = Math.max(done[step], ratio);
    let sum = 0;
    for (const key of Object.keys(BUILD_STEPS) as (keyof typeof BUILD_STEPS)[]) sum += BUILD_STEPS[key] * done[key];
    onProgress(sum);
  };
}

interface Stats {
  calls: number;
  triangles: number;
}

const newShared = (): Shared => ({
  uTime: { value: 0 },
  uSunDir: { value: new Vector3(0, 1, 0) },
  uSunColor: { value: new Color() },
  uZenith: { value: new Color() },
  uMid: { value: new Color() },
  uHorizon: { value: new Color() },
  uFog: { value: 0 },
  uFogHeight: { value: 100 },
  uCloud: { value: 0 },
  uWaterDeep: { value: new Color() },
  uWaterShallow: { value: new Color() },
  uAwaken: { value: 0 },
  uCraftPos: { value: new Vector3() },
  uCraftVel: { value: new Vector3() },
  uSkim: { value: 1 },
  uPulse: { value: new Vector4(0, 0, 0, -1) },
  uResolution: { value: new Vector2(1, 1) },
  uSceneColor: { value: null },
  uSceneDepth: { value: null },
  uClip: { value: new Vector2(NEAR, FAR) },
  uCloudMap: { value: null },
});

/** Owns the renderer, the pass order and the shared uniforms. Visuals live in their own pieces. */
export class Stage {
  readonly stats: Stats = { calls: 0, triangles: 0 };
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(58, 1, NEAR, FAR);
  private readonly shared = newShared();
  private readonly sun = new SunLight(0xffffff, 1);
  private readonly opaque: WebGLRenderTarget;
  private readonly main: WebGLRenderTarget;
  private readonly copy: { scene: Scene; camera: OrthographicCamera; mesh: Mesh<PlaneGeometry, ShaderMaterial> };
  private pieces: Piece[] = [];
  private models = new Map<string, Model>();
  private water!: Water;
  private post!: Post;
  /** All that this stage built, to be taken down in reverse, however far the building got. */
  private readonly owned: { dispose(): void }[] = [];
  private exposure = 1;

  /** Ends with the stage, and with it every listener on its canvas. */
  private readonly life = new AbortController();

  private constructor(
    private readonly renderer: WebGLRenderer,
    readonly game: Game,
    readonly profile: Profile,
  ) {
    const target = (samples: number) =>
      new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples, depthTexture: new DepthTexture(1, 1, FloatType) });
    this.opaque = target(profile.msaa);
    this.main = target(0);
    this.shared.uSceneColor.value = this.opaque.texture;
    this.shared.uSceneDepth.value = this.opaque.depthTexture;
    this.camera.layers.enableAll();
    // Present in every pass, so the light set never changes between passes and lit materials keep their programs.
    this.sun.layers.enableAll();
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(profile.shadow);
    this.sun.shadow.camera.far = SHADOW_REACH;
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.layers.enable(SHADOW_LAYER);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.35;
    this.sun.shadow.radius = 2.2;
    this.scene.add(this.sun);
    const material = new ShaderMaterial({
      depthFunc: 1,
      uniforms: { uSceneColor: this.shared.uSceneColor, uSceneDepth: this.shared.uSceneDepth },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        uniform sampler2D uSceneColor;
        uniform sampler2D uSceneDepth;
        void main() {
          gl_FragColor = texture(uSceneColor, vUv);
          gl_FragDepth = texture(uSceneDepth, vUv).r;
        }`,
    });
    const mesh = new Mesh(new PlaneGeometry(2, 2), material);
    this.copy = { scene: new Scene().add(mesh), camera: new OrthographicCamera(), mesh };
  }

  /** Builds a stage on a new, unseen canvas in `host`. `onLost` hears if the graphics driver takes that canvas away. */
  static async create(host: HTMLElement, game: Game, quality: Profile['name'], onProgress: (ratio: number) => void, onLost: (canvas: HTMLCanvasElement) => void): Promise<Stage> {
    const canvas = host.appendChild(document.createElement('canvas'));
    const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.autoUpdate = false;
    renderer.info.autoReset = false;
    // Reading a program's log waits on the driver. Players are spared it; scripts/browser.mjs checks every program.
    renderer.debug.checkShaderErrors = import.meta.env.DEV;
    // Asked now, while the GPU is idle: asked mid-build, each waits behind the work already queued.
    renderer.extensions.has('KHR_parallel_shader_compile');
    renderer.capabilities.getMaxAnisotropy();
    const stage = new Stage(renderer, game, PROFILES[quality]);
    canvas.addEventListener(
      'webglcontextlost',
      (e) => {
        e.preventDefault();
        onLost(canvas);
      },
      { signal: stage.life.signal },
    );
    try {
      await stage.build(onProgress);
    } catch (error) {
      stage.dispose();
      throw error;
    }
    return stage;
  }

  private async build(onProgress: (ratio: number) => void): Promise<void> {
    const { realm } = this.game;
    const progress = honestProgress(onProgress);
    // Distance levels are worked out in workers: the land's as it arrives, the models' while the smaller pieces are made.
    const land = Promise.all([buildLand(realm.id, this.profile.density), levelsReady])
      .then(async ([tiles]) => {
        await prepareLevels(tiles.map((t) => t.geometry));
        return tiles;
      })
      .finally(() => progress('land', 1));
    const batched = [RELAY_MODEL, realm.flora.model, ...realm.structures.map((s) => s.model)];
    const models = await loadModels(['skiff', RAY_MODEL, WAYMARK_MODEL, ...batched], (r) => progress('models', r));
    this.models = models;
    const levelled = levelsReady.then(() => {
      const geometries: BufferGeometry[] = [];
      for (const name of batched) models.get(name)!.scene.traverse((node) => node instanceof Mesh && geometries.push(node.geometry));
      return prepareLevels(geometries);
    });
    const held: Promise<unknown>[] = [];
    let built = () => {};
    const ctx: RenderContext = {
      renderer: this.renderer,
      scene: this.scene,
      camera: this.camera,
      sun: this.sun,
      shared: this.shared,
      profile: this.profile,
      realm,
      game: this.game,
      hold: (ready) => held.push(ready),
      built: new Promise((resolve) => (built = resolve)),
    };
    this.applyMood();
    const surfaces = this.own(createSurfaces(ctx));
    const makers: [string, () => Piece][] = [
      ['waymarks', () => createWaymarks(ctx, surfaces, models.get(WAYMARK_MODEL)!)],
      ['skiff', () => createSkiff(ctx, surfaces, models.get('skiff')!)],
      ['ray', () => createRay(ctx, surfaces, models.get(RAY_MODEL)!)],
      ['spray', () => createSpray(ctx)],
      ['air', () => createAir(ctx)],
      ['resonance', () => createResonance(ctx)],
      ['monuments', () => createMonuments(ctx, surfaces, models)],
    ];
    const pieces = makers.length + 3;
    const sky = await this.claim('sky', () => createSky(ctx));
    this.water = await this.claim('water', () => createWater(ctx));
    this.post = this.own(createPost(ctx));
    const made = new Map<string, Piece>();
    for (const [name, make] of makers) {
      if (name === 'monuments') await levelled;
      made.set(name, await this.claim(name, make));
      progress('pieces', (made.size + 2) / pieces);
    }
    // While the land is still being shaped off this thread, the clouds bake and the rest of the world's
    // programs link: the sky's own start sets the light the others are compiled for.
    const preparing = sky.prepare((r) => progress('clouds', r));
    const frame = { ...this.game.sample(), dt: 0 };
    const linking = this.start(frame, (r) => progress('programs', r * 0.8));
    const tiles = await land;
    const terrain = await this.claim('land', () => createLand(ctx, models.get(realm.flora.model)!, tiles));
    progress('pieces', 1);
    const [waymarks, skiff, ray, spray, air, resonance, monuments] = makers.map(([name]) => made.get(name)!);
    this.pieces = [sky, terrain, monuments!, waymarks!, skiff!, ray!, this.water, spray!, air!, resonance!];
    await Promise.all([preparing, linking, ...held]);
    await this.prime(frame, (r) => progress('programs', 0.8 + r * 0.2));
    progress('frame', 1);
    for (const name of batched) releaseModel(models.get(name)!);
    built();
  }

  /**
   * Starts the programs of everything in the scene so far without waiting on any: each object's in a slice
   * of its own, then whatever else a dry frame would draw. Resolves once the driver has linked them all.
   */
  private async start(frame: RenderFrame, onProgress: (ratio: number) => void): Promise<void> {
    const { renderer, scene, camera } = this;
    const programs = renderer.info.programs!;
    const before = new Set(programs);
    await this.measure();
    let slice = performance.now();
    for (const child of [...scene.children]) {
      // Set again each time: the clouds bake between breaths.
      renderer.setRenderTarget(this.opaque);
      renderer.compile(child, camera, scene);
      if (performance.now() - slice > SLICE_MS) {
        await breathe();
        slice = performance.now();
      }
    }
    this.place(frame);
    dry(renderer, () => this.dryDraw());
    await linked(
      renderer,
      programs.filter((p) => !before.has(p)),
      onProgress,
    );
  }

  /**
   * Links what the first frames need that is not linked yet, then draws one real frame, which takes up what
   * only drawing reveals, such as the shadow casters. The dry frame runs what the pieces do each frame too.
   */
  private async prime(frame: RenderFrame, onProgress: (ratio: number) => void): Promise<void> {
    // Its own task: what came before may have settled without one, straight after the land was made.
    await breathe();
    await this.measure();
    await precompile(
      this.renderer,
      () => {
        this.place(frame);
        for (const piece of this.pieces) piece.update(frame);
        this.dryDraw();
      },
      onProgress,
    );
    await breathe();
    // Sized only now, so a rebuild for a new quality leaves the old picture up until this frame replaces it.
    const { canvas } = this;
    this.resize(canvas.clientWidth, canvas.clientHeight, devicePixelRatio);
    this.render(frame);
  }

  /** Measures, a slice at a time, the bounds that culling would otherwise measure all at once on the first frame. */
  private async measure(): Promise<void> {
    const drawn: (Mesh | Points)[] = [];
    this.scene.traverse((o) => (o instanceof Mesh || o instanceof Points) && drawn.push(o));
    let slice = performance.now();
    for (const o of drawn) {
      o.geometry.boundingSphere ?? o.geometry.computeBoundingSphere();
      if (o instanceof InstancedMesh || o instanceof BatchedMesh) o.boundingSphere ?? o.computeBoundingSphere();
      if (performance.now() - slice > SLICE_MS) {
        await breathe();
        slice = performance.now();
      }
    }
  }

  /** Draws a frame as Photo Mode would, so its lens is among what a dry frame starts. */
  private dryDraw(): void {
    this.post.focus = { distance: 10, strength: 1 };
    this.draw();
    this.post.focus = null;
  }

  /**
   * Marks what a piece adds to the scene with its name, so profiling can attribute every draw to its owner.
   * Each piece is made in a task of its own, so the veil keeps moving while the world is put together.
   */
  private async claim<T extends Piece>(name: string, make: () => T): Promise<T> {
    await breathe();
    const from = this.scene.children.length;
    const made = this.own(make());
    for (const o of this.scene.children.slice(from)) {
      o.userData.piece ??= name;
      o.traverse((node) => (node instanceof Mesh || node instanceof Points) && releaseOnUpload(node.geometry));
    }
    return made;
  }

  resize(width: number, height: number, pixelRatio: number): void {
    const ratio = Math.min(pixelRatio, this.profile.pixelRatio) * this.scale;
    // Resizing clears the canvas, so a size it already has is left alone.
    const size = this.renderer.getSize(new Vector2());
    if (ratio === this.renderer.getPixelRatio() && size.x === width && size.y === height && this.camera.aspect === width / height) return;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    const w = Math.max(1, Math.floor(width * ratio));
    const h = Math.max(1, Math.floor(height * ratio));
    this.opaque.setSize(w, h);
    this.main.setSize(w, h);
    this.post.setSize(w, h);
    this.shared.uResolution.value.set(w, h);
    this.camera.aspect = width / height;
  }

  get canvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  /** Extra resolution factor, driven by the adaptive scaler. */
  scale = 1;

  event(event: GameEvent): void {
    for (const piece of this.pieces) piece.event?.(event);
  }

  /** What the lens holds sharp. Null keeps the whole view crisp. */
  focus(focus: Post['focus']): void {
    this.post.focus = focus;
  }

  render(frame: RenderFrame): void {
    this.place(frame);
    for (const piece of this.pieces) piece.update(frame);
    this.draw();
  }

  /** Points the camera and sets the shared uniforms for a frame. */
  private place(frame: RenderFrame): void {
    const { camera, shared } = this;
    const { view, craft } = frame;
    camera.position.set(view.position.x, view.position.y, view.position.z);
    camera.up.set(0, 1, 0);
    camera.lookAt(view.look.x, view.look.y, view.look.z);
    camera.rotateZ(view.roll);
    // A tall window keeps the horizontal view a wide one would have had.
    const tan = Math.tan((view.fov * Math.PI) / 360) * Math.max(1, 1.05 / camera.aspect);
    camera.fov = Math.min((Math.atan(tan) * 360) / Math.PI, 88);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    shared.uTime.value = frame.time;
    shared.uCraftPos.value.set(craft.x, craft.y, craft.z);
    shared.uCraftVel.value.set(craft.vx, craft.vy, craft.vz);
    shared.uSkim.value = craft.skim;
    const pulse = this.game.world.pulse;
    if (pulse && pulse.reach < PULSE_RANGE) shared.uPulse.value.set(pulse.x, pulse.y, pulse.z, pulse.reach);
    else shared.uPulse.value.w = -1;
    this.applyMood();
  }

  private draw(): void {
    const { renderer, scene, camera } = this;
    renderer.info.reset();
    renderer.toneMapping = NoToneMapping;
    renderer.autoClear = true;
    camera.layers.set(LAYER.opaque);
    renderer.shadowMap.needsUpdate = true;
    renderer.setRenderTarget(this.opaque);
    renderer.render(scene, camera);
    this.water.reflect(camera);

    renderer.setRenderTarget(this.main);
    renderer.render(this.copy.scene, this.copy.camera);
    renderer.autoClear = false;
    camera.layers.set(LAYER.sea);
    renderer.render(scene, camera);
    camera.layers.set(LAYER.fx);
    renderer.render(scene, camera);
    renderer.autoClear = true;
    renderer.toneMappingExposure = this.exposure;
    this.post.render(this.main.texture, this.main.depthTexture!);
    this.stats.calls = renderer.info.render.calls;
    this.stats.triangles = renderer.info.render.triangles;
  }

  /** Blends the two of the realm's lighting states that the awakening lies between. */
  private applyMood(): void {
    const { moods, sun } = this.game.realm;
    const span = this.game.world.awaken * (moods.length - 1);
    const i = Math.min(Math.floor(span), moods.length - 2);
    const a = moods[i]!;
    const b = moods[i + 1]!;
    const t = smoothstep(0, 1, span - i);
    const s = this.shared;
    const mix = (key: { [K in keyof Mood]: Mood[K] extends Rgb ? K : never }[keyof Mood], out: Color) =>
      out.setRGB(lerp(a[key][0], b[key][0], t), lerp(a[key][1], b[key][1], t), lerp(a[key][2], b[key][2], t));
    s.uAwaken.value = this.game.world.awaken;
    s.uSunDir.value.set(sun.x, sun.y, sun.z).normalize();
    mix('sun', this.sun.color);
    this.sun.intensity = lerp(a.sunIntensity, b.sunIntensity, t);
    s.uSunColor.value.copy(this.sun.color).multiplyScalar(this.sun.intensity);
    this.sun.position.copy(s.uSunDir.value);
    mix('zenith', s.uZenith.value);
    mix('mid', s.uMid.value);
    mix('horizon', s.uHorizon.value);
    mix('waterDeep', s.uWaterDeep.value);
    mix('waterShallow', s.uWaterShallow.value);
    s.uFog.value = lerp(a.fog, b.fog, t);
    s.uFogHeight.value = lerp(a.fogHeight, b.fogHeight, t);
    s.uCloud.value = lerp(a.cloud, b.cloud, t);
    this.scene.environmentIntensity = lerp(a.ambient, b.ambient, t);
    this.exposure = lerp(a.exposure, b.exposure, t);
  }

  private own<T extends { dispose(): void }>(thing: T): T {
    this.owned.push(thing);
    return thing;
  }

  dispose(): void {
    for (const thing of this.owned.reverse()) thing.dispose();
    disposeModels(this.models);
    this.sun.dispose();
    this.copy.mesh.material.dispose();
    this.copy.mesh.geometry.dispose();
    this.opaque.dispose();
    this.main.dispose();
    this.renderer.dispose();
    // The driver frees a context only when the page lets go of it, and two of these at once is all a phone can hold.
    this.life.abort();
    this.renderer.forceContextLoss();
    this.canvas.remove();
  }
}
