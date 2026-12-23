// The descendants at the foot of the Glass Meridian: what each one does, where it stands, where its feet are and
// where it looks. Pure: time, the Voyager and the story go in; the picture reads the result and decides nothing.
//
// Axes as in the game: x east, y up, z south, metres. A heading h faces (cos h, sin h) in x and z, so east is 0 and
// the lens (west of the east foot) is near PI. They never turn to face it.
//
// The body: six stiff legs with no knees, hips under the mantle, a wave gait (one foot in the air at a time, back to
// front, left side then right). A stance foot never moves. A swinging foot leaves where it stood and lands where its
// hip will want it, outward in an arc because a stiff leg can only clear the ground by swinging wide.

export interface V2 { x: number; z: number }
export interface V3 { x: number; y: number; z: number }

export type Act = 'walk' | 'turn' | 'stand' | 'lie' | 'lying' | 'rise'
export type Gait = 'stand' | 'walk' | 'turn'
/** free: its own day. noticed: has seen the Voyager and is looking at it. away: has turned its back to the lens and
 * to the Voyager. watching: after the glass fell, it follows the Voyager with its eyes until it leaves the foot. */
export type Mood = 'free' | 'noticed' | 'away' | 'watching'

/** One step of a being's own day, repeated forever. */
export type Task =
  | { kind: 'walk'; to: V2 }
  | { kind: 'wait'; seconds: number; look?: V3 }
  | { kind: 'face'; heading: number }
  | { kind: 'lie'; seconds: number; look?: V3 } // must stand at its seat, facing along it

export interface BeingPlan { id: number; start: V2; heading: number; day: Task[]; seat?: V2 }

export interface BeingState {
  id: number
  x: number
  z: number
  heading: number
  speed: number
  /** metres of gait: walking adds distance, turning adds the arc swept by the hips */
  odo: number
  act: Act
  since: number
  mood: Mood
  moodSince: number
  task: number
  taskSince: number
  /** 0 standing, 1 down in the seat */
  lie: number
  /** where each foot stands (y = 0) or is in the air; lift 0 on the ground, 0..1 through a swing */
  feet: V2[]
  lift: number[]
  /** where the swinging foot left from */
  from: V2[]
  look: V3
  /** the side it is turning to while act is turn: +1 or -1 */
  turnSign: number
  /** the way its feet are set; and the gait distance at which it has finished setting them */
  gait: Gait
  prepEnd: number
}

export type StoryAct = 'quiet' | 'fell' | 'restart'
export interface PeopleInput {
  time: number
  voyager: V3 | null
  /** the falling glass, while it falls */
  glass: V3 | null
  act: StoryAct
}

export interface PeopleState { time: number; beings: BeingState[] }

// ---------------------------------------------------------------- the body's numbers

export const BODY = {
  /** hips under the belly, in the body's frame: x along it, z to the right (south when facing east) */
  hips: [
    { x: 1.15, z: -0.34 }, { x: 1.15, z: 0.34 },
    { x: 0.0, z: -0.38 }, { x: 0.0, z: 0.38 },
    { x: -1.15, z: -0.34 }, { x: -1.15, z: 0.34 },
  ],
  /** how far out from the hip each foot stands, sideways */
  splay: 0.1,
  /** where a foot stands while the body goes down into its seat: wider, on the floor of the bowl */
  rim: 0.5,
  stride: 0.6,
  swing: 1 / 6,
  /** back to front, left then right: rear-left lifts first */
  order: [2, 5, 1, 4, 0, 3].map((k) => k / 6),
  speed: 0.2,
  accel: 0.15,
  /** metres of gait a second while it sets its feet in place without moving the body */
  shuffle: 0.25,
  /** radians a second */
  turnRate: 0.22,
  turnRadius: 1.2,
  lieSeconds: 9,
  riseSeconds: 8,
  /** the height of the body's middle, where it attends from */
  eye: 1.15,
}

const SLOT = BODY.stride / 6
const LEAD = (1 - BODY.swing) * BODY.stride * 0.5
export const NOTICE = 90
export const LEAVE = 160
/** how long a being keeps its attention on the Voyager before it turns away */
export const NOTICE_HOLD = 2.5
/** the whole foot is behind it once the Voyager is this far from a being that is watching */
export const GONE = 250
const EAST = 0

// ---------------------------------------------------------------- helpers

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
const frac = (v: number) => v - Math.floor(v)
const dist2 = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.z - b.z)

