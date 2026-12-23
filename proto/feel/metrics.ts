import { wrapAngle } from '../../src/sim/math';
import { eyeJolts, firstPast, unwrap, type Sample } from './measure';
import type { Script } from './v1';

/** Anything that flies a keyboard script and samples it: version one, or a tuning of the new skiff. */
export type Flyer = (script: Script, warm?: number) => Sample[];

const DEG = 180 / Math.PI;
const held = (from: number, to: number) => (t: number) => (t >= from && t < to ? 1 : 0);
const always = () => 1;
const never = () => 0;

/** The standard manoeuvres every feel is measured with. Times are when the key goes down. */
export const MANOEUVRES = {
  /** Cruising, then the turn key held for three seconds. */
  turn: { steer: held(0.5, 3.5), throttle: always, seconds: 6 },
  tap: { steer: held(0.5, 0.62), throttle: always, seconds: 3 },
  hold: { steer: held(0.5, 1.1), throttle: always, seconds: 3.5 },
  lock: { steer: held(0.5, 2.5), throttle: always, seconds: 4.5 },
  /** From rest, the throttle held. */
  launch: { steer: never, throttle: always, seconds: 20 },
  /** Cruising, then everything let go. */
  coast: { steer: never, throttle: never, seconds: 25 },
  /** Cruising, turn keys alternating every second. */
  slalom: { steer: (t: number) => (t < 0.5 || t > 8.5 ? 0 : Math.floor(t - 0.5) % 2 === 0 ? 1 : -1), throttle: always, seconds: 10 },
} satisfies Record<string, Script>;

export interface Report {
  /** Seconds from the turn key going down to a visible change: a degree of heading, a degree of lean, a degree of the camera. */
  firstHeading: number;
  firstLean: number;
  firstCamera: number;
  /** Seconds from the key to 90 % of the steady turn rate, and that rate in degrees per second. */
  toFullTurn: number;
  turnRate: number;
  /** Steady lean in a held turn, degrees. */
  lean: number;
  /** Degrees the camera trails (negative) or leads (positive) the heading in a steady turn. */
  cameraLead: number;
  /** Degrees of heading from a tap, a 0.6 s hold, and a 2 s full lock. */
  tap: number;
  hold: number;
  lock: number;
  /** Seconds from rest to 90 % of top speed, and the top speed. */
  toTopSpeed: number;
  topSpeed: number;
  /** Metres and seconds from top speed with every key let go to below half a metre a second. */
  coastDistance: number;
  coastTime: number;
  /** Share of the frame's height the craft covers while cruising. */
  size: number;
  /** In a slalom: the worst roll of the frame in degrees, and the share of time it is past one degree. */
  horizonWorst: number;
  horizonTilted: number;
  /** Worst felt jolt of the eye in the slalom. */
  eyeJerk: number;
  gazeAccel: number;
}

export function report(fly: Flyer): Report {
  const turn = fly(MANOEUVRES.turn, 14);
  const steady = turn.filter((s) => s.t > 3 && s.t < 3.5);
  const rate = steady.reduce((a, s) => a + s.yawRate, 0) / steady.length;
  const h0 = turn.find((s) => s.t >= 0.5)!;
  const firstHeading = firstPast(turn, (s) => (s.t >= 0.5 ? wrapAngle(s.heading - h0.heading) * DEG : 0), 1, 0.5);
  const firstLean = firstPast(turn, (s) => (s.t >= 0.5 ? (s.roll - h0.roll) * DEG : 0), 1, 0.5);
  const firstCamera = firstPast(turn, (s) => (s.t >= 0.5 ? wrapAngle(s.camYaw - h0.camYaw) * DEG : 0), 1, 0.5);
  const toFullTurn = firstPast(turn, (s) => (s.t >= 0.5 ? s.yawRate / rate : 0), 0.9, 0.5);
  const lead = steady.reduce((a, s) => a + wrapAngle(s.camYaw - s.heading), 0) / steady.length;
  const lean = steady.reduce((a, s) => a + s.roll, 0) / steady.length;

  const turned = (script: Script) => {
    const run = fly(script, 14);
    const yaw = unwrap(run.map((s) => s.heading));
    return Math.abs(yaw[yaw.length - 1]! - yaw[Math.round(0.5 / (run[1]!.t - run[0]!.t))]!) * DEG;
  };

  const launch = fly(MANOEUVRES.launch, 0);
  const top = launch[launch.length - 1]!.speed;
  const toTopSpeed = launch.find((s) => s.speed >= 0.9 * top)!.t;

  const coast = fly(MANOEUVRES.coast, 14);
  const stop = coast.find((s) => s.speed < 0.5) ?? coast[coast.length - 1]!;
  const coastDistance = Math.hypot(stop.x - coast[0]!.x, stop.z - coast[0]!.z);

  const slalom = fly(MANOEUVRES.slalom, 14);
  const roll = slalom.map((s) => Math.abs(s.camRoll) * DEG);
  const jolts = eyeJolts(slalom);

  const cruise = turn.filter((s) => s.t < 0.5);
  return {
    firstHeading, firstLean, firstCamera, toFullTurn,
    turnRate: Math.abs(rate) * DEG, lean: Math.abs(lean) * DEG, cameraLead: (lead * Math.sign(rate)) * DEG,
    tap: turned(MANOEUVRES.tap), hold: turned(MANOEUVRES.hold), lock: turned(MANOEUVRES.lock),
    toTopSpeed, topSpeed: top, coastDistance, coastTime: stop.t,
    size: cruise.reduce((a, s) => a + s.size, 0) / cruise.length,
    horizonWorst: Math.max(...roll), horizonTilted: roll.filter((r) => r > 1).length / roll.length,
    eyeJerk: jolts.jerk, gazeAccel: jolts.gazeAccel,
  };
}
