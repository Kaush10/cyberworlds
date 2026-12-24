// The descendants at the foot of the Glass Meridian: what each one does, where it stands, where its feet are, how it
// leans and how bright its lamp is. Pure: time, the Voyager and the story go in; the picture reads the result and
// decides nothing.
//
// Axes as in the game: x east, y up, z south, metres. A heading h faces (cos h, sin h) in x and z, so east is 0.
//
// The body: one hard seed, a lamp near the end it leads with, propped on three stilts that slide in and out of it.
// Two stand either side of its middle; the third stands under whichever end is low. The lean is the mood: the lamp end
// low from day to day, high when it attends to something, level only when it has sunk down. To bring its lamp end up it
// tips over its two middle stilts, and the third lifts, passes between them and comes down under the other end.
//
// It walks as you walk a tall ladder: one stilt in the air at a time, the weight rocked onto the other two. A stilt on
// the ground never moves. Bodies never pass through each other: one that would close on another stops, and after a
// while steps round it.

import { PASS, type Poise, settle, still } from './poise'

export interface V2 { x: number; z: number }
export interface V3 { x: number; y: number; z: number }

export type Act = 'walk' | 'turn' | 'stand' | 'lie' | 'lying' | 'rise'
export type Gait = 'stand' | 'walk' | 'turn'
/** free: its own day. noticed: has seen the Voyager, comes up tall and attends to it. away: has turned its back to it
 * and sunk low. watching: while the glass falls, and after, when it follows the Voyager until it leaves the foot. */
export type Mood = 'free' | 'noticed' | 'away' | 'watching'

/** One step of a being's own day, repeated forever. */
export type Task =
  /** To a place; by way of these points, if given, each passed without a stop. */
  | { kind: 'walk'; to: V2; by?: readonly V2[] }
  | { kind: 'wait'; seconds: number; look?: V3 }
  | { kind: 'face'; heading: number }
  | { kind: 'lie'; seconds: number; look?: V3 } // must stand at its seat, facing along it
  /** Come up tall short of `at`, step in to it facing `heading`; once `with` has come to its own place, lean together
   * until the tips touch, for `seconds`, both lamps breathing as one. Places are ARCH either side of where they meet. */
  | { kind: 'meet'; at: V2; heading: number; seconds: number; with: number; by?: readonly V2[] }
  /** In its footsteps, keep `gap` metres behind being `id` for `seconds`. */
  | { kind: 'follow'; id: number; gap: number; seconds: number }

export interface BeingPlan {
  id: number
  start: V2
  heading: number
  day: Task[]
  seat?: V2
  /** the way its seat faces; it lies along it */
  seatHeading?: number
  /** length over the standard 4.2 m */
  size?: number
  /** how bright its lamp burns at full; 0 for a dark one */
  lamp?: number
  /** keeps to its own day when the Voyager comes: its lamp goes low with the rest, but it does not turn */
  stays?: boolean
}

export interface BeingState {
  id: number
  x: number
  z: number
  heading: number
  size: number
  lamp: number
  speed: number
  /** how fast it turns now, radians a second */
  rate: number
  /** metres of gait: walking adds distance, turning adds the arc swept by the hips */
  odo: number
  act: Act
  since: number
  mood: Mood
  moodSince: number
  /** when this one was last brought on */
  stepped: number
  /** the call it heard last, by when that began; when it reached this one, and until when it has gone on hearing it */
  call: number
  heardAt: number
  heardTo: number
  /** whether it turned away because the Voyager came tearing in, and for how long that has been quiet since */
  startled: boolean
  calm: number
  task: number
  taskSince: number
  /** which point of its way it is going to, while its task is to walk */
  via: number
  /** where the one it follows has walked, and it has not yet */
  trail: V2[]
  /** 0 standing, 1 down in the seat */
  lie: number
  /** where each foot stands (y = 0) or is in the air; lift 0 on the ground, 0..1 through a swing. Foot 0 is the one
   * under the low end, 1 and 2 stand left and right of the middle */
  feet: V2[]
  lift: number[]
  /** where the swinging foot left from */
  from: V2[]
  look: V3
  /** the side it is turning to while act is turn: +1 or -1 */
  turnSign: number
  /** how often, in this turn, it has waited for something in its way and tried the other way round */
  spun: number
  /** the way its feet are set; and the gait distance at which it has finished setting them */
  gait: Gait
  prepEnd: number
  /** the lean, radians: how far the lamp end is raised above level; how fast it changes; and the lean it is going to */
  tilt: number
  tiltV: number
  want: number
  /** the height of its lowest point above the ground, for a body of size 1; and the one it is going to */
  base: number
  wantBase: number
  /** how far ahead of the middle foot 0 stands (behind: negative), for a body of size 1; where it is going, and how
   * far through that one step it is, 0..1 */
  prop: number
  propTo: number
  /** below 0 while the load is still passing off it */
  propT: number
  /** how its weight rides on its legs */
  poise: Poise
  /** seconds it has been passing its load over before it moves its feet, and before it lets itself up or down */
  brace: number
  pass: number
  /** whether it makes up in setting its feet for the time it took to pass its load */
  hurry: boolean
  /** the lean it has let itself go to, and whether it is still on its way there */
  goal: number
  going: boolean
  /** when it saw the ring begin to rise, or -1 */
  riseAt: number
  /** its lamp, 0..1 of its full brightness */
  glow: number
  /** whether, turned away, it is the one that keeps its lamp faintly lit, for itself and those close by it */
  ember: boolean
  /** when it came to rest at its meeting place, or -1 */
  metAt: number
  /** since when it has been held up by another body, or -1; and the point it is stepping round by */
  blockedSince: number
  detour: V2 | null
}

export type StoryAct = 'quiet' | 'fell' | 'restart'
export interface PeopleInput {
  time: number
  voyager: V3 | null
  /** how fast the Voyager goes, metres a second; slowly, if not given */
  speed?: number
  /** its last call: from where, when it began, and whether it still lasts */
  call?: { at: V3; since: number; held: boolean } | null
  /** a place they all lean toward with their lamps up, to show it to whoever looks */
  toward?: V3 | null
  /** Where they are seen from. Those near one of these are brought on every 60th of a second, the rest five times less
   * often; if it is not given, all of them in every step. */
  eyes?: readonly V3[]
  /** the falling glass, while it falls */
  glass: V3 | null
  act: StoryAct
  /** the end of the world: how far the ring has risen, 0 to 1 */
  rise?: number
  /** may a body stand with its middle here? Anywhere, if not given */
  ground?: (x: number, z: number) => boolean
  /** lamp posts, seats and the like, that they walk round: a place and how thick, a hand's breadth when left out */
  posts?: readonly (V2 & { r?: number })[]
}

export interface PeopleState { time: number; beings: BeingState[] }

// ---------------------------------------------------------------- the body's numbers

const deg = Math.PI / 180

export const BODY = {
  /** half its length, half its width, half its depth, for a body of size 1 */
  half: 2.1,
  wide: 0.62,
  deep: 0.36,
  /** where along the body the stilt under the low end meets it, over its half length */
  hip: 0.72,
  /** how far to each side of the middle the other two feet stand */
  stance: 0.92,
  /** the least distance foot 0 keeps from the line of the other two, however steeply the body leans */
  prop: 0.6,
  /** the middle of the body hangs back from the raised end by this much, over the triangle of its feet */
  hang: 0.17,
  stride: 1.4,
  swing: 0.28,
  /** left, right, then the one under the low end */
  order: [1 / 3, 0, 2 / 3],
  speed: 0.55,
  accel: 0.35,
  /** metres of gait a second while it sets its feet in place without moving the body */
  shuffle: 0.62,
  /** upright it stands on so little ground that it steps about this much faster */
  nimble: 1.5,
  /** the body hangs back as a stilt lands and goes over the next two in the middle of a swing */
  surge: 0.35,
  /** radians a second */
  turnRate: 0.42,
  turnRadius: 1.2,
  lieSeconds: 9,
  riseSeconds: 8,
  /** seconds foot 0 takes to go from under one end to under the other */
  over: 2.2,
  /** the clear space one keeps from another body */
  space: 0.25,
}

