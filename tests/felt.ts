import { wrapAngle } from '../src/sim/math';
import type { Frame } from './journey';

/**
 * What a player feels, frame by frame, measured from a recording. Derivatives are taken over a thirtieth of a second,
 * about as fine as the eye resolves a change of motion, so the numbers mean the same at 60 Hz and 144 Hz.
 */
export interface Felt {
  /** m/s³ of the craft. */
  craftJerk: number[];
  /** rad/s² of the heading, and of the bank. */
  yawAccel: number[];
  rollAccel: number[];
  /** rad/s and rad/s² of the gaze direction. */
  gazeRate: number[];
  gazeAccel: number[];
  /** Degrees per second of the lens. */
  zoomRate: number[];
  /** Where the craft sits on a 16:10 screen, -1..1. */
  screenX: number[];
  screenY: number[];
  /** Degrees per second of the frame's roll. */
  rollRate: number[];
  /** m/s the eye closes on the craft; a sudden pull-in is the camera ducking stone. */
  pull: number[];
}

const WINDOW = 1 / 30;

/** Central difference over the window, padded at the ends. */
function rate(series: readonly number[], dt: number): number[] {
  const k = Math.max(1, Math.round(WINDOW / dt / 2));
  return series.map((_, i) => {
    const a = series[Math.max(0, i - k)]!;
    const b = series[Math.min(series.length - 1, i + k)]!;
    return (b - a) / (Math.min(series.length - 1, i + k) - Math.max(0, i - k) || 1) / dt;
  });
}

const unwrap = (angles: readonly number[]): number[] => {
  const out: number[] = [];
  let sum = angles[0] ?? 0;
  for (const a of angles) out.push((sum += wrapAngle(a - sum)));
  return out;
};

const magnitude = (...axes: number[][]): number[] => axes[0]!.map((_, i) => Math.hypot(...axes.map((a) => a[i]!)));

export function feel(frames: readonly Frame[]): Felt {
  const dt = frames[0]!.dt;
  const col = (pick: (f: Frame) => number) => frames.map(pick);
  const d = (s: number[]) => rate(s, dt);
  const jerkOf = (v: number[]) => d(d(v));

  const craftJerk = magnitude(jerkOf(col((f) => f.vx)), jerkOf(col((f) => f.vy)), jerkOf(col((f) => f.vz)));
  const yawAccel = d(d(unwrap(col((f) => f.yaw)))).map(Math.abs);
  const rollAccel = d(d(col((f) => f.roll))).map(Math.abs);

  const heading = unwrap(col((f) => Math.atan2(f.lx - f.px, f.lz - f.pz)));
  const elevation = col((f) => Math.atan2(f.ly - f.py, Math.hypot(f.lx - f.px, f.lz - f.pz)));
  const turn = d(heading);
  const tilt = d(elevation);
  const gazeRate = turn.map((h, i) => Math.hypot(h * Math.cos(elevation[i]!), tilt[i]!));
  const gazeAccel = magnitude(d(turn.map((h, i) => h * Math.cos(elevation[i]!))), d(tilt));
  const zoomRate = d(col((f) => f.fov)).map(Math.abs);
  const rollRate = d(col((f) => (f.camRoll * 180) / Math.PI)).map(Math.abs);

  const screenX: number[] = [];
  const screenY: number[] = [];
  for (const f of frames) {
    const s = onScreen(f);
    // Behind the eye counts as far off the edge.
    screenX.push(s.depth > 0 ? s.x : 9);
    screenY.push(s.depth > 0 ? s.y : 9);
  }
  const pull = d(col((f) => Math.hypot(f.x - f.px, f.y - f.py, f.z - f.pz))).map((v) => -v);
  return { craftJerk, yawAccel, rollAccel, gazeRate, gazeAccel, zoomRate, screenX, screenY, rollRate, pull };
}

/** Where the craft lands on a 16:10 screen, -1..1 on each axis. */
export function onScreen(f: Frame, aspect = 1.6): { x: number; y: number; depth: number } {
  const fx = f.lx - f.px;
  const fy = f.ly - f.py;
  const fz = f.lz - f.pz;
  const fl = Math.hypot(fx, fy, fz);
  const flat = Math.hypot(fx, fz);
  const dx = f.x - f.px;
  const dy = f.y + 0.6 - f.py;
  const dz = f.z - f.pz;
  const depth = (dx * fx + dy * fy + dz * fz) / fl;
  const right = (dx * -fz + dz * fx) / flat;
  const up = (dy * flat - (dx * fx + dz * fz) * (fy / flat)) / fl;
  const t = Math.tan((f.fov * Math.PI) / 360);
  return { x: right / depth / t / aspect, y: up / depth / t, depth };
}

/** The largest value inside frames that `keep` accepts. */
export const worst = (frames: readonly Frame[], series: readonly number[], keep: (f: Frame, i: number) => boolean = () => true): number =>
  series.reduce((m, v, i) => (keep(frames[i]!, i) ? Math.max(m, Math.abs(v)) : m), 0);

/** The worst a journey felt, outside moments that belong to the player's own hand or to stone. */
export interface Verdict {
  gazeRate: number;
  gazeAccel: number;
  zoomRate: number;
  /** Degrees per second of the frame's roll. */
  horizonRate: number;
  /** Seconds the craft spent outside the frame, the epilogue's long view aside. */
  offScreen: number;
  /** m/s³ of the craft in open water and air, and against stone. */
  craftJerk: number;
  strikeJerk: number;
}

/** Marks every frame within `seconds` of one that `hit` accepts. */
function around(frames: readonly Frame[], seconds: number, hit: (f: Frame, i: number) => boolean): boolean[] {
  const k = Math.round(seconds / frames[0]!.dt);
  const marks = frames.map(hit);
  return marks.map((_, i) => marks.slice(Math.max(0, i - k), i + k + 1).some(Boolean));
}

/**
 * Judges a recording. A mouse drag is the player's own hand on the camera, and an eye pulled in fast is the camera
 * ducking stone, which its own tests judge; both are set aside here, with a little time either side.
 */
export function judge(frames: readonly Frame[], felt = feel(frames)): Verdict {
  const hand = around(frames, 0.5, (f) => Math.abs(f.look) > 0.002);
  const ducking = around(frames, 0.25, (_f, i) => felt.pull[i]! > 25);
  const camera = (_f: Frame, i: number): boolean => !hand[i] && !ducking[i];
  const stone = around(frames, 0.3, (f) => f.stone < 8);
  const outside = frames.filter(
    (f, i) => camera(f, i) && f.phase !== 'epilogue' && (Math.abs(felt.screenX[i]!) > 1 || Math.abs(felt.screenY[i]!) > 1),
  );
  return {
    gazeRate: worst(frames, felt.gazeRate, camera),
    gazeAccel: worst(frames, felt.gazeAccel, camera),
    zoomRate: worst(frames, felt.zoomRate, camera),
    horizonRate: worst(frames, felt.rollRate),
    offScreen: outside.reduce((sum, f) => sum + f.dt, 0),
    craftJerk: worst(frames, felt.craftJerk, (_f, i) => !stone[i]),
    strikeJerk: worst(frames, felt.craftJerk, (_f, i) => stone[i]!),
  };
}
