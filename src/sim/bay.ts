// Where the thirty-one live: the quay along the bay of ribs, and what each of them does all day. A place along the bay
// is (u, v): u metres along the foot line from its middle (east positive), v metres out toward the water from it.

import { ARCH, BODY, type BeingPlan, type Task, type V2 } from './people'
// Read from the harbour as it was built, by scripts/quay.mjs: the stone's edge, its doors and what stands on it.
import quay from './quay.json'

export const BAY = {
  /** the foot line is an arc about this point, x and z */
  x: 930,
  z: -1150,
  radius: 1000,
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
export function edge(u: number): number {
  const i = quay.edge.findIndex(([at]) => at! >= u)
  if (i <= 0) return 0
  const [a, b] = [quay.edge[i - 1]!, quay.edge[i]!]
  return a[1]! + ((b[1]! - a[1]!) * (u - a[0]!)) / (b[0]! - a[0]!)
}
const WALL = 6.5
/** How far out the wall comes at u: the ribs' feet, and the doors in them. */
const wall = (u: number) => quay.doors.reduce((out, [a, b, v]) => (u > a! - 1 && u < b! + 1 && v! > out ? v! : out), WALL)
/** What stands on the quay for good: lamps, seats, bollards, casks, nets; each as one or more round posts. */
export const THINGS = quay.things.map(([u, v, r]) => ({ ...onBay(u!, v!), r: r! }))
/** The lamps among them, each with its number in the harbour's own list. */
export const LAMPS = quay.lamps.map((id, i) => ({ id, ...THINGS[THINGS.length - quay.lamps.length + i]! }))
/** The height of the ground: the quay, the slabs laid on the landing, or the sea beyond. */
export function bayGround(x: number, z: number): number {
  const { u, v } = place(x, z)
  return v >= edge(u) ? 0 : u > quay.slabs.u && v > quay.slabs.v ? quay.slabs.height : quay.height
}

/** How far to the side of its middle a being sets its feet, metres. */
const REACH = 1.7
/** May a being stand with its middle here: all three feet on the quay, and clear of the wall and its doors. */
export function onQuay(x: number, z: number): boolean {
  const { u, v } = place(x, z)
  // Its feet stand as far to either side of it as before it: where the edge steps back beside it, there is no stone under one.
  return v > wall(u) + 1 && v < edge(u) - 1.3 && v < Math.min(edge(u - REACH), edge(u + REACH))
}

/** The middle of gap k between two ribs, 0 to 14 from west to east. */
export const gapAt = (k: number) => BAY.rib0 + BAY.ribs * (k - 7.5)
/** The gap with the landing in it, where the most of them are and the Voyager can come close. */
export const STAGE = 13

// ---------------------------------------------------------------- the ways worn into the stone
//
// Three stilts, set down in the same three lines for longer than anyone remembers, have worn the ways between the doors
// and the moorings. Most of the time they walk in them. The harbour's own data says where they run.

/** Points along every way, `GRAIN` metres apart, each with the ones it leads to. */
interface Stop { u: number; v: number; next: number[] }
const GRAIN = 2
/** How sharply they bend off a way, metres aside for each metre along. */
const BEND = 0.4
/** The room a body needs on either side of its line, metres. */
const ROOM = 1.05
/** The room a way leaves where it bends round something: they cut its corners, as anyone walking does. */
const BERTH = 1.3
const WAYS: Stop[] = (() => {
  const stops: Stop[] = [], ways: [number, number][] = []
  for (const way of quay.ways as number[][][]) {
    // However finely it was drawn, the stops along it are even.
    const first = stops.length, far = way.map(() => 0)
    way.forEach(([u, v], i) => i && (far[i] = far[i - 1]! + Math.hypot(u! - way[i - 1]![0]!, v! - way[i - 1]![1]!)))
    const n = Math.max(1, Math.round(far.at(-1)! / GRAIN))
    for (let k = 0, i = 1; k <= n; k++) {
      const d = (far.at(-1)! * k) / n
      while (i < way.length - 1 && far[i]! < d) i++
      const [a, b] = [way[i - 1]!, way[i]!], t = (d - far[i - 1]!) / (far[i]! - far[i - 1]! || 1)
      const at = stops.push({ u: a[0]! + (b[0]! - a[0]!) * t, v: a[1]! + (b[1]! - a[1]!) * t, next: [] }) - 1
      if (k) (stops[at]!.next.push(at - 1), stops[at - 1]!.next.push(at))
    }
    ways.push([first, stops.length])
  }
  // Where one way runs into others: into each of them, or two short ones would lead only to each other.
  for (const way of ways) for (const end of [way[0], way[1] - 1]) for (const other of ways) {
    const [at, off] = other === way ? [end, Infinity] : closest(stops, stops[end]!, (i) => i >= other[0] && i < other[1])
    if (off < 1.5 * GRAIN) (stops[end]!.next.push(at), stops[at]!.next.push(end))
  }
  return stops
})()
function closest(stops: Stop[], p: { u: number; v: number }, may = (_: number) => true): [number, number] {
  let at = -1, off = Infinity
  stops.forEach((s, i) => {
    const d = Math.hypot(s.u - p.u, s.v - p.v)
    if (d < off && may(i)) [at, off] = [i, d]
  })
  return [at, off]
}
/** How far (x, z) is from the middle of the nearest worn way, metres. */
export function offWay(x: number, z: number): number {
  const p = place(x, z), [at, off] = closest(WAYS, p), s = WAYS[at]
  return Math.min(off, ...(s?.next ?? []).map((i) => {
    const a = WAYS[i]!, [du, dv] = [a.u - s!.u, a.v - s!.v]
    const t = Math.min(1, Math.max(0, ((p.u - s!.u) * du + (p.v - s!.v) * dv) / (du * du + dv * dv || 1)))
    return Math.hypot(p.u - s!.u - t * du, p.v - s!.v - t * dv)
  }))
}

/** Things so close together that nobody passes between them. */
const HEAPS = (() => {
  const heaps: (typeof THINGS)[] = []
  for (const o of THINGS) {
    const near = heaps.filter((h) => h.some((q) => dist(o, q) < o.r + q.r + 2 * ROOM))
    for (const h of near) heaps.splice(heaps.indexOf(h), 1)
    heaps.push([o, ...near.flat()])
  }
  return heaps
})()
/** The line `way`, bent aside round whatever stands on it: to the side with stone under it where it need bend least. It is
 * as far aside as it goes by the time the end of a long body comes there, and stays so until the other end is past. */
function bent(way: V2[]): V2[] {
  const across = way.map((_, i) => {
    const a = way[Math.max(0, i - 1)]!, b = way[Math.min(way.length - 1, i + 1)]!, d = dist(a, b) || 1
    return { x: -(b.z - a.z) / d, z: (b.x - a.x) / d }
  })
  const off = way.map(() => 0), aside = (i: number, by: number) => ({ x: way[i]!.x + across[i]!.x * by, z: way[i]!.z + across[i]!.z * by })
  for (const heap of HEAPS) {
    if (!way.some((p) => heap.some((o) => dist(o, p) < o.r + ROOM))) continue
    const round = [1, -1].map((side) => way.map((p, i) => {
      const n = across[i]!
      return side * Math.max(0, ...heap.map((o) => {
        const c = (o.x - p.x) * n.x + (o.z - p.z) * n.z, a = (o.x - p.x) * n.z - (o.z - p.z) * n.x, w = (o.r + BERTH) ** 2 - a * a
        return w > 0 && Math.abs(c) < o.r + 4 ? side * c + Math.sqrt(w) : 0 // what is further off is beside another stretch of it
      }))
    }))
    const cost = round.map((by) => Math.max(...by.map((s, i) => { const q = aside(i, s); return Math.abs(s) + (s && !onQuay(q.x, q.z) ? 100 : 0) })))
    const by = round[cost[0]! <= cost[1]! ? 0 : 1]!
    off.forEach((_, i) => by.forEach((s, k) => {
      const left = Math.abs(s) - BEND * Math.max(0, Math.abs(i - k) * GRAIN - BODY.half)
      if (left > Math.abs(off[i]!)) off[i] = Math.sign(s) * left
    }))
  }
  return way.map((_, i) => {
    const q = aside(i, off[i]!), { u, v } = place(q.x, q.z)
    const beside = [u - REACH, u, u + REACH] // a corner is given room before it is reached
    return onBay(u, Math.min(Math.max(v, ...beside.map((u) => wall(u) + 1.5)), ...beside.map((u) => edge(u) - 1.8)))
  })
}

/** Two ways that run side by side meet only at their ends: here one steps across to the other, not to the end and back. */
function straight(way: V2[]): V2[] {
  const out = way.slice(0, 1)
  for (let i = 0; i < way.length - 1; out.push(way[i]!)) i = Math.max(i + 1, way.findLastIndex((p) => dist(p, way[i]!) < 1.5 * GRAIN))
  return out
}

/** From one place to another by the worn ways: the points to pass. None, where no way leads there. */
export function route(from: V2, to: V2): V2[] {
  const a = closest(WAYS, place(from.x, from.z))[0], b = closest(WAYS, place(to.x, to.z))[0]
  if (a < 0) return []
  const far = new Map([[a, 0]]), back = new Map<number, number>(), queue = [a]
  for (let i = 0; i < queue.length; i++) {
    const s = queue[i]!
    for (const n of WAYS[s]!.next) {
      const d = far.get(s)! + Math.hypot(WAYS[s]!.u - WAYS[n]!.u, WAYS[s]!.v - WAYS[n]!.v)
      if (d >= (far.get(n) ?? Infinity) - 1e-9) continue
      far.set(n, d)
      back.set(n, s)
      queue.push(n)
    }
  }
  if (!far.has(b)) return []
  const path = [b]
  while (path[0] !== a) path.unshift(back.get(path[0]!)!)
  const way = path.map((i) => onBay(WAYS[i]!.u, WAYS[i]!.v)).filter((p, i, all) => !i || dist(p, all[i - 1]!) > GRAIN / 4)
  return straight(bent(straight(way)))
}
/** The place on the way along the bay at u, or as near as one can stand to it; how far out that is. */
const wayAt = (u: number) => {
  const s = WAYS[closest(WAYS, { u, v: 12 })[0]]
  return s && Math.abs(s.u - u) < GRAIN ? s.v : 11.5
}
const beside = (u: number) => bent([u - GRAIN, u, u + GRAIN].map((u) => onBay(u, wayAt(u))))[1]!

/** The room the largest of them needs round its middle to turn in with its whole length. */
const TURN = 2.6
const free = (p: V2, room: number) => onQuay(p.x, p.z) && THINGS.every((o) => dist(o, p) > o.r + room)
/** The place nearest to u along the quay where one can stand and turn, `out(u)` metres out; or, where there is none, only stand. */
function stand(u: number, out: (u: number) => V2): V2 {
  for (const room of [TURN, ROOM]) for (let aside = 0; aside < 6; aside += 0.5) for (const side of [1, -1]) {
    const q = out(u + side * aside)
    if (free(q, room)) return q
  }
  return out(u)
}

/** The place nearest to p where one can stand and turn, at most 14 m off; or, where there is none, only stand. */
function spot(p: V2): V2 {
  for (const room of [TURN, ROOM]) for (let off = 0; off <= 14; off += 0.5) for (let k = 0, n = Math.max(1, Math.ceil(off * 4)); k < n; k++) {
    const q = { x: p.x + off * Math.cos((2 * Math.PI * k) / n), z: p.z + off * Math.sin((2 * Math.PI * k) / n) }
    if (free(q, room)) return q
  }
  return p
}
/** The one of `wishes` that comes first and is all of `fine`; where none is, all but the last of it, and so on. */
const first = <T>(wishes: T[], ...fine: ((w: T) => boolean)[]): T => wishes.find((w) => fine.every((f) => f(w))) ?? first(wishes, ...fine.slice(0, -1))
/** 0, then further and further to either side. */
const SIDES = Array.from({ length: 33 }, (_, i) => (i % 2 ? 1 : -1) * Math.ceil(i / 2))
/** May a body walk this line, from point to point. */
const clear = (way: V2[]) => way.every((p, i) => {
  const from = way[i - 1] ?? p, n = Math.ceil(dist(from, p)) || 1
  return Array.from({ length: n }, (_, k) => ({ x: p.x + ((from.x - p.x) * k) / n, z: p.z + ((from.z - p.z) * k) / n })).every((q) => free(q, ROOM - 0.1))
})

type Day = (at: (du: number, v?: number) => V2, u: number) => Omit<BeingPlan, 'id'>[]
const wait = (seconds: number): Task => ({ kind: 'wait', seconds })
/** Walks there in the worn ways, or straight where nothing stands between. */
const tread = (from: V2, to: V2): Task => ({ kind: 'walk', to, by: route(from, to) })
const walk = (from: V2, to: V2): Task => (clear([from, to]) ? { kind: 'walk', to } : tread(from, to))
/** Metres from the middle of a gap to the door in the rib at either end, and how far out one stands before it. */
const DOOR = 30.6, STEP = 11

/** Alone: leaning up toward the ring over it, for as long as anyone looks. */
const watcher: Day = (at, u) => [{
  start: at(0, 13), heading: along(u, 2.4), stays: true,
  day: [{ kind: 'wait', seconds: 9999, look: { x: at(0, 0).x, y: 900, z: at(0, 0).z + 700 } }],
}]
/** Alone, going slowly from one door to the next and back. */
const pacer: Day = (at, u) => {
  const west = at(-DOOR, STEP), east = at(DOOR, STEP)
  return [{ start: at(-8), heading: along(u), day: [tread(at(-8), east), wait(20), tread(east, west), wait(26), tread(west, at(-8))] }]
}
/** Two that go apart, each to its own work, and come back and greet. */
const friends = (from = 0, near = 0): Day => (at, u) => {
  const on = (du: number, v: number) => onBay(u + du / (1 - v / BAY.radius), v)
  const pair = (shift: number) => [1, -1].map((s) => {
    const v = wayAt(u + shift), work = at(shift - s * (ARCH + 9)), meet = on(shift - s * ARCH, v), before = on(shift - s * (ARCH + 1.6), v)
    return { s, work, meet, before, by: route(work, before), back: tread(meet, work) }
  })
  // Where both, each with its low end behind it, have room on all sides to turn in, and a clear way there from their work.
  const shift = first(SIDES.map((by) => near + by), 
    (by) => pair(by).every((p) => free(p.meet, TURN) && free(p.before, TURN)), (by) => pair(by).every((p) => free(p.work, TURN)), (by) => pair(by).every((p) => clear([p.work, ...p.by, p.before])))
  return pair(shift).map(({ s, work, meet, by, back }) => {
    const heading = s > 0 ? along(u + shift) : along(u + shift) + Math.PI
    return { start: work, heading, day: [wait(4 + from), { kind: 'meet', at: meet, heading, seconds: 32, with: s, by }, back, { kind: 'face', heading: along(u, s * 1.2) }, wait(20)] }
  })
}
/** A large one and a small one that keeps behind it. */
const elder: Day = (at, u) => {
  const west = at(-12), east = at(13)
  return [
    { start: west, heading: along(u), size: 1.1, day: [wait(9), tread(west, east), wait(17), tread(east, west), wait(8)] },
    { start: at(-17.5), heading: along(u), size: 0.62, lamp: 0, day: [{ kind: 'follow', id: -1, gap: 5.4, seconds: 9999 }] },
  ]
}
/** One at work near the edge, bent over what it does. */
const worker = (du: number): Day => (at, u) => {
  const [here, there] = [du, du + 4].map((du) => stand(du, (du) => at(du, 13.4))) as [V2, V2]
  return [{ start: here, heading: along(u, -1.1), day: [wait(40), walk(here, there), { kind: 'face', heading: along(u, -0.6) }, wait(30), walk(there, here)] }]
}

/** The keeper: the oldest of them, apart at the last rib, turned along the quay toward all the others. It has seen
 * strangers before: its lamp goes low with the rest, but it does not turn away. */
const keeper: Day = (at, u) => [{ start: at(25, 11.5), heading: along(u + 25, 0.12) + Math.PI, size: 1.14, stays: true, day: [wait(9999)] }]

/** The five on the landing: two that greet, and then go off along the worn ways, one inland among the seats, one along the edge; one walking
 * its round, by the moorings to the casks under the wall and on past the seats, with a small one behind it; one at the edge with a line
 * down into the water. */
const landing: Day = (at, u) => {
  // Where the two that greet have room to turn in, each with its low end behind it.
  const ends = (mid: number, v: number) => [-ARCH, ARCH, -ARCH - 1.6, ARCH + 1.6].map((du) => onBay(u + (mid + du) / (1 - v / BAY.radius), v))
  const [mid, v] = first(SIDES.flatMap((dv) => SIDES.map((du) => [15 + du, 46 + dv] as const)).sort((a, b) => Math.hypot(a[0] - 15, a[1] - 46) - Math.hypot(b[0] - 15, b[1] - 46)), (m) => ends(...m).every((p) => free(p, TURN)))
  const h = along(u + mid), [left, right, west, east] = ends(mid, v) as [V2, V2, V2, V2], [inland, edgeward, by, past] = [at(41, 31.6), at(35, 44.4), at(25, 43), at(29, 43.6)]
  const [out, over, moor, casks] = [at(26, 52), at(3, 52), at(-1.5, 49.4), at(14)]
  return [
    { start: west, heading: h, day: [{ kind: 'meet', at: left, heading: h, seconds: 40, with: 1, by: route(inland, left) }, tread(left, inland), wait(14)] },
    { start: east, heading: h + Math.PI, day: [{ kind: 'meet', at: right, heading: h + Math.PI, seconds: 40, with: -1, by: route(edgeward, by) }, tread(by, edgeward), wait(14)] },
    { start: out, heading: h + Math.PI, day: [walk(out, over), walk(over, moor), wait(14), tread(moor, casks), wait(16), tread(casks, past), walk(past, out), wait(12)] },
    { start: at(31.4, 52), heading: h + Math.PI, size: 0.62, lamp: 0, day: [{ kind: 'follow', id: -1, gap: 5.4, seconds: 9999 }] },
    { start: at(9, 57.6), heading: along(u, 0.35 - Math.PI / 2), size: 1.06, day: [wait(9999)] },
  ]
}

const GROUPS: Day[][] = [
  [friends(6)], [elder, worker(-24)], [watcher], [friends(14)], [friends(2), worker(23)], [pacer], [elder],
  [friends(8), worker(-19)],
  [watcher], [friends(10, 5)], [elder, worker(20)], [friends(18, 4)], [],
  [landing],
  [keeper],
]

/** All thirty-one. Within a group a plan names its neighbour by how far on it is in the list: made into its id here. */
const [PLANS, FIRST] = (() => {
  const plans: BeingPlan[] = [], firsts: number[] = []
  GROUPS.forEach((days, k) => {
    firsts.push(plans.length)
    const u = gapAt(k), at = (du: number, v?: number) => (v === undefined ? stand(u + du, beside) : spot(onBay(u + du / (1 - v / BAY.radius), v)))
    for (const p of days.flatMap((d) => d(at, u))) {
      const id = plans.length
      const day = p.day.map((t): Task => (t.kind === 'meet' ? { ...t, with: id + t.with } : t.kind === 'follow' ? { ...t, id: id + t.id } : t))
      plans.push({ ...p, id, day })
    }
  })
  return [plans, firsts] as const
})()
export const bayPlans = (): BeingPlan[] => PLANS

/** The keeper's id: the last of them. */
export const KEEPER = PLANS.length - 1

/** Who carries what, by id: a coil of rope on the back, a row of hung tools, a line let down off the landing. */
export const CARRIED = (() => {
  const first = FIRST[STAGE]!, { u } = place(PLANS[first + 4]!.start.x, PLANS[first + 4]!.start.z)
  return { coils: [first + 2, 3, 20], tools: [first + 1, 4, 22], line: { id: first + 4, over: onBay(u + 1, edge(u) + 1), y: quay.height + 0.05 } }
})()
