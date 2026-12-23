import { slew } from '../../src/input/shape';
import { Follow } from '../../src/sim/follow';
import { BEFORE_FRAMINGS, FollowBefore } from './follow-before';
import { STEP } from '../../src/sim/game';
import { newShell, stepShell } from '../../src/sim/shell';
import { handsAtRest, newVoyager, speedOf, stepVoyager, type World } from '../../src/sim/voyager';
import { FEELS } from '../../src/sim/tunings';
import { onScreen, viewBearing, type Sample, type Silhouette } from './measure';
import type { Script } from './v1';

/** The Voyager closed as a hull on the water, as a box. */
export const VOYAGER_SILHOUETTE: Silhouette = { length: 5, width: 3.6, below: 1.5, above: 1.35 };
/** Keyboard steering reaches full in 50 ms: quick enough to read as instant, slow enough never to step. */
export const KEY_STEER = { attack: 0.05, release: 0.05 };
const ASPECT = 16 / 9;

/** Open, still water with nothing in it: for measuring the Voyager alone. */
export const openWater: World = {
  solid: (_x, _y, _z, out) => ((out.distance = 1e9), out),
  floor: () => 0,
  lift: () => 0,
  rail: (_x, _y, _z, out) => ((out.distance = 1e9), out),
};

/** Open water with one straight wall `height` high whose face runs along x = `at`, facing -x. */
export const wallAt = (at: number, height = 200): World => ({
  ...openWater,
  solid(x, y, _z, out) {
    const over = y - height;
    if (over > 0 && x > at) return Object.assign(out, { distance: over, nx: 0, ny: 1, nz: 0 });
    const d = at - x;
    if (over > 0) return Object.assign(out, { distance: Math.hypot(d, over), nx: -d / Math.hypot(d, over), ny: over / Math.hypot(d, over), nz: 0 });
    return Object.assign(out, { distance: d, nx: -1, ny: 0, nz: 0 });
  },
  floor: (x, _z, y) => (x > at && y >= height ? height : 0),
});

/** Flies one feel of the Voyager with keyboard keys, sampling every step. Starts facing -Z at the origin. */
export const flyVoyager =
  (feel: number, world: World = openWater) =>
  (script: Script, warm = 0): Sample[] => {
    const { tuning, framing } = FEELS[feel]!;
    const v = newVoyager(0, 0, 0);
    const shell = newShell();
    const cam = new Follow(v, framing, tuning.cruise, tuning.run);
    const hands = handsAtRest();
    const out: Sample[] = [];
    for (let i = 0; i * STEP < warm + script.seconds; i++) {
      const t = i * STEP - warm;
      hands.steer = slew(hands.steer, t < 0 ? 0 : script.steer(t), STEP, KEY_STEER);
      hands.throttle = t < 0 ? 1 : script.throttle(t);
      stepVoyager(v, hands, world, tuning, STEP, () => {});
      cam.step(v, world, { yaw: 0, pitch: 0 }, STEP);
      stepShell(shell, v, hands.steer, [], cam.towering, STEP);
      if (t < 0) continue;
      const view = cam.view;
      const seen = onScreen(view, ASPECT, v, VOYAGER_SILHOUETTE);
      out.push({
        t, steer: hands.steer, throttle: hands.throttle, x: v.x, y: v.y, z: v.z, speed: speedOf(v), heading: v.yaw, yawRate: v.yawRate,
        roll: v.roll.value, camYaw: viewBearing(view), camRoll: view.roll, size: seen.size, screenX: seen.x,
        px: view.position.x, py: view.position.y, pz: view.position.z, lx: view.look.x, ly: view.look.y, lz: view.look.z, fov: view.fov,
      });
    }
    return out;
  };

const eyeSample = (t: number, view: { position: { x: number; y: number; z: number }; look: { x: number; y: number; z: number } }): Sample =>
  ({ t, px: view.position.x, py: view.position.y, pz: view.position.z, lx: view.look.x, ly: view.look.y, lz: view.look.z, camYaw: viewBearing(view as never) }) as Sample;

/**
 * A pass along a 200 m wall, the same for both cameras: swing in until the hull runs a metre off the face, along it,
 * out, back in, along, and away. Returns the eye of this camera and of the one before it, on the same flight.
 */
export function flyWallPass(feel: number): { now: Sample[]; before: Sample[]; closest: number } {
  const { tuning, framing } = FEELS[feel]!;
  const w = wallAt(8, 200);
  const v = newVoyager(0, 0, 0);
  v.vz = -tuning.cruise;
  const now = new Follow(v, framing, tuning.cruise, tuning.run);
  const before = new FollowBefore({ ...v, rush: 0 }, BEFORE_FRAMINGS[feel]!, tuning.cruise);
  const waters = { water: () => 0, solid: w.solid };
  const hands = handsAtRest();
  const out = { now: [] as Sample[], before: [] as Sample[], closest: Infinity };
  for (let i = 0; i * STEP < 14; i++) {
    const t = i * STEP;
    const want = t < 1 ? 0 : t < 1.6 ? 1 : t < 5 ? 0 : t < 5.5 ? -1 : t < 7 ? 0 : t < 7.6 ? 1 : t < 11 ? -0.15 : -1;
    hands.steer = slew(hands.steer, want, STEP, KEY_STEER);
    hands.throttle = 1;
    stepVoyager(v, hands, w, tuning, STEP, () => {});
    now.step(v, w, { yaw: 0, pitch: 0 }, STEP);
    before.step({ ...v, rush: 0 }, waters, STEP);
    out.closest = Math.min(out.closest, 8 - v.x);
    out.now.push(eyeSample(t, now.view));
    out.before.push(eyeSample(t, before.view));
  }
  return out;
}
