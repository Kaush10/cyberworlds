import type { Input } from '../input/contract';
import type { RealmEntry, RealmId } from '../realms/types';
import type { PhotoRig } from '../sim/photo';
import type { Phase } from '../sim/game';
import type { Settings } from '../sim/save';
import type { World } from '../sim/world';

/** At most one panel is open. The game holds still while any panel but `none` is. */
export type Panel = 'none' | 'menu' | 'atlas' | 'codex' | 'photo';

/** Everything the interface may draw from. Passed every frame, read only. */
export interface UiState {
  phase: Phase;
  phaseTime: number;
  panel: Panel;
  world: World;
  realm: RealmEntry;
  realms: readonly RealmEntry[];
  /** Whether a saved journey was resumed. */
  resumed: boolean;
  settings: Settings;
  craft: { x: number; y: number; z: number; yaw: number; speed: number; height: number; skim: number };
  /** Relays, tuning stones and the gate as seen from the camera, for the compass. Bearing in radians, 0 is straight ahead, positive right. */
  bearings: readonly Bearing[];
  /** A pulse sent now would reach something that is waiting for it. */
  canWake: boolean;
  photo: PhotoRig;
  /** Which device spoke last, so prompts show its glyphs. */
  device: Input['device'];
}

export interface Bearing {
  kind: 'relay' | 'conduit' | 'gate';
  id: string;
  angle: number;
  distance: number;
  /** Height difference in metres, positive above the craft. */
  rise: number;
  lit: boolean;
}

/** Everything the interface may ask for. */
export interface UiActions {
  begin(): void;
  open(panel: Panel): void;
  travel(realm: RealmId): void;
  restart(): void;
  sailOn(): void;
  setQuality(quality: Settings['quality']): void;
  setVolume(volume: number): void;
  shutter(): void;
}

export interface Interface {
  /** Before the world is ready. 0..1. */
  loading(ratio: number): void;
  /** The world cannot be shown at all. */
  failed(title: string, detail: string): void;
  update(state: UiState): void;
  /** The shutter was pressed on a key or a pad rather than on screen. Only meaningful in Photo Mode. */
  shutter(): void;
  /** An echo was uncovered, a tuning stone answered, and so on. */
  event(event: import('../sim/game').GameEvent, state: UiState): void;
}
