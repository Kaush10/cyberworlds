import { add, apply, approach, clamp, cross, dist, dot, len, nearestOnSegment, norm, POSE0, scale, sub, unapply, v3, wrap, type Pose, type Vec3 } from './space';
import type { Frame } from './frame';
import type { RunLine, Story, WorldPlan, WorldState } from './types';
import type { Hands, Mode, VoyagerState } from './voyager';

/**
 * A plain mover so the world can be played before the real one lands: skim on water, glide and fold in the air,
 * hover over structure, run along lines at any angle. Speeds follow `game.md`.
 */

export const R = 1.5;
const HULL = 0.6;
const G = 9.81;
const VOID_ABOVE = 3500;

export const TUNE = {
  skim: { cruise: 25, top: 40, turn: 1.4 },
  ground: { speed: 16, top: 28, turn: 2.4, jump: 14, maxSlope: 0.5 },
  air: { glide: 30, dive: 85, slow: 20, sink: 2, diveSink: 22, turn: 1.1 },
  run: { min: 30, top: 90, enter: 50, flat: 70, snap: 8 },
  seed: { fall: 60, wingsAt: 1500 },
};

export function newVoyager(plan: WorldPlan): VoyagerState {
  const { at, yaw, mode } = plan.start;
  return {
    at: { ...at },
    vel: v3(),
    yaw,
    mode,
    folded: false,
    touch: { medium: mode === 'skim' ? 'water' : at.y > VOID_ABOVE ? 'void' : 'air' },
    plates: mode === 'seed' ? 0 : 1,
    slit: 0.35,
    offLine: 10,
    since: 0,
  };
}

export const forward = (yaw: number): Vec3 => v3(-Math.sin(yaw), 0, -Math.cos(yaw));
export const yawOf = (d: Vec3): number => Math.atan2(-d.x, -d.z);

interface LinePath {
  pts: Vec3[];
  lengths: number[];
  total: number;
  centre: Vec3;
  radius: number;
}

const paths = new WeakMap<RunLine, LinePath>();
function path(line: RunLine): LinePath {
  let p = paths.get(line);
  if (p) return p;
  const lengths = [0];
  for (let i = 1; i < line.points.length; i++) lengths.push(lengths[i - 1]! + dist(line.points[i - 1]!, line.points[i]!));
  const lo = v3(Infinity, Infinity, Infinity);
  const hi = v3(-Infinity, -Infinity, -Infinity);
  for (const q of line.points) {
    lo.x = Math.min(lo.x, q.x), lo.y = Math.min(lo.y, q.y), lo.z = Math.min(lo.z, q.z);
    hi.x = Math.max(hi.x, q.x), hi.y = Math.max(hi.y, q.y), hi.z = Math.max(hi.z, q.z);
  }
  const centre = scale(add(lo, hi), 0.5);
  p = { pts: line.points, lengths, total: lengths[lengths.length - 1]!, centre, radius: dist(lo, hi) / 2 };
  paths.set(line, p);
  return p;
}

/** Point and direction a distance `s` along a line, in the world. */
export function along(line: RunLine, pose: Pose, s: number): { at: Vec3; dir: Vec3 } {
  const p = path(line);
  const c = clamp(s, 0, p.total);
  let i = 1;
  while (i < p.pts.length - 1 && p.lengths[i]! < c) i++;
  const a = p.pts[i - 1]!;
  const b = p.pts[i]!;
  const seg = p.lengths[i]! - p.lengths[i - 1]!;
  const t = seg > 0 ? (c - p.lengths[i - 1]!) / seg : 0;
  const local = v3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t);
  const wa = apply(pose, a);
  const wb = apply(pose, b);
  return { at: apply(pose, local), dir: norm(sub(wb, wa)) };
}

/** Quick test: can the line come within `reach` of a world point at all? */
export function lineNear(line: RunLine, pose: Pose, at: Vec3, reach: number): boolean {
  const p = path(line);
  return dist(apply(pose, p.centre), at) <= p.radius + reach;
}

