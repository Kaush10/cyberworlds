import { glassMeridian } from '../src/realms/glass-meridian';
import { radial, slew, LIFT_EASE, newLook, stepLook, STEER_EASE, THROTTLE_EASE, type Axis2 } from '../src/input/shape';
import { STICK } from '../src/input/gamepad';
import { controlsAtRest, Game, type Controls, type Phase } from '../src/sim/game';
import { clamp, random, wrapAngle, type Vec3 } from '../src/sim/math';
import { newHit } from '../src/sim/solids';
import type { Progress } from '../src/sim/world';

/**
 * Flies whole journeys through the real realm the way people do, with hands that are late, tap, overshoot and
 * correct, and records every rendered frame. Pure simulation, so a five minute journey records in a few seconds.
 */

/** One rendered frame: what the player saw, and what their hands were doing. */
export interface Frame {
  t: number;
  dt: number;
  leg: string;
  phase: Phase;
  focus: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  roll: number;
  skim: number;
  height: number;
  px: number;
  py: number;
  pz: number;
  lx: number;
  ly: number;
  lz: number;
  fov: number;
  camRoll: number;
  /** Metres from the hull to the nearest stone, up to STONE_REACH. */
  stone: number;
  steer: number;
  throttle: number;
  ascend: number;
  dive: number;
  look: number;
}

/** What the pilot means to do this instant, before their hands turn it into keys or a stick. */
interface Wish {
  steer: number;
  throttle: number;
  /** -1 dive hard, 1 climb. */
  climb: number;
  pulse: boolean;
}

/** One stretch of a journey. The pilot flies it until `done`, then moves on. */
export interface Leg {
  label: string;
  /** Steers for this point; `y` above 4 asks for that height, otherwise the water. */
  to?: Vec3;
  /** Pulses once within this range of `to`. */
  pulse?: number;
  /** Circles in place, climbing, until this height. */
  spiral?: number;
  /** Overrides the wish entirely. */
  wish?: (g: Game, t: number, w: Wish) => void;
  done: (g: Game, t: number) => boolean;
}

export interface Persona {
  name: string;
  device: 'keys' | 'pad' | 'mouse';
  /** Seconds between seeing and acting. */
  react: number;
  /** Steering gain on the heading error, per radian. */
  gain: number;
  /** A keyboard pilot presses only past this, and taps below `holdAbove`. */
  pressAbove: number;
  holdAbove: number;
  /** Lets go of the throttle in a hard turn, and now and then for no reason. */
  hesitant: boolean;
  /** Dives at full stick and holds full turns. */
  reckless: boolean;
  seed: number;
}

export const PERSONAS: readonly Persona[] = [
  { name: 'beginner', device: 'keys', react: 0.38, gain: 1.6, pressAbove: 0.3, holdAbove: 0.75, hesitant: true, reckless: false, seed: 1 },
  { name: 'expert', device: 'keys', react: 0.16, gain: 3.2, pressAbove: 0.1, holdAbove: 0.25, hesitant: false, reckless: true, seed: 2 },
  { name: 'stick', device: 'pad', react: 0.22, gain: 2.2, pressAbove: 0, holdAbove: 0, hesitant: false, reckless: false, seed: 3 },
  { name: 'mouse', device: 'mouse', react: 0.26, gain: 2.4, pressAbove: 0.2, holdAbove: 0.5, hesitant: false, reckless: false, seed: 4 },
];

const near = (g: Game, p: Vec3, r: number): boolean => Math.hypot(g.craft.x - p.x, g.craft.z - p.z) < r;
const relayAwake = (g: Game, i: number): boolean => g.world.relays[i]!.phase !== 'dormant';

