// The weight of a body over its three legs. The gait says where the feet go and the lean where the body is going; this
// is the mass that has to follow. It passes its load off a leg before that leg lifts, trails a little behind a turn, and
// when it stops it goes slightly past and settles. All of it is small, and all of it is only how the body is carried:
// where a being stands and which way it faces never depend on it.

/** Seconds a body takes to pass its load over before the first foot lifts, or before it lets itself up or down. */
export const PASS = 0.45

export interface Poise {
  /** the load, -1 all on the left leg to 1 all on the right; and to the back or front one, -1 to 1 */
  side: number
  sideV: number
  fore: number
  foreV: number
  /** how far the body rides above its height, metres for a body of size 1 */
  dip: number
  dipV: number
  /** how far it is past its lean, and past its heading, radians */
  nod: number
  nodV: number
  yaw: number
  yawV: number
}
export const still = (): Poise => ({ side: 0, sideV: 0, fore: 0, foreV: 0, dip: 0, dipV: 0, nod: 0, nodV: 0, yaw: 0, yawV: 0 })

export interface Load {
  /** how far each leg is relieved of its load, 0 to 1: 0 the one under the low end, 1 left, 2 right */
  off: readonly [number, number, number]
  /** where the load leans to the side of its own accord, -1 to 1 */
  idle: number
  /** which end is low: 1 the lamp end */
  low: number
  /** the swing of the body along its way as it walks, -1 to 1 */
  swing: number
  /** what changed in this step: the rate of turning, of leaning, and the speed */
  turned: number
  leaned: number
  sped: number
  /** the rate it turns at now, and how upright it is, 0 to 1: a level body must not trail, it would strike others */
  rate: number
  upright: number
  /** feet that came down in this step, and whether it came to the end of a rise or a fall */
  landed: number
  arrived: boolean
  size: number
}

/** Moves the load on by dt: springs, each a little loose, so that nothing stops dead. */
export function settle(p: Poise, l: Load, dt: number): Poise {
  const slow = 1 / Math.sqrt(l.size)
  const n = { ...p }
  /** The speed a spring has a moment later, drawn from `at` to `to`. */
  const drawn = (at: number, v: number, to: number, w: number, loose: number) => {
    const k = w * slow
    return v + (k * k * (to - at) - 2 * loose * k * v) * dt
  }
  const lead = p.side < 0 ? -1 : 1
  // A foot coming down takes the load with a small give; so does the whole body when it has let itself down.
  n.dipV -= 0.07 * l.landed + (l.arrived ? 0.3 : 0)
  if (l.arrived) n.sideV -= lead * 0.9
  n.nodV -= 0.5 * l.leaned + 0.12 * l.sped + (l.arrived ? 0.1 : 0)
  n.yawV -= l.turned
  n.sideV = drawn(n.side, n.sideV, l.off[1] - l.off[2] + l.idle, 5.5, 0.42)
  n.foreV = drawn(n.fore, n.foreV, l.low * l.off[0], 5.5, 0.42)
  n.dipV = drawn(n.dip, n.dipV, 0.05 * (l.off[0] + l.off[1] + l.off[2]) - 0.03 * Math.abs(l.swing), 6.5, 0.38)
  n.nodV = drawn(n.nod, n.nodV, 0.04 * l.swing, 4.2, 0.36)
  n.yawV = drawn(n.yaw, n.yawV, -0.14 * l.rate * l.upright, 3.2, 0.42)
  n.side += n.sideV * dt
  n.fore += n.foreV * dt
  n.dip += n.dipV * dt
  n.nod += n.nodV * dt
  n.yaw += n.yawV * dt
  return n
}