/** Nearest place on a line to a world point: distance along it, gap, and direction there. */
export function nearestOnLine(line: RunLine, pose: Pose, at: Vec3): { s: number; gap: number; dir: Vec3; point: Vec3 } {
  const p = path(line);
  const local = unapply(pose, at);
  let best = { s: 0, gap: Infinity, dir: v3(), point: v3() };
  for (let i = 1; i < p.pts.length; i++) {
    const a = p.pts[i - 1]!;
    const b = p.pts[i]!;
    const t = nearestOnSegment(local, a, b);
    const q = v3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t);
    const gap = dist(q, local);
    if (gap < best.gap) best = { s: p.lengths[i - 1]! + t * (p.lengths[i]! - p.lengths[i - 1]!), gap, dir: norm(sub(b, a)), point: q };
  }
  const wdir = sub(apply(pose, add(best.point, best.dir)), apply(pose, best.point));
  return { ...best, dir: norm(wdir), point: apply(pose, best.point) };
}

export const lineLength = (line: RunLine): number => path(line).total;

function setMode(v: VoyagerState, mode: Mode): void {
  if (v.mode === mode) return;
  if (v.mode === 'run') v.offLine = 0;
  v.mode = mode;
  v.since = 0;
  if (mode !== 'run') delete v.run;
  if (mode !== 'seat') delete v.seat;
  if (mode !== 'ground' && mode !== 'seat') delete v.on;
}

interface Ctx {
  plan: WorldPlan;
  frame: Frame;
  story?: Story<unknown>;
  lines: Map<string, RunLine>;
}

const poseOf = (state: WorldState, part: string): Pose => state.poses.get(part) ?? POSE0;

/** Tries to put the Voyager on a line it meets roughly along, at speed. */
function snap(ctx: Ctx, state: WorldState): boolean {
  const v = state.voyager;
  if (v.offLine < 0.6) return false;
  const speed = len(v.vel);
  if (speed < TUNE.run.snap) return false;
  for (const line of ctx.plan.lines) {
    if (state.gone.has(line.part)) continue;
    const pose = poseOf(state, line.part);
    if (!lineNear(line, pose, v.at, line.width / 2 + 2.5)) continue;
    const near = nearestOnLine(line, pose, v.at);
    if (near.gap > line.width / 2 + 2.5) continue;
    const along = dot(v.vel, near.dir) / speed;
    if (Math.abs(along) < 0.5) continue;
    const dir = along >= 0 ? 1 : -1;
    const total = lineLength(line);
    if ((dir > 0 && near.s >= total - 1) || (dir < 0 && near.s <= 1)) continue;
    setMode(v, 'run');
    v.run = { line: line.id, s: near.s, dir, speed: Math.max(TUNE.run.enter, Math.abs(dot(v.vel, near.dir))) };
    v.at = near.point;
    return true;
  }
  return false;
}

const REACH = 18;
/** At the end of a line: another that starts or passes close by takes the run on. */
function transfer(ctx: Ctx, state: WorldState, from: RunLine, at: Vec3, dir: Vec3, speed: number): boolean {
  const v = state.voyager;
  let best: { line: RunLine; s: number; d: 1 | -1; score: number } | undefined;
  for (const line of ctx.plan.lines) {
    if (line === from || state.gone.has(line.part)) continue;
    const pose = poseOf(state, line.part);
    if (!lineNear(line, pose, at, REACH)) continue;
    const near = nearestOnLine(line, pose, at);
    if (near.gap > REACH) continue;
    const total = lineLength(line);
    const fwd = dot(near.dir, dir);
    let d: 1 | -1 = fwd > 0.15 ? 1 : fwd < -0.15 ? -1 : near.dir.y >= 0 ? 1 : -1;
    if (near.s <= 2) d = 1;
    else if (near.s >= total - 2) d = -1;
    const turnAway = d * fwd;
    if (turnAway < -0.3) continue;
    const score = near.gap - turnAway * 4;
    if (!best || score < best.score) best = { line, s: near.s, d, score };
  }
  if (!best) return false;
  v.run = { line: best.line.id, s: best.s, dir: best.d, speed };
  return true;
}