/** The whole of the Glass Meridian, from the title to sailing on past the gate, in the order most people play it. */
export function meridianJourney(): Leg[] {
  const r = glassMeridian.relays;
  const core = (i: number, at = r[i]!.at): Vec3 => ({ x: at.x, y: at.y + r[i]!.core * at.scale, z: at.z });
  const conduit = (k: number): Vec3 => core(1, r[1]!.conduits[k]!);
  const sky = glassMeridian.streams.find((s) => s.id === 'skyway')!.path;
  const harbour = glassMeridian.streams.find((s) => s.id === 'harbour')!.path;
  const crossing = glassMeridian.streams.find((s) => s.id === 'crossing')!.path;
  const homeward = glassMeridian.streams.find((s) => s.id === 'return')!.path;
  const follow = (label: string, path: readonly Vec3[], from: number, alt = 0): Leg[] =>
    path.slice(from).map((p, i) => ({ label: `${label} ${i}`, to: { x: p.x, y: alt || p.y, z: p.z }, done: (g: Game) => near(g, p, 40) || g.phase === 'epilogue' }));
  const watch = (label: string, seconds: number, steer: number): Leg => {
    let start = -1;
    return {
      label,
      wish: (_g, t, w) => {
        if (start < 0) start = t;
        w.steer = steer;
        w.throttle = 0.35;
        w.climb = 0;
      },
      done: (_g, t) => start >= 0 && t - start > seconds,
    };
  };
  return [
    { label: 'title', wish: (_g, _t, w) => Object.assign(w, { steer: 0, throttle: 0, climb: 0 }), done: (g) => g.phase !== 'title' },
    ...follow('harbour', harbour, 1),
    { label: 'tide relay', to: core(0), pulse: 70, done: (g) => relayAwake(g, 0) },
    watch('tide reveal', 9, 0.15),
    ...follow('crossing', crossing, 0),
    ...[0, 1, 2].map((k): Leg => ({ label: `conduit ${k}`, to: conduit(k), pulse: 60, done: (g) => g.world.relays[1]!.conduits[k]! })),
    { label: 'chord relay', to: core(1), pulse: 70, done: (g) => relayAwake(g, 1) },
    watch('chord reveal', 6, -0.6),
    ...follow('return', homeward, 0),
    { label: 'thermal', to: { x: 168, y: 0, z: 398 }, done: (g) => near(g, { x: 168, y: 0, z: 398 }, 22) },
    { label: 'spiral', to: { x: 168, y: 0, z: 398 }, spiral: 150, done: (g) => g.craft.y > 150 },
    { label: 'arch run-in', to: { x: 40, y: 110, z: 420 }, done: (g) => near(g, { x: 40, y: 0, z: 420 }, 40) },
    { label: 'arch thread', to: { x: 0, y: 105, z: 700 }, done: (g) => g.craft.z > 640 },
    { label: 'west thermal', to: { x: -255, y: 120, z: 640 }, done: (g) => near(g, { x: -255, y: 0, z: 640 }, 24) },
    { label: 'west spiral', to: { x: -255, y: 0, z: 640 }, spiral: 225, done: (g) => g.craft.y > 225 },
    { label: 'crown relay', to: { ...core(2), y: core(2).y + 6 }, pulse: 80, done: (g) => relayAwake(g, 2) },
    watch('gate reveal', 8, 0),
    ...follow('sky river', sky, 0, 0).map((leg, i) => ({ ...leg, label: `sky river ${i}` })),
    { label: 'gate', to: { x: 0, y: 56, z: -800 }, done: (g) => g.phase === 'epilogue' },
    { label: 'epilogue', wish: (_g, _t, w) => Object.assign(w, { steer: 0, throttle: 0, climb: 0 }), done: (g) => g.phaseTime > 18 },
    { label: 'sail on', to: { x: 0, y: 0, z: -400 }, done: (g) => g.phase === 'playing' && g.phaseTime > 10 },
  ];
}

/** Flies by hand, not by heading, until `done`: `set` gets the seconds since the leg began. */
function by(label: string, set: (g: Game, since: number, w: Wish) => void, done: (g: Game, since: number) => boolean): Leg {
  let start = -1;
  const since = (t: number): number => {
    if (start < 0) start = t;
    return t - start;
  };
  return { label, wish: (g, t, w) => set(g, since(t), w), done: (g, t) => start >= 0 && done(g, since(t)) };
}

const landed = (g: Game): boolean => g.craft.airTime === 0 && g.craft.skim > 0.7;

