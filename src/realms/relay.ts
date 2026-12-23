import { movingColliders, placeColliders, type Colliders, type Moving, type Placement, type Solid } from '../sim/solids';
import colliders from './colliders/resonance-relay.json';

/** The totem shared by every realm. A scaled-down copy serves as a tuning stone. */
export const RELAY_MODEL = 'resonance-relay';

/** Seconds a tuning stone takes to open once lit. */
export const CONDUIT_OPENS = 2.2;

/** Height of the crystal once a relay has opened, before scaling. */
export const RELAY_CORE = 24.6;

export const relaySolids = (at: Placement): Solid[] => placeColliders(colliders as Colliders, at);

/** The parts that rise and open as a relay blooms. */
export const relayMoving = (at: Placement): Moving | undefined => movingColliders(colliders as Colliders, at);