/** How full the body is at u, -1 to 1 along it: the share it has there of its width and depth. Below the middle it is 0.8 as deep. */
export const full = (u: number) => Math.max(1 - Math.abs(u) ** 2.3, 0) ** 0.62 * (1 - 0.12 * u)

/** The leans, radians, and how high the lowest point is held in each. */
export const LEAN = {
  rest: { tilt: -40 * deg, base: 0.45 },
  walk: { tilt: -34 * deg, base: 0.6 },
  /** stepping about with the lamp end up */
  tall: { tilt: 74 * deg, base: 0.65 },
  greet: { tilt: 58 * deg, base: 0.65 },
  attend: { tilt: 80 * deg, base: 0.6 },
  /** turned away: all the way down, its low end and its keel on the stone. While it still comes round it only bows: level on spread legs it would be a beetle */
  sunk: { tilt: 5 * deg, base: 0 },
  bowed: { tilt: 56 * deg, base: 0.5 },
  seat: { tilt: 24 * deg, base: 0.3 },
}
type Lean = { tilt: number; base: number }
/** above this a body takes up so little ground that it can turn and step beside another */
const UPRIGHT = 50 * deg
/** how fast a lean settles, 1/s: critically damped, nine tenths of the way in 3.9 s, for a body of size 1 */
const SETTLE = 1.0
/** how far the drawn middle of the body stands ahead of its place */
export const hang = (tilt: number) => -BODY.hang * Math.sin(tilt)
/** Two that greet stand this far either side of the point where their tips touch, times their size. */
export const ARCH = BODY.half * Math.cos(LEAN.greet.tilt) + hang(LEAN.greet.tilt)

const SLOT = BODY.stride / 3
const LEAD = (1 - BODY.swing) * BODY.stride * 0.5
/** they notice the Voyager when it comes this close to any one of them, all at once */
export const NOTICE = 32
export const LEAVE = 90
/** how long they attend to the Voyager, from the moment they notice it, before every lamp goes low and they turn away */
export const NOTICE_HOLD = 9
/** the whole foot is behind it once the Voyager is this far from a being that is watching */
export const GONE = 250
/** faster than this it is not a visitor: they do not stand up for it but turn away at once. Slower than the other for a
 * few seconds, close by, and it is one after all */
export const FAST = 24
const QUIET = 5, QUIETS = 2.5
/** how far a call reaches them, metres, and how fast it travels */
export const CALL = 80
const SOUND = 340
/** a lamp answers a call by going low and coming up once, or for as long as the call lasts, each time over so many seconds */
export const ANSWER = 2.4
/** nearer than this to where they are seen from they are brought on often; the seconds between, near and far */
export const NEAR = 150
const OFTEN = 1 / 60, SELDOM = 1 / 12
/** a held-up being waits this long before it steps round; far longer if another close by is already finding its way, so
 * that one goes and the other lets it */
const patience = (b: BeingState) => (crowd.some((o) => o.id < b.id && (o.blockedSince >= 0 || o.detour) && dist2(o, b) < 7) ? 20 : 2.5)
/** one breath of two lamps held together, seconds */
export const MEET_BREATH = 7
/** they come up one after another: the last this many seconds after the first */
export const SPREAD = 2.2
/** Of those turned away that stand closer than this only one keeps an ember, and the others stay up so much longer: two
 * low lights level with each other, going down as one, would be a pair of eyes. */
export const CLOSE = 10
export const AFTER = 2.5
/** Turned away they stay so at least this long, seconds, however soon the Voyager is gone: to go down takes them half of it. */
const DOWN = 36

// ---------------------------------------------------------------- helpers

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
const frac = (v: number) => v - Math.floor(v)
/** Each one's own time: a fixed fraction of the spread. */
const own = (id: number) => frac(id * 0.618034 + 0.13)
const dist2 = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.z - b.z)

/** How far off the Voyager is, however high over them. */
const off = (b: V2, v: V3) => Math.hypot(b.x - v.x, v.y - 3, b.z - v.z)

/** A point in the body's frame (x forward, z right) to the world, for a body at (x, z) with heading h. */
export function toWorld(x: number, z: number, h: number, p: V2): V2 {
  const c = Math.cos(h), s = Math.sin(h)
  return { x: x + p.x * c - p.z * s, z: z + p.x * s + p.z * c }
}

/** Where foot k stands under a body at rest at (x, z, h), with foot 0 `prop` ahead of the middle. */
export function home(k: number, x: number, z: number, h: number, prop: number, size = 1): V2 {
  return toWorld(x, z, h, k === 0 ? { x: prop * size, z: 0 } : { x: 0, z: (k === 1 ? -1 : 1) * BODY.stance * size })
}
/** Where foot 0 belongs for a lean: under the low end. */
const propFor = (tilt: number) => (tilt < 0 ? 1 : -1) * Math.max(BODY.prop, BODY.hip * BODY.half * Math.cos(tilt))

/** Attending along its length, a little down. */
function ahead(b: BeingState, far = 6, down = 0.5): V3 {
  const p = toWorld(b.x, b.z, b.heading, { x: far, z: 0 })
  return { x: p.x, y: down, z: p.z }
}

/** The shortest distance between segments a0-a1 and b0-b1. */
function segments(a0: V2, a1: V2, b0: V2, b1: V2): number {
  const d1 = { x: a1.x - a0.x, z: a1.z - a0.z }, d2 = { x: b1.x - b0.x, z: b1.z - b0.z }
  const r = { x: a0.x - b0.x, z: a0.z - b0.z }
  const a = d1.x * d1.x + d1.z * d1.z, e = d2.x * d2.x + d2.z * d2.z, f = d2.x * r.x + d2.z * r.z
  const c = d1.x * r.x + d1.z * r.z, b = d1.x * d2.x + d1.z * d2.z
  const den = a * e - b * b
  let s = den > 1e-9 ? clamp((b * f - c * e) / den, 0, 1) : 0
  let t = (b * s + f) / e
  if (t < 0) { t = 0; s = clamp(-c / a, 0, 1) } else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1) }
  return Math.hypot(a0.x + d1.x * s - b0.x - d2.x * t, a0.z + d1.z * s - b0.z - d2.z * t)
}

interface Pose { x: number; z: number; heading: number; size: number; tilt: number }
/** How far apart two bodies are on the ground, seen from above, as capsules as long as their leans make them; negative
 * where they overlap. */
export function gap(a: Pose, b: Pose): number {
  const ends = (p: Pose): [V2, V2] => {
    const s = Math.max(0, BODY.half * Math.cos(p.tilt) - BODY.wide) * p.size, m = hang(p.tilt) * p.size
    return [toWorld(p.x, p.z, p.heading, { x: m - s, z: 0 }), toWorld(p.x, p.z, p.heading, { x: m + s + 1e-6, z: 0 })]
  }
  return segments(...ends(a), ...ends(b)) - BODY.wide * (a.size + b.size)
}

