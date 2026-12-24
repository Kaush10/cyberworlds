// Where the thirty-one live: the quay along the bay of ribs, and what each of them does all day. A place along the bay
// is (u, v): u metres along the foot line from its middle (east positive), v metres out toward the water from it.

import { ARCH, type BeingPlan, type Task, type V2 } from './people'

export const BAY = {
  /** the foot line is an arc about this point, x and z */
  x: 930,
  z: -1150,
  radius: 1000,
  /** the top of the quay above the sea, and where it ends, v, away from the landing and the piers */
  quay: 2.2,
  edge: 15.8,
  /** the broad landing and the piers beyond it: the middle of each along the bay, half its width, how much further out it goes */
  out: [[386.3, 46, 46], [276.3, 15, 26], [178.3, 13, 22], [38.3, 16, 28], [-131.7, 14, 22]],
  /** ribs stand every `ribs` metres, one of them at `rib0`; their feet come out over the quay to v 7 */
  ribs: 62,
  rib0: 14,
}

export function onBay(u: number, v: number): V2 {
  const a = u / BAY.radius, r = BAY.radius - v
  return { x: BAY.x + r * Math.sin(a), z: BAY.z + r * Math.cos(a) }
}
/** The heading at u that runs along the bay, turned by `turn` toward the wall (negative: toward the water). */
export const along = (u: number, turn = 0) => -u / BAY.radius - turn
const dist = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.z - b.z)
const place = (x: number, z: number) => ({ u: Math.atan2(x - BAY.x, z - BAY.z) * BAY.radius, v: BAY.radius - Math.hypot(x - BAY.x, z - BAY.z) })
/** How far out the quay goes at u. */
export const edge = (u: number) => BAY.edge + Math.max(0, ...BAY.out.map(([at, half, out]) => out! * Math.min(1, Math.max(0, (half! - Math.abs(u - at!)) / 9))))
/** The height of the ground: the quay, the slabs laid on the landing, or the sea beyond. */
export function bayGround(x: number, z: number): number {
  const { u, v } = place(x, z)
  return v >= edge(u) ? 0 : u > 307 && v > 14.4 ? BAY.quay + 0.1 : BAY.quay
}

/** May a being stand with its middle here: all three feet on the quay, and clear of the wall and the ribs' feet. */
export function onQuay(x: number, z: number): boolean {
  const { u, v } = place(x, z)
  return v > 7.5 && v < edge(u) - 1.3
}

/** The middle of gap k between two ribs, 0 to 14 from west to east. */
export const gapAt = (k: number) => BAY.rib0 + BAY.ribs * (k - 7.5)
/** The gap with the landing in it, where the most of them are and the Voyager can come close. */
export const STAGE = 13

type Day = (at: (du: number, v: number) => V2, u: number) => Omit<BeingPlan, 'id'>[]
const wait = (seconds: number): Task => ({ kind: 'wait', seconds })

/** Alone: leaning up toward the ring over it, for as long as anyone looks. */
const watcher: Day = (at, u) => [{
  start: at(0, 13), heading: along(u, 2.4), stays: true,
  day: [{ kind: 'wait', seconds: 9999, look: { x: at(0, 0).x, y: 900, z: at(0, 0).z + 700 } }],
}]
/** Alone, going slowly from one end of its stretch to the other. */
const pacer: Day = (at, u) => [{
  start: at(-8, 11), heading: along(u),
  day: [{ kind: 'walk', to: at(16, 11.5) }, wait(20), { kind: 'walk', to: at(-8, 11) }, wait(26)],
}]
/** Two that go apart, each to its own work, and come back and greet. */
const friends = (from = 0, shift = 0): Day => (at, u) => [1, -1].map((s) => ({
  start: at(shift - s * (ARCH + 9), 11.5 + s), heading: s > 0 ? along(u) : along(u) + Math.PI,
  day: [
    wait(4 + from), { kind: 'meet', at: at(shift - s * ARCH, 11.5), heading: s > 0 ? along(u) : along(u) + Math.PI, seconds: 32, with: s },
    { kind: 'walk', to: at(shift - s * (ARCH + 9), 11.5 + s) }, { kind: 'face', heading: along(u, s * 1.2) }, wait(20),
  ],
}))
/** A large one and a small one that keeps behind it. */
const elder: Day = (at, u) => [
  { start: at(-12, 10.5), heading: along(u), size: 1.1, day: [wait(9), { kind: 'walk', to: at(13, 11) }, wait(17), { kind: 'walk', to: at(-12, 10.5) }, wait(8)] },
  { start: at(-17.5, 10.5), heading: along(u), size: 0.62, lamp: 0, day: [{ kind: 'follow', id: -1, gap: 5.4, seconds: 9999 }] },
]
/** One at work near the edge, bent over what it does. */
const worker = (du: number): Day => (at, u) => [{
  start: at(du, 13.4), heading: along(u, -1.1), day: [wait(40), { kind: 'walk', to: at(du + 4, 13.4) }, { kind: 'face', heading: along(u, -0.6) }, wait(30), { kind: 'walk', to: at(du, 13.4) }],
}]

