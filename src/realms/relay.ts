import type { Placement, Solid } from '../sim/solids';
import { placeSolid } from '../sim/solids';
import solids from './colliders/resonance-relay.json';

/** The totem shared by every realm. A scaled-down copy serves as a tuning stone. */
export const RELAY_MODEL = 'resonance-relay';

/** Height of the crystal once a relay has opened, before scaling. */
export const RELAY_CORE = 24.6;

export const relaySolids = (at: Placement): Solid[] => (solids as unknown as Solid[]).map((s) => placeSolid(s, at));
