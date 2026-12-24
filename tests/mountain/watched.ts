import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { FEELS } from '../../src/sim/tunings';
import { bodyWorld, placeVoyager } from '../../src/sim/world/body';
import { WorldEye } from '../../src/sim/world/eye';
import { along } from '../../src/sim/world/lines';
import { add, cross, len, norm, POSE0, scale, sub, v3, type Vec3 } from '../../src/sim/world/space';
import { step, STEP } from '../../src/sim/world/step';
import type { Hands } from '../../src/sim/world/voyager';
import { createMountain, type MountainState, mountainState, type MountainWorld } from '../../src/worlds/mountain/live';
import { type RockInfo, unpackRock } from '../../src/worlds/mountain/rock';

/** The world as the browser gets it: the same files. */
const info = JSON.parse(readFileSync('public/mountain/mountain.json', 'utf8')) as RockInfo;
const b = gunzipSync(readFileSync('public/mountain/rock.bin.gz'));
export const rock = unpackRock(info, b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
let made: MountainWorld | undefined;
export const mountain = (): MountainWorld => (made ??= createMountain(rock));

/** A world past its opening, with the Voyager on a line `s` metres along it, already going the way asked. */
export function on(world: MountainWorld, id: string, s: number, sense: 1 | -1): MountainState {
  const state = mountainState(world);
  state.story.act = 'visit';
  state.story.beats.add('landed');
  const { at, dir } = along(world.lines.get(id)!, state.poses.get(world.lines.get(id)!.part) ?? POSE0, s);
  const vel = scale(dir, sense * 27);
  placeVoyager(state.voyager, add(at, v3(0, 1, 0)), 'lift', Math.atan2(-vel.x, -vel.z));
  Object.assign(state.voyager.body, { vx: vel.x, vy: vel.y, vz: vel.z });
  state.voyager.vel = vel;
  return state;
}

export interface Watched {
  /** Nearest the middle of the body ever came to anything solid, metres, and where. */
  clear: number;
  at: string;
  /** Places it went from one side of something solid to the other. */
  through: string[];
  /** The picture's fastest turn and its worst change of turn from one frame to the next, degrees a second. */
  turn: number;
  kick: number;
  kicked: string;
}

/** Plays while `more` says so, watching what no play may ever do. */
export function watch(world: MountainWorld, state: MountainState, hands: (state: MountainState) => Hands, more: (state: MountainState) => boolean): Watched {
  const feel = FEELS[1]!;
  const eye = new WorldEye(state, feel.framing, feel.tuning.cruise, feel.tuning.run);
  const body = bodyWorld(world.body);
  const told: Watched = { clear: 99, at: '', through: [], turn: 0, kick: 0, kicked: '' };
  let last: Vec3[] | undefined;
  let spin = v3();
  let telling: number | undefined;
  for (let k = 0; more(state); k++) {
    const was = state.voyager.at;
    step(world, state, hands(state), STEP);
    const v = state.voyager;
    const here = `${state.time.toFixed(1)} s, ${v.run?.line ?? v.mode} at ${[v.at.x, v.at.y, v.at.z].map(Math.round).join()}`;
    if (!Number.isFinite(v.at.x + v.at.y + v.at.z) || v.at.y < -15) throw new Error(`lost: ${here}`);
    if (v.mode !== 'adrift') {
      const hit = world.frame.ray(was, v.at);
      if (hit && told.through.length < 5) told.through.push(`${here} through ${hit.part}`);
      // Skimming, the hull rests on the ground under it as it is meant to: only what it meets otherwise is too near.
      if (k % 3 === 0 && v.mode !== 'skim') {
        const { t } = world.frame.nearest(v.at, 6);
        if (t < told.clear) (told.clear = t), (told.at = here);
      }
    }
    if (k % 4) continue;
    eye.step(state, world.lines, body, { yaw: 0, pitch: 0 }, 4 * STEP);
    const { position, look, up } = eye.view;
    const gaze = norm(sub(look, position));
    const right = norm(cross(gaze, up));
    const now = [gaze, right, cross(right, gaze)];
    if (state.shot?.cut !== telling) last = undefined;
    telling = state.shot?.cut;
    if (last) {
      const turned = scale(now.reduce((s, a, j) => add(s, cross(last![j]!, a)), v3()), 90 / (4 * STEP * Math.PI));
      if (k > 360) {
        told.turn = Math.max(told.turn, len(turned));
        const kick = len(sub(turned, spin));
        if (kick > told.kick) (told.kick = kick), (told.kicked = here);
      }
      spin = turned;
    }
    last = now;
  }
  return told;
}
