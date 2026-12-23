import { slew } from '../../src/input/shape';
import { Follow } from '../../src/sim/follow';
import { STEP } from '../../src/sim/game';
import { newSkiff, stepSkiff, type Helm, type Waters } from '../../src/sim/skiff';
import { FEELS } from '../../src/sim/tunings';
import { onScreen, viewBearing, type Sample, type Silhouette } from './measure';
import { openWater } from './run';
import type { Script } from './v1';

/** The new boat as a box: hull and the standing pilot. */
export const SKIFF_SILHOUETTE: Silhouette = { length: 4.2, width: 1.5, below: 0.3, above: 2.0 };
/** Keyboard steering reaches full in 50 ms: quick enough to read as instant, slow enough never to step. */
export const KEY_STEER = { attack: 0.05, release: 0.05 };
const ASPECT = 16 / 9;

/** Flies one feel of the new boat with keyboard keys on open water, sampling every step. */
export const flySkiff =
  (feel: number, waters: Waters = openWater) =>
  (script: Script, warm = 0): Sample[] => {
    const { tuning, framing } = FEELS[feel]!;
    const s = newSkiff(0, 0, 0);
    const cam = new Follow(s, framing, tuning.cruise);
    const helm: Helm = { steer: 0, throttle: 0, leap: false, surge: false };
    const out: Sample[] = [];
    for (let i = 0; i * STEP < warm + script.seconds; i++) {
      const t = i * STEP - warm;
      helm.steer = slew(helm.steer, t < 0 ? 0 : script.steer(t), STEP, KEY_STEER);
      helm.throttle = t < 0 ? 1 : script.throttle(t);
      stepSkiff(s, helm, waters, tuning, STEP, () => {});
      cam.step(s, waters, STEP);
      if (t < 0) continue;
      const v = cam.view;
      const seen = onScreen(v, ASPECT, s, SKIFF_SILHOUETTE);
      out.push({
        t, steer: helm.steer, throttle: helm.throttle, x: s.x, y: s.y, z: s.z, speed: Math.hypot(s.vx, s.vz), heading: s.yaw, yawRate: s.yawRate,
        roll: s.roll.value, camYaw: viewBearing(v), camRoll: v.roll, size: seen.size, screenX: seen.x,
        px: v.position.x, py: v.position.y, pz: v.position.z, lx: v.look.x, ly: v.look.y, lz: v.look.z, fov: v.fov,
      });
    }
    return out;
  };