// Everyone as this step has them so far: those already stepped are where they now are. Set by stepPeople for the
// length of one step and read only through `others` and `clear`.
let crowd: BeingState[] = []
let ground: NonNullable<PeopleInput['ground']> = () => true
let postsFrom: PeopleInput['posts']
/** What stands about, by squares of ground: in each, all that a body with its middle there could touch. */
let posts = new Map<number, Pose[]>()
const SQUARE = 8, BESIDE = 5
const square = (x: number, z: number) => Math.floor(x / SQUARE) * 65536 + Math.floor(z / SQUARE)
const standing = (x: number, z: number) => posts.get(square(x, z)) ?? []
const other = (id: number) => crowd.find((o) => o.id === id)

/** Too far apart for even two whole lengths to come near each other. */
const apart = (a: V2, b: V2) => Math.abs(a.x - b.x) > 6 || Math.abs(a.z - b.z) > 6
const upright = (b: BeingState) => b.tilt > UPRIGHT && b.want > UPRIGHT
/** The ground a body may need: what it covers now if it is up and staying up, and its whole length otherwise, so that it
 * can always swing through level. */
const claim = (b: BeingState): Pose => ({ x: b.x, z: b.z, heading: b.heading, size: b.size, tilt: upright(b) ? Math.min(b.tilt, b.want) : 0 })

/** May b move to (x, z, h)? Not if it would close on another body to within the space kept (less when turning on the
 * spot, so that a crowd can always untangle). Moving away from one already too close is always allowed. */
function clear(b: BeingState, x: number, z: number, h: number, space = BODY.space): boolean {
  if (!ground(x, z) && ground(b.x, b.z)) return false
  const now = claim(b), to = { ...now, x, z, heading: h }
  for (const o of crowd) {
    if (o.id === b.id || apart(o, to)) continue
    const c = claim(o), d = gap(to, c)
    if (d < space && d < gap(now, c) - 1e-9) return false
  }
  return !grazes(b, x, z, h)
}

/** Would b, going to (x, z, h), come up against one of the things that stand there for good? */
function grazes(b: BeingState, x: number, z: number, h: number): boolean {
  const now = claim(b), to = { ...now, x, z, heading: h }
  return standing(x, z).some((o) => {
    if (Math.abs(o.x - x) > BESIDE || Math.abs(o.z - z) > BESIDE) return false
    const d = gap(to, o)
    return d < 0.1 && d < gap(now, o) - 1e-9
  })
}

/** Is there one too close for b to come down from upright, where it needs its whole length? */
const hemmed = (b: BeingState) => upright(b) && crowd.some((o) => o.id !== b.id && !apart(o, b) && gap({ ...claim(b), tilt: 0 }, claim(o)) < 0.05)

/** Sets the lean b is going to. From upright it comes down only where there is room. */
function hold(b: BeingState, lean: Lean) {
  if (lean.tilt < UPRIGHT && hemmed(b)) lean = LEAN.tall
  b.want = lean.tilt
  b.wantBase = lean.base
}

/** Is foot 0 under the end that will be low, so that the body may step about? */
const poised = (b: BeingState) => b.propT >= 1 && Math.sign(propFor(b.want)) === Math.sign(b.prop)

/** At rest: foot 0 steps to where the lean needs it. Always: the lean goes to what is wanted and settles, slowly. */
function lean(b: BeingState, dt: number) {
  if (b.gait === 'stand' && b.odo >= b.prepEnd && b.lie === 0 && tucked(b.base) === 0) {
    if (b.propT >= 1 && Math.abs(propFor(b.want) - b.prop) > 0.25) {
      b.propTo = propFor(b.want)
      b.propT = -0.25
      b.from[0] = { ...b.feet[0]! }
    }
    if (b.propT < 1) {
      const swap = Math.sign(b.propTo) !== Math.sign(b.prop)
      b.propT = Math.min(1, b.propT + (1.25 * dt) / (swap ? BODY.over : BODY.over * 0.65)) // the pass is part of the step
      const to = home(0, b.x, b.z, b.heading, b.propTo, b.size), e = smooth(0, 1, b.propT)
      b.feet[0] = { x: b.from[0]!.x + (to.x - b.from[0]!.x) * e, z: b.from[0]!.z + (to.z - b.from[0]!.z) * e }
      b.lift[0] = Math.max(0, b.propT)
      if (b.propT >= 1) {
        b.prop = b.propTo
        b.lift[0] = 0
        b.feet[0] = to
      }
    }
  }
  // Until foot 0 has let go it cannot tip over to its other end.
  let to = b.want, base = b.wantBase
  if (b.propT >= 1 && b.lie === 0) to = b.prop < 0 && b.want < 0 ? LEAN.tall.tilt : b.prop > 0 && b.want > 0 ? LEAN.rest.tilt : b.want
  // All the way down goes by way of its low end: that comes to rest on the stone while the body still stands steep, and
  // the rest of it follows, about that end. Up again it goes the same way back.
  if (b.lie === 0 && base <= 0 && tucked(b.base) < 1) to = LEAN.bowed.tilt
  if (b.lie === 0 && base > 0 && tucked(b.base) > 0 && b.tilt < LEAN.bowed.tilt - 0.12) {
    base = 0
    to = LEAN.tall.tilt
  }
  // Before it lets itself far up or down it passes its load over.
  if (b.lie === 0 && Math.abs(to - b.goal) > 0.3 && (b.pass += dt) < PASS) to = b.goal
  else {
    if (Math.abs(to - b.goal) > 0.3) b.going = true
    b.goal = to
    b.pass = 0
  }
  const w = SETTLE / Math.sqrt(b.size)
  b.tiltV += (w * w * (to - b.tilt) - 2 * w * b.tiltV) * dt
  b.tilt += b.tiltV * dt
  b.base += (base - b.base) * (1 - Math.exp(-dt / 1.2))
}

// ---------------------------------------------------------------- start

/** All of them at rest at the start of their days, leaning as given. */
export function initPeople(plans: readonly BeingPlan[], at: Lean = LEAN.rest): PeopleState {
  return {
    time: 0,
    beings: plans.map((p) => {
      const b: BeingState = {
        id: p.id, x: p.start.x, z: p.start.z, heading: p.heading, size: p.size ?? 1, lamp: p.lamp ?? 1, speed: 0, rate: 0, odo: 0,
        act: 'stand', since: 0, mood: 'free', moodSince: 0, stepped: 0, call: -1, heardAt: -1e9, heardTo: -1e9, startled: false, calm: 0, task: 0, taskSince: 0, via: join(p.start, p.day[0]), trail: [], lie: 0,
        feet: [], lift: [0, 0, 0], from: [], look: { x: 0, y: 0, z: 0 }, turnSign: 1, spun: 0,
        gait: 'stand', prepEnd: 0, glow: 1, ember: false,
        tilt: at.tilt, tiltV: 0, want: at.tilt, base: at.base, wantBase: at.base,
        prop: propFor(at.tilt), propTo: propFor(at.tilt), propT: 1,
        poise: still(), brace: 0, hurry: false, pass: 0, goal: at.tilt, going: false, riseAt: -1, metAt: -1, blockedSince: -1, detour: null,
      }
      b.feet = b.lift.map((_, k) => home(k, b.x, b.z, b.heading, b.prop, b.size))
      b.from = b.feet.map((f) => ({ ...f }))
      b.look = ahead(b)
      return b
    }),
  }
}

// ---------------------------------------------------------------- gait
//
// The gait is locked to `odo`: foot k is in the air while frac(odo / stride + order[k]) < swing. Walking and
// turning run odo on and move the body with it. Changing between standing, walking and turning first runs odo on
// through one whole stride with the body still: every foot is lifted once and set down where the new way of moving
// needs it. That is the settling before a walk, and the shuffle after a turn. Gait is measured in metres for a body of
// size 1: a small one takes shorter strides, and more of them.

