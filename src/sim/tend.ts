// The quay's lamps are the people's to keep. One who walks by with its own lamp puts a burning one out, and lights a
// dark one again; the small ones, who carry none, leave them alone. Their days run there and back, so it comes round.

import { hang, BODY, type BeingState, type V2 } from './people'

export interface Tended {
  /** how brightly each burns, 0 to 1 */
  lit: number[]
  /** who last reached for each, until it is out of reach again; -1 for nobody */
  by: number[]
  out: boolean[]
}

/** How near the tip of a body must come, metres, and how far off it counts as gone. */
const REACH = 2.4
const GONE = 3.4
/** A flame sinks and rises over so many seconds. */
const SINKS = 1.4
const RISES = 2

export const initTended = (lamps: readonly V2[]): Tended => ({ lit: lamps.map(() => 1), by: lamps.map(() => -1), out: lamps.map(() => false) })

/** The same state again, when nobody is near a lamp and every flame is still. */
export function stepTended(prev: Tended, lamps: readonly V2[], beings: readonly BeingState[], dt: number): Tended {
  let next: Tended | null = null
  const change = () => (next ??= { lit: [...prev.lit], by: [...prev.by], out: [...prev.out] })
  for (const b of beings) {
    if (!(b.lamp > 0)) continue
    const d = (hang(b.tilt) + BODY.half * Math.cos(b.tilt)) * b.size, x = b.x + d * Math.cos(b.heading), z = b.z + d * Math.sin(b.heading)
    for (let i = 0; i < lamps.length; i++) {
      const by = (next ?? prev).by[i]!, dx = lamps[i]!.x - x, dz = lamps[i]!.z - z, off = dx * dx + dz * dz
      if (by === b.id && off > GONE * GONE) change().by[i] = -1
      if (by !== -1 || b.act !== 'walk' || off > REACH * REACH) continue
      change().by[i] = b.id
      change().out[i] = !prev.out[i]
    }
  }
  for (let i = 0; i < lamps.length; i++) {
    const out = (next ?? prev).out[i]!, lit = prev.lit[i]!
    if (lit !== (out ? 0 : 1)) change().lit[i] = out ? Math.max(0, lit - dt / SINKS) : Math.min(1, lit + dt / RISES)
  }
  return next ?? prev
}
