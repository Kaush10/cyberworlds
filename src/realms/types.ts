import type { RealmScore } from '../audio/contract';
import type { Bounds, Gate, Stream, Thermal } from '../sim/flow';
import type { Vec3 } from '../sim/math';
import type { Ground, SeaDefinition } from '../sim/sea';
import type { Moving, Placement, Solid } from '../sim/solids';
import type { Terrain } from './terrain';

export type RealmId =
  | 'glass-meridian'
  | 'verdant-dyson-canopy'
  | 'alabaster-zenith'
  | 'rust-tide-archive'
  | 'crystalline-conduit'
  | 'helios-forge'
  | 'quiet-continuum';

/** A monument. Its clip plays, and its spinners turn, once `wakes` is satisfied. */
export interface Structure {
  id: string;
  model: string;
  at: Placement;
  /** Only this node of the model, for files that hold several pieces. */
  node?: string;
  /** Stone that stays put, in world space. */
  solids: readonly Solid[];
  /** Stone that rides the clip, posed as the structure wakes. */
  moving?: Moving;
  wakes: Gate;
  clip?: string;
  clipSeconds?: number;
}

export interface Echo {
  title: string;
  lines: readonly string[];
}

export interface RelayDefinition {
  id: string;
  at: Placement;
  /** Height of the core above the base, before scale. */
  core: number;
  /** Tuning stones that must answer first. */
  conduits: readonly Placement[];
  /** What the camera turns to while the realm answers, and for how long. */
  reveal: Vec3;
  revealSeconds: number;
  echo: Echo;
}

export interface GateDefinition {
  at: Placement;
  /** Ring centre above the base, and the clear radius, before scale. */
  centre: number;
  radius: number;
  /** The line the skiff is flown home along once it has crossed, from just beyond the gate to its mooring. */
  homeward: readonly Vec3[];
}

/** Where the camera steps back to let a monument breathe. */
export interface Vista {
  x: number;
  z: number;
  radius: number;
  look: Vec3;
  pull: number;
  /** Height of the silhouette's top, which the gaze lifts to keep in frame. */
  top?: number;
}

export type Rgb = readonly [number, number, number];

/** One lighting state. The renderer blends between neighbouring states of a realm's `moods`. */
export interface Mood {
  zenith: Rgb;
  mid: Rgb;
  horizon: Rgb;
  sun: Rgb;
  sunIntensity: number;
  ambient: number;
  /** Extinction per metre at sea level, and the height where fog has thinned to a third. */
  fog: number;
  fogHeight: number;
  cloud: number;
  waterDeep: Rgb;
  waterShallow: Rgb;
  exposure: number;
}

export interface Scatter {
  node: string;
  /** Pieces per islet, and the ground heights they accept. */
  perIslet: number;
  low: number;
  high: number;
  scale: readonly [number, number];
}

/** One piece of the flora model set by hand: standing on the ground at (x, z), sunk `sink` metres into it. */
export interface Planting {
  node: string;
  x: number;
  z: number;
  yaw: number;
  scale: number;
  sink?: number;
}

/** A tide ray's places in its realm. */
export interface TideRayHaunt {
  /** The stream it keeps company along. The relay that opens the stream wakes it. */
  crossing: string;
  /**
   * The circle of open water where it waits once two relays are awake, and rises from when the gate opens: seen from
   * the last relay past every risen monument, inside the view of the gate.
   */
  waits: { x: number; z: number; radius: number };
}

export interface RealmDefinition {
  id: RealmId;
  spawn: { x: number; z: number; yaw: number };
  bounds: Bounds;
  sea: SeaDefinition;
  ground: Ground;
  /** Material hints for the landscape renderer, matching `ground`. */
  paint: Terrain['paint'];
  /** Islet centres, for scattering plants and stones. */
  islets: readonly { x: number; z: number; radius: number }[];
  /** `finds` are small things left on the islets, one to each, taken from the list in turn. */
  flora: { model: string; scatter: readonly Scatter[]; placed?: readonly Planting[]; finds?: readonly string[] };
  /** Unit vector toward the sun. */
  sun: Vec3;
  structures: readonly Structure[];
  /** Stone for the sheer faces of the land itself, which the hull cannot ride up. */
  cliffs: readonly Solid[];
  relays: readonly RelayDefinition[];
  gate: GateDefinition;
  /** Set where a tide ray sleeps. */
  tideRay?: TideRayHaunt;
  streams: readonly Stream[];
  thermals: readonly Thermal[];
  vistas: readonly Vista[];
  /**
   * Lighting from dormant to fully awakened, spaced evenly across the awakening: a realm with three relays
   * gives four, one for each number woken, so every stage on the way is a picture of its own.
   */
  moods: readonly [Mood, Mood, ...Mood[]];
  score: RealmScore;
}

/** One entry on the Realm Atlas. Sealed realms are named but have no world behind them yet. */
export interface RealmEntry {
  id: RealmId;
  numeral: string;
  name: string;
  line: string;
  /** Two swatches for the chart. */
  hues: readonly [string, string];
  world: RealmDefinition | null;
}
