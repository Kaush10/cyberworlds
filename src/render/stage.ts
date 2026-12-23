import {
  Color,
  DepthTexture,
  FloatType,
  HalfFloatType,
  Mesh,
  NoToneMapping,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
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
import { disposeModels, loadModels, type Model } from './assets';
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
import { createSurfaces, type Surfaces } from './surfaces';
import { createWater, type Water } from './water';
import { createWaymarks } from './waymarks';

const NEAR = 0.6;
const FAR = 9000;
const SHADOW_REACH = 950;

export interface Stats {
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
  private surfaces!: Surfaces;
  private exposure = 1;

  private constructor(
    private readonly renderer: WebGLRenderer,
    private readonly game: Game,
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
    this.sun.castShadow = profile.shadow > 0;
    this.sun.shadow.mapSize.setScalar(Math.max(profile.shadow, 1));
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

  static async create(canvas: HTMLCanvasElement, game: Game, quality: Profile['name'], onProgress: (ratio: number) => void): Promise<Stage> {
    const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.autoUpdate = false;
    renderer.info.autoReset = false;
    const stage = new Stage(renderer, game, PROFILES[quality]);
    await stage.build(onProgress);
    return stage;
  }

  private async build(onProgress: (ratio: number) => void): Promise<void> {
    const { realm } = this.game;
    const batched = [RELAY_MODEL, realm.flora.model, ...realm.structures.map((s) => s.model)];
    const [models, tiles] = await Promise.all([loadModels(['skiff', RAY_MODEL, WAYMARK_MODEL, ...batched], (r) => onProgress(r * 0.6)), buildLand(realm.id, this.profile.density), levelsReady]);
    this.models = models;
    const ctx: RenderContext = {
      renderer: this.renderer,
      scene: this.scene,
      camera: this.camera,
      sun: this.sun,
      shared: this.shared,
      profile: this.profile,
      realm,
      game: this.game,
    };
    this.applyMood();
    this.surfaces = createSurfaces(ctx);
    const sky = this.claim('sky', () => createSky(ctx));
    this.water = this.claim('water', () => createWater(ctx));
    this.post = createPost(ctx);
    // The batches' distance levels are worked out in workers while the clouds bake.
    const geometries = tiles.map((t) => t.geometry);
    for (const name of batched) models.get(name)!.scene.traverse((node) => node instanceof Mesh && geometries.push(node.geometry));
    await Promise.all([prepareLevels(geometries), sky.prepare((r) => onProgress(0.6 + r * 0.35))]);
    this.pieces = [
      sky,
      this.claim('land', () => createLand(ctx, this.surfaces, models.get(realm.flora.model)!, tiles)),
      this.claim('monuments', () => createMonuments(ctx, this.surfaces, models)),
      this.claim('waymarks', () => createWaymarks(ctx, this.surfaces, models.get(WAYMARK_MODEL)!)),
      this.claim('skiff', () => createSkiff(ctx, this.surfaces, models.get('skiff')!)),
      this.claim('ray', () => createRay(ctx, this.surfaces, models.get(RAY_MODEL)!)),
      this.water,
      this.claim('spray', () => createSpray(ctx)),
      this.claim('air', () => createAir(ctx)),
      this.claim('resonance', () => createResonance(ctx)),
    ];
    this.renderer.compile(this.scene, this.camera);
    onProgress(1);
  }

  /** Marks what a piece adds to the scene with its name, so profiling can attribute every draw to its owner. */
  private claim<T>(name: string, make: () => T): T {
    const from = this.scene.children.length;
    const made = make();
    for (const o of this.scene.children.slice(from)) o.userData.piece ??= name;
    return made;
  }

  resize(width: number, height: number, pixelRatio: number): void {
    const ratio = Math.min(pixelRatio, this.profile.pixelRatio) * this.scale;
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
    const { renderer, scene, camera, shared } = this;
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
    for (const piece of this.pieces) piece.update(frame);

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

  dispose(): void {
    for (const piece of this.pieces) piece.dispose();
    disposeModels(this.models);
    this.surfaces.dispose();
    this.post.dispose();
    this.sun.dispose();
    this.copy.mesh.material.dispose();
    this.copy.mesh.geometry.dispose();
    this.opaque.dispose();
    this.main.dispose();
    this.renderer.dispose();
  }
}
