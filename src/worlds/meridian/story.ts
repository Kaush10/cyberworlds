import { apply, DEG, dist, lerpV, norm, POSE0, smooth, v3, type Vec3 } from '../../sim/world/space';
import { loosen, middleOf, say, sound } from '../../sim/world/step';
import { pathOf } from '../../sim/world/path';
import { track } from '../../sim/track';
import type { Goal } from '../../sim/world/guide';
import type { Shot, Story, WorldEvent, WorldState } from '../../sim/world/types';
import { bayPoint, LANDING_X, QUAY, uOfX } from './bay';
import { type Descendants, newDescendants, stepDescendants } from './descendants';
import { CROWN_LAMP, inHouse } from './house';
import { LAKES } from './panes';
import { LEAN_AFTER, type MeridianPlan, PINION_EYE, SET_ANGLE, SWELL, TEAR_MIDDLE, TILT_AFTER, TILT_NOW, type SlatInfo } from './plan';

/**
 * What happens at the Meridian. Pure: it reads the step's events and writes the world's angles, people and words. In by
 * the gap in the lens; the old drive at the water; the governor at the crown, which stands the whole ring up; and out
 * along the beam the crown's lamp sends.
 */
export interface MeridianScene {
  /** The crown lamp, 0 dark .. 1 open, and the beam it sends. */
  crownLamp: number;
  beam: number;
  /** How far the drive's wheel has turned, radians. */
  pinion: number;
  /** 0 broken glitter .. 1 one even sheet. */
  lensSet: number;
  /** When the ages of rain in the leaning glass came down at once, as it passed 40 degrees. */
  curtain?: number;
  /** Those who live along the harbour. */
  descendants: Descendants;
  /** The ring's tilt. */
  tilt: number;
  /** When the governor latched. */
  restart?: number;
  /** The blades' angles as the restart found them. */
  before: Record<string, number>;
  /** Where the sea was struck, when, and how hard: 1 is the great blade the drive tears loose. */
  splashes: { at: Vec3; born: number; size: number }[];
  /** Where the great blade is as it falls, and then where it went in. */
  fell?: Vec3;
  /** When the light went out from the crown. */
  sent?: number;
  /** When the light took the Voyager, and from where. */
  left?: { when: number; from: Vec3 };
  lastGroan: number;
}

export const ACTS = ['arrival', 'shards', 'crown', 'restart', 'after', 'departed'] as const;
export type Act = (typeof ACTS)[number];

const SWELL_LONG = pathOf(SWELL.points).total;
/** The slat the drive tears out, and the eight the restart shakes loose, in the order they go. */
export const TORN = 'hanging-0';
export function restartFalls(slats: SlatInfo[]): string[] {
  const still = new Set(LAKES.map((l) => l.slat));
  const pool = slats.filter((s) => s.row > 300 && s.row < 1600 && Math.abs((s.x0 + s.x1) / 2) < 1100 && !still.has(s.id));
  return Array.from({ length: 8 }, (_, i) => pool[Math.floor(((i * 0.618 + 0.13) % 1) * pool.length)]!.id);
}
const GOVERNOR = inHouse(0, 13, 0);
/** The crown lamp sends along the lens axis: as the ring stands after the restart, 10 degrees up to the south. */
export const BEAM_DIR = v3(0, Math.sin(LEAN_AFTER), Math.cos(LEAN_AFTER));
/** How far out along the beam from its lamp one flies into it, and how near takes hold. */
const INTO = 130;
const TAKES = 170;

/** Seconds from the governor's answer until the ring stands, and when each part of it happens. */
export const RISEN = 42;
const TURNS = { from: 8, to: 38 };
const FALLS = [12, 15, 18, 21, 25, 29, 32, 35];
/** Seconds after it stands until the light goes out, and that the light is watched. */
const SENDS = 1.5;
const WATCHED = 8;

type Key = [number, number, number, number, number, number, number, number];
/** A key of a shot: its second, where the eye is, and a place it looks at. */
const key = (t: number, at: Vec3, to: Vec3, fov: number): Key => [t, at.x, at.y, at.z, to.x, to.y, to.z, fov];
/**
 * The restart, each stretch cut to the next. From among the blades as they come true across the sunset; from the quay
 * among the people as the roof of the bay lifts and the light comes in under it; from the sea, the whole ring standing up
 * against the evening; and from the water at its foot, come to rest.
 */
