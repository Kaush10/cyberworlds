import type { Felt } from '../../journey/feels';
import { dist } from '../../sim/world/space';
import { QUAY } from './bay';
import { TOLD } from './story';
import type { MeridianState } from './world';

/** Seconds it is glad once the ring stands. */
const GLAD = 9;
/** How near a falling blade and a body that lies still must be to touch it, metres. */
const NEAR = { blade: 1100, still: 45 };

/** What World I gives the Voyager to feel before anything it feels of itself. */
export function meridianFelt(state: MeridianState): Felt | undefined {
  const { voyager: v, time, scene: s } = state;
  // The blade the drive tore loose, until the sea has it.
  if (s.watching && s.fell && dist(s.fell, v.at) < NEAR.blade) return ['afraid', s.fell];
  if (s.restart !== undefined && !s.returned) {
    const since = 8 + time - s.restart - TOLD;
    if (since > 0 && since < GLAD && s.sent === undefined) return ['glad'];
  }
  // Among the dead, and by the people who lie looking up and do not stir.
  if (v.dive?.way === 'loose') return ['mourn'];
  const still = s.descendants.people.beings.find((b) => b.lie > 0.6 && Math.hypot(b.x - v.at.x, b.z - v.at.z, v.at.y - QUAY) < NEAR.still);
  return still && ['mourn', { x: still.x, y: QUAY, z: still.z }];
}