/** Runs the gait on by `metres` while `move` moves the body. A foot whose swing ends here lands where predicted. */
function advance(b: BeingState, metres: number, move: () => void) {
  const before = b.odo
  b.odo += metres
  move()
  for (let k = 0; k < 3; k++) {
    const p0 = frac(before / BODY.stride + BODY.order[k]!)
    const p1 = frac(b.odo / BODY.stride + BODY.order[k]!)
    const wrapped = Math.floor(before / BODY.stride + BODY.order[k]!) !== Math.floor(b.odo / BODY.stride + BODY.order[k]!)
    if (p1 > 1e-6 && p1 < BODY.swing - 1e-6) {
      if (b.lift[k] === 0 || wrapped) {
        b.from[k] = { ...b.feet[k]! } // lifts off now
        if (k === 0 && b.gait === 'stand') b.prop = b.propTo = propFor(b.want) // and will land where its lean needs it
      }
      const want = predict(b, k, p1)
      const t = p1 / BODY.swing
      b.lift[k] = Math.max(1e-6, t)
      const e = t * t * (3 - 2 * t)
      b.feet[k] = { x: b.from[k]!.x + (want.x - b.from[k]!.x) * e, z: b.from[k]!.z + (want.z - b.from[k]!.z) * e }
    } else if (b.lift[k]! > 0 || (p0 > 1e-6 && p0 < BODY.swing - 1e-6 && !wrapped)) {
      b.feet[k] = predict(b, k, p1) // lands
      b.lift[k] = 0
    }
  }
}

/**
 * Where foot k should land, judged now. Standing: under its hip. Walking or turning: as far ahead of its hip as the
 * gait will carry it back before it lifts again, less whatever part of the settling stride is still to run.
 */
function predict(b: BeingState, k: number, p: number): V2 {
  const left = p < BODY.swing - 1e-6 ? (BODY.swing - p) * BODY.stride : 0
  if (b.gait === 'stand') return home(k, b.x, b.z, b.heading, b.prop, b.size)
  const land = b.odo + left
  const offset = LEAD - Math.max(0, b.prepEnd - land)
  const moved = Math.max(0, land - Math.max(b.odo, b.prepEnd))
  const d = moved + offset
  if (b.gait === 'turn') return home(k, b.x, b.z, b.heading + (b.turnSign * d) / BODY.turnRadius, b.prop, b.size)
  return home(k, b.x + Math.cos(b.heading) * d * b.size, b.z + Math.sin(b.heading) * d * b.size, b.heading, b.prop, b.size)
}

/** Goes forward by `step`, turned to heading h. */
function go(b: BeingState, step: number, h = b.heading) {
  advance(b, step / b.size, () => {
    b.heading = h
    b.x += Math.cos(h) * step
    b.z += Math.sin(h) * step
  })
}
const surge = (b: BeingState) => 1 - BODY.surge * Math.cos((b.odo / SLOT - (BODY.swing / 2) * 3 + 0.5) * Math.PI * 2)

/** Setting its feet after it has passed its load, it takes that much less time over the stride. */
const pace = (b: BeingState, v: number) => (b.hurry ? BODY.stride / Math.max(BODY.stride / v - PASS, 0.6) : v)

/** Brings the feet into the way of moving `mode` needs. True once they are there and the body may move. */
function shift(b: BeingState, mode: Gait, dt: number): boolean {
  if (b.gait === 'walk' && mode !== 'walk' && b.speed > 0.03) {
    // It cannot stop dead: it goes on over the stilts it stands on, slowing.
    b.speed = Math.max(0, b.speed - 1.4 * BODY.accel * dt)
    const step = b.speed * dt * surge(b)
    if (clear(b, b.x + Math.cos(b.heading) * step, b.z + Math.sin(b.heading) * step, b.heading)) {
      go(b, step)
      return false
    }
  }
  if (mode !== 'stand' && (!poised(b) || tucked(b.base) > 0)) {
    if (b.gait !== 'stand' || b.odo < b.prepEnd - 1e-9) shift(b, 'stand', dt)
    return false
  }
  if (b.gait !== mode) {
    if (b.gait === 'stand' && (b.brace += dt) < PASS) return false
    b.gait = mode
    b.prepEnd = Math.ceil(b.odo / SLOT - 1e-9) * SLOT + BODY.stride
    b.hurry = b.brace > 0
    b.speed = 0
  }
  if (b.odo >= b.prepEnd - 1e-9) return true
  // Foot 0 going from under one end to under the other takes its time.
  const over = b.gait === 'stand' && b.lift[0]! > 0 && dist2(b.from[0]!, home(0, b.x, b.z, b.heading, b.prop, b.size)) > 1.3 * b.size
  const d = Math.min(b.prepEnd - b.odo, pace(b, BODY.shuffle * (over ? 0.4 : upright(b) ? BODY.nimble : 1)) * dt)
  advance(b, d, () => {})
  if (Math.abs(b.odo - b.prepEnd) < 1e-9) b.odo = b.prepEnd
  return b.odo >= b.prepEnd
}

/** Come to rest standing, every foot under its hip. True once there. */
function rest(b: BeingState, dt: number, t: number): boolean {
  const done = shift(b, 'stand', dt)
  setAct(b, 'stand', t)
  return done
}

/** Turn in place toward heading h. Returns true when facing it at rest. Waits while turning would strike another. */
function turnTo(b: BeingState, h: number, dt: number, t: number): boolean {
  const err = wrap(h - b.heading)
  if (Math.abs(err) < 1e-3) {
    b.heading = wrap(h)
    return rest(b, dt, t)
  }
  if (b.gait !== 'turn') (b.turnSign = Math.sign(err) || 1, b.spun = 0)
  if (!shift(b, 'turn', dt)) {
    setAct(b, 'stand', t)
    return false
  }
  // a target that moved across: turn back the short way (unless it chose the long way round another body)
  if (Math.sign(err) !== b.turnSign && !b.spun && b.blockedSince < 0 && Math.abs(err) < 2.5) b.turnSign = Math.sign(err)
  // The turn eases in over its first second and a half and out over its last twenty degrees.
  const rate = BODY.turnRate * (upright(b) ? BODY.nimble : 1) * (0.25 + 0.75 * smooth(0, 0.35, Math.abs(err))) * (0.3 + 0.7 * smooth(0, 1.5, t - b.since))
  const da = Math.min(Math.abs(err), rate * dt)
  if (!clear(b, b.x, b.z, b.heading + b.turnSign * da, 0.01)) {
    // Hemmed in on that side: if the other way round is open and it has waited, it turns the long way.
    if (b.blockedSince >= 0 && t - b.blockedSince >= patience(b)) {
      b.spun++
      if (clear(b, b.x, b.z, b.heading - b.turnSign * da, 0.01)) b.turnSign = -b.turnSign
      b.blockedSince = -1
    }
    if (b.blockedSince < 0) b.blockedSince = t
    setAct(b, 'stand', t)
    return false
  }
  setAct(b, 'turn', t)
  advance(b, da * BODY.turnRadius, () => (b.heading = wrap(b.heading + b.turnSign * da)))
  return false
}

/** Where it joins the way of a task it now begins: at the nearest point, or not at all if it is nearer still to its end. */
function join(b: V2, task: Task | undefined): number {
  if (task?.kind !== 'walk' && task?.kind !== 'meet') return 0
  const by = task.by ?? [], off = by.map((p) => dist2(b, p)), least = Math.min(...off)
  return least < dist2(b, task.kind === 'walk' ? task.to : task.at) ? off.indexOf(least) : by.length
}