/**
 * Dives at three angles from open sky over open water, the last splashing down mid-turn, then a run out past the
 * realm's edge until the homeward wind turns the pilot back. Start it with `manoeuvreStart()`.
 */
export function meridianManoeuvres(): Leg[] {
  const lift = (label: string, seconds: number): Leg =>
    by(label, (_g, _s, w) => Object.assign(w, { steer: 0, throttle: 1, climb: 1 }), (_g, s) => s > seconds);
  const skim = (label: string, seconds: number, steer = 0): Leg =>
    by(label, (_g, _s, w) => Object.assign(w, { steer, throttle: 1, climb: 0 }), (_g, s) => s > seconds);
  return [
    by('steep dive', (_g, _s, w) => Object.assign(w, { steer: 0, throttle: 1, climb: -1 }), (g) => g.craft.height < 30),
    by('splashdown turning', (_g, _s, w) => Object.assign(w, { steer: 0.8, throttle: 1, climb: -1 }), landed),
    skim('carve out', 3, 0.8),
    skim('run on', 2),
    lift('lift-off', 5),
    skim('glide', 2),
    // Eased down in taps, the way a keyboard pilot holds a shallow line.
    by('shallow dive', (_g, s, w) => Object.assign(w, { steer: 0, throttle: 1, climb: Math.floor(s * 3) % 2 ? -1 : 0 }), landed),
    skim('skim on', 3),
    lift('second lift', 4),
    by('middle dive', (_g, _s, w) => Object.assign(w, { steer: -0.3, throttle: 1, climb: -0.7 }), landed),
    { label: 'edge run', to: { x: 1600, y: 0, z: 250 }, done: (g) => g.air.edge > 0.45 },
    by('turned back', (_g, _s, w) => Object.assign(w, { steer: 0, throttle: 1, climb: 0 }), (g) => g.air.edge < 0.05),
    { label: 'home', to: { x: 450, y: 0, z: 250 }, done: (g) => near(g, { x: 450, y: 0, z: 250 }, 60) },
  ];
}

/** Open sky over open water east of the harbour, heading east, every relay awake. */
export const manoeuvreStart = (): Game => meridianAt({ x: 450, y: 150, z: 250, yaw: -Math.PI / 2, speed: 40 }, [true, true, true]);

/** Turns wishes into what a keyboard, a pad or a mouse would deliver to `Game.advance`. */
class Hands {
  readonly controls = controlsAtRest();
  private readonly rand: () => number;
  private readonly lag: { t: number; w: Wish }[] = [];
  private readonly eased = { steer: 0, throttle: 0, ascend: 0, dive: 0 };
  private readonly key = { steer: 0, climb: 0, tapUntil: 0, restUntil: 0 };
  private readonly stick: Axis2 = { x: 0, y: 0 };
  private readonly gaze = newLook();
  private drag = { until: -1, rate: 0, next: 9 };
  private hesitate = { until: -1, next: 14 };

  constructor(readonly persona: Persona) {
    this.rand = random(persona.seed);
  }

  /** What the hands deliver at time `t`, acting on a wish made `react` seconds ago. */
  read(wish: Wish, t: number, dt: number, speed: number): Controls {
    const p = this.persona;
    this.lag.push({ t, w: { ...wish } });
    while (this.lag.length > 1 && this.lag[1]!.t <= t - p.react) this.lag.shift();
    const w = this.lag[0]!.w;
    const c = this.controls;
    c.pulse = wish.pulse;
    if (p.device === 'pad') {
      const tremor = (this.rand() - 0.5) * 0.06;
      radial(clamp(w.steer + tremor, -1, 1), 0, STICK.deadzone, STICK.steerExpo, this.stick);
      c.steer = this.stick.x;
      c.throttle = w.throttle;
      c.ascend = w.climb > 0.15 ? clamp(w.climb * 1.5, 0, 1) : 0;
      c.dive = w.climb < -0.15 ? clamp(-w.climb * 1.5, 0, 1) : 0;
      return c;
    }
    this.eased.steer = slew(this.eased.steer, this.steerKey(w.steer, t), dt, STEER_EASE);
    let throttle = w.throttle > 0.5 ? 1 : w.throttle < -0.3 ? -1 : 0;
    if (p.hesitant) throttle = this.hesitant(throttle, w, t);
    this.eased.throttle = slew(this.eased.throttle, throttle, dt, THROTTLE_EASE);
    const k = this.key;
    k.climb = w.climb > 0.3 ? 1 : w.climb < (p.reckless ? -0.2 : -0.5) ? -1 : Math.abs(w.climb) < 0.1 ? 0 : k.climb;
    this.eased.ascend = slew(this.eased.ascend, k.climb > 0 ? 1 : 0, dt, LIFT_EASE);
    this.eased.dive = slew(this.eased.dive, k.climb < 0 ? 1 : 0, dt, LIFT_EASE);
    c.steer = this.eased.steer;
    c.throttle = this.eased.throttle;
    c.ascend = this.eased.ascend;
    c.dive = this.eased.dive;
    if (p.device === 'mouse') this.mouseLook(t, dt, speed);
    return c;
  }

