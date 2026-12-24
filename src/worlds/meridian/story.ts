import { apply, clamp, DEG, dist, lerpV, norm, POSE0, smooth, sub, unapply, v3, type Vec3 } from '../../sim/world/space';
import { loosen, middleOf, say, sound } from '../../sim/world/step';
import { newVoyager } from '../../sim/world/body';
import { earAt } from '../../sim/signal/reach';
import { pathOf } from '../../sim/world/path';
import { windAhead } from '../../sim/world/airs';
import { track } from '../../sim/track';
import type { Shot, Story, WorldEvent, WorldPlan, WorldState } from '../../sim/world/types';
import type { Hands } from '../../sim/world/voyager';
import { bayPoint, LANDING_X, QUAY, RIB_NOTES, ribHead, RIBS, ROUTE_RIB, TIERS, uOfX } from './bay';
import { asks, guide, type Guide, newGuide } from './guide';
import { CROWN_LAMP, inHouse } from './house';
import { LAKES } from './panes';
import { onRing as ringAt } from './ring';
import { DRIVE_AT, JAM, lampAt, LAMP_COUNT, LEAN_AFTER, LIT_NOW, SET_ANGLE, SWELL, TILT_AFTER, TILT_NOW, type SlatInfo } from './plan';

/** How fast the ring sinks back to rest once the drive lets it go, radians a second. It comes to rest: while it moves, all of it does. */
const SETTLES = 0.03 * DEG;
/** How near upright a let-go blade must be to drop into its detent. */
const DETENT = 8 * DEG;
/** How far the shard in its shoe can be tilted. */
const RAMP_MOST = 60 * DEG;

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
  /** How far it leans toward what it looks at, 0..1. */
  lean?: number;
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
  /** Where the sea was struck, when, and how hard: 1 is the great blade the drive tears loose. */
  splashes: { at: Vec3; born: number; size: number }[];
  /** When the Voyager last ran into the jammed blade. */
  struck: number;
  /** Organs the Voyager has touched, which answer from then on until they have what they want. */
  woken: Set<string>;
  guide: Guide;
  /** When it was last on its way up to the seat. */
  climbed?: number;
  /** When the last call went out by the crown's lamp. */
  sent?: number;
  /** Parts knocked loose so far, in order. */
  fallen: string[];
  /** Where the slat torn out by the drive is falling, for the descendants to watch. */
  watching?: string | undefined;
  /** Where it is, and then where it went in. */
  fell?: Vec3;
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

const SWELL_LONG = pathOf(SWELL.points).total;
/** The foot of the one rib that leads up, which the people know. */
/** Over the water before the drive's wheel, with the bay behind it. */
const WHEEL_TOP = v3(DRIVE_AT.x - 14, 95, DRIVE_AT.z - 52);
const RIB_FOOT = bayPoint(RIBS[ROUTE_RIB]!, 0, 20);
const toward = (from: Vec3, to: Vec3): number => Math.atan2(-(to.x - from.x), -(to.z - from.z));

/** The observing seats lie on the quay by the landing; the people live on the ledges behind it. */
const UC = uOfX(LANDING_X);
const OBSERVING_SEATS = Array.from({ length: 12 }, (_, i) => bayPoint(UC - 70 + i * 10, 28, QUAY + 1));
const PEOPLE_HOMES = [0, 1, 2, 0, 1, 2, 1, 0].map((tier, i) => bayPoint(UC - 150 + i * 31, TIERS[tier]![0] + 2.5, TIERS[tier]![2]));
/** The slat the drive tears out, and the eight the restart shakes loose, in the order they go. */
export const TORN = 'hanging-0';
export function restartFalls(slats: SlatInfo[]): string[] {
  const still = new Set(LAKES.map((l) => l.slat));
  const pool = slats.filter((s) => s.row > 300 && s.row < 1600 && Math.abs((s.x0 + s.x1) / 2) < 1100 && !still.has(s.id) && s.row !== JAM.row);
  const out: string[] = [];
  for (let i = 0; i < 8; i++) out.push(pool[Math.floor(((i * 0.618 + 0.13) % 1) * pool.length)]!.id);
  return out;
}
const FALL_TIMES = [38, 46, 53, 61, 70, 79, 88, 97];
const GOVERNOR = inHouse(0, 13, 0);
/** The crown lamp sends along the lens axis: as the ring stands after the restart, 10 degrees up to the south. */
const BEAM_DIR = v3(0, Math.sin(LEAN_AFTER), Math.cos(LEAN_AFTER));
/** How far the keeper's carriage lets the Voyager come before it stops its polishing, and how far it must go after. */
const KEEPER_NEAR = 170;
const KEEPER_PAST = 230;

