import type { Hands } from '../../sim/world/voyager';
import type { CloudLight } from './light';

export interface Size {
  width: number;
  height: number;
  ratio: number;
}

/** What the page tells the crossing. */
export type Told =
  | { kind: 'begin'; canvas: OffscreenCanvas; size: Size; light: CloudLight; model: string }
  | { kind: 'size'; size: Size }
  | { kind: 'hands'; hands: Hands }
  /** Cloud comes over the world beneath, and the way opens in it, in this light. */
  | { kind: 'over'; light: CloudLight }
  /** The light ahead turns to this. */
  | { kind: 'light'; light: CloudLight }
  /** What lies ahead is ready: into the thick of it. */
  | { kind: 'thicken' }
  /** It stands beneath and is drawn: the cloud tears. */
  | { kind: 'part' };

/** What it answers: the first frame is up; the world beneath is hidden; the thick of it is reached; nothing of it is left. */
export type Answer = 'shown' | 'hidden' | 'thick' | 'gone';
