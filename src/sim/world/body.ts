import type { Hit } from '../solids';
import { FEELS } from '../tunings';
import { newVoyager as newBody, RIDE, stepVoyager as stepBodyPhysics, TAP, type RailHit, type Tuning, type VoyagerEvent, type World as BodyWorld } from '../voyager';
import { swellAt, windAt } from './airs';
import type { Frame } from './frame';
import { lineLength, lineNear, nearestOnLine } from './lines';
import { add, apply, clamp, cross, dist, dot, len, norm, POSE0, qAxis, qConj, qMul, qRot, scale, unapply, v3, type Pose, type Vec3 } from './space';
import type { Medium, RunLine, WorldPlan, WorldState } from './types';
import { followRide, newRide, RIDE_RUN, steerRide, swung } from './ride';
import type { Hands, Mode, VoyagerState } from './voyager';

/**
 * Joins the Voyager's body to a world: answers its four questions (solid, floor, lift, rail) from the world's parts as they
 * stand this instant, carries it with the part it rides, and seats it.
 */

export const TUNING: Tuning = FEELS[1]!.tuning; // lively
const APPROACH = { ...TUNING, bite: 18, grip: 6.5, accel: 17 };
const AIRLESS = 3500;
const SOLID_REACH = 40;
/** m/s a leap pushes off from a ride. */
const LEAP_OFF = 14;

const mediumAt = (plan: WorldPlan, y: number): Medium => (y > (plan.airless ?? AIRLESS) ? 'void' : 'air');

export interface BodyCtx {
  plan: WorldPlan;
  frame: Frame;
  lines: Map<string, RunLine>;
  /** The state the questions are answered against; set before each step. */
  state?: WorldState;
  /** The line found nearest by the last rail question. */
  nearest?: RunLine;
}

const poseOf = (state: WorldState, part: string): Pose => state.poses.get(part) ?? POSE0;

/** The world as the body and the camera feel it. */
export function bodyWorld(ctx: BodyCtx): BodyWorld {
  const waterline = ctx.plan.waterline ?? 0;
  return {
    waterline,
    solid(x, y, z, out: Hit) {
      const h = ctx.frame.nearest(v3(x, y, z), SOLID_REACH);
      out.distance = h.t;
      out.nx = h.normal.x;
      out.ny = h.normal.y;
      out.nz = h.normal.z;
      return out;
    },
    floor(x, z, y) {
      const hit = ctx.frame.floor(v3(x, y, z), 1, y - waterline + 20);
      return hit && hit.point.y > waterline + 0.01 && hit.normal.y > 0.5 ? hit.point.y : waterline;
    },
    lift(x, y, z) {
      return windAt(ctx.plan.winds, v3(x, y, z), ctx.state?.lulled)?.y ?? 0;
    },
    wind(x, y, z) {
      return windAt(ctx.plan.winds, v3(x, y, z), ctx.state?.lulled);
    },
    swell(x, z) {
      const state = ctx.state;
      return state && state.swells.length > 0 ? swellAt(state.swells, state.time, x, z) : undefined;
    },
    rail(x, y, z, out: RailHit) {
      out.distance = 1e9;
      const state = ctx.state;
      if (!state) return out;
      const at = v3(x, y, z);
      delete ctx.nearest;
      // Where lines cross, the one that goes the way the body is going wins, and the line it is already on holds it.
      const vel = state.voyager.vel;
      const speed = len(vel);
      const current = state.voyager.run?.line;
      let best = 1e9;
      for (const line of ctx.plan.lines) {
        if (state.gone.has(line.part) || state.free.has(line.part)) continue;
        const pose = poseOf(state, line.part);
        const reach = line.width / 2 + 14;
        const ride = line.id === state.voyager.ride?.line ? state.voyager.ride : undefined;
        // Carved to its side, a ride on something wide is further from its middle than any line reaches.
        const wide = reach + (ride ? Math.max(...line.sway!) : 0);
        if (!lineNear(line, pose, at, wide)) continue;
        const n = nearestOnLine(line, pose, at);
        if (n.gap >= wide) continue;
        const across = speed > 5 ? 1 - Math.abs(dot(n.dir, vel)) / speed : 0;
        // A ride is met along it. Crossed, it is only stone: nobody is snatched up a rib for passing its foot.
        if (line.up && line.id !== current && across > 0.45) continue;
        // A gentle line is a way up and no other way: nobody going back past its foot is turned about by it.
        if (line.gentle && line.id !== current && ((speed > 3 && dot(n.dir, vel) < 0.35 * speed) || n.s > lineLength(line) - 8)) continue;
        // Until its last metres a ride lets no other line take the Voyager, however near its swing brings one.
        const held = line.id === current ? (ride && (ride.sense > 0 ? lineLength(line) - n.s : n.s) > 5 ? 40 : 3) : 0;
        const score = n.gap + 8 * across - held;
        if (score >= best) continue;
        best = score;
        out.distance = n.gap;
        out.tx = n.dir.x;
        out.ty = n.dir.y;
        out.tz = n.dir.z;
        out.y = n.point.y;
        out.px = n.point.x;
        out.py = n.point.y;
        out.pz = n.point.z;
        out.exact = true;
        // Only going toward its end: leaving it, a line that stops is a run like any other.
        out.pace = line.gentle ? 0.2 : line.stop && dot(n.dir, vel) >= 0 ? clamp((lineLength(line) - n.s) / 95, 0.1, 1) : (line.pace ?? 1);
        out.takes = line.gentle ? 2.5 : undefined;
        out.inner = line.width / 2 + 1.5;
        out.outer = reach;
        ctx.nearest = line;
        if (!ride) continue;
        // Carved to one side, the ride is held there as exactly as in the middle.
        const { off } = swung(line, pose, n.s, ride.sense, ride.swing);
        out.px += off.x;
        out.py += off.y;
        out.pz += off.z;
        out.distance = Math.hypot(out.px - x, out.py - y, out.pz - z);
      }
      return out;
    },
  };
}