  /** Held, released, or tapped in short presses, the way people steer with keys. */
  private steerKey(want: number, t: number): number {
    const p = this.persona;
    const k = this.key;
    const size = Math.abs(want);
    if (size < p.pressAbove * 0.6) k.steer = 0;
    else if (size > p.pressAbove) k.steer = Math.sign(want);
    if (k.steer === 0 || size >= p.holdAbove || p.reckless) return k.steer;
    if (t < k.tapUntil) return k.steer;
    if (t < k.restUntil) return 0;
    k.tapUntil = t + 0.08 + 0.12 * (size / p.holdAbove);
    k.restUntil = k.tapUntil + 0.22 + 0.2 * this.rand();
    return k.steer;
  }

  private hesitant(throttle: number, w: Wish, t: number): number {
    const h = this.hesitate;
    if (t > h.next) {
      h.until = t + 0.6 + this.rand();
      h.next = t + 10 + 10 * this.rand();
    }
    return t < h.until || Math.abs(w.steer) > 0.85 ? 0 : throttle;
  }

  /** Drags to look around now and then, and lets go so the camera drifts home. */
  private mouseLook(t: number, dt: number, speed: number): void {
    const d = this.drag;
    if (t > d.next) {
      d.until = t + 0.5 + 0.6 * this.rand();
      d.rate = (this.rand() < 0.5 ? -1 : 1) * (1.2 + 1.6 * this.rand());
      d.next = d.until + 7 + 8 * this.rand();
    }
    const held = t < d.until;
    stepLook(this.gaze, held ? d.rate * dt : 0, held ? -0.15 * dt : 0, held, speed, dt);
    this.controls.look.yaw = this.gaze.yaw;
    this.controls.look.pitch = this.gaze.pitch;
  }
}

/** Where the pilot wants to go next, from where the craft is. */
function intend(g: Game, leg: Leg, persona: Persona, t: number, w: Wish): void {
  w.pulse = false;
  w.throttle = 1;
  w.climb = 0;
  w.steer = 0;
  if (leg.wish) {
    leg.wish(g, t, w);
    return;
  }
  const c = g.craft;
  const to = leg.to!;
  const dx = to.x - c.x;
  const dz = to.z - c.z;
  if (leg.spiral !== undefined) {
    // Circle the column, a little inside its rim, climbing on the warm air.
    const away = Math.hypot(dx, dz);
    const tangent = Math.atan2(-dx, -dz) + (Math.PI / 2) * clamp(2 - away / 22, 0.4, 1.3);
    w.steer = clamp(-wrapAngle(tangent - c.yaw) * persona.gain, -1, 1);
    w.throttle = 0.5;
    w.climb = 1;
    return;
  }
  const off = wrapAngle(Math.atan2(-dx, -dz) - c.yaw);
  w.steer = clamp(-off * persona.gain, -1, 1);
  w.throttle = Math.abs(off) > 1.4 && !persona.reckless ? 0.3 : 1;
  if (to.y > 4) {
    const below = to.y - c.y;
    w.climb = below > 3 ? 1 : below < -12 ? (persona.reckless ? -1 : -0.6) : 0;
  } else if (c.height > 6) {
    const away = Math.hypot(dx, dz);
    w.climb = c.height > away * 0.5 ? (persona.reckless ? -1 : -0.6) : 0;
  }
  if (leg.pulse !== undefined && Math.hypot(dx, dz, to.y - c.y) < leg.pulse) w.pulse = Math.floor(t * 2) % 3 === 0;
}