export function stepVoyager(ctx: Ctx, state: WorldState, hands: Hands, dt: number): void {
  const v = state.voyager;
  v.since += dt;
  v.offLine += dt;
  const { frame } = ctx;
  const stickX = clamp(hands.stick.x, -1, 1);
  const stickY = clamp(hands.stick.y, -1, 1);

  switch (v.mode) {
    case 'seed': {
      v.vel.y = approach(v.vel.y, -TUNE.seed.fall, 0.5, dt);
      const f = forward(v.yaw);
      v.yaw = wrap(v.yaw - stickX * 0.6 * dt);
      v.vel.x = approach(v.vel.x, f.x * 12 * Math.max(0, stickY), 1, dt);
      v.vel.z = approach(v.vel.z, f.z * 12 * Math.max(0, stickY), 1, dt);
      v.at = add(v.at, scale(v.vel, dt));
      v.plates = approach(v.plates, 0, 2, dt);
      if (v.at.y <= TUNE.seed.wingsAt) {
        setMode(v, 'air');
        v.vel = add(scale(forward(v.yaw), TUNE.air.glide), v3(0, -8, 0));
      }
      break;
    }
    case 'air': {
      v.folded = hands.jump;
      v.yaw = wrap(v.yaw - stickX * TUNE.air.turn * dt);
      const f = forward(v.yaw);
      if (v.folded) {
        v.vel.y -= G * dt;
        v.vel.x = approach(v.vel.x, 0, 0.15, dt);
        v.vel.z = approach(v.vel.z, 0, 0.15, dt);
        v.plates = approach(v.plates, 0.1, 6, dt);
      } else {
        const dive = Math.max(0, stickY);
        const pull = Math.max(0, -stickY);
        const speed = TUNE.air.glide + (TUNE.air.dive - TUNE.air.glide) * dive - (TUNE.air.glide - TUNE.air.slow) * pull;
        const sink = TUNE.air.sink + (TUNE.air.diveSink - TUNE.air.sink) * dive - 0.5 * pull;
        const h = Math.hypot(v.vel.x, v.vel.z);
        const hs = approach(h, speed, 0.6, dt);
        v.vel.x = f.x * hs;
        v.vel.z = f.z * hs;
        v.vel.y = approach(v.vel.y, -sink, 0.8, dt);
        v.plates = approach(v.plates, 1, 4, dt);
      }
      v.at = add(v.at, scale(v.vel, dt));
      if (snap(ctx, state)) break;
      collide(ctx, state, true);
      break;
    }
    case 'skim': {
      v.yaw = wrap(v.yaw - stickX * TUNE.skim.turn * dt);
      // Forward drives from cruise to top; let go and it coasts to rest; back brakes.
      const target = stickY > 0.05 ? TUNE.skim.cruise + (TUNE.skim.top - TUNE.skim.cruise) * stickY : 0;
      const speed = approach(Math.hypot(v.vel.x, v.vel.z), target, stickY > 0.05 ? 0.8 : stickY < -0.3 ? 1.5 : 0.35, dt);
      const f = forward(v.yaw);
      v.vel = v3(f.x * speed, 0, f.z * speed);
      v.at = add(v.at, scale(v.vel, dt));
      v.at.y = HULL;
      v.plates = approach(v.plates, 0.5, 4, dt);
      if (hands.jump && v.since > 0.3) {
        setMode(v, 'air');
        v.vel.y = 6;
        break;
      }
      if (snap(ctx, state)) break;
      // Climb onto anything low enough to step on.
      const up = frame.floor(v.at, 2.2, 1.5);
      if (up && up.normal.y > TUNE.ground.maxSlope && up.point.y > 0) {
        setMode(v, 'ground');
        v.at.y = up.point.y + R;
        v.on = { part: up.part, local: unapply(poseOf(state, up.part), v.at) };
        break;
      }
      collide(ctx, state, false);
      break;
    }
    case 'ground': {
      if (v.on) v.at = apply(poseOf(state, v.on.part), v.on.local);
      v.yaw = wrap(v.yaw - stickX * TUNE.ground.turn * dt);
      const target = stickY > 0.05 ? TUNE.ground.speed + (TUNE.ground.top - TUNE.ground.speed) * stickY : 0;
      const h = approach(Math.hypot(v.vel.x, v.vel.z), target, 2, dt);
      const f = forward(v.yaw);
      const before = { ...v.at };
      v.at = add(v.at, v3(f.x * h * dt, 0, f.z * h * dt));
      v.plates = approach(v.plates, 0.3, 4, dt);
      const floor = frame.floor(v.at, 2.5, 3.5);
      if (floor && floor.normal.y > TUNE.ground.maxSlope) {
        v.at.y = floor.point.y + R;
        v.on = { part: floor.part, local: unapply(poseOf(state, floor.part), v.at) };
        v.vel = scale(sub(v.at, before), 1 / dt);
        v.vel.y = clamp(v.vel.y, -40, 40);
      } else if (v.at.y < HULL + 2 && !floor) {
        setMode(v, 'skim');
        v.at.y = HULL;
        v.vel = v3(f.x * h, 0, f.z * h);
        break;
      } else {
        // Off an edge: the plates spread.
        setMode(v, 'air');
        v.vel = v3(f.x * h, Math.max(0, v.vel.y), f.z * h);
        break;
      }
      if (hands.jump && v.since > 0.2) {
        setMode(v, 'air');
        v.vel = v3(f.x * h, Math.max(0, v.vel.y) + TUNE.ground.jump, f.z * h);
        v.at.y += 0.5;
        break;
      }
      if (snap(ctx, state)) break;
      collide(ctx, state, false);
      if (v.on) v.on.local = unapply(poseOf(state, v.on.part), v.at);
      for (const seat of ctx.plan.seats) {
        const at = apply(poseOf(state, seat.part), seat.at);
        if (dist(at, v.at) < 5 && h < 14 && v.since > 0.5) {
          setMode(v, 'seat');
          v.seat = seat.id;
          v.on = { part: seat.part, local: seat.at };
          v.at = at;
          v.vel = v3();
          state.events.push({ kind: 'seat', seat: seat.id });
          break;
        }
      }
      break;
    }
    case 'seat': {
      if (v.on) v.at = apply(poseOf(state, v.on.part), v.on.local);
      const seat = ctx.plan.seats.find((s) => s.id === v.seat);
      if (seat) v.yaw = seat.yaw;
      v.plates = approach(v.plates, 0.05, 3, dt);
      if ((hands.jump || stickY < -0.5) && v.since > 1) {
        setMode(v, 'ground');
        const back = forward(v.yaw);
        v.at = add(v.at, scale(back, -6));
        delete v.on;
      }
      break;
    }
    case 'run': {
      const run = v.run!;
      const line = ctx.lines.get(run.line)!;
      if (state.gone.has(line.part)) {
        setMode(v, 'air');
        break;
      }
      const pose = poseOf(state, line.part);
      const here = along(line, pose, run.s);
      const slope = here.dir.y * run.dir;
      const target = clamp(TUNE.run.flat - 50 * slope + 15 * stickY, TUNE.run.min, TUNE.run.top);
      run.speed = approach(run.speed, target, run.speed < target ? 0.9 : 0.4, dt);
      run.s += run.dir * run.speed * dt;
      const total = lineLength(line);
      const next = along(line, pose, run.s);
      v.at = next.at;
      v.vel = scale(next.dir, run.dir * run.speed);
      if (Math.abs(next.dir.y) < 0.95) v.yaw = yawOf(v.vel);
      v.plates = approach(v.plates, 0.4, 4, dt);
      const shove = ctx.story?.blocks?.(ctx.plan, state, line.id, v.at);
      if (shove) {
        setMode(v, 'air');
        v.vel = shove;
        v.at = add(v.at, scale(norm(shove), 3));
        break;
      }
      if (hands.jump && v.since > 0.3) {
        setMode(v, 'air');
        const side = norm(cross(next.dir, v3(0, 1, 0)));
        v.vel = add(v.vel, Math.abs(next.dir.y) > 0.9 ? scale(side, 0) : v3(0, 9, 0));
        if (Math.abs(next.dir.y) > 0.9) v.vel = add(scale(v.vel, 0.4), v3(0, 0, -10));
        break;
      }
      if (run.s >= total || run.s <= 0) {
        const end = along(line, pose, run.s);
        const below = line.stop ? frame.floor(end.at, 1, 4) : undefined;
        if (below) {
          setMode(v, 'ground');
          v.at = v3(end.at.x, below.point.y + R, end.at.z);
          v.vel = v3();
          v.on = { part: below.part, local: unapply(poseOf(state, below.part), v.at) };
        } else if (!transfer(ctx, state, line, end.at, scale(end.dir, run.dir), run.speed)) {
          setMode(v, 'air');
          v.vel = add(scale(end.dir, run.dir * run.speed), v3(0, 3, 0));
        }
      }
      break;
    }
  }

  // Never below the sea: what falls into it surfaces and skims.
  if (v.at.y < HULL - 0.01 && v.mode !== 'seed') {
    const under = v.mode === 'run' ? undefined : frame.floor(v.at, 0.5, 0.1);
    if (!under) {
      setMode(v, 'skim');
      v.at.y = HULL;
      v.vel.y = 0;
      state.events.push({ kind: 'landed', medium: 'water' });
    }
  }

  // What it touches.
  if (v.mode === 'skim') v.touch = { medium: 'water' };
  else if (v.mode === 'air' || v.mode === 'seed') v.touch = { medium: v.at.y > VOID_ABOVE ? 'void' : 'air' };
  else {
    const part = v.mode === 'run' ? ctx.lines.get(v.run!.line)!.part : v.on?.part;
    v.touch = part ? { medium: 'structure', part } : { medium: 'air' };
  }
}