export function newVoyager(plan: WorldPlan): VoyagerState {
  const { at, yaw, mode, pace = 0 } = plan.start;
  const body = newBody(at.x, at.z, yaw);
  const vel = v3(-Math.sin(yaw) * pace, 0, -Math.cos(yaw) * pace);
  Object.assign(body, { y: at.y, vx: vel.x, vz: vel.z });
  if (mode === 'air') {
    Object.assign(body, { mode: 'lift', touching: 'air', support: 0, air: 5 });
    body.glide.value = 1;
  }
  return {
    body,
    at: { ...at },
    vel,
    yaw,
    mode: mode === 'air' ? 'lift' : 'skim',
    touch: { medium: mediumAt(plan, at.y) === 'void' ? 'void' : mode === 'skim' ? 'water' : 'air' },
    slit: 0.35,
    signal: { pulse: false, carrier: null, held: 0, last: false },
    lie: { fwd: v3(-Math.sin(yaw), 0, -Math.cos(yaw)), up: v3(0, 1, 0) },
    since: 0,
  };
}

/** Puts the body at a point, still: for a restored save or a test. */
export function placeVoyager(v: VoyagerState, at: Vec3, mode: Exclude<Mode, 'adrift' | 'seat' | 'dive'> = 'skim', yaw = v.yaw): void {
  const b = newBody(at.x, at.z, yaw);
  b.y = at.y;
  b.mode = mode === 'run' ? 'skim' : mode;
  v.body = b;
  v.at = { ...at };
  v.vel = v3();
  v.yaw = yaw;
  v.mode = b.mode;
  delete v.on;
  delete v.run;
  delete v.ride;
  delete v.seat;
}