export interface Recording {
  persona: string;
  hz: number;
  frames: Frame[];
  /** The legs reached, in order, with the time each began. */
  legs: { label: string; t: number }[];
  finished: boolean;
}

/** Flies a journey at a display refresh rate and records every rendered frame. */
export function record(
  persona: Persona,
  hz: number,
  legs = meridianJourney(),
  game = new Game(glassMeridian),
  limit = 900,
  onFrame?: (game: Game, frame: Frame) => void,
): Recording {
  const hands = new Hands(persona);
  const wish: Wish = { steer: 0, throttle: 0, climb: 0, pulse: false };
  const dt = 1 / hz;
  const frames: Frame[] = [];
  const reached: { label: string; t: number }[] = [];
  let index = 0;
  let t = 0;
  let moved = 0;
  for (; index < legs.length && t < limit; t += dt) {
    const leg = legs[index]!;
    if (reached.length === index) reached.push({ label: leg.label, t });
    if (leg.done(game, t)) {
      index++;
      continue;
    }
    intend(game, leg, persona, t, wish);
    // The title answers the first key; the epilogue the first press after it has played.
    if (leg.label === 'title' && t > 5) game.begin();
    if (leg.label === 'epilogue' && game.phaseTime > 17) game.sailOn();
    const c = game.craft;
    const speed = Math.hypot(c.vx, c.vz);
    // Stopped against stone with the goal behind it, anyone turns away for a moment and goes round.
    if (speed > 3 || t - moved > 4) moved = t;
    if (leg.to && t - moved > 1.5) wish.steer = 1;
    const controls = hands.read(wish, t, dt, speed);
    game.advance(dt, controls);
    const frame = snapshot(game, t, dt, leg.label, controls);
    frames.push(frame);
    onFrame?.(game, frame);
  }
  return { persona: persona.name, hz, frames, legs: reached, finished: index === legs.length };
}

const STONE_REACH = 20;
const nearestStone = newHit();

function snapshot(game: Game, t: number, dt: number, leg: string, controls: Controls): Frame {
  const { craft: c, view: v } = game.sample();
  const stone = game.solids.nearest(c.x, c.y, c.z, STONE_REACH, nearestStone).distance;
  return {
    t, dt, leg, phase: game.phase, focus: game.focus !== null,
    x: c.x, y: c.y, z: c.z, vx: c.vx, vy: c.vy, vz: c.vz, yaw: c.yaw, pitch: c.pitch, roll: c.roll, skim: c.skim, height: c.height,
    px: v.position.x, py: v.position.y, pz: v.position.z, lx: v.look.x, ly: v.look.y, lz: v.look.z, fov: v.fov, camRoll: v.roll, stone: Math.min(stone, STONE_REACH),
    steer: controls.steer, throttle: controls.throttle, ascend: controls.ascend, dive: controls.dive, look: controls.look.yaw,
  };
}

/** A realm game already playing, the craft placed by hand: for single manoeuvres in the real realm. */
export function meridianAt(at: { x: number; z: number; yaw: number; y?: number; speed?: number }, awake: boolean[] = [false, false, false]): Game {
  const progress: Progress = { relays: awake.map((a) => ({ awake: a, conduits: [a, a, a] })), crossed: false };
  const game = new Game(glassMeridian, { progress, craft: { x: at.x, y: at.y ?? 0, z: at.z, yaw: at.yaw } });
  game.phase = 'playing';
  const c = game.craft;
  const speed = at.speed ?? 0;
  Object.assign(c, { vx: -Math.sin(at.yaw) * speed, vz: -Math.cos(at.yaw) * speed });
  if (at.y !== undefined) Object.assign(c, { vy: 0, skim: 0, unfurl: 1, airTime: 1 });
  game.recentre();
  return game;
}