type Key = [number, number, number, number, number, number, number, number];
/** A key of a shot: its second, where the eye is, and a place it looks at. */
const key = (t: number, at: Vec3, to: Vec3, fov: number): Key => [t, at.x, at.y, at.z, to.x, to.y, to.z, fov];
/** A place by the rim once the ring has stood up: degrees round from the crown, metres out from the lamps, metres off the ring's plane. */
function byRim(deg: number, out: number, off: number): Vec3 {
  const r = 1490 + out;
  return ringAt(r * Math.sin(deg * DEG), 500 + r * Math.cos(deg * DEG), off, TILT_AFTER);
}
/**
 * The restart, by its own seconds, each stretch cut to the next. The blades come true, seen from the crown down the
 * glass. Then from the quay among the people, as the roof of the bay lifts and the first light comes in under it. Then
 * from the sea where the Voyager woke: the whole ring standing up against the sunset. Then inside the house, carried by
 * the ring: the room turns round a plumb line that does not, and the Voyager in the seat. The bay again, open. The ring come
 * to rest. The lamps, counted. Then the eye is back in the seat, for the last call.
 */
const QUAY_EYE = bayPoint(UC + 22, 40, QUAY + 3.2);
const TELLING: { from: number; keys: Key[]; carried?: true }[] = [
  { from: 9.5, keys: [key(9, v3(60, 1362, -1452), v3(120, 380, -420), 64), key(25, v3(-60, 1370, -1436), v3(260, 330, -380), 66)] },
  { from: 24, keys: [key(24, QUAY_EYE, v3(QUAY_EYE.x - 100, 34, QUAY_EYE.z - 34), 86), key(46, v3(QUAY_EYE.x - 4, QUAY_EYE.y + 1, QUAY_EYE.z), v3(QUAY_EYE.x - 100, 46, QUAY_EYE.z - 44), 88)] },
  { from: 45, keys: [key(45, v3(2360, 34, 1700), v3(-60, 640, -900), 62), key(62, v3(2230, 43, 1590), v3(20, 725, -760), 66)] },
  // In the ring's own axes, as it carries them.
  { from: 61, carried: true, keys: [key(61, inHouse(-36, 12, 1), inHouse(-4, 13.5, -13), 48), key(75, inHouse(-34, 12, 1), inHouse(-4, 13, -11), 46)] },
  { from: 74, keys: [key(74, v3(QUAY_EYE.x - 6, QUAY_EYE.y, QUAY_EYE.z + 2), v3(QUAY_EYE.x - 100, 56, QUAY_EYE.z - 52), 88), key(90, v3(QUAY_EYE.x - 12, QUAY_EYE.y + 2, QUAY_EYE.z), v3(QUAY_EYE.x - 100, 66, QUAY_EYE.z - 60), 88)] },
  { from: 89, keys: [key(89, v3(1560, 60, -1340), v3(0, 720, -40), 78), key(109, v3(1400, 74, -1400), v3(0, 820, -40), 78)] },
  { from: 108, keys: [key(108, byRim(76, 40, -220), byRim(103, 0, -61), 60), key(113, byRim(89, 20, -210), byRim(103, 0, -61), 56), key(127, byRim(94, 20, -190), byRim(102, 0, -61), 54)] },
];
/** Coming in by the round door, seen from inside: how far off the room's middle that begins. */
const ENTERS = { from: inHouse(-4, 15, -4), to: inHouse(30, 9.5, -15), fov: 54, east: 54 };
/** The way up to the seat, seen across the room, from over the old rain: seconds it stays after. */
const CLIMBS = { from: inHouse(-30, 15, 3), to: inHouse(1, 10, -11), fov: 62, stays: 3 };
const TELLS = TELLING.map(({ from, keys, carried }) => ({ from, carried, track: track(keys) }));
/** Seconds of the restart at which the telling is over and the eye is the player's again. */
export const TOLD = 126;
/** The last call is watched from out over the sea before the crown: the lamp opening over the whole ring, and the sunset behind it. */
const SENT = track([key(0, v3(330, 1990, 20), v3(-20, 1950, -330), 60), key(10, v3(420, 1960, 190), v3(-60, 1840, -340), 62), key(26, v3(560, 1930, 420), v3(-80, 1720, -340), 64)]);
/** Seconds from the end of the telling after which the last call goes by itself, and from the call until it may leave, and must. */
const CALLS_ITSELF = 24;
const MAY_LEAVE = 7;
const MUST_LEAVE = 26;

