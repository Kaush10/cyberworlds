import { wrapAngle, type Vec3 } from '../../src/sim/math';
import type { Helm } from '../../src/sim/skiff';
import { RING } from './course';
import type { FeelRun } from './run';

/**
 * A scripted player for the filmed runs: keyboard hands on a line through the course. It taps the turn keys the
 * way people do, rows on the beat through the slalom, rides the rush, leaps into the rising air at its end and
 * glides through the wind rings, holding one button.
 */

const { centre } = RING;

/** The line: the weave of the slalom, the turn into the rush, the rush, the vent, the glide west. */
export function filmLine(): Vec3[] {
  const line: Vec3[] = [];
  for (let x = -34; x <= 46; x += 2) line.push({ x, y: 0, z: centre + 4.4 * Math.cos(((x + 44) / 11) * Math.PI) });
  line.push({ x: 54, y: 0, z: centre - 2 }, { x: 62, y: 0, z: centre - 8 }, { x: 66, y: 0, z: 50 });
  for (let z = 46; z >= -52; z -= 4) line.push({ x: centre + 3.5 * Math.sin((z / 102) * Math.PI * 2), y: 0, z });
  line.push({ x: centre - 2, y: 0, z: -centre + 10 }, { x: 60, y: 8, z: -centre + 3 }, { x: 52, y: 8, z: -centre });
  for (let x = 46; x >= -60; x -= 4) line.push({ x, y: 6, z: -centre });
  return line;
}

export const FILM_START = { x: -34, z: centre + 4.4 * Math.cos((10 / 11) * Math.PI), yaw: -Math.PI / 2 + 0.25 };

export class Autopilot {
  private leg = 0;
  private steer = 0;
  readonly helm: Helm = { steer: 0, throttle: 1, leap: false, surge: false };
  constructor(private readonly line: Vec3[] = filmLine()) {}

  read(run: FeelRun): Helm {
    const s = run.skiff;
    const line = this.line;
    while (this.leg < line.length - 1 && Math.hypot(line[this.leg]!.x - s.x, line[this.leg]!.z - s.z) < 7 + Math.hypot(s.vx, s.vz) * 0.35) this.leg++;
    const aim = line[this.leg]!;
    const off = wrapAngle(Math.atan2(s.x - aim.x, s.z - aim.z) - s.yaw - s.yawRate * 0.18);
    // Keys, with a little hysteresis: press past 4 degrees off, let go inside 1.5.
    const want = off > 0.07 ? -1 : off < -0.07 ? 1 : Math.abs(off) < 0.026 ? 0 : this.steer;
    this.steer = want;
    this.helm.steer = want;
    // Through the slalom, row on the beat: let go in the glide, press again at the catch.
    const slalom = s.z > centre - 9 && s.x < 48;
    this.helm.throttle = slalom ? (s.stroke < 0.55 || s.stroke >= 0.74 ? 1 : 0) : 1;
    // Leap into the rising air at the end of the rush, and hold the one button through the rings.
    const vent = Math.hypot(s.x - centre, s.z + centre - 4) < 11;
    this.helm.leap = vent || (s.air > 0 && s.x > -50);
    return this.helm;
  }
}
