import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { FEELS } from '../../src/sim/tunings';
import { bodyWorld, placeVoyager } from '../../src/sim/world/body';
import { WorldEye } from '../../src/sim/world/eye';
import { along } from '../../src/sim/world/lines';
import { add, cross, len, norm, POSE0, scale, sub, v3, type Vec3 } from '../../src/sim/world/space';
import { step, STEP } from '../../src/sim/world/step';
import type { Hands } from '../../src/sim/world/voyager';
import { archiveState, createArchive, type ArchiveState, type ArchiveWorld } from '../../src/worlds/archive/play';
import { placed } from '../../src/worlds/archive/places';
import { Steady } from '../../src/worlds/archive/steady';

/** The world as the browser gets it: the same files. */
const text = (name: string) => JSON.parse(readFileSync(`public/archive/${name}`, 'utf8'));
const packed = (name: string): ArrayBuffer => {
  const b = gunzipSync(readFileSync(`public/archive/${name}`));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};
const info = text('world.json');
export const archiveFiles = { info, bin: packed('world.bin.gz'), kit: text('kit.json'), places: placed(info.places, packed('places.bin.gz')) };
export const archive = (): ArchiveWorld => createArchive(archiveFiles);

/** A world past its opening, with the Voyager on a line `s` metres along it, already going the way asked. */
export function on(world: ArchiveWorld, id: string, s: number, sense: 1 | -1): ArchiveState {
  const state = archiveState(world);
  state.story.act = 'visit';
  if (id === 'arm-after') state.gone.delete('arm-after'), state.gone.add('arm');
  const { at, dir } = along(world.lines.get(id)!, POSE0, s);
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
export function watch(world: ArchiveWorld, state: ArchiveState, hands: (state: ArchiveState) => Hands, more: (state: ArchiveState) => boolean): Watched {
  const feel = FEELS[1]!;
  const eye = new WorldEye(state, feel.framing, feel.tuning.cruise, feel.tuning.run);
  const body = bodyWorld(world.body);
  const told: Watched = { clear: 99, at: '', through: [], turn: 0, kick: 0, kicked: '' };
  let steady = new Steady();
  let last: Vec3[] | undefined;
  let spin = v3();
  let lifted = -9;
  let telling: number | undefined;
  for (let k = 0; more(state); k++) {
    const was = state.voyager.at;
    const { risen } = state.scene;
    step(world, state, hands(state), STEP);
    const v = state.voyager;
    const here = `${state.time.toFixed(1)} s, ${v.run?.line ?? v.mode} at ${[v.at.x, v.at.y, v.at.z].map(Math.round).join()}`;
    if (!Number.isFinite(v.at.x + v.at.y + v.at.z) || v.at.y < -15) throw new Error(`lost: ${here}`);
    // The one step in which the rules lift the city, and everyone on it, clear of its flood; the picture starts afresh there.
    if (state.scene.risen !== risen) lifted = k;
    if (k - lifted < 3) {
      last = undefined;
      steady = new Steady();
      continue;
    }
    const hit = world.frame.ray(was, v.at);
    if (hit && hit.part !== 'red-sea' && !hit.part.startsWith('barge') && told.through.length < 5) told.through.push(`${here} through ${hit.part}`);
    if (k % 3 === 0) {
      const { t, part } = world.frame.nearest(v.at, 6);
      // The red sea is meant to be met: it bears a body.
      if (t < told.clear && part !== 'red-sea') (told.clear = t), (told.at = here);
    }
    if (k % 4) continue;
    eye.step(state, world.lines, body, { yaw: 0, pitch: 0 }, 4 * STEP);
    steady.step(eye.view, v, !!state.shot, 4 * STEP);
    const { position, look, up } = eye.view;
    const gaze = norm(sub(look, position));
    const right = norm(cross(gaze, up));
    const now = [gaze, right, cross(right, gaze)];
    // The story's own cuts, there and back, are no kicks.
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