/** The keeper: the oldest of them, apart at the last rib, turned along the quay toward all the others. It has seen
 * strangers before: its lamp goes low with the rest, but it does not turn away. */
const keeper: Day = (at, u) => [{ start: at(25, 11.5), heading: along(u + 25, 0.12) + Math.PI, size: 1.14, stays: true, day: [wait(9999)] }]

const GROUPS: Day[][] = [
  [friends(6)], [elder, worker(-24)], [watcher], [friends(14)], [friends(2), worker(23)], [pacer], [elder],
  [friends(8), worker(-19)],
  [watcher], [friends(10, 5)], [elder, worker(20)], [friends(18)], [],
  [], // the landing, below
  [keeper],
]

/** The five on the landing: two that greet, one walking with a small one behind it, one at the edge with a line down
 * into the water. */
function landing(u: number, at: (du: number, v: number) => V2): Omit<BeingPlan, 'id'>[] {
  const mid = 15, h = along(u + mid)
  return [
    { start: at(mid - ARCH - 1.6, 46), heading: h, day: [{ kind: 'meet', at: at(mid - ARCH, 46), heading: h, seconds: 40, with: 1 }, { kind: 'walk', to: at(5, 43) }, wait(30)] },
    { start: at(mid + ARCH + 1.6, 46), heading: h + Math.PI, day: [{ kind: 'meet', at: at(mid + ARCH, 46), heading: h + Math.PI, seconds: 40, with: -1 }, { kind: 'walk', to: at(27, 42) }, wait(30)] },
    { start: at(26, 52), heading: h + Math.PI, day: [{ kind: 'walk', to: at(-2, 52) }, wait(12), { kind: 'walk', to: at(26, 52) }, wait(12)] },
    { start: at(31.4, 52), heading: h + Math.PI, size: 0.62, lamp: 0, day: [{ kind: 'follow', id: -1, gap: 5.4, seconds: 9999 }] },
    { start: at(9, 57.6), heading: along(u, 0.35 - Math.PI / 2), size: 1.06, day: [wait(9999)] },
  ]
}

/** All thirty-one. Within a group a plan names its neighbour by how far on it is in the list: made into its id here. */
export function bayPlans(): BeingPlan[] {
  const plans: BeingPlan[] = []
  GROUPS.forEach((days, k) => {
    const u = gapAt(k), at = (du: number, v: number) => onBay(u + du / (1 - v / BAY.radius), v)
    const group = k === STAGE ? landing(u, at) : days.flatMap((d) => d(at, u))
    for (const p of group) {
      const id = plans.length
      const day = p.day.map((t): Task => (t.kind === 'meet' ? { ...t, with: id + t.with } : t.kind === 'follow' ? { ...t, id: id + t.id } : t))
      plans.push({ ...p, id, day })
    }
  })
  return plans
}

/** The keeper's id: the last of them. */
export const KEEPER = bayPlans().length - 1

/** Who carries what, by id: a coil of rope on the back, a row of hung tools, a line let down off the landing. */
export const CARRIED = (() => {
  const u = gapAt(STAGE), v = 57.6, first = bayPlans().findIndex((p) => dist(p.start, onBay(u + 15 / (1 - 46 / BAY.radius), 46)) < 4)
  return { coils: [first + 2, 3, 20], tools: [first + 1, 4, 22], line: { id: first + 4, over: onBay(u + (9 + 1) / (1 - v / BAY.radius), edge(u + 9) + 1), y: BAY.quay + 0.05 } }
})()
