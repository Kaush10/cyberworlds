import { apply, clamp, DEG, dist, lerpV, POSE0, qRot, smooth, unapply, v3, type Vec3 } from '../../sim/world/space';
import { loosen, say, sound } from '../../sim/world/step';
import type { Story, WorldEvent, WorldPlan, WorldState } from '../../sim/world/types';
import type { Hands } from '../../sim/world/voyager';
import { bayPoint, LANDING_X, QUAY, RIB_NOTES, ribHead, RIBS, TIERS, uOfX } from './bay';
import { BAY_ROWS, GIMBAL, JAM, lampAt, LAMP_COUNT, LEAN_AFTER, LIT_NOW, SET_ANGLE, TILT_AFTER, TILT_NOW, type SlatInfo } from './plan';

/** How near upright a let-go blade must be to drop into its detent. */
const DETENT = 8 * DEG;

/**
 * What happens at the Meridian. Pure: it reads the step's events and writes the world's angles, lamps, people and words.
 * Every beat happens once, acts only move forward, and every line is set off by a place or an event.
 */

export type Pose = 'stand' | 'walk' | 'lie';
export interface Person {
  id: number;
  at: Vec3;
  home: Vec3;
  /** Heading, radians; 0 faces north. */
  yaw: number;
  pose: Pose;
  seat?: Vec3;
}

export interface MeridianScene {
  /** Lamps lit, counted from the east end of the count. */
  lampsLit: number;
  /** The crown lamp, 0 dark .. 1 open, and the beam it sends with its slow pulse. */
  crownLamp: number;
  beam: number;
  /** Governor wheel and spine, bull gears and pinion, in radians or metres. */
  wheel: number;
  spine: number;
  gear: number;
  pinion: number;
  /** 0 broken glitter .. 1 one even sheet. */
  lensSet: number;
  /** When the light ran down both sides of the rim to the feet. */
  rimFlash: number;
  swell?: { born: number; height: number; speed: number };
  /** When the ages of rain in the leaning glass came down at once, as it passed 40 degrees. */
  curtain?: number;
  /** When each rib last rang under the Voyager, or never. The beats keep which have. */
  ribs: number[];
  /** The rib it is on now, once it has rung, so it rings once a ride. */
  ringing?: string | undefined;
  people: Person[];
  keeper: { theta: number; dir: 1 | -1; paused: number; blink: number; passed: number };
  /** The ring's tilt before wobbles, and the wobble from the drive. */
  tilt: number;
  shudder: number;
  driveHeld: number;
  driveLocked: boolean;
  /** Time the governor latched. */
  restart?: number;
  restartClock: number;
  before: Record<string, number>;
  /** Parts knocked loose so far, in order. */
  fallen: string[];
  /** Where the slat torn out by the drive is falling, for the descendants to watch. */
  watching?: string | undefined;
  walkway: boolean;
  planked: boolean;
  returned: boolean;
  years: number;
  departed?: number | undefined;
  departFrom?: Vec3;
  lastGroan: number;
}

export const ACTS = ['arrival', 'shards', 'foot', 'climb', 'bays', 'crown', 'restart', 'after', 'departed', 'return'] as const;
export type Act = (typeof ACTS)[number];