/** The next point of its way that is still ahead of b; past the last of them, `to`. */
function next(b: BeingState, by: readonly V2[] = [], to: V2): V2 {
  for (; b.via < by.length; b.via++) {
    const p = by[b.via]!, q = by[b.via + 1] ?? to
    if (dist2(b, p) >= 1.4 && (b.x - p.x) * (q.x - p.x) + (b.z - p.z) * (q.z - p.z) <= 0) return p
  }
  return to
}

/** Walk to a point: turn first if it is well off to one side, then go, easing to a stop on it unless it goes `on` from
 * there. Slows and stops for another body in the way, and after a while steps round it. */
function walkTo(b: BeingState, to: V2, dt: number, t: number, pace = 1, on = false): boolean {
  if (b.detour && (dist2(b, b.detour) < 0.4 || (!on && dist2(b, to) < 1.5))) b.detour = null
  const goal = b.detour ?? to
  const d = dist2(b, goal)
  if (d < 1e-3) return b.detour ? ((b.detour = null), false) : rest(b, dt, t)
  const want = Math.atan2(goal.z - b.z, goal.x - b.x)
  const err = wrap(want - b.heading)
  // Well off its line while walking: it stops, and turns on the spot.
  if (b.gait === 'walk' && Math.abs(err) > 0.6 && d > 0.3) {
    rest(b, dt, t)
    return false
  }
  if ((b.gait !== 'walk' || (b.detour && b.speed < 0.02)) && Math.abs(err) > 0.05 && d > 0.3) {
    turnTo(b, want, dt, t)
    if (b.spun) leave(b, Math.abs(err))
    held(b, b.act === 'stand' && b.gait === 'turn' && b.odo >= b.prepEnd - 1e-9, t)
    return false
  }
  if (!shift(b, 'walk', dt)) {
    setAct(b, 'stand', t)
    return false
  }
  setAct(b, 'walk', t)
  const top = BODY.speed * pace * Math.sqrt(b.size)
  const stopAt = (b.speed * b.speed) / (2 * BODY.accel) + 0.02
  let target = on || d > stopAt ? top : Math.max(0.03, top * Math.sqrt(d / (stopAt + 0.1)))
  const c = Math.cos(b.heading), s = Math.sin(b.heading)
  const look = Math.min(d, stopAt + 0.4)
  const blocked = !clear(b, b.x + c * look, b.z + s * look, b.heading)
  if (blocked) target = 0
  b.speed += clamp(target - b.speed, -BODY.accel * dt, BODY.accel * dt)
  let step = Math.min(d, b.speed * dt * surge(b))
  // It bears for where it goes; and off whatever its low end would come up against on the way there, in good time.
  const strikes = (h: number) => grazes(b, b.x + Math.cos(h) * Math.min(d, 1.5), b.z + Math.sin(h) * Math.min(d, 1.5), h)
  const off = strikes(b.heading) ? [0.2, -0.2, 0.4, -0.4].find((by) => !strikes(b.heading + by)) : undefined
  const steer = d > 0.3 ? clamp(off ?? err, -0.15 * dt, 0.15 * dt) : 0
  let nh = wrap(b.heading + steer)
  const open = (h: number) => clear(b, b.x + Math.cos(h) * step, b.z + Math.sin(h) * step, h)
  if (step > 0 && !open(nh)) nh = b.heading
  let stuck = blocked && b.speed < 0.02
  if (step > 0 && !open(nh)) {
    step = 0
    b.speed = 0
    stuck = true
  }
  held(b, stuck, t)
  if (step > 0) {
    go(b, step, nh)
    if (d - step < 1e-3) {
      b.x = goal.x
      b.z = goal.z
      b.speed = 0
    }
  }
  b.look = ahead(b)
  return false
}

/** Shut in on both sides, so that it cannot come round to its way: it goes straight on to freer stone as soon as it faces
 * some, not backward unless nothing else is left. */
function leave(b: BeingState, off: number) {
  if (off > 2.2 && b.spun < 4) return
  const on = (x: number) => toWorld(b.x, b.z, b.heading, { x, z: 0 })
  if (![0.5, 1, 1.5, 2, 2.5].every((x) => clear(b, on(x).x, on(x).z, b.heading))) return
  b.detour = on(2.5)
  b.spun = 0
}

/** Keeps count of how long b has been held up; past its patience it picks a way round, right if it can, else left. */
function held(b: BeingState, stuck: boolean, t: number) {
  if (!stuck) {
    b.blockedSince = -1
    return
  }
  if (b.blockedSince < 0) b.blockedSince = t
  if (t - b.blockedSince < patience(b)) return
  b.blockedSince = t
  // On and well to one side if there is stone enough, closer by if not; and where neither goes, some way back.
  const sides = b.detour ? [-1, 1] : [1, -1]
  for (const [on, by] of [[2, 3], [2, 1.9], [-2, 1.9], [-3, 0]] as const) for (const side of sides) {
    const p = toWorld(b.x, b.z, b.heading, { x: on, z: by * side })
    // There must be room there for it as it comes, and as it turns back into its line.
    const comes = [Math.atan2(p.z - b.z, p.x - b.x), b.heading].map((heading) => ({ ...claim(b), ...p, heading }))
    if (ground(p.x, p.z) && comes.every((q) => standing(p.x, p.z).every((o) => gap(q, o) > 0.1) && crowd.every((o) => o.id === b.id || gap(q, claim(o)) > BODY.space))) {
      b.detour = p
      return
    }
  }
}

function setAct(b: BeingState, act: Act, t: number) {
  if (b.act !== act) {
    b.act = act
    b.since = t
  }
}

function setMood(b: BeingState, mood: Mood, t: number) {
  if (b.mood !== mood) {
    b.ember = mood === 'away' && !crowd.some((o) => o.id !== b.id && o.mood === 'away' && o.ember && dist2(o, b) < CLOSE)
    b.mood = mood
    b.moodSince = t
  }
}

// ---------------------------------------------------------------- lying down and rising

/** Lie down over lieSeconds: it leans as the seat does, sinks into it as the stilts draw in, and they fold away. */
function lying(b: BeingState, dt: number, t: number, down: boolean) {
  if (b.lie === 0 && down) {
    hold(b, LEAN.seat)
    if (!rest(b, dt, t) || !poised(b) || Math.abs(b.tilt - b.want) > 0.06) return
  }
  b.lie = clamp(b.lie + (down ? dt / BODY.lieSeconds : -dt / BODY.riseSeconds), 0, 1)
  setAct(b, down ? (b.lie >= 1 ? 'lying' : 'lie') : b.lie <= 0 ? 'stand' : 'rise', t)
  for (let k = 0; k < 3; k++) b.lift[k] = fold(b.lie)
}

/** How far the stilts are drawn up into the shell, from lie: the picture reads this. */
export const fold = (lie: number) => smooth(0.7, 0.95, lie)
/** How far they are drawn up when it comes down on the bare stone, from base: nothing of a leg shows beside it then. */
export const tucked = (base: number) => 1 - smooth(0.04, 0.26, base)
/** How far the body has sunk into the seat, from lie. */
export const sink = (lie: number) => smooth(0.05, 0.75, lie)

/** Walks to its seat, turns along it and lies down. */
function toSeat(b: BeingState, plan: BeingPlan, dt: number, t: number, look: V3) {
  const seat = plan.seat!
  if (b.lie > 0 || dist2(b, seat) < 1e-3) {
    if (b.lie > 0 || turnTo(b, plan.seatHeading ?? 0, dt, t)) lying(b, dt, t, true)
    b.look = b.lie > 0.6 ? look : ahead(b, 5, 0.3)
  } else walkTo(b, seat, dt, t)
}

// ---------------------------------------------------------------- one being, one step