/** Pushes the Voyager out of anything solid; in the air, a floor under it is a landing. */
function collide(ctx: Ctx, state: WorldState, flying: boolean): void {
  const v = state.voyager;
  for (let iter = 0; iter < 4; iter++) {
    const hits = ctx.frame.push(v.at, R);
    if (!hits.length) return;
    const hit = flying ? hits[0]! : hits.find((h) => h.normal.y <= TUNE.ground.maxSlope);
    if (!hit) return;
    if (flying && hit.normal.y > TUNE.ground.maxSlope) {
      v.at = add(v.at, scale(hit.normal, hit.t));
      setMode(v, 'ground');
      v.on = { part: hit.part, local: unapply(poseOf(state, hit.part), v.at) };
      v.vel.y = 0;
      state.events.push({ kind: 'landed', medium: 'structure' });
      return;
    }
    let n = hit.normal;
    if (!flying) {
      // On a surface or the water a wall only pushes sideways.
      n = v3(n.x, 0, n.z);
      if (len(n) < 0.2) n = v3(0, 1, 0);
      n = norm(n);
    }
    v.at = add(v.at, scale(n, hit.t + 0.01));
    const into = dot(v.vel, n);
    if (into < 0) v.vel = sub(v.vel, scale(n, into));
  }
}