export function stepBody(ctx: BodyCtx, state: WorldState, hands: Hands, dt: number): void {
  const v = state.voyager;
  const b = v.body;
  ctx.state = state;
  v.since += dt;
  v.signal.pulse = false;
  const before = v.mode;

  // Leaving, the story carries it: the body is closed, and only the signal still answers the hands.
  if (v.mode === 'adrift') {
    const through = mediumAt(ctx.plan, v.at.y);
    closedSignal(v, hands, dt, through);
    v.touch = { medium: through };
    return;
  }

  if (v.mode === 'dive') {
    closedSignal(v, hands, dt, 'water');
    ctx.plan.dive!.step(state, hands, dt);
    return;
  }

  // Ride the part: whatever it rides moved since the last step, and takes the body with it.
  if (v.on) {
    const now = poseOf(state, v.on.part);
    if (now !== v.on.pose) {
      const there = apply(now, v.on.local);
      b.x = there.x;
      b.y = there.y;
      b.z = there.z;
      const turn = qMul(now.q, qConj(v.on.pose.q));
      const vel = qRot(turn, v3(b.vx, b.vy, b.vz));
      b.vx = vel.x;
      b.vy = vel.y;
      b.vz = vel.z;
    }
  }

  const pressLeap = hands.leap && !b.last.leap;
  const events: VoyagerEvent[] = [];
  const riding = v.ride && ctx.lines.get(v.ride.line);
  if (v.ride && riding) steerRide(v.ride, riding, hands.steer, dt);
  const tuning = v.ride ? { ...TUNING, run: RIDE_RUN + v.ride.quick }
    : ctx.plan.id === 'meridian' && state.story.act === 'arrival' ? APPROACH : TUNING;
  stepBodyPhysics(b, hands, bodyWorld(ctx), tuning, dt, (e) => events.push(e));
  let under = false;
  for (const e of events) {
    if (e.kind === 'plunge') under = true;
    if (e.kind === 'pulse') v.signal.pulse = true;
    if (e.kind === 'touch' || e.kind === 'plunge') state.events.push({ kind: 'landed', medium: b.touching });
  }
  v.signal.carrier = b.signal.carrier;

  // A leap from a ride pushes off from the stone, whichever way up it is: off a wall outward, off a beam down into the air.
  if (v.ride && pressLeap && b.mode === 'lift') {
    const out = scale(v.ride.up, LEAP_OFF);
    b.vx = v.vel.x + out.x;
    b.vy = v.vel.y + out.y;
    b.vz = v.vel.z + out.z;
  }

  // A line that stops: at its end the body steps off onto the floor there and stands, rather than running on past it.
  // Before the seat is asked, so a line that ends at a seat lays it in.
  const ran = ctx.nearest;
  if (b.mode === 'run' && ran?.stop) {
    const n = nearestOnLine(ran, poseOf(state, ran.part), v3(b.x, b.y, b.z));
    if (n.s >= lineLength(ran) - 1.5) {
      Object.assign(b, { mode: 'skim', vx: 0, vy: 0, vz: 0, freed: 0 });
      b.engage.value = 0;
      b.runDir = undefined;
      b.runPace = undefined;
    }
  }

  // The seat: slow, close, on the structure it belongs to, and it lies in it. A leap lets it go.
  if (v.mode === 'seat') {
    const seat = ctx.plan.seats.find((s) => s.id === v.seat)!;
    const pose = poseOf(state, seat.part);
    if (pressLeap && v.since > 1) {
      const out = apply(pose, v3(seat.at.x, seat.at.y, seat.at.z - 8));
      Object.assign(b, { x: out.x, y: out.y, z: out.z, vx: 0, vy: 0, vz: 0, yaw: seat.yaw + Math.PI, mode: 'skim' });
      delete v.seat;
    } else {
      const at = apply(pose, seat.at);
      Object.assign(b, { x: at.x, y: at.y, z: at.z, vx: 0, vy: 0, vz: 0, yaw: seat.yaw + yawOfPose(pose) });
    }
  } else if (b.mode !== 'run') {
    for (const seat of ctx.plan.seats) {
      const at = apply(poseOf(state, seat.part), seat.at);
      if (dist(at, v3(b.x, b.y, b.z)) < 6 && Math.hypot(b.vx, b.vz) < 10 && b.touching === 'structure') {
        v.seat = seat.id;
        state.events.push({ kind: 'seat', seat: seat.id });
        break;
      }
    }
  }

  // Mirror the body for the world.
  v.at = v3(b.x, b.y, b.z);
  v.vel = v3(b.vx, b.vy, b.vz);
  v.yaw = b.yaw;
  v.mode = v.seat ? 'seat' : b.mode;
  if (v.mode !== before) v.since = 0;

  // What it touches, and the part it rides.
  const line = b.mode === 'run' ? ctx.nearest : undefined;
  if (line) v.run = { line: line.id, part: line.part };
  else delete v.run;
  if (line?.up) {
    const pose = poseOf(state, line.part);
    if (v.ride?.line !== line.id) v.ride = newRide(line, pose, nearestOnLine(line, pose, v.at).s, v.vel);
    followRide(v.ride!, line, pose, v.at, dt);
  } else delete v.ride;
  lie(v, dt);
  let part: string | undefined = line?.part;
  if (!part) {
    const under = ctx.frame.floor(v.at, 0.5, RIDE + 3);
    if (under && under.normal.y > 0.5) part = under.part;
  }
  if (!part && b.touching === 'structure') {
    const near = ctx.frame.nearest(v.at, 4);
    if (near.part) part = near.part;
  }
  if (v.seat) part = ctx.plan.seats.find((s) => s.id === v.seat)!.part;
  if (part) {
    const pose = poseOf(state, part);
    v.on = { part, local: unapply(pose, v.at), pose };
  } else delete v.on;
  const medium = mediumAt(ctx.plan, v.at.y) === 'void' ? 'void' : b.touching;
  v.touch = medium === 'structure' && part ? { medium, part } : medium === 'structure' ? { medium: 'air' } : { medium };
  if (under && ctx.plan.dive?.takes(v.at)) ctx.plan.dive.enter(state);
}