/** What a being's way of being asks of its lamp this step; eased into the state afterwards. */
interface Aim { glow: number; tau: number }

function runDay(b: BeingState, plan: BeingPlan, dt: number, t: number, aim: Aim) {
  const task = plan.day[b.task % plan.day.length]!
  let done = false
  // Cleared a moment after the greeting ends, not in it: the other one counts from it too, and may be brought on later.
  if (task.kind !== 'meet' && t - b.taskSince > 2 * SELDOM) b.metAt = -1
  switch (task.kind) {
    case 'walk': {
      // Leaving a greeting it turns while still tall, where a level body could not, and comes down as it goes.
      const to = next(b, task.by, task.to), off = Math.abs(wrap(Math.atan2(to.z - b.z, to.x - b.x) - b.heading))
      hold(b, upright(b) && off > 0.2 && dist2(b, to) > 0.3 ? LEAN.tall : LEAN.walk)
      done = walkTo(b, to, dt, t, 1, to !== task.to) && to === task.to
      break
    }
    case 'face':
      hold(b, LEAN.rest)
      done = turnTo(b, task.heading, dt, t) || b.spun > 1 // no room to: it looks where it can
      b.look = ahead(b, 8, 0.2)
      break
    case 'wait':
      b.look = task.look ?? ahead(b, 8, 0.0)
      // Attending to something high, it leans as that does.
      hold(b, task.look && task.look.y > 20 ? along(b, task.look) : LEAN.rest)
      rest(b, dt, t)
      done = t - b.taskSince >= task.seconds
      break
    case 'lie': {
      const heldFor = t - b.taskSince
      const down = heldFor < BODY.lieSeconds + task.seconds
      lying(b, dt, t, down)
      b.look = b.lie > 0.6 && task.look ? task.look : ahead(b, 5, 0.3)
      done = !down && b.lie <= 0
      break
    }
    case 'meet': {
      const p = other(task.with)
      if (b.metAt < 0) {
        // Comes in along the line of the meeting: stops short, brings its lamp end up, and steps in to its place.
        const back = toWorld(task.at.x, task.at.z, task.heading, { x: -1.6 * b.size, z: 0 })
        const along = (b.x - task.at.x) * Math.cos(task.heading) + (b.z - task.at.z) * Math.sin(task.heading)
        const across = -(b.x - task.at.x) * Math.sin(task.heading) + (b.z - task.at.z) * Math.cos(task.heading)
        const onLine = Math.abs(across) < 0.02 && along < 0.01 && Math.abs(wrap(b.heading - task.heading)) < 0.02
        const to = next(b, task.by, back)
        hold(b, onLine && along > -1.7 * b.size ? LEAN.tall : LEAN.walk)
        if (to !== back) walkTo(b, to, dt, t, 1, true)
        else if (dist2(b, task.at) <= 1e-3) {
          if (rest(b, dt, t)) b.metAt = t
        } else if (onLine && along > -1.7 * b.size) {
          if (upright(b) && b.tilt > LEAN.tall.tilt - 0.15) walkTo(b, task.at, dt, t, 0.7)
          else rest(b, dt, t)
        } else if (onLine) walkTo(b, back, dt, t)
        else if (dist2(b, back) > 1e-3) walkTo(b, back, dt, t)
        else turnTo(b, task.heading, dt, t)
        break
      }
      rest(b, dt, t)
      hold(b, LEAN.tall)
      if (p && p.metAt >= 0) {
        // They lean together until the tips touch, and the two lamps breathe as one.
        const from = Math.max(b.metAt, p.metAt)
        hold(b, LEAN.greet)
        b.look = { x: p.x, y: 2, z: p.z }
        aim.glow = 0.3 + 0.7 * (0.5 + 0.5 * Math.cos(((t - from) / MEET_BREATH) * Math.PI * 2))
        aim.tau = 0.05
        done = t - from >= task.seconds
      } else if (p) b.look = { x: p.x, y: 1, z: p.z }
      break
    }
    case 'follow': {
      const lead = other(task.id)
      if (lead) {
        // It walks where the other walked. When the other turns and comes back past it, it waits, and then goes after it.
        const last = b.trail.at(-1)
        if (dist2(b, lead) < task.gap) b.trail = [{ x: lead.x, z: lead.z }]
        else if (!last || dist2(last, lead) > 0.8) b.trail = [...b.trail, { x: lead.x, z: lead.z }]
        while (b.trail.length > 1 && dist2(b, b.trail[0]!) < 0.9) b.trail = b.trail.slice(1)
        const d = [...b.trail, lead].reduce((sum, p, i) => sum + dist2(i ? b.trail[i - 1]! : b, p), -task.gap)
        hold(b, b.gait === 'walk' || d > 1.2 ? LEAN.walk : LEAN.rest)
        if (d > 1.2 || (b.gait === 'walk' && d > 0.05)) walkTo(b, b.trail[0]!, dt, t, 1.25, true)
        else {
          rest(b, dt, t)
          b.look = { x: lead.x, y: 1.0, z: lead.z }
        }
      }
      done = t - b.taskSince >= task.seconds
      break
    }
  }
  if (done) {
    b.task = (b.task + 1) % plan.day.length
    b.via = join(b, plan.day[b.task])
    b.taskSince = t
  }
}

/** The lean that points its lamp end at p, as steep as it goes and never flatter than it can turn in. */
function along(b: BeingState, p: V3): Lean {
  return { tilt: clamp(Math.atan2(p.y - 2, dist2(b, p)), 55 * deg, LEAN.attend.tilt), base: LEAN.attend.base }
}

/** Bring a being to its feet and to rest before anything else: rising if it is down, settling if it is moving. */
function toRest(b: BeingState, dt: number, t: number): boolean {
  if (b.lie > 0) {
    lying(b, dt, t, false)
    return false
  }
  return rest(b, dt, t)
}

/** Once it is up and at rest: turn to heading h, if it is to turn at all. */
function face(b: BeingState, h: number, turns: boolean, dt: number, t: number) {
  if (b.lie > 0 || !turns || (b.gait !== 'turn' && b.tilt < UPRIGHT)) toRest(b, dt, t)
  else turnTo(b, h, dt, t)
}

/** Which legs bear a being now, and which way its load leans. A leg is relieved before it lifts and until it is down. */
function load(b: BeingState, t: number): { off: [number, number, number]; idle: number; low: number; swing: number; upright: number } {
  const off: [number, number, number] = [0, 0, 0], low = b.tilt < 0 ? 1 : -1, upright = Math.max(0, Math.sin(b.tilt)) ** 2
  const phase = [0, 1, 2].map((k) => frac(b.odo / BODY.stride + BODY.order[k]!))
  const way = own(b.id) < 0.5 ? 1 : -1
  let idle = 0, swing = 0
  if (b.lie > 0) return { off, idle, low, swing, upright }
  if (b.gait !== 'stand' || b.odo < b.prepEnd - 1e-6) {
    phase.forEach((p, k) => { off[k] = 0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, Math.abs(frac(p - BODY.swing / 2 + 0.5) - 0.5) / 0.25)) })
    swing = Math.sin((b.odo / BODY.stride) * 3 * Math.PI * 2 - 0.9)
  } else if (b.brace > 0) {
    // The one that lifts first is the one nearest the end of its stand.
    const ends = phase.map((p) => (p < 1e-6 ? 1 : p))
    off[ends.indexOf(Math.max(...ends))] = 1
  } else if (b.propT < 1) off[0] = 1 - smooth(0.6, 1, b.propT)
  else if (b.pass > 0) idle = way
  else if (b.going) idle = Math.abs(b.tilt - b.goal) > 0.35 ? -0.8 * way : 0
  // At rest it shifts its weight from one leg to the other now and then, but not while its tip is held to another's.
  else if (b.metAt < 0) idle = 0.28 * Math.tanh(2.5 * Math.sin((t / (11 + 5 * own(b.id + 7)) + own(b.id)) * Math.PI * 2))
  return { off, idle, low, swing, upright }
}