const QUAY_EYE = bayPoint(uOfX(LANDING_X) + 22, 40, QUAY + 3.2);
const TELLS = ([
  [0.8, key(0, v3(425, 326, -305), v3(-180, 425, -1105), 70), key(8, v3(375, 336, -365), v3(-220, 440, -1165), 66)],
  [8, key(8, QUAY_EYE, v3(QUAY_EYE.x - 100, 34, QUAY_EYE.z - 34), 86), key(16, v3(QUAY_EYE.x - 4, QUAY_EYE.y + 1, QUAY_EYE.z), v3(QUAY_EYE.x - 100, 46, QUAY_EYE.z - 44), 88)],
  [16, key(16, v3(2330, 30, 1680), v3(-60, 777, -900), 40), key(33, v3(2200, 36, 1560), v3(0, 850, -800), 43)],
  [33, key(33, v3(1560, 60, -1340), v3(0, 720, -40), 78), key(RISEN, v3(1400, 74, -1400), v3(0, 820, -40), 78)],
] as [number, ...Key[]][]).map(([from, ...keys]) => ({ from, track: track(keys) }));
/** The light going out is watched from over the sea before the crown: the lamp opening over the whole ring. */
const SENT = track([key(0, v3(330, 1990, 20), v3(-20, 1950, -330), 60), key(WATCHED, v3(420, 1960, 190), v3(-60, 1840, -340), 62)]);
/** Where the eye rides when the Voyager leaves along the beam, metres from it. */
const LEAVES = { back: 30, over: 6, side: 11 };

function setAct(state: WorldState, next: Act): void {
  if (ACTS.indexOf(next) <= ACTS.indexOf(state.story.act as Act)) return;
  state.story.act = next;
  state.story.since = 0;
}
const once = (state: WorldState, beat: string): boolean => !state.story.beats.has(beat) && !!state.story.beats.add(beat);
const onRing = (state: WorldState, local: Vec3): Vec3 => apply(state.poses.get('ring') ?? POSE0, local);
/** Where one flies into the beam. */
const intoBeam = (state: WorldState): Vec3 => onRing(state, v3(CROWN_LAMP.x, CROWN_LAMP.y, CROWN_LAMP.z + INTO));