/** How the body lies: as its ride holds it, or by its own heading, nose and bank, and never a jump between the two. */
function lie(v: VoyagerState, dt: number): void {
  const b = v.body;
  let { fwd, up } = v.ride ?? v.lie;
  if (!v.ride) {
    const q = qMul(qAxis(v3(0, 1, 0), v.yaw), qMul(qAxis(v3(1, 0, 0), b.pitch.value), qAxis(v3(0, 0, 1), b.roll.value)));
    fwd = qRot(q, v3(0, 0, -1));
    up = qRot(q, v3(0, 1, 0));
  }
  // A new heading is taken at once but for the turn out of a ride, which rolls round over half a second.
  const apart = 1 - dot(v.lie.up, up);
  const k = v.ride ? 1 - Math.exp(-20 * dt) : apart > 0.02 ? 1 - Math.exp(-5 * dt) : 1;
  const nf = add(scale(v.lie.fwd, 1 - k), scale(fwd, k));
  const nu = add(scale(v.lie.up, 1 - k), scale(up, k));
  // Exactly upside down there is no shorter way round: it rolls to its right.
  v.lie.up = len(nu) > 0.05 ? norm(nu) : norm(add(nu, scale(cross(v.lie.fwd, up), 0.2)));
  v.lie.fwd = len(nf) > 0.05 ? norm(nf) : fwd;
}

function yawOfPose(pose: Pose): number {
  const f = qRot(pose.q, v3(0, 0, -1));
  return Math.atan2(-f.x, -f.z);
}

/** Between worlds and deep down, the body is closed: the signal still answers the hands. */
function closedSignal(v: VoyagerState, hands: Hands, dt: number, through: Medium): void {
  const s = v.signal;
  if (hands.signal && !s.last) s.pulse = true;
  s.last = hands.signal;
  s.held = hands.signal ? s.held + dt : 0;
  s.carrier = hands.signal && s.held >= TAP ? through : null;
}