/** Where the eye rides when the Voyager leaves along the beam, metres from it. */
const LEAVES = { back: 30, over: 6, side: 11 };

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
  const sender = plan.ears.find((e) => e.id === 'sender')!;
  const slatIds = plan.slats.map((s) => s.id);
  const jamIds = plan.slats.filter((s) => s.row === JAM.row && s.x0 > 900 && s.x0 < 1000).map((s) => s.id);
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
      splashes: [],
      struck: -Infinity,
      woken: new Set(),
      guide: newGuide(),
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
      if (job === 'ramp') return (state.angles.get('ramp') ?? 0) >= RAMP_MOST;
      if (job === 'slat' || job === 'jam') return s.restart !== undefined;
      if (job === 'restart') return s.restart !== undefined;
      if (job === 'send') return !state.story.beats.has('risen') || s.sent !== undefined;
      return job === 'still';
    },

    asks: (state, ear) => asks(plan, state, state.scene.woken, earJob.get(ear)!) > 0,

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

      // The opening: the picture first, and the words well after it.
      if (now > 9 && act(state) === 'arrival') say(plan, state, 'instructions');
      if (now > 22 && !s.returned) say(plan, state, 'first-sight');
      if (v.touch.medium === 'water' && state.inside.has('shards') && beat(state, 'shards')) {
        say(plan, state, 'shards');
        setAct(state, 'shards');
      }

      // The wind that brought it in from the sea has done its work once it is down.
      if (v.touch.medium !== 'air') for (const id of ['sunward', 'round']) state.lulled.add(id);

      // The way in from the sea may pass near the crown; only standing on it, or running onto it, arrives there.
      if (v.touch.medium === 'structure' && state.inside.has('crown') && beat(state, 'crown')) setAct(state, 'crown');

      // The jammed slat swings back unless a carrier holds it open; the hanging ones dangle and turn in the wind.
      for (const id of jamIds) {
        const held = state.ears.get(`${id}-w`)?.hearing || state.ears.get(`${id}-e`)?.hearing;
        const a = state.angles.get(id) ?? JAM.rest;
        // Nobody called to it: it is struck, and gives, and takes most of the Voyager's way for it.
        const up = v.run?.line === 'm900' ? JAM.row - unapply(ringPose(state), v.at).y : Infinity;
        if (!held && up > 0 && up < 34 && a < JAM.open - 20 * DEG && now - s.struck > 3) {
          s.struck = now;
          sound(state, 'clunk', v.at, 90, 1);
          for (const k of ['vx', 'vy', 'vz'] as const) v.body[k] *= 0.4;
        }
        if (now - s.struck < 3) state.angles.set(id, Math.min(JAM.open, a + 220 * DEG * dt));
        else state.angles.set(id, held ? Math.min(JAM.open, a + 30 * DEG * dt) : Math.max(JAM.rest, a - 12 * DEG * dt));
      }
      for (let i = 0; i < 3; i++) if (!state.free.has(`hanging-${i}`)) state.angles.set(`hanging-${i}`, 90 * DEG + Math.sin(now * 0.15 + i * 2) * 4 * DEG);

      ribs(state);
      keeper(plan, state, dt);
      people(state, dt);
      restart(state, dt);
      state.swells = state.swells.filter((w) => (now - w.born) * w.speed < SWELL_LONG);
      s.splashes = s.splashes.filter((p) => now - p.born < 14);
      if (!s.returned) guide(plan, state, s.guide, dt);
      // Once the Voyager has shown an organ it goes on glowing, as one that was touched does.
      if (s.guide.called === now && state.ears.has(s.guide.id)) s.woken.add(s.guide.id);
      // While something great falls, that is what there is to look at.
      const falling = s.watching && state.free.get(s.watching);
      if (falling) {
        s.fell = middleOf(falling);
        state.heed = { at: s.fell, pull: 1 };
      }
      // The swell carries it by the ribs, and it shows them to the player.
      if (state.swells.length && !s.watching && !v.ride && v.at.y < 40 && v.at.x > 380 && v.touch.medium === 'water') {
        const u = uOfX(v.at.x) + 150;
        const i = RIBS.reduce((near, r, k) => (Math.abs(r - u) < Math.abs(RIBS[near]! - u) ? k : near), 0);
        state.heed = { at: ribHead(i), pull: 0.75, carried: true };
      }
      // Where the wind falls away with it to the bay, it looks down the way it is going, and the eye with it; low over the
      // water, at the great wheel that stands in it before the ribs.
      if (act(state) === 'arrival' && v.touch.medium === 'air') {
        const on = windAhead(plan.winds, v.at, 190, state.lulled);
        if (on && (on.dir.y < -0.25 || (v.at.y < 150 && v.at.z < -300))) state.heed = { at: v.at.y > 150 ? on.at : WHEEL_TOP, pull: 0.7, carried: true };
      }
      state.shot = watched(state);

      // The ring: the drive's lean settles back; the restart sets the tilt itself.
      if (s.restart === undefined && !s.returned && !state.story.beats.has('beam')) {
        if (!state.ears.get('drive')?.hearing) s.tilt = Math.min(TILT_NOW, s.tilt + SETTLES * dt);
      }
      const wobble = now - s.shudder < 1.2 ? Math.sin((now - s.shudder) * 40) * 0.0004 * (1.2 - (now - s.shudder)) : 0;
      state.angles.set('ring', s.tilt + wobble);

      depart(plan, state, hands, dt);
    },
  };

  function handle(plan: WorldPlan, state: WorldState<MeridianScene>, e: WorldEvent, dt: number): void {
    const s = state.scene;
    switch (e.kind) {
      case 'tap': {
        const job = earJob.get(e.ear)?.job;
        s.woken.add(e.ear);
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
        if (ear.job === 'ramp') state.angles.set('ramp', Math.min(RAMP_MOST, (state.angles.get('ramp') ?? 0) + 14 * DEG * dt));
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
            loosen(plan, state, TORN, v3(0.01, 0, 0.05));
            s.fallen.push(TORN);
            sound(state, 'tear', apply(state.poses.get(TORN) ?? POSE0, v3(96, 702, 0)), 300, 1);
            sound(state, 'clunk', state.voyager.at, 60, 1);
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
        if (e.ear === 'sender') send(state);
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
        if (e.place === 'wound' && beat(state, 'wound')) {
          setAct(state, 'bays');
          if (!s.returned) say(plan, state, 'lakes');
        }
        if (e.place === 'street' && beat(state, 'bays') && !s.returned) say(plan, state, 'bays');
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
        const at = middleOf(body);
        at.y = 0;
        sound(state, 'splash', at, 50, 1);
        s.splashes.push({ at, born: state.time, size: e.part === TORN ? 1 : 0.6 });
        if (e.part === TORN) state.swells.push({ ...SWELL, born: state.time });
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
    const near = state.inside.has('harbour');
    const rc = s.restartClock;
    const falling = s.watching ? state.free.get(s.watching) : undefined;
    s.people.forEach((p, i) => {
      if (s.returned) return;
      const goSeat = s.restart !== undefined && rc > 92 + i * 3;
      if (goSeat) {
        p.seat ??= OBSERVING_SEATS[(i * 5) % 12]!;
        const d = dist(p.at, p.seat);
        if (d > 0.5) {
          p.pose = 'walk';
          p.at = lerpV(p.at, p.seat, Math.min(1, (1.6 * dt) / d));
          p.yaw = toward(p.at, p.seat);
        } else {
          p.pose = 'lie';
          p.yaw = Math.PI; // lying back, looking up through the lens to the south
        }
        return;
      }
      let target: number | undefined;
      if (falling) target = toward(p.at, middleOf(falling));
      else if (s.driveLocked && !state.story.beats.has('wound') && s.restart === undefined) target = toward(p.at, RIB_FOOT);
      else if (near) target = -Math.PI / 2; // face east, away from the lens
      // After the swell they all lean one way: to the one rib that leads up.
      p.lean = clamp((p.lean ?? 0) + (s.driveLocked && !falling && target !== undefined && !state.story.beats.has('wound') ? dt : -dt) / 2, 0, 1);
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
    if (s.watching && !falling) s.watching = undefined;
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
    // The rain in the house's fold runs out over the floor as it comes level: nothing left to float on.
    if (rc >= 31) state.gone.add('pool');
    if (rc >= 31 && once('walkway-torn')) {
      s.walkway = false;
      state.gone.add('walkway');
      sound(state, 'tear', v3(1400, 12, -30), 200, 0.8);
    }
    // The weight comes off the bay from the east: each rib the Voyager woke sings as it is let go.
    RIBS.forEach((_, i) => {
      if (rc >= 33 + (RIBS.length - 1 - i) * 0.7 && state.story.beats.has(`rib-${i}`) && once(`rib-${i}-freed`)) ring(state, i);
    });
    if (s.tilt > -40 * DEG && once('curtain')) {
      s.curtain = state.time;
      sound(state, 'curtain', v3(700, 120, -450), 30, 1);
    }
    FALL_TIMES.forEach((t, i) => {
      const id = falls[i]!;
      if (rc >= t && once(`fall-${i}`) && !state.gone.has(id)) {
        loosen(plan, state, id, v3(0.03 * (i % 3), 0, 0.12));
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
    if (rc >= TOLD) beat(state, 'risen');
    if (rc >= TOLD + CALLS_ITSELF && s.sent === undefined) send(state);
    if (s.sent !== undefined) {
      s.crownLamp = Math.min(1, s.crownLamp + dt * 0.7);
      s.beam = s.crownLamp;
      if (state.time - s.sent > 1.5 && once('beam')) {
        say(plan, state, 'beam');
        setAct(state, 'after');
      }
    }
  }

  /** The last call goes up through the house to the lamp on it, and out. */
  function send(state: WorldState<MeridianScene>): void {
    state.scene.sent = state.time;
    sound(state, 'clack', earAt(state, sender), 180, 0.8);
  }

  /**
   * The eye of the story: the telling of the restart, the call going out, and, when the Voyager leaves along the beam,
   * before it, looking back at the whole ring.
   */
  function watched(state: WorldState<MeridianScene>): Shot | undefined {
    const s = state.scene;
    if (s.returned || (s.restart !== undefined && s.restart < 0)) return undefined;
    if (s.restart === undefined) return climbs(state) ?? torn(state);
    const shown = (at: number[], cut: number): Shot => ({ position: v3(at[0], at[1], at[2]), gaze: norm(v3(at[3]! - at[0]!, at[4]! - at[1]!, at[5]! - at[2]!)), fov: at[6]!, cut });
    if (s.sent === undefined || state.time - s.sent < 1.2) {
      const rc = 8 + (state.time - s.restart);
      if (rc < TELLS[0]!.from || rc >= TOLD) return undefined;
      let k = 0;
      while (k < TELLS.length - 1 && rc >= TELLS[k + 1]!.from) k++;
      const { carried, track: seen } = TELLS[k]!;
      const at = seen.at(rc) as number[];
      if (!carried) return shown(at, k);
      const [eye, to] = [onRing(state, v3(at[0], at[1], at[2])), onRing(state, v3(at[3], at[4], at[5]))];
      return shown([eye.x, eye.y, eye.z, to.x, to.y, to.z, at[6]!], k);
    }
    const shot = shown(SENT.at(state.time - s.sent) as number[], TELLS.length);
    if (s.departed === undefined) return shot;
    const { at } = state.voyager;
    const t = state.time - s.departed;
    const gone = smooth(t / 5);
    // Out ahead of the Voyager, looking back: the ring falls away behind it, with the sunset beyond, all the way.
    const yaw = Math.PI - 0.55 * (1 - smooth(t / 12));
    const down = Math.min(0.85, Math.atan2(at.y - 1000, Math.max(at.z, 0) + 500));
    const way = v3(-Math.sin(yaw) * Math.cos(down), -Math.sin(down), Math.cos(yaw) * Math.cos(down));
    const beside = { x: Math.cos(yaw), z: Math.sin(yaw) };
    const beyond = v3(at.x - way.x * LEAVES.back - beside.x * LEAVES.side, at.y - way.y * LEAVES.back + LEAVES.over, at.z - way.z * LEAVES.back - beside.z * LEAVES.side);
    return { ...shot, position: lerpV(shot.position, beyond, gone), gaze: norm(lerpV(shot.gaze, way, gone)) };
  }

  /** In by the door, and up the stalk to the seat. */
  function climbs(state: WorldState<MeridianScene>): Shot | undefined {
    const v = state.voyager;
    if (v.run?.line === 'rim' && v.at.x < ENTERS.east) return inside(state, ENTERS, TELLS.length + 2);
    if (v.run?.line === 'to-the-seat') state.scene.climbed = state.time;
    if (state.time - (state.scene.climbed ?? -Infinity) > CLIMBS.stays) return undefined;
    return inside(state, CLIMBS, TELLS.length + 1);
  }
  /** A view of the room, as the ring carries it. */
  function inside(state: WorldState<MeridianScene>, view: { from: Vec3; to: Vec3; fov: number }, cut: number): Shot {
    const [position, to] = [onRing(state, view.from), onRing(state, view.to)];
    return { position, gaze: norm(sub(to, position)), fov: view.fov, cut };
  }

  /**
   * The great blade coming down: from low behind the Voyager, with the blade over it, all the way to the sea, and then
   * the swell it raises, until that has the Voyager on its back.
   */
  function torn(state: WorldState<MeridianScene>): Shot | undefined {
    const s = state.scene;
    const v = state.voyager;
    if (!s.fell || v.at.y > 40 || v.ride) return undefined;
    const splash = s.splashes.find((p) => p.size === 1);
    if (!s.watching && !splash) return undefined;
    const since = splash ? state.time - splash.born : 0;
    if (since > 7 || (splash && Math.hypot(v.vel.x, v.vel.z) > 14)) return undefined;
    const flat = Math.hypot(s.fell.x - v.at.x, s.fell.z - v.at.z);
    if (flat < 25 || flat > 900) return undefined;
    // As the swell comes the eye goes on round to the left, by the lens and its stars, to where it will be carried.
    const round = 0.45 * smooth((since - 2.5) / 4);
    const [cos, sin] = [Math.cos(round), Math.sin(round)];
    const [wx, wz] = [(s.fell.x - v.at.x) / flat, (s.fell.z - v.at.z) / flat];
    const way = v3(wx * cos + wz * sin, 0, wz * cos - wx * sin);
    const over = splash ? 40 * (1 - smooth(since / 4)) : s.fell.y;
    // Halfway between the Voyager's place in the frame and the blade's.
    const pitch = Math.max(0.03, 0.52 * Math.atan2(over, flat));
    const beside = 3.2;
    return { position: v3(v.at.x - way.x * 12 - way.z * beside, Math.max(1.6, v.at.y + 0.9), v.at.z - way.z * 12 + way.x * beside), gaze: v3(way.x * Math.cos(pitch), Math.sin(pitch), way.z * Math.cos(pitch)), fov: 62 + 18 * Math.min(1, pitch / 0.5) };
  }

  function depart(plan: WorldPlan, state: WorldState<MeridianScene>, hands: Hands, _dt: number): void {
    const s = state.scene;
    const v = state.voyager;
    if (state.story.beats.has('beam') && !s.returned) {
      const sent = state.time - (s.sent ?? state.time);
      if (sent > MAY_LEAVE) say(plan, state, 'view-back');
      const atCrown = v.mode === 'seat' || state.inside.has('crown') || state.inside.has('house');
      // Any push sends it off along the light. The light takes it in the end by itself.
      const goes = hands.leap || hands.throttle > 0.1;
      if (s.departed === undefined && atCrown && (goes ? sent > MAY_LEAVE + 2 : sent > MUST_LEAVE)) {
        s.departed = state.time;
        s.departFrom = { ...v.at };
        say(plan, state, 'departing');
      }
    }
    if (s.departed !== undefined && !s.returned) {
      const t = state.time - s.departed;
      v.mode = 'adrift';
      delete v.on;
      delete v.seat;
      // Up into the lamp, and out along its beam.
      const lamp = onRing(state, CROWN_LAMP);
      const out = Math.max(0, t - 1.5);
      const ahead = 6 * out * out;
      const from = lerpV(s.departFrom!, lamp, smooth(t / 2.5));
      v.at = v3(from.x, from.y + BEAM_DIR.y * ahead, from.z + BEAM_DIR.z * ahead);
      v.vel = v3(0, BEAM_DIR.y * 12 * out, BEAM_DIR.z * 12 * out);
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
  state.voyager = { ...newVoyager(plan), signal: v.signal };
  state.inside.clear();
  state.lulled.clear();
  state.story.beats.delete('departed');
}

/** The world as the restart leaves it: tilted to 22 degrees, the lens set, nine slats gone, the beam on. */
export function afterRestart(plan: WorldPlan & { slats: SlatInfo[] }, state: WorldState<MeridianScene>): void {
  const s = state.scene;
  s.tilt = TILT_AFTER;
  state.angles.set('ring', TILT_AFTER);
  state.gone.add('pool');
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
  s.sent ??= -1000;
  s.restartClock = 200;
  for (const b of ['shards', 'descendants', 'drive-broke', 'wound', 'bays', 'seat', 'latched', 'lens-set', 'twenty-three', 'risen', 'beam', 'crown']) state.story.beats.add(b);
  s.people.forEach((p, i) => {
    if (i < 6) {
      p.seat = OBSERVING_SEATS[(i * 5) % 12]!;
      p.at = { ...p.seat };
      p.pose = 'lie';
      p.yaw = Math.PI;
    }
  });
}