/** The observing seats lie on the quay by the landing; the people live on the ledges behind it. */
const UC = uOfX(LANDING_X);
const OBSERVING_SEATS = Array.from({ length: 12 }, (_, i) => bayPoint(UC - 70 + i * 10, 28, QUAY + 1));
const PEOPLE_HOMES = [0, 1, 2, 0, 1, 2, 1, 0].map((tier, i) => bayPoint(UC - 150 + i * 31, TIERS[tier]![0] + 2.5, TIERS[tier]![2]));
/** The slat the drive tears out, and the eight the restart shakes loose, in the order they go. */
export const TORN = 'hanging-2';
export function restartFalls(slats: SlatInfo[]): string[] {
  const pool = slats.filter((s) => s.row > 300 && s.row < 1600 && Math.abs((s.x0 + s.x1) / 2) < 1100 && !BAY_ROWS.includes(s.row) && s.row !== JAM.row);
  const out: string[] = [];
  for (let i = 0; i < 8; i++) out.push(pool[Math.floor(((i * 0.618 + 0.13) % 1) * pool.length)]!.id);
  return out;
}
const FALL_TIMES = [38, 46, 53, 61, 70, 79, 88, 97];
const GOVERNOR = GIMBAL;
/** The crown lamp sends along the lens axis: as the ring stands after the restart, 10 degrees up to the south. */
const BEAM_DIR = v3(0, Math.sin(LEAN_AFTER), Math.cos(LEAN_AFTER));
/** How far the keeper's carriage lets the Voyager come before it stops its polishing, and how far it must go after. */
const KEEPER_NEAR = 170;
const KEEPER_PAST = 230;

export const keeperAt = (theta: number): Vec3 => v3(1476 * Math.sin(theta), 500 + 1476 * Math.cos(theta), -64);

export function act(state: WorldState): Act {
  return state.story.act as Act;
}

function setAct(state: WorldState, next: Act): void {
  const now = ACTS.indexOf(state.story.act as Act);
  if (ACTS.indexOf(next) > now) {
    state.story.act = next;
    state.story.since = 0;
  }
}

function beat(state: WorldState, id: string): boolean {
  if (state.story.beats.has(id)) return false;
  state.story.beats.add(id);
  return true;
}

const ringPose = (state: WorldState) => state.poses.get('ring') ?? POSE0;
const onRing = (state: WorldState, local: Vec3): Vec3 => apply(ringPose(state), local);

