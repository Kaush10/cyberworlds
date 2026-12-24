import type { Frame } from './frame';
import type { Swell, Wind } from './airs';
import type { Pose, Quat, Vec3 } from './space';
import type { Hands, VoyagerState } from './voyager';

/**
 * Any world as data. A plan says what is there; a story says what happens; the stepper runs both.
 * Axes: x east, y up, z SOUTH (north is -z). Sea level is y = 0. Metres and seconds.
 */

export type Medium = 'air' | 'water' | 'structure' | 'void';
export type PartId = string;
export type WorldId = string;

/** A part turns about one line through its parent's space. With no pivot it rides its parent rigidly. */
export interface Pivot {
  at: Vec3;
  axis: Vec3;
}

/**
 * A box in its part's own space. Everything in a plan is written as it stands with every angle at zero,
 * so a part's space is its parent's space before it turns.
 */
export interface Solid {
  at: Vec3;
  size: Vec3;
  /** Euler turn of the box, radians: X, then Z, then Y (heading last). */
  rot?: Vec3;
  /** What it is in the world: 'rim', 'rib', 'beam', 'quay'. A name, not a look: the picture decides how it looks. */
  is?: string;
}

/** A solid too smooth for boxes: a hull, a limb. It stands as its part does with every angle at zero, and says how far off a point is. */
export interface Shape {
  /** A ball that holds all of it. */
  at: Vec3;
  radius: number;
  is?: string;
  /** Metres from its skin to a point of the part's space, under 0 inside; the way out is written to `out`. */
  near(p: Vec3, out: Vec3): number;
}

export interface Part {
  id: PartId;
  parent?: PartId;
  pivot?: Pivot;
  /** Angle about the pivot at the start, radians. */
  angle?: number;
  solids: Solid[];
  shapes?: Shape[];
}

/** The signal runs along links between parts at 5000 m/s. A broken link stops it dead. */
export interface Link {
  a: PartId;
  b: PartId;
  /** Extra path length through the joint, beyond the straight distance. */
  metres: number;
  broken?: boolean;
}

/** A continuous line of structure the Voyager can run along: a groove, a rail, a lip, a rim. */
export interface RunLine {
  id: string;
  part: PartId;
  points: Vec3[];
  width: number;
  /** It takes a body at a walk that goes its way, and carries it up at an easy pace. */
  gentle?: boolean;
  /** At its end the Voyager steps off onto the surface there and stops, instead of flying on. */
  stop?: boolean;
  /** The share of a run's own speed it carries a body at, if not all of it: a line that keeps time with something. */
  pace?: number;
  /** At each point, the way out from the stone the line is laid on. A line that has it is a ride: the hands carve it. */
  up?: Vec3[];
  /** At each point of a line that climbs or turns over an edge, the way the eye should hold up. The hands do not carve it. */
  faces?: Vec3[];
  /** At each point of a ride, how far the hands may swing the Voyager to either side, metres. */
  sway?: number[];
  /** At each point of a ride, one over the metres to what it swings round: 0 on a face, more under a beam. */
  hub?: number[];
  /**
   * The place a run is best seen against, in the part's space: the eye keeps it beyond the Voyager, on a ride while it
   * hangs, and on any other line while that is level.
   */
  sight?: Vec3;
  /** The same, once a ride has thrown the Voyager clear of the stone. */
  beyond?: Vec3;
}

export type JobId = string;

/** Where an organ listens. */
export interface Ear {
  id: string;
  part: PartId;
  at: Vec3;
  job: JobId;
  /** A carrier held this long passes the organ's point; after that it goes on alone. */
  latchSeconds?: number;
  /** A carrier drives this ear only from within this many metres (held into it). Taps reach it from anywhere connected. */
  hold?: number;
  /** It stands in or under the sea, so a wave in the water reaches it. */
  wet?: boolean;
  /** Pitch of its answer in Hz; silent ears only light. */
  tone?: number;
  /** A carrier drives it only from the seat it was made for. */
  seat?: string;
}

export interface Place {
  id: string;
  part?: PartId;
  at: Vec3;
  /** Half extents of a box around `at`; a place is entered when the Voyager is inside it. */
  half: Vec3;
}

/** One line of the Voyager's record. 14 words at most. */
export interface Line {
  id: string;
  text: string;
}

export interface Seat {
  id: string;
  part: PartId;
  at: Vec3;
  /** Facing, radians about y in the part's space (0 faces north). */
  yaw: number;
}

/** Water a world lets the Voyager down into: folded over it, the world moves it until it comes up again. */
export interface Dive {
  /** Whether going under at a point is going down. */
  takes(at: Vec3): boolean;
  enter(state: WorldState): void;
  step(state: WorldState, hands: Hands, dt: number): void;
}