/** A point in the body's frame (x forward, z right) to the world, for a body at (x, z) with heading h. */
export function toWorld(x: number, z: number, h: number, p: V2): V2 {
  const c = Math.cos(h), s = Math.sin(h)
  return { x: x + p.x * c - p.z * s, z: z + p.x * s + p.z * c }
}

/** Where foot k stands under a body at rest at (x, z, h), with `wide` from 0 (standing) to 1 (going down). */
export function home(k: number, x: number, z: number, h: number, wide = 0): V2 {
  const hp = BODY.hips[k]!
  const out = BODY.splay + (BODY.rim - BODY.splay) * wide
  return toWorld(x, z, h, { x: hp.x, z: hp.z + Math.sign(hp.z) * out })
}

/** Attending along its length, a little down. */
function ahead(b: BeingState, far = 6, down = 0.5): V3 {
  const p = toWorld(b.x, b.z, b.heading, { x: far, z: 0 })
  return { x: p.x, y: down, z: p.z }
}

// ---------------------------------------------------------------- start

export function initPeople(plans: BeingPlan[]): PeopleState {
  return {
    time: 0,
    beings: plans.map((p) => {
      const b: BeingState = {
        id: p.id, x: p.start.x, z: p.start.z, heading: p.heading, speed: 0, odo: 0,
        act: 'stand', since: 0, mood: 'free', moodSince: 0, task: 0, taskSince: 0, lie: 0,
        feet: [], lift: [0, 0, 0, 0, 0, 0], from: [], look: { x: 0, y: 0, z: 0 }, turnSign: 1,
        gait: 'stand', prepEnd: 0,
      }
      b.feet = BODY.hips.map((_, k) => home(k, b.x, b.z, b.heading))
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
// needs it. That is the settling before a walk, and the shuffle after a turn.

/** Runs the gait on by `metres` while `move` moves the body. A foot whose swing ends here lands where predicted. */
function advance(b: BeingState, metres: number, move: () => void) {
  const before = b.odo
  b.odo += metres
  move()
  for (let k = 0; k < 6; k++) {
    const p0 = frac(before / BODY.stride + BODY.order[k]!)
    const p1 = frac(b.odo / BODY.stride + BODY.order[k]!)
    const wrapped = Math.floor(before / BODY.stride + BODY.order[k]!) !== Math.floor(b.odo / BODY.stride + BODY.order[k]!)
    const want = predict(b, k, p1)
    if (p1 > 1e-6 && p1 < BODY.swing - 1e-6) {
      if (b.lift[k] === 0 || wrapped) b.from[k] = { ...b.feet[k]! } // lifts off now
      const t = p1 / BODY.swing
      b.lift[k] = Math.max(1e-6, t)
      const e = t * t * (3 - 2 * t)
      b.feet[k] = { x: b.from[k]!.x + (want.x - b.from[k]!.x) * e, z: b.from[k]!.z + (want.z - b.from[k]!.z) * e }
    } else if (b.lift[k]! > 0 || (p0 > 1e-6 && p0 < BODY.swing - 1e-6 && !wrapped)) {
      b.feet[k] = want // lands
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
  if (b.gait === 'stand') return home(k, b.x, b.z, b.heading)
  const land = b.odo + left
  const offset = LEAD - Math.max(0, b.prepEnd - land)
  const moved = Math.max(0, land - Math.max(b.odo, b.prepEnd))
  const d = moved + offset
  if (b.gait === 'turn') return home(k, b.x, b.z, b.heading + (b.turnSign * d) / BODY.turnRadius)
  return home(k, b.x + Math.cos(b.heading) * d, b.z + Math.sin(b.heading) * d, b.heading)
}

/** Brings the feet into the way of moving `mode` needs. True once they are there and the body may move. */
function shift(b: BeingState, mode: Gait, dt: number): boolean {
  if (b.gait !== mode) {
    b.gait = mode
    b.prepEnd = Math.ceil(b.odo / SLOT - 1e-9) * SLOT + BODY.stride
    b.speed = 0
  }
  if (b.odo >= b.prepEnd - 1e-9) return true
  const d = Math.min(b.prepEnd - b.odo, BODY.shuffle * dt)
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

/** Turn in place toward heading h. Returns true when facing it at rest. */
function turnTo(b: BeingState, h: number, dt: number, t: number): boolean {
  const err = wrap(h - b.heading)
  if (Math.abs(err) < 1e-3) {
    b.heading = wrap(h)
    return rest(b, dt, t)
  }
  if (b.gait !== 'turn') b.turnSign = Math.sign(err) || 1
  if (!shift(b, 'turn', dt)) {
    setAct(b, 'stand', t)
    return false
  }
  if (Math.sign(err) !== b.turnSign) b.turnSign = Math.sign(err) // a target that moved across: turn back the short way
  setAct(b, 'turn', t)
  // The turn eases in over its first second and a half and out over its last twenty degrees.
  const rate = BODY.turnRate * (0.25 + 0.75 * smooth(0, 0.35, Math.abs(err))) * (0.3 + 0.7 * smooth(0, 1.5, t - b.since))
  const da = Math.min(Math.abs(err), rate * dt)
  advance(b, da * BODY.turnRadius, () => (b.heading = wrap(b.heading + b.turnSign * da)))
  return false
}

/** Walk to a point: turn first if it is well off to one side, then go, easing to a stop on it. */
function walkTo(b: BeingState, to: V2, dt: number, t: number): boolean {
  const d = dist2(b, to)
  if (d < 1e-3) return rest(b, dt, t)
  const want = Math.atan2(to.z - b.z, to.x - b.x)
  const err = wrap(want - b.heading)
  if (b.gait !== 'walk' && Math.abs(err) > 0.05 && d > 0.3) return turnTo(b, want, dt, t) && false
  if (!shift(b, 'walk', dt)) {
    setAct(b, 'stand', t)
    return false
  }
  setAct(b, 'walk', t)
  const stopAt = (b.speed * b.speed) / (2 * BODY.accel) + 0.02
  const target = d > stopAt ? BODY.speed : Math.max(0.03, BODY.speed * Math.sqrt(d / (stopAt + 0.1)))
  b.speed += clamp(target - b.speed, -BODY.accel * dt, BODY.accel * dt)
  const step = Math.min(d, b.speed * dt)
  const steer = d > 0.3 ? clamp(err, -0.12 * dt, 0.12 * dt) : 0
  advance(b, step, () => {
    b.heading = wrap(b.heading + steer)
    b.x += Math.cos(b.heading) * step
    b.z += Math.sin(b.heading) * step
  })
  if (d - step < 1e-3) {
    b.x = to.x
    b.z = to.z
  }
  b.look = ahead(b)
  return false
}

function setAct(b: BeingState, act: Act, t: number) {
  if (b.act !== act) {
    b.act = act
    b.since = t
  }
}

function setMood(b: BeingState, mood: Mood, t: number) {
  if (b.mood !== mood) {
    b.mood = mood
    b.moodSince = t
  }
}

// ---------------------------------------------------------------- lying down and rising

/** Lie down over lieSeconds: the feet step wider one by one, then the body sinks and the legs fold along it. */
function lying(b: BeingState, dt: number, t: number, down: boolean) {
  if (b.lie === 0 && down && !rest(b, dt, t)) return
  b.lie = clamp(b.lie + (down ? dt / BODY.lieSeconds : -dt / BODY.riseSeconds), 0, 1)
  setAct(b, down ? (b.lie >= 1 ? 'lying' : 'lie') : b.lie <= 0 ? 'stand' : 'rise', t)
  for (let k = 0; k < 6; k++) {
    const k0 = BODY.order[k]! * 0.42
    const s = smooth(k0, k0 + 0.07, b.lie)
    b.lift[k] = s > 0 && s < 1 ? Math.max(1e-6, Math.sin(Math.PI * s)) : 0
    const a = home(k, b.x, b.z, b.heading, 0)
    const c = home(k, b.x, b.z, b.heading, 1)
    b.feet[k] = { x: a.x + (c.x - a.x) * s, z: a.z + (c.z - a.z) * s }
  }
}

/** How far the legs are folded up along the flanks, from lie: picture reads this. */
export const fold = (lie: number) => smooth(0.55, 0.85, lie)
/** How far the body has sunk into the seat, from lie. */
export const sink = (lie: number) => smooth(0.4, 0.9, lie)

// ---------------------------------------------------------------- one being, one step

function runDay(b: BeingState, plan: BeingPlan, dt: number, t: number) {
  const task = plan.day[b.task % plan.day.length]!
  let done = false
  switch (task.kind) {
    case 'walk':
      done = walkTo(b, task.to, dt, t)
      break
    case 'face':
      done = turnTo(b, task.heading, dt, t)
      b.look = ahead(b, 8, 0.2)
      break
    case 'wait':
      rest(b, dt, t)
      b.look = task.look ?? ahead(b, 8, 0.0)
      done = t - b.taskSince >= task.seconds
      break
    case 'lie': {
      const held = t - b.taskSince
      const down = held < BODY.lieSeconds + task.seconds
      lying(b, dt, t, down)
      b.look = b.lie > 0.6 && task.look ? task.look : ahead(b, 5, 0.3)
      done = !down && b.lie <= 0
      break
    }
  }
  if (done) {
    b.task = (b.task + 1) % plan.day.length
    b.taskSince = t
  }
}

/** Bring a being to its feet and to rest before anything else: rising if it is down, settling if it is moving. */
function toRest(b: BeingState, dt: number, t: number): boolean {
  if (b.lie > 0) {
    lying(b, dt, t, false)
    return false
  }
  return b.gait === 'walk' ? rest(b, dt, t) : true
}

function stepBeing(b: BeingState, plan: BeingPlan, input: PeopleInput, dt: number) {
  const t = input.time
  const v = input.voyager
  const near = v ? dist2(b, v) : Infinity

  // The story first: glass falling, then watching, then the restart.
  if (input.glass) {
    if (b.mood !== 'watching') setMood(b, 'watching', t)
    const body = b.lie > 0.6 // a being down in its seat watches from there
    if (!body) {
      const want = Math.atan2(input.glass.z - b.z, input.glass.x - b.x)
      const err = wrap(want - b.heading)
      // The head can follow 60 degrees either way; past that the whole body turns, slowly.
      if (toRest(b, dt, t) && Math.abs(err) > 1.05) turnTo(b, want - Math.sign(err) * 0.9, dt, t)
    }
    b.look = { ...input.glass }
    return
  }
  if (b.mood === 'watching') {
    if (!v || near > GONE) setMood(b, 'away', t)
    else {
      if (b.lie <= 0.6) {
        const want = Math.atan2(v.z - b.z, v.x - b.x)
        const err = wrap(want - b.heading)
        if (toRest(b, dt, t) && Math.abs(err) > 1.05) turnTo(b, want - Math.sign(err) * 0.9, dt, t)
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
      const look = { x: seat.x - 400, y: 900, z: seat.z + 300 }
      if (b.lie > 0 || dist2(b, seat) < 0.05) {
        if (b.lie > 0 || turnTo(b, EAST, dt, t)) lying(b, dt, t, true)
        b.look = b.lie > 0.6 ? look : ahead(b, 5, 0.3)
      } else walkTo(b, seat, dt, t)
      return
    }
  }

  if (b.mood === 'free' && v && near < NOTICE) {
    setMood(b, 'noticed', t)
  }
  if (b.mood === 'noticed') {
    if (b.lie > 0.6) {
      // Down in its seat it does not get up for a stranger. It looks, then lets its head fall away.
      b.look = t - b.moodSince < NOTICE_HOLD && v ? { ...v } : { x: b.x + 10, y: 0.2, z: b.z }
      if (t - b.moodSince > NOTICE_HOLD) setMood(b, 'away', t)
      if (b.act === 'lie') lying(b, dt, t, true)
      return
    }
    const rested = toRest(b, dt, t)
    if (v) b.look = { ...v }
    if (rested && t - b.moodSince >= NOTICE_HOLD) setMood(b, 'away', t)
    return
  }
  if (b.mood === 'away') {
    if (b.lie > 0.6) {
      b.look = { x: b.x + 10, y: 0.2, z: b.z }
      if (b.act === 'lie') lying(b, dt, t, true)
    } else if (toRest(b, dt, t)) {
      turnTo(b, EAST, dt, t)
      // Head down, toward the ground ahead of it to the east.
      b.look = { x: b.x + 9, y: -0.5, z: b.z + 0.5 * Math.sin(b.id) }
    }
    if ((!v || near > LEAVE) && t - b.moodSince > 20) {
      setMood(b, 'free', t)
      b.taskSince = t
    }
    return
  }
  runDay(b, plan, dt, t)
}

/** One step for all of them. dt in seconds; the game steps at 120 Hz. */
export function stepPeople(state: PeopleState, plans: BeingPlan[], input: PeopleInput, dt: number): PeopleState {
  const beings = state.beings.map((b) => {
    const n: BeingState = { ...b, feet: b.feet.map((f) => ({ ...f })), from: b.from.map((f) => ({ ...f })), lift: [...b.lift], look: { ...b.look } }
    stepBeing(n, plans.find((p) => p.id === b.id)!, input, dt)
    return n
  })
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