function stepBeing(b: BeingState, plan: BeingPlan, input: PeopleInput, alarm: boolean, dt: number) {
  const aim: Aim = { glow: 1, tau: 2.5 }
  const was = { heading: b.heading, tiltV: b.tiltV, speed: b.speed, lift: [...b.lift], brace: b.brace }
  behave(b, plan, input, alarm, dt, aim)
  if (b.brace === was.brace || b.gait !== 'stand') b.brace = 0
  lean(b, dt)
  const rate = wrap(b.heading - was.heading) / dt
  const arrived = b.going && Math.abs(b.tilt - b.goal) < 0.08
  if (arrived) b.going = false
  b.poise = settle(b.poise, {
    ...load(b, input.time), turned: rate - b.rate, leaned: b.tiltV - was.tiltV, sped: b.speed - was.speed, rate,
    landed: b.lift.filter((l, k) => l === 0 && was.lift[k]! > 0).length, arrived, size: b.size,
  }, dt)
  b.rate = rate
  if (b.mood === 'away' && !(input.rise! > 0)) {
    // They all noticed in the same moment, so every lamp goes low in the same moment.
    aim.glow = b.ember ? 0.08 : 0
    aim.tau = 0.5
  }
  // A lamp that has heard a call goes low and comes up again, whatever else its bearer does.
  const heard = input.time - b.heardAt
  if (heard < ANSWER * Math.max(1, Math.ceil((b.heardTo - b.heardAt) / ANSWER))) {
    aim.glow = 0.2 + 0.8 * (0.5 + 0.5 * Math.cos((heard / ANSWER) * Math.PI * 2))
    aim.tau = 0.08
  }
  if (b.lie > 0.5) aim.glow = Math.min(aim.glow, 0.45)
  b.glow += (aim.glow - b.glow) * (1 - Math.exp(-dt / aim.tau))
}

function behave(b: BeingState, plan: BeingPlan, input: PeopleInput, alarm: boolean, dt: number, aim: Aim) {
  const t = input.time
  const v = input.voyager
  const near = v ? off(b, v) : Infinity
  const called = hear(b, input)

  // The end of the world. Each in its own time, a few seconds apart, brings its lamp up off the stone until it leans as
  // the ring does; then they come up with the ring, 40 degrees to 80, and stay.
  const rise = input.rise ?? 0
  if (rise <= 0) b.riseAt = -1
  else {
    if (b.riseAt < 0) b.riseAt = t
    b.metAt = -1
    if (toRest(b, dt, t) && t - b.riseAt >= own(b.id) * SPREAD) hold(b, { tilt: (40 + 40 * Math.min(1, rise)) * deg, base: LEAN.attend.base })
    b.look = ahead(b, 4, 9)
    return
  }

  // Then the story: glass falling, then watching, then the restart.
  if (input.glass) {
    if (b.mood !== 'watching') setMood(b, 'watching', t)
    if (b.lie <= 0.6) { // a being down in its seat watches from there
      hold(b, along(b, input.glass))
      const want = Math.atan2(input.glass.z - b.z, input.glass.x - b.x)
      const err = wrap(want - b.heading)
      // The body can attend 60 degrees either way; past that it turns, slowly.
      face(b, want - Math.sign(err) * 0.9, Math.abs(err) > 1.05, dt, t)
    }
    b.look = { ...input.glass }
    return
  }
  if (input.toward) {
    // They know the way up, and all of them lean to where it begins.
    if (b.mood !== 'watching') setMood(b, 'watching', t)
    b.metAt = -1
    if (b.lie <= 0.6) {
      hold(b, LEAN.greet)
      face(b, Math.atan2(input.toward.z - b.z, input.toward.x - b.x), true, dt, t)
    }
    b.look = { ...input.toward }
    return
  }
  if (b.mood === 'watching') {
    if (!v || near > GONE) setMood(b, 'away', t)
    else {
      if (b.lie <= 0.6) {
        hold(b, LEAN.attend)
        const want = Math.atan2(v.z - b.z, v.x - b.x)
        const err = wrap(want - b.heading)
        face(b, want - Math.sign(err) * 0.9, Math.abs(err) > 1.05, dt, t)
      }
      b.look = { ...v }
      return
    }
  }

  if (input.act === 'restart' && plan.seat) {
    // They come out one by one and lie in their seats, looking up.
    if (t >= b.id * 6) {
      setMood(b, 'free', t)
      const seat = plan.seat
      toSeat(b, plan, dt, t, { x: seat.x - 400, y: 900, z: seat.z + 300 })
      return
    }
  }

  if (b.mood === 'free' && v && alarm) {
    b.startled = (input.speed ?? 0) > FAST
    setMood(b, b.startled ? 'away' : 'noticed', t)
  }
  b.calm = b.startled && alarm && (input.speed ?? 0) < QUIET ? b.calm + dt : 0
  // Called, or once what tore in has come to rest beside them, they come up after all and light it.
  if (called || b.calm > QUIETS) {
    b.startled = false
    if (b.mood !== 'noticed') setMood(b, 'noticed', t)
  }
  if (b.mood !== 'free' && plan.stays) {
    // It keeps to what it was doing; only its lamp goes low with the others'.
    if (b.mood === 'noticed' && t - Math.max(b.moodSince, b.heardTo) >= NOTICE_HOLD) setMood(b, 'away', t)
    if (b.mood === 'away' && (!v || near > LEAVE) && t - b.moodSince > DOWN) setMood(b, 'free', t)
    runDay(b, plan, dt, t, aim)
    return
  }
  if (b.mood === 'noticed') {
    if (b.lie > 0.6) {
      // Down in its seat it does not get up for a stranger. It looks, then lets its attention fall away.
      b.look = t - Math.max(b.moodSince, b.heardTo) < NOTICE_HOLD && v ? { ...v } : ahead(b, 10, 0.2)
      if (t - Math.max(b.moodSince, b.heardTo) > NOTICE_HOLD) setMood(b, 'away', t)
      if (b.act === 'lie') lying(b, dt, t, true)
      return
    }
    // It stops, and in its own time comes up tall and turns to the Voyager, lamp end high.
    b.metAt = -1
    if (t - b.moodSince < own(b.id) * SPREAD) toRest(b, dt, t)
    else {
      if (b.lie <= 0) hold(b, LEAN.attend)
      face(b, v ? Math.atan2(v.z - b.z, v.x - b.x) : b.heading, true, dt, t)
    }
    if (v) b.look = { ...v }
    if (t - Math.max(b.moodSince, b.heardTo) >= NOTICE_HOLD) setMood(b, 'away', t)
    return
  }
  if (b.mood === 'away') {
    if (b.lie > 0.6) {
      b.look = ahead(b, 10, 0.2)
      if (b.act === 'lie') lying(b, dt, t, true)
    } else if (plan.seat && (b.lie > 0 || dist2(b, plan.seat) < 12)) {
      // Near its seat, it goes down into it instead.
      if (b.lie <= 0) hold(b, LEAN.walk)
      toSeat(b, plan, dt, t, ahead(b, 10, 0.2))
    } else {
      // It turns its back to the Voyager, near enough, for that may be moving; and then sinks level, low, and stays so, wherever that goes.
      const back = v ? Math.atan2(b.z - v.z, b.x - v.x) : b.heading
      if (!b.ember && !b.startled && t - b.moodSince < AFTER) {
        hold(b, LEAN.tall)
        toRest(b, dt, t)
        return
      }
      const err = Math.abs(wrap(back - b.heading))
      // No room to come down: the one in front, once nearly round, steps on, away from the Voyager, until there is.
      const front = err < 0.35 && hemmed(b) && crowd.every((o) => o.id === b.id || dist2(o, b) > 5 || (o.x - b.x) * Math.cos(b.heading) + (o.z - b.z) * Math.sin(b.heading) < 0)
      if (front) walkTo(b, toWorld(b.x, b.z, b.heading, { x: 2, z: 0 }), dt, t, 1.2)
      else if (err < 0.04 || (b.want === LEAN.sunk.tilt && b.gait === 'stand')) {
        hold(b, LEAN.sunk)
        rest(b, dt, t)
      } else {
        // It begins to go down as it comes round.
        hold(b, err < 0.9 && b.gait === 'turn' ? LEAN.bowed : LEAN.tall)
        face(b, back, true, dt, t)
      }
      b.look = ahead(b, 9, -0.5)
    }
    if ((!v || near > LEAVE) && t - b.moodSince > DOWN) {
      setMood(b, 'free', t)
      b.taskSince = t
    }
    return
  }
  runDay(b, plan, dt, t, aim)
}