export interface WorldPlan {
  waterline?: number;
  id: WorldId;
  parts: Part[];
  links: Link[];
  lines: RunLine[];
  ears: Ear[];
  places: Place[];
  seats: Seat[];
  words: Line[];
  /** Where the Voyager wakes, and the pace it is going at. */
  start: { at: Vec3; yaw: number; mode: 'air' | 'skim'; pace?: number };
  /** The winds that blow there. */
  winds?: Wind[];
  /** The world's edge: past this far from `at`, across the ground, a steady push turns the Voyager back. */
  bound?: { at: Vec3; radius: number };
  dive?: Dive;
  /** Air that rises everywhere below a height, `speed` m/s at most: nothing that falls stays under it while it blows. */
  rises?: { id: string; top: number; speed: number };
  /** Metres up at which the air ends; 3,500 if not given. */
  airless?: number;
  /** Unit vector toward the sun. */
  sun: Vec3;
}

export interface Wave {
  id: number;
  origin: Vec3;
  medium: Medium;
  part?: PartId;
  born: number;
  carrier: boolean;
  /** When the carrier was let go or broke; a tap ends as it starts. */
  ended?: number;
  /** When the wave front reaches each ear it can reach. */
  arrivals: Map<string, number>;
  /** Through structure: every part it runs to, with the extra length of the joints on the way. */
  reached?: Map<PartId, number>;
}

export interface EarState {
  /** Time it last lit, or -Infinity. */
  lit: number;
  /** Seconds of carrier it holds; falls back slowly when the carrier stops. */
  held: number;
  latched: boolean;
  /** It hears a carrier this instant. */
  hearing: boolean;
}

/** Something that makes a noise somewhere; it reaches the Voyager at 340 m/s. */
export interface Sound {
  kind: string;
  at: Vec3;
  /** Time it was made. */
  made: number;
  pitch?: number;
  gain?: number;
}

/** A body knocked loose: it falls on its own until it meets the sea. */
export interface FreeBody {
  part: PartId;
  pose: Pose;
  vel: Vec3;
  spin: Vec3;
  /** Its own middle, in the part's space: it falls and turns about this. */
  middle: Vec3;
  /** Half its size along each of its own ways, and how they lie in the part's space. */
  half: Vec3;
  lies: Quat;
  /** It has struck the sea, and is going under. */
  sinks?: boolean;
}

export type WorldEvent =
  | { kind: 'lit'; ear: string; wave: number }
  | { kind: 'tap'; ear: string }
  | { kind: 'answer'; ear: string }
  | { kind: 'heard'; ear: string; held: number }
  | { kind: 'latched'; ear: string }
  | { kind: 'enter'; place: string }
  | { kind: 'leave'; place: string }
  | { kind: 'seat'; seat: string }
  | { kind: 'landed'; medium: Medium }
  | { kind: 'signal'; carrier: boolean; medium: Medium }
  | { kind: 'splash'; part: PartId };

export interface StoryState {
  act: string;
  since: number;
  /** Beats that have happened, each once. */
  beats: Set<string>;
}

export interface WorldState<Scene = unknown> {
  time: number;
  voyager: VoyagerState;
  /** Angle of every part that turns. */
  angles: Map<PartId, number>;
  /** Parts that are gone: fallen and sunk, or never there. They neither stand nor carry a wave. */
  gone: Set<PartId>;
  free: Map<PartId, FreeBody>;
  /** World pose of every part, derived from angles, free bodies and parents. */
  poses: Map<PartId, Pose>;
  broken: Set<number>;
  waves: Wave[];
  ears: Map<string, EarState>;
  story: StoryState;
  /** Winds that do not blow now. */
  lulled: Set<string>;
  /** The waves running over the sea. */
  swells: Swell[];
  /** What the Voyager would do well to notice, and how much it wants to, 0..1: it turns its light there, and the eye follows. */
  heed?: { at: Vec3; pull: number; carried?: boolean } | undefined;
  /** The line on screen, with the time it appeared. */
  words?: { line: Line; at: number };
  queue: Line[];
  said: Set<string>;
  /** Sounds on their way to the Voyager, and those that arrived this step. */
  travelling: Sound[];
  heard: Sound[];
  /** Places the Voyager is inside. */
  inside: Set<string>;
  events: WorldEvent[];
  /** Where the story asks to be watched from now, if it does. The hands and the signal are as they were. */
  shot?: Shot | undefined;
  /** What the world's own story keeps for its picture: lamps, people, beams. */
  scene: Scene;
}

/** A view the story holds while something greater than the Voyager happens. */
export interface Shot {
  /** Which stretch of the telling it belongs to: from one to another the eye cuts; within one, and from the player's own, it glides. */
  cut?: number;
  position: Vec3;
  gaze: Vec3;
  fov: number;
}

/** What happens in one world. Pure: reads events, writes state. */
export interface Story<Scene> {
  scene(plan: WorldPlan): Scene;
  /** Runs after the Voyager and the signal moved, once per step. */
  step(plan: WorldPlan, state: WorldState<Scene>, hands: Hands, dt: number, frame: Frame): void;
  /** May this ear be driven by a carrier now? */
  deaf?(state: WorldState<Scene>, ear: string): boolean;
  /** Whether an ear asks to be called now: it is chosen before others near it. */
  asks?(state: WorldState<Scene>, ear: string): boolean;
}
