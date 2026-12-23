import { slew, STEER_EASE, THROTTLE_EASE } from '../../src/input/shape';
import { Game, STEP, controlsAtRest, type Controls } from '../../src/sim/game';
import type { RealmDefinition } from '../../src/realms/types';
import { onScreen, viewBearing, type Sample, type Silhouette } from './measure';

/** Version one's skiff, folded, as a box: hull, pilot and mast stub. */
export const V1_SILHOUETTE: Silhouette = { length: 5.2, width: 2.4, below: 0.4, above: 1.9 };
const ASPECT = 16 / 9;

/** Still open water, as version one's own tests fly it. */
const openSea = (): RealmDefinition =>
  ({
    id: 'glass-meridian',
    spawn: { x: 0, z: 0, yaw: 0 },
    bounds: { soft: 1e5, hard: 2e5 },
    sea: { waves: [], feltLength: 0, calm: 1, shelter: { x: 0, z: 0, inner: 0, outer: 1 } },
    ground: () => -40,
    islets: [],
    structures: [],
    cliffs: [],
    relays: [],
    streams: [],
    thermals: [],
    vistas: [],
    gate: { at: { x: 0, y: 0, z: 9000, yaw: 0, scale: 1 }, centre: 56, radius: 60, homeward: [{ x: 0, y: 60, z: 9100 }] },
  }) as unknown as RealmDefinition;

/** Keys as functions of time: 1 held, 0 released, -1 the other way. */
export interface Script {
  steer(t: number): number;
  throttle(t: number): number;
  seconds: number;
}

/** Flies version one on open water with keyboard keys, shaped exactly as its keyboard shapes them, sampling every step. */
export function flyV1(script: Script, warm = 0): Sample[] {
  const game = new Game(openSea());
  game.phase = 'playing';
  const keys = { steer: 0, throttle: 0 };
  const controls: Controls = controlsAtRest();
  const out: Sample[] = [];
  const total = warm + script.seconds;
  for (let i = 0; i * STEP < total; i++) {
    const t = i * STEP - warm;
    const s = t < 0 ? 0 : script.steer(t);
    const th = t < 0 ? 1 : script.throttle(t);
    keys.steer = slew(keys.steer, s, STEP, STEER_EASE);
    keys.throttle = slew(keys.throttle, th, STEP, THROTTLE_EASE);
    controls.steer = keys.steer;
    controls.throttle = keys.throttle;
    game.advance(STEP, controls);
    if (t < 0) continue;
    const { craft: c, view } = game.sample();
    const seen = onScreen(view, ASPECT, c, V1_SILHOUETTE);
    out.push({
      t, steer: controls.steer, throttle: controls.throttle,
      x: c.x, y: c.y, z: c.z, speed: Math.hypot(c.vx, c.vz), heading: c.yaw, yawRate: c.yawRate, roll: c.roll,
      camYaw: viewBearing(view), camRoll: view.roll, size: seen.size, screenX: seen.x,
      px: view.position.x, py: view.position.y, pz: view.position.z, lx: view.look.x, ly: view.look.y, lz: view.look.z, fov: view.fov,
    });
  }
  return out;
}