/** Whether a call reaches b for the first time in this step. */
function hear(b: BeingState, { time, call }: PeopleInput): boolean {
  if (!call || dist2(b, call.at) > CALL || time - call.since < dist2(b, call.at) / SOUND) return false
  const first = call.since !== b.call
  if (first) b.heardAt = time
  if (first || call.held) b.heardTo = time
  b.call = call.since
  return first
}

const copy = (b: BeingState): BeingState => ({ ...b, feet: b.feet.map((f) => ({ ...f })), from: b.from.map((f) => ({ ...f })), lift: [...b.lift], look: { ...b.look }, detour: b.detour && { ...b.detour } })

/** One step for all of them. dt in seconds; the game steps at 120 Hz. The plans stand in the same order as the beings. */
export function stepPeople(state: PeopleState, plans: readonly BeingPlan[], input: PeopleInput, dt: number): PeopleState {
  const { eyes, time } = input
  // Each in its own turn, so that no step has all of them to bring on.
  const due = (b: BeingState) => {
    if (!eyes) return true
    const every = eyes.some((e) => dist2(b, e) < NEAR) ? OFTEN : SELDOM
    return time - b.stepped > every - 1e-6 && (b.stepped > 0 || Math.floor(time / dt + 0.5) % Math.round(every / dt) === b.id % Math.round(every / dt))
  }
  crowd = [...state.beings]
  ground = input.ground ?? (() => true)
  if (input.posts !== postsFrom) {
    postsFrom = input.posts
    posts = new Map()
    for (const p of input.posts ?? []) {
      const o = { x: p.x, z: p.z, heading: 0, size: (p.r ?? 0.093) / BODY.wide, tilt: Math.PI / 2 }
      const near = new Set([-BESIDE, 0, BESIDE].flatMap((dx) => [-BESIDE, 0, BESIDE].map((dz) => square(p.x + dx, p.z + dz))))
      for (const s of near) posts.set(s, [...(posts.get(s) ?? []), o])
    }
  }
  const v = input.voyager
  // When it comes close to any one of them, they all notice it in the same moment.
  const alarm = !!v && crowd.some((b) => off(b, v) < NOTICE)
  state.beings.forEach((was, i) => {
    if (!due(was)) return
    const b = (crowd[i] = copy(was))
    stepBeing(b, plans[i]!, input, alarm, eyes ? time - (was.stepped || time - dt) : dt)
    b.stepped = time
  })
  const beings = crowd
  crowd = []
  return { time: input.time, beings }
}


// ---------------------------------------------------------------- the keeper

export interface KeeperPlan {
  /** metres along the lamp band from its foot to each lit lamp, in order up the band */
  lamps: number[]
  /** world point of a place along the band */
  at: (s: number) => V3
}
export type KeeperAct = 'ride' | 'polish' | 'hold'
export interface KeeperState {
  s: number
  v: number
  act: KeeperAct
  since: number
  lamp: number
  dir: 1 | -1
  /** the brush's turn, radians, and how hard it presses: 0 lifted, 1 on the glass */
  brush: number
  press: number
  /** the carriage lamp: 1 normal; a blink drops it to 0 and back once */
  light: number
  blinkAt: number
  clearSince: number
}
export interface KeeperInput { time: number; voyager: V3 | null; tap: boolean }

export const KEEPER = { speed: 0.6, accel: 0.3, polish: 14, passBy: 30, clear: 3, blink: 0.7 }

export function initKeeper(plan: KeeperPlan): KeeperState {
  return { s: plan.lamps[0]!, v: 0, act: 'polish', since: 0, lamp: 0, dir: 1, brush: 0, press: 0, light: 1, blinkAt: -99, clearSince: -99 }
}

/** The keeper rides between the lit lamps, polishing each in turn, up the band and back. It holds still while the
 * Voyager is close. A tap makes its lamp blink once: the only answer anyone gives here. */
export function stepKeeper(k: KeeperState, plan: KeeperPlan, input: KeeperInput, dt: number): KeeperState {
  const n = { ...k }
  const t = input.time
  const p = plan.at(n.s)
  const near = input.voyager ? Math.hypot(input.voyager.x - p.x, input.voyager.y - p.y, input.voyager.z - p.z) : Infinity
  if (input.tap && t - n.blinkAt > 2 && near < 400) n.blinkAt = t
  const b = (t - n.blinkAt) / KEEPER.blink
  n.light = b >= 0 && b < 1 ? 1 - Math.sin(Math.PI * b) : 1

  if (near < KEEPER.passBy) n.clearSince = -99
  else if (n.clearSince < 0) n.clearSince = t
  const held = near < KEEPER.passBy || (n.clearSince >= 0 && t - n.clearSince < KEEPER.clear)
  if (held) {
    if (n.act !== 'hold') {
      n.act = 'hold'
      n.since = t
    }
    n.v = Math.max(0, n.v - KEEPER.accel * 2 * dt)
    n.s += n.v * n.dir * dt
    n.press = Math.max(0, n.press - dt * 2)
    return n
  }
  if (n.act === 'hold') {
    n.act = Math.abs(n.s - plan.lamps[n.lamp]!) < 0.05 ? 'polish' : 'ride'
    n.since = t
  }
  if (n.act === 'polish') {
    n.press = Math.min(1, n.press + dt)
    n.brush += dt * 1.1 * n.press
    if (t - n.since > KEEPER.polish) {
      n.act = 'ride'
      n.since = t
      if (n.lamp + n.dir < 0 || n.lamp + n.dir >= plan.lamps.length) n.dir = n.dir === 1 ? -1 : 1
      n.lamp += n.dir
    }
    return n
  }
  // ride
  n.press = Math.max(0, n.press - dt * 2)
  const target = plan.lamps[n.lamp]!
  const d = target - n.s
  const stop = (n.v * n.v) / (2 * KEEPER.accel)
  const want = Math.abs(d) > stop + 0.02 ? KEEPER.speed : 0
  n.v += clamp(want - n.v, -KEEPER.accel * dt, KEEPER.accel * dt)
  const step = Math.min(Math.abs(d), Math.max(n.v, 0.02) * dt)
  n.s += Math.sign(d) * step
  if (Math.abs(target - n.s) < 0.005) {
    n.s = target
    n.v = 0
    n.act = 'polish'
    n.since = t
  }
  return n
}