export function meridianStory(plan: WorldPlan & { slats: SlatInfo[] }): Story<MeridianScene> {
  const slats = plan.slats;
  const falls = restartFalls(plan.slats);
  const slatIds = plan.slats.map((s) => s.id);
  const jamIds = plan.slats.filter((s) => s.row === JAM.row && s.x0 > 900 && s.x0 < 1000).map((s) => s.id);
  const jam = jamIds[0]!;
  const earJob = new Map(plan.ears.map((e) => [e.id, e]));

  return {
    scene: () => ({
      lampsLit: LIT_NOW,
      crownLamp: 0,
      beam: 0,
      wheel: 0,
      spine: 0,
      gear: 0,
      pinion: 0,
      lensSet: 0,
      rimFlash: -Infinity,
      ribs: RIBS.map(() => -Infinity),
      people: PEOPLE_HOMES.map((home, id) => ({ id, at: { ...home }, home, yaw: (id * 1.7) % (2 * Math.PI), pose: 'stand' as Pose })),
      keeper: { theta: 101 * DEG, dir: 1, paused: 0, blink: -Infinity, passed: 0 },
      tilt: TILT_NOW,
      shudder: -Infinity,
      driveHeld: 0,
      driveLocked: false,
      restartClock: 0,
      before: {},
      fallen: [],
      walkway: true,
      planked: false,
      returned: false,
      years: 0,
      lastGroan: -Infinity,
    }),

    deaf(state, ear) {
      const s = state.scene as MeridianScene;
      const job = earJob.get(ear)?.job;
      if (job === 'drive') return s.driveLocked;
      if (job === 'slat' || job === 'jam') return s.restart !== undefined;
      if (job === 'restart') return state.story.beats.has('beam');
      return false;
    },

    blocks(_plan, state, line, at) {
      if (line !== 'm900') return undefined;
      const y = unapply(ringPose(state), at).y;
      const angle = state.angles.get(jam) ?? JAM.rest;
      // The blade strikes the Voyager off the mullion's sky face, back down over the tear.
      if (Math.abs(y - JAM.row) < 12 && Math.abs(angle - JAM.open) > 20 * DEG) return qRot(ringPose(state).q, v3(0, -24, 9));
      return undefined;
    },

    step(plan, state, hands, dt) {
      const s = state.scene;
      const v = state.voyager;
      const now = state.time;
      if (state.story.act === 'start') state.story.act = 'arrival';

      for (const e of state.events) handle(plan, state, e, dt);

      // A blade let go near upright drops into its detent with a click: the bay ladder needs them true.
      for (const slat of slats) {
        const a = state.angles.get(slat.id);
        if (a === undefined || Math.abs(a - SET_ANGLE) > DETENT || a === SET_ANGLE) continue;
        if (state.ears.get(`${slat.id}-e`)?.hearing || state.ears.get(`${slat.id}-w`)?.hearing) continue;
        const turn = 12 * DEG * dt;
        const next = Math.abs(a - SET_ANGLE) <= turn ? SET_ANGLE : a + Math.sign(SET_ANGLE - a) * turn;
        state.angles.set(slat.id, next);
        if (next === SET_ANGLE) sound(state, 'click', apply(state.poses.get(slat.id) ?? POSE0, v3(slat.x1 - 3, slat.row, 0)), 40, 0.6);
      }

      // The opening.
      if (now > 6) say(plan, state, 'instructions');
      if (v.mode === 'seed' && v.at.y < 3300 && s.departed === undefined && !s.returned) say(plan, state, 'first-sight');
      if (v.touch.medium === 'water' && state.inside.has('shards') && beat(state, 'shards')) {
        say(plan, state, 'shards');
        setAct(state, 'shards');
      }

      // The fall from orbit passes the crown; only standing on it, or running onto it, arrives there.
      if (v.touch.medium === 'structure' && state.inside.has('crown') && beat(state, 'crown')) setAct(state, 'crown');

      // The jammed slat swings back unless a carrier holds it open; the hanging ones dangle and turn in the wind.
      for (const id of jamIds) {
        const held = state.ears.get(`${id}-w`)?.hearing || state.ears.get(`${id}-e`)?.hearing;
        const a = state.angles.get(id) ?? JAM.rest;
        state.angles.set(id, held ? Math.min(JAM.open, a + 30 * DEG * dt) : Math.max(JAM.rest, a - 12 * DEG * dt));
      }
      for (let i = 0; i < 3; i++) if (!state.free.has(`hanging-${i}`)) state.angles.set(`hanging-${i}`, 90 * DEG + Math.sin(now * 0.15 + i * 2) * 4 * DEG);

      ribs(state);
      keeper(plan, state, dt);
      people(state, dt);
      restart(state, dt);

      // The ring: the drive's lean settles back; the restart sets the tilt itself.
      if (s.restart === undefined && !s.returned && !state.story.beats.has('beam')) {
        if (!state.ears.get('drive')?.hearing) s.tilt += (TILT_NOW - s.tilt) * Math.min(1, dt * 0.15);
      }
      const wobble = now - s.shudder < 1.2 ? Math.sin((now - s.shudder) * 40) * 0.0004 * (1.2 - (now - s.shudder)) : 0;
      state.angles.set('ring', s.tilt + wobble);
      // The governor house hangs from its gimbal, level at any lean.
      state.angles.set('governor', -(s.tilt + wobble));

      depart(plan, state, hands, dt);
    },
  };

  function handle(plan: WorldPlan, state: WorldState<MeridianScene>, e: WorldEvent, dt: number): void {
    const s = state.scene;
    switch (e.kind) {
      case 'tap': {
        const job = earJob.get(e.ear)?.job;
        if (job === 'drive' && !s.driveLocked) {
          s.pinion += Math.PI / 12;
          s.shudder = state.time;
          sound(state, 'creak', onRing(state, GOVERNOR), 70, 0.8);
        }
        if (job === 'ramp') state.angles.set('ramp', (state.angles.get('ramp') ?? 0) + 1.5 * DEG);
        break;
      }
      case 'heard': {
        const ear = earJob.get(e.ear);
        if (!ear) break;
        if (ear.job === 'ramp') state.angles.set('ramp', Math.min(60 * DEG, (state.angles.get('ramp') ?? 0) + 10 * DEG * dt));
        if (ear.job === 'slat') state.angles.set(ear.part, ((state.angles.get(ear.part) ?? 0) + 30 * DEG * dt) % Math.PI);
        if (ear.job === 'drive' && !s.driveLocked) {
          s.driveHeld += dt;
          s.gear += 0.02 * dt;
          s.pinion += 0.6 * dt;
          s.tilt -= 0.05 * DEG * dt;
          if (state.time - s.lastGroan > 2.5) {
            s.lastGroan = state.time;
            sound(state, 'groan', onRing(state, GOVERNOR), 55, 0.7);
          }
          if (s.driveHeld >= 3 && beat(state, 'drive-broke')) {
            s.driveLocked = true;
            s.watching = TORN;
            loosen(state, TORN, v3(0.02, 0, 0.3));
            s.fallen.push(TORN);
            sound(state, 'tear', apply(state.poses.get(TORN) ?? POSE0, v3(900, 612, 0)), 300, 1);
            sound(state, 'clunk', v3(1600, 16, -255), 60, 1);
          }
        }
        break;
      }
      case 'latched':
        if (e.ear === 'governor' && s.restart === undefined) {
          s.restart = state.time;
          beat(state, 'latched');
          setAct(state, 'restart');
          sound(state, 'clack', state.voyager.at, 90, 1);
        }
        break;
      case 'enter':
        if (e.place === 'harbour') {
          if (s.returned) {
            if (beat(state, 'return-seats')) say(plan, state, 'return-seats');
          } else if (beat(state, 'descendants')) say(plan, state, 'descendants');
          setAct(state, 'foot');
        }
        if (e.place === 'hulls' && !s.returned && beat(state, 'hulls')) say(plan, state, 'hulls');
        if (e.place === 'lamps') say(plan, state, s.returned && s.years >= 1 ? 'return-year' : 'lit-lamps');
        if (e.place === 'wound' && beat(state, 'wound')) setAct(state, 'bays');
        if (e.place === 'bays' && beat(state, 'bays') && !s.returned) say(plan, state, 'bays');
        break;
      case 'seat':
        if (beat(state, 'seat')) say(plan, state, 'seat');
        setAct(state, 'crown');
        break;
      case 'signal': {
        const k = keeperAt(s.keeper.theta);
        if (dist(onRing(state, k), state.voyager.at) < 300 && e.medium !== 'void') s.keeper.blink = state.time;
        break;
      }
      case 'splash': {
        const body = state.free.get(e.part);
        if (!body) break;
        sound(state, 'splash', body.pose.p, 50, 1);
        const p = body.pose.p;
        // Into the deep under the ring it is gone; in the shallows it lies, new glass among the shards.
        const inBasin = Math.abs(p.x) < 1500 && p.z > 0 && p.z < 860;
        if (inBasin) {
          state.gone.add(e.part);
          state.free.delete(e.part);
        } else body.pose = { p: v3(p.x, -0.8, p.z), q: body.pose.q };
        if (e.part === TORN) say(plan, state, 'slat-falls');
        break;
      }
      default:
    }
  }

  /** Going over a rib's head sets it ringing. A rib that has rung once stays woken, and sings again when the ring lifts. */
  function ribs(state: WorldState<MeridianScene>): void {
    const s = state.scene;
    const ride = state.voyager.ride;
    if (!ride) s.ringing = undefined;
    if (!ride?.line.startsWith('rib-') || ride.up.y > -0.5 || s.ringing === ride.line) return;
    s.ringing = ride.line;
    beat(state, ride.line);
    ring(state, Number(ride.line.slice(4)));
  }

  function ring(state: WorldState<MeridianScene>, i: number): void {
    state.scene.ribs[i] = state.time;
    sound(state, 'rib', ribHead(i), RIB_NOTES[i], 1);
  }

  function keeper(plan: WorldPlan, state: WorldState<MeridianScene>, dt: number): void {
    const s = state.scene;
    const k = s.keeper;
    const at = onRing(state, keeperAt(k.theta));
    const d = dist(at, state.voyager.at);
    // Come near and it stops its polishing to watch; go on past and the Voyager has seen what it does.
    if (d < KEEPER_NEAR) {
      k.paused = state.time + 8;
      if (k.passed === 0) k.passed = 1;
    }
    if (k.passed === 1 && d > KEEPER_PAST) {
      k.passed = 2;
      if (!s.returned) say(plan, state, 'keeper');
    }
    if (state.time < k.paused) return;
    // It polishes lamp to lamp, only the lit ones: a few seconds at each, then on.
    const lo = 109.5 * DEG - (s.lampsLit - 1) * (14 / 1490);
    const hi = 109.5 * DEG - 6 * (14 / 1490);
    const stepTheta = 14 / 1490;
    const phase = (state.time % 6) / 6;
    if (phase > 0.7) k.theta += k.dir * (stepTheta / 1.8) * dt;
    if (k.theta > hi) k.dir = -1;
    if (k.theta < lo) k.dir = 1;
    k.theta = clamp(k.theta, lo, hi);
  }

  function people(state: WorldState<MeridianScene>, dt: number): void {
    const s = state.scene;
    const v = state.voyager;
    const near = state.inside.has('harbour');
    const rc = s.restartClock;
    const falling = s.watching ? state.free.get(s.watching) : undefined;
    s.people.forEach((p, i) => {
      if (s.returned) return;
      const goSeat = s.restart !== undefined && rc > 60 + i * 4;
      if (goSeat) {
        p.seat ??= OBSERVING_SEATS[(i * 5) % 12]!;
        const d = dist(p.at, p.seat);
        if (d > 0.5) {
          p.pose = 'walk';
          p.at = lerpV(p.at, p.seat, Math.min(1, (1.6 * dt) / d));
          p.yaw = Math.atan2(-(p.seat.x - p.at.x), -(p.seat.z - p.at.z));
        } else {
          p.pose = 'lie';
          p.yaw = Math.PI; // lying back, looking up through the lens to the south
        }
        return;
      }
      let target: number | undefined;
      if (falling && !falling.rest) target = Math.atan2(-(falling.pose.p.x - p.at.x), -(falling.pose.p.z - p.at.z));
      else if (s.driveLocked && near) target = Math.atan2(-(v.at.x - p.at.x), -(v.at.z - p.at.z));
      else if (near) target = -Math.PI / 2; // face east, away from the lens
      if (target !== undefined) {
        const diff = Math.atan2(Math.sin(target - p.yaw), Math.cos(target - p.yaw));
        p.yaw += clamp(diff, -0.6 * dt, 0.6 * dt);
        p.pose = 'stand';
      } else {
        // Small errands at their doors.
        p.pose = Math.sin(state.time * 0.1 + i) > 0.6 ? 'walk' : 'stand';
        if (p.pose === 'walk') p.at.x = p.home.x + Math.sin(state.time * 0.05 + i) * 8;
      }
    });
    if (falling?.rest) s.watching = undefined;
  }

  function restart(state: WorldState<MeridianScene>, dt: number): void {
    const s = state.scene;
    if (s.returned || state.story.beats.has('beam')) {
      s.crownLamp = Math.min(1, s.crownLamp + dt * 0.5);
      s.beam = s.crownLamp * (0.55 + 0.45 * Math.max(0, Math.sin(state.time * 2 * Math.PI * 0.25)) ** 4);
      return;
    }
    const held = state.ears.get('governor')?.held ?? 0;
    const rc = s.restart === undefined ? held : 8 + (state.time - s.restart);
    const prev = s.restartClock;
    s.restartClock = rc;
    if (rc <= 0) return;
    if (prev <= 0 && Object.keys(s.before).length === 0) for (const id of slatIds) s.before[id] = state.angles.get(id) ?? 0;
    s.wheel = rc * 0.4;
    s.spine = Math.min(rc, 25) * 0.4;
    // The wave of turning runs from the crown outward and down, row by row: about 400 slats in 25 s.
    let set = 0;
    for (const info of plan.slats) {
      if (state.gone.has(info.id) || state.free.has(info.id)) continue;
      const delay = (2000 - info.row) / 85 + Math.abs((info.x0 + info.x1) / 2) / 600;
      const t = smooth((rc - delay) / 2.5);
      const from = s.before[info.id] ?? 0;
      state.angles.set(info.id, from + (SET_ANGLE - from) * t);
      set += t;
    }
    s.lensSet = set / plan.slats.length;
    if (s.restart === undefined) return;
    const once = (id: string) => beat(state, id);
    if (rc >= 25 && once('lens-set')) {
      s.rimFlash = state.time;
      sound(state, 'grind', v3(1512, 0, 0), 40, 1);
      sound(state, 'grind', v3(-1512, 0, 0), 40, 1);
    }
    if (rc >= 30 && rc <= 105) {
      s.tilt = TILT_NOW + (TILT_AFTER - TILT_NOW) * smooth((rc - 30) / 75);
      s.gear = (s.tilt - TILT_NOW) * 6;
      if (state.time - s.lastGroan > 9) {
        s.lastGroan = state.time;
        sound(state, 'groan', onRing(state, GOVERNOR), 45, 1);
      }
    }
    if (rc >= 105) s.tilt = TILT_AFTER;
    if (rc >= 31 && once('walkway-torn')) {
      s.walkway = false;
      state.gone.add('walkway');
      sound(state, 'tear', v3(1400, 12, -30), 200, 0.8);
    }
    // The weight comes off the bay from the east: each rib the Voyager woke sings as it is let go.
    RIBS.forEach((_, i) => {
      if (rc >= 33 + (RIBS.length - 1 - i) * 0.7 && state.story.beats.has(`rib-${i}`) && once(`rib-${i}-freed`)) ring(state, i);
    });
    if (rc >= 35 && !s.swell) s.swell = { born: state.time, height: 1.5, speed: 12 };
    if (s.tilt > -40 * DEG && once('curtain')) {
      s.curtain = state.time;
      sound(state, 'curtain', v3(700, 120, -450), 30, 1);
    }
    FALL_TIMES.forEach((t, i) => {
      const id = falls[i]!;
      if (rc >= t && once(`fall-${i}`) && !state.gone.has(id)) {
        loosen(state, id, v3(0.03 * (i % 3), 0, 0.12));
        s.fallen.push(id);
        sound(state, 'crack', state.poses.get(id)?.p ?? GOVERNOR, 500, 0.6);
      }
    });
    if (rc >= 107 && rc < 111) s.lampsLit = 0;
    if (rc >= 111) {
      const lit = Math.min(LIT_NOW, Math.floor((rc - 111) / 0.6) + 1);
      if (lit > s.lampsLit) sound(state, 'lamp', onRing(state, lampAt(LAMP_COUNT - lit)), 880, 0.3);
      s.lampsLit = lit;
    }
    if (rc >= 111 + LIT_NOW * 0.6 + 0.5 && once('twenty-three')) say(plan, state, 'twenty-three');
    if (rc >= 128) {
      s.crownLamp = Math.min(1, s.crownLamp + dt * 0.5);
      s.beam = s.crownLamp;
      if (once('beam')) {
        say(plan, state, 'beam');
        setAct(state, 'after');
      }
    }
  }

  function depart(plan: WorldPlan, state: WorldState<MeridianScene>, hands: Hands, _dt: number): void {
    const s = state.scene;
    const v = state.voyager;
    if (state.story.beats.has('beam') && !s.returned) {
      if (state.time - (s.restart ?? 0) > 6 + 128 - 8) say(plan, state, 'view-back');
      const ready = state.said.has('view-back');
      const atCrown = v.mode === 'seat' || state.inside.has('crown') || state.inside.has('house');
      if (s.departed === undefined && ready && hands.leap && atCrown) {
        s.departed = state.time;
        s.departFrom = { ...v.at };
        say(plan, state, 'departing');
      }
    }
    if (s.departed !== undefined && !s.returned) {
      const t = state.time - s.departed;
      v.mode = 'seed';
      delete v.on;
      delete v.seat;
      const ahead = 10 * t + 6 * t * t;
      v.at = v3(s.departFrom!.x + BEAM_DIR.x * ahead, s.departFrom!.y + 8 + BEAM_DIR.y * ahead, s.departFrom!.z + BEAM_DIR.z * ahead);
      v.vel = v3(0, BEAM_DIR.y * (10 + 12 * t), BEAM_DIR.z * (10 + 12 * t));
      if (t > 12 && beat(state, 'departed')) setAct(state, 'departed');
    }
  }
}

