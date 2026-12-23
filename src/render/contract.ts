import type { Camera, Color, Object3D, PerspectiveCamera, Scene, Texture, Vector2, Vector3, Vector4, WebGLRenderer } from 'three';
import type { SunLight } from 'three/addons/lights/SunLight.js';
import type { RealmDefinition } from '../realms/types';
import type { Frame, Game, GameEvent } from '../sim/game';

/**
 * How one frame is drawn (see stage.ts):
 *   1. OPAQUE layer into an MSAA half-float target with depth. Sun shadow cascades update here.
 *   2. OPAQUE layer again through the mirrored camera, for the water's reflection.
 *   3. The opaque result and its depth are copied into the main target. Then SEA and FX layers draw on top
 *      with ordinary depth testing. They may sample uSceneColor and uSceneDepth.
 *   4. Post reads the main target: shafts, bloom, tone mapping, grade.
 * Everything before post is linear HDR. Nothing outside post.ts tone maps.
 */
export const LAYER = { opaque: 0, sea: 1, fx: 2 } as const;

/** Uniform objects shared by reference. The stage writes them once per frame. Nobody else does. */
export interface Shared {
  uTime: { value: number };
  /** Unit vector toward the sun. */
  uSunDir: { value: Vector3 };
  /** Sun radiance: colour times intensity. */
  uSunColor: { value: Color };
  uZenith: { value: Color };
  uMid: { value: Color };
  uHorizon: { value: Color };
  /** Extinction per metre at sea level. */
  uFog: { value: number };
  uFogHeight: { value: number };
  /** 0 clear, 1 overcast. */
  uCloud: { value: number };
  uWaterDeep: { value: Color };
  uWaterShallow: { value: Color };
  /** 0 dormant, 1 fully awakened. */
  uAwaken: { value: number };
  uCraftPos: { value: Vector3 };
  uCraftVel: { value: Vector3 };
  uSkim: { value: number };
  /** xyz origin, w wavefront radius in metres. w < 0 when no pulse is travelling. */
  uPulse: { value: Vector4 };
  /** Size of the main target in pixels. */
  uResolution: { value: Vector2 };
  uSceneColor: { value: Texture | null };
  uSceneDepth: { value: Texture | null };
  /** x near, y far, of the main camera. */
  uClip: { value: Vector2 };
  /** Baked cloud panorama, set once by the sky when it is ready. Read it through CLOUDS_GLSL in clouds.ts. */
  uCloudMap: { value: Texture | null };
}

export interface Profile {
  name: 'high' | 'medium' | 'low';
  /** Cap on device pixel ratio. */
  pixelRatio: number;
  msaa: number;
  /** Texels per shadow cascade, 0 disables shadows. */
  shadow: number;
  /** Reflection target size relative to the main target, 0 falls back to sky-only reflection. */
  reflection: number;
  /** March steps for volumetric shafts, 0 disables them. */
  shafts: number;
  bloom: boolean;
  /** Relative density of particles, plants and birds. */
  density: number;
  /** Drawing-buffer pixels of error a distant part may show, in shape, colour or shading, before it is drawn in finer detail. */
  detail: number;
}

export const PROFILES: Record<Profile['name'], Profile> = {
  high: { name: 'high', pixelRatio: 2, msaa: 4, shadow: 2048, reflection: 0.5, shafts: 28, bloom: true, density: 1, detail: 0.4 },
  medium: { name: 'medium', pixelRatio: 1.5, msaa: 4, shadow: 1536, reflection: 0.35, shafts: 14, bloom: true, density: 0.6, detail: 1.5 },
  low: { name: 'low', pixelRatio: 1, msaa: 0, shadow: 1024, reflection: 0, shafts: 0, bloom: true, density: 0.3, detail: 2 },
};

export interface RenderContext {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  sun: SunLight;
  shared: Shared;
  profile: Profile;
  realm: RealmDefinition;
  game: Game;
  /** Keeps the loading veil up until `ready` settles, for what the first frame cannot be drawn without. */
  hold(ready: Promise<unknown>): void;
  /** Settles once the first frame is drawn: the time for work the title does not need. */
  built: Promise<void>;
}

export interface RenderFrame extends Frame {
  /** Seconds of simulated time since the last rendered frame. 0 while paused. */
  dt: number;
}

/** One self-contained visual. It adds its own objects to ctx.scene on the right layer when created. */
export interface Piece {
  update(frame: RenderFrame): void;
  event?(event: GameEvent): void;
  dispose(): void;
}

/** Hides everything a mirrored or auxiliary camera must not see. */
export const onLayer = <T extends Object3D>(object: T, layer: number): T => {
  object.traverse((o) => o.layers.set(layer));
  return object;
};

export type { Camera };