export function meridianStory(plan: MeridianPlan): Story<MeridianScene> {
  const falls = restartFalls(plan.slats);
  const governor = plan.ears.find((e) => e.id === 'governor')!;

  function happens(state: WorldState<MeridianScene>, e: WorldEvent, dt: number): void {
    const s = state.scene;
    if (e.kind === 'heard' && e.ear === 'drive') {
      s.pinion += 0.9 * dt;
      if (state.time - s.lastGroan > 2.5) groans(state, 55, 0.7);
    } else if (e.kind === 'latched' && e.ear === 'drive') {
      // It moves, and the blade that hung by one end over the sunset goes.
      state.story.beats.add('drive-broke');
      loosen(plan, state, TORN, v3(0.01, 0, 0.05));
      sound(state, 'tear', apply(state.poses.get(TORN)!, v3(96, 702, 0)), 300, 1);
      setAct(state, 'crown');
    } else if (e.kind === 'latched' && e.ear === 'governor') {
      s.restart = state.time;
      state.story.beats.add('latched');
      setAct(state, 'restart');
    } else if (e.kind === 'enter' && e.place === 'harbour' && once(state, 'descendants')) say(plan, state, 'descendants');
    else if (e.kind === 'splash') {
      const at = { ...middleOf(state.free.get(e.part)!), y: 0 };
      sound(state, 'splash', at, 50, 1);
      s.splashes.push({ at, born: state.time, size: e.part === TORN ? 1 : 0.6 });
      if (e.part !== TORN) return;
      state.swells.push({ ...SWELL, born: state.time });
      say(plan, state, 'slat-falls');
    }
  }

  function groans(state: WorldState<MeridianScene>, pitch: number, gain: number): void {
    state.scene.lastGroan = state.time;
    sound(state, 'groan', onRing(state, GOVERNOR), pitch, gain);
  }

  /** The blades come true from the crown outward and down, and then the ring stands up. */
  function restarts(state: WorldState<MeridianScene>): void {
    const s = state.scene;
    const { act } = state.story;
    if (s.restart === undefined || act !== 'restart') return;
    const t = state.time - s.restart;
    if (!Object.keys(s.before).length) for (const { id } of plan.slats) s.before[id] = state.angles.get(id) ?? 0;
    let set = 0;
    for (const { id, row, x0, x1 } of plan.slats) {
      if (state.gone.has(id) || state.free.has(id)) continue;
      const k = smooth((t - ((2000 - row) / 260 + Math.abs(x0 + x1) / 3600)) / 1.6);
      state.angles.set(id, s.before[id]! + (SET_ANGLE - s.before[id]!) * k);
      set += k;
    }
    s.lensSet = set / plan.slats.length;
    s.pinion += 0.004;
    s.tilt = TILT_NOW + (TILT_AFTER - TILT_NOW) * smooth((t - TURNS.from) / (TURNS.to - TURNS.from));
    if (t > TURNS.from && t < TURNS.to && state.time - s.lastGroan > 9) groans(state, 45, 1);
    if (t > TURNS.from && !state.gone.has('walkway')) state.gone.add('walkway');
    if (s.tilt > -40 * DEG && once(state, 'curtain')) {
      s.curtain = state.time;
      sound(state, 'curtain', v3(700, 120, -450), 30, 1);
    }
    FALLS.forEach((at, i) => {
      const id = falls[i]!;
      if (t >= at && !state.gone.has(id) && !state.free.has(id)) loosen(plan, state, id, v3(0.03 * (i % 3), 0, 0.12));
    });
    if (t < RISEN + SENDS) return;
    s.sent = state.time;
    state.story.beats.add('beam');
    say(plan, state, 'beam');
    setAct(state, 'after');
  }

  /** The eye of the story: the great blade's fall, the telling of the restart, the light going out, and the way off along it. */
  function watched(state: WorldState<MeridianScene>): Shot | undefined {
    const s = state.scene;
    if (s.left) return leaving(state, s.left.when);
    if (s.sent !== undefined) return state.time - s.sent < WATCHED ? shown(SENT.at(state.time - s.sent), TELLS.length) : undefined;
    if (s.restart === undefined) return torn(state);
    const t = state.time - s.restart;
    const k = TELLS.findLastIndex(({ from }) => t >= from);
    return k < 0 ? undefined : shown(TELLS[k]!.track.at(t), k);
  }
  const shown = (at: readonly number[], cut: number): Shot => ({ position: v3(at[0], at[1], at[2]), gaze: norm(v3(at[3]! - at[0]!, at[4]! - at[1]!, at[5]! - at[2]!)), fov: at[6]!, cut });

  /** From low behind the Voyager, with the blade over it, all the way to the sea. */
  function torn(state: WorldState<MeridianScene>): Shot | undefined {
    const { voyager: v, scene: s } = state;
    const splash = s.splashes.find((p) => p.size === 1);
    if (!s.fell || (splash && state.time - splash.born > 5)) return undefined;
    const flat = Math.hypot(s.fell.x - v.at.x, s.fell.z - v.at.z);
    if (flat < 25 || flat > 900) return undefined;
    const way = v3((s.fell.x - v.at.x) / flat, 0, (s.fell.z - v.at.z) / flat);
    const over = splash ? 40 * (1 - smooth((state.time - splash.born) / 4)) : s.fell.y;
    // Halfway between the Voyager's place in the frame and the blade's.
    const pitch = Math.max(0.03, 0.52 * Math.atan2(over, flat));
    return {
      position: v3(v.at.x - way.x * 12 - way.z * 3.2, Math.max(1.6, v.at.y + 0.9), v.at.z - way.z * 12 + way.x * 3.2),
      gaze: v3(way.x * Math.cos(pitch), Math.sin(pitch), way.z * Math.cos(pitch)),
      fov: 62 + 18 * Math.min(1, pitch / 0.5),
    };
  }

  /** Out ahead of the Voyager, looking back: the ring falls away behind it, and the sunset comes up over its crown. */
  function leaving(state: WorldState<MeridianScene>, when: number): Shot {
    const { at } = state.voyager;
    const t = state.time - when;
    const yaw = Math.PI - 0.55 + 0.25 * smooth(t / 12);
    // Down on the glass at first; then the gaze lifts, and there is the whole evening behind the ring.
    const on = smooth((t - 4) / 8);
    const down = Math.min(0.85, Math.atan2(at.y - 1000, Math.max(at.z, 0) + 500)) * (1 - on) + 0.3 * on;
    const way = v3(-Math.sin(yaw) * Math.cos(down), -Math.sin(down), Math.cos(yaw) * Math.cos(down));
    return { position: v3(at.x - way.x * LEAVES.back - Math.cos(yaw) * LEAVES.side, at.y - way.y * LEAVES.back + LEAVES.over, at.z - way.z * LEAVES.back - Math.sin(yaw) * LEAVES.side), gaze: norm(way), fov: 62 };
  }

  /** Into the light, and out along it. */
  function leaves(state: WorldState<MeridianScene>): void {
    const { scene: s, voyager: v } = state;
    if (state.story.act !== 'after') return;
    const mouth = intoBeam(state);
    if (!s.left) {
      if (dist(v.at, mouth) > TAKES) return;
      s.left = { when: state.time, from: { ...v.at } };
      say(plan, state, 'departing');
    }
    const t = state.time - s.left.when;
    v.mode = 'adrift';
    delete v.on;
    const from = lerpV(s.left.from, mouth, smooth(t / 2.5));
    const out = Math.max(0, t - 1);
    v.at = v3(from.x, from.y + BEAM_DIR.y * 6 * out * out, from.z + BEAM_DIR.z * 6 * out * out);
    v.vel = v3(0, BEAM_DIR.y * 12 * out, BEAM_DIR.z * 12 * out);
    v.yaw = Math.PI;
    v.lie = { fwd: BEAM_DIR, up: v3(0, BEAM_DIR.z, -BEAM_DIR.y) };
    if (t > 13.5 && once(state, 'departed')) setAct(state, 'departed');
  }

  /** The one next thing. */
  function next(state: WorldState<MeridianScene>): Goal | undefined {
    const { story: { act }, voyager: { mode } } = state;
    if (mode === 'adrift') return undefined;
    if (act === 'arrival') return { id: 'gap', label: 'Fly through the gap in the great lens', at: TEAR_MIDDLE };
    if (act === 'shards') return { id: 'drive', label: 'Wake the old drive', ear: 'drive', at: PINION_EYE };
    if (act === 'crown') return { id: 'governor', label: 'Restart the great ring', ear: 'governor', at: onRing(state, governor.at) };
    if (act === 'after') return { id: 'beam', label: 'Fly into the beam', at: intoBeam(state) };
    return undefined;
  }

  return {
    scene: () => ({ crownLamp: 0, beam: 0, pinion: 0, lensSet: 0, descendants: newDescendants(), tilt: TILT_NOW, before: {}, splashes: [], lastGroan: -Infinity }),
    deaf: (state, ear) => (ear === 'drive' ? state.story.act !== 'shards' : state.story.act !== 'crown'),
    step(_plan, state, _hands, dt) {
      const s = state.scene;
      const { voyager: v, time: now } = state;
      if (state.story.act === 'start') setAct(state, 'arrival');
      for (const e of state.events) happens(state, e, dt);
      if (now > 7) say(plan, state, 'instructions');
      // Through the gap, or by any other way to the water behind the lens.
      if (state.story.act === 'arrival' && (dist(v.at, TEAR_MIDDLE) < 90 || (v.at.z < TEAR_MIDDLE.z + 40 || (v.at.y < 120 && v.at.z < -200)))) {
        state.story.beats.add('shards');
        say(plan, state, 'shards');
        setAct(state, 'shards');
      }
      for (let i = 0; i < 3; i++) if (!state.free.has(`hanging-${i}`)) state.angles.set(`hanging-${i}`, 90 * DEG + Math.sin(now * 0.15 + i * 2) * 4 * DEG);
      const falling = state.free.get(TORN);
      if (falling) s.fell = middleOf(falling);
      restarts(state);
      state.angles.set('ring', s.tilt);
      s.crownLamp = state.story.beats.has('beam') ? Math.min(1, s.crownLamp + dt * 0.7) : 0;
      s.beam = s.crownLamp;
      s.descendants = stepDescendants(s.descendants, state, dt);
      state.swells = state.swells.filter((w) => (now - w.born) * w.speed < SWELL_LONG);
      s.splashes = s.splashes.filter((p) => now - p.born < 14);
      leaves(state);
      state.shot = watched(state);
      state.goal = next(state);
    },
  };
}

/** The world as the restart leaves it: tilted up, the lens set, nine slats gone, the beam on. */
export function afterRestart(plan: MeridianPlan, state: WorldState<MeridianScene>): void {
  const s = state.scene;
  s.tilt = TILT_AFTER;
  state.angles.set('ring', TILT_AFTER);
  for (const info of plan.slats) state.angles.set(info.id, SET_ANGLE);
  for (const id of [TORN, ...restartFalls(plan.slats), 'walkway']) state.gone.add(id);
  Object.assign(s, { lensSet: 1, crownLamp: 1, beam: 1, restart: -1000, sent: -1000, descendants: newDescendants(true) });
  for (const b of ['shards', 'descendants', 'drive-broke', 'latched', 'curtain', 'beam']) state.story.beats.add(b);
  state.story.act = 'after';
}