/** Sets the world as it is when the Voyager comes back after `years`: tilted, looking, a little emptier. */
export function returnTo(plan: WorldPlan & { slats: SlatInfo[] }, state: WorldState<MeridianScene>, years: number): void {
  const s = state.scene;
  afterRestart(plan, state);
  s.returned = true;
  s.years = years;
  s.departed = undefined;
  s.lampsLit = years >= 1 ? LIT_NOW - 1 : LIT_NOW;
  s.planked = true;
  s.people.forEach((p, i) => {
    if (i < 3) {
      p.at = { ...OBSERVING_SEATS[i * 4]! };
      p.pose = 'lie';
      p.yaw = Math.PI;
    } else {
      p.at = { ...p.home };
      p.pose = 'stand';
    }
  });
  state.story.act = 'return';
  state.story.since = 0;
  state.story.beats.add('returned');
  state.said.clear();
  state.queue = [];
  delete state.words;
  const v = state.voyager;
  v.at = { ...plan.start.at };
  v.yaw = plan.start.yaw;
  v.mode = 'seed';
  v.vel = v3();
  delete v.on;
  delete v.run;
  delete v.seat;
  state.inside.clear();
  state.story.beats.delete('departed');
}

/** The world as the restart leaves it: tilted to 22 degrees, the lens set, nine slats gone, the beam on. */
export function afterRestart(plan: WorldPlan & { slats: SlatInfo[] }, state: WorldState<MeridianScene>): void {
  const s = state.scene;
  s.tilt = TILT_AFTER;
  state.angles.set('ring', TILT_AFTER);
  state.angles.set('governor', -TILT_AFTER);
  for (const info of plan.slats) state.angles.set(info.id, SET_ANGLE);
  for (const id of [TORN, ...restartFalls(plan.slats)]) {
    state.gone.add(id);
    state.free.delete(id);
  }
  state.gone.add('walkway');
  s.walkway = false;
  s.driveLocked = true;
  s.lensSet = 1;
  s.lampsLit = LIT_NOW;
  s.crownLamp = 1;
  s.beam = 1;
  s.restart ??= -1000;
  s.restartClock = 200;
  for (const b of ['shards', 'descendants', 'drive-broke', 'wound', 'bays', 'seat', 'latched', 'lens-set', 'twenty-three', 'beam', 'crown']) state.story.beats.add(b);
  s.people.forEach((p, i) => {
    if (i < 6) {
      p.seat = OBSERVING_SEATS[(i * 5) % 12]!;
      p.at = { ...p.seat };
      p.pose = 'lie';
      p.yaw = Math.PI;
    }
  });
}
