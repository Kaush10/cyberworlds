import type { Hit } from '../solids';
import { TUNING } from '../tunings';
import { newVoyager as newBody, RIDE, stepVoyager as stepBodyPhysics, type World as BodyWorld } from '../voyager';
import { swellAt } from './swell';
import { uplift } from './thermal';
import type { Frame } from './frame';
import { apply, POSE0, qAxis, qConj, qMul, qRot, unapply, v3, type Pose, type Vec3 } from './space';
import type { WorldPlan, WorldState } from './types';
import type { Hands, VoyagerState } from './voyager';

/** Joins the Voyager's body to a world: answers its questions from the world's parts as they stand this instant, and carries it with the part it rides. */

const SOLID_REACH = 40;

export interface BodyCtx {
  plan: WorldPlan;
  frame: Frame;
  /** The state the questions are answered against; set before each step. */
  state?: WorldState;
  world?: BodyWorld;
  tuning?: typeof TUNING;
}

const poseOf = (state: WorldState, part: string): Pose => state.poses.get(part) ?? POSE0;

/** The world as the body and the camera feel it. */
export function bodyWorld(ctx: BodyCtx): BodyWorld {
  if (ctx.world) return ctx.world;
  const { waterline = 0, thermals } = ctx.plan;
  return (ctx.world = {
    waterline,
    solid(x, y, z, out: Hit) {
      ctx.frame.nearestInto(x, y, z, SOLID_REACH, out);
      return out;
    },
    floor(x, z, y) {
      const hit = ctx.frame.floorAt(x, y, z, 1, y - waterline + 20);
      return hit && hit.point.y > waterline + 0.01 && hit.normal.y > 0.5 ? hit.point.y : waterline;
    },
    swell(x, z) {
      const state = ctx.state;
      return state && state.swells.length > 0 ? swellAt(state.swells, state.time, x, z) : 0;
    },
    ...(thermals && { uplift: (x: number, y: number, z: number) => (ctx.state ? uplift(thermals, ctx.state, x, y, z) : 0) }),
  });
}

const levelLie = (yaw: number) => ({ fwd: v3(-Math.sin(yaw), 0, -Math.cos(yaw)), up: v3(0, 1, 0) });

export function newVoyager(plan: WorldPlan): VoyagerState {
  const { at, yaw, mode, pace = 0 } = plan.start;
  const body = newBody(at.x, at.z, yaw);
  const vel = v3(-Math.sin(yaw) * pace, 0, -Math.cos(yaw) * pace);
  Object.assign(body, { y: at.y, vx: vel.x, vz: vel.z });
  if (mode === 'air') {
    Object.assign(body, { mode: 'lift', touching: 'air', support: 0, air: 5, room: 1 });
    body.glide.value = 1;
  }
  return {
    body, at: { ...at }, vel, yaw,
    mode: mode === 'air' ? 'lift' : 'skim',
    touch: { medium: mode === 'skim' ? 'water' : 'air' },
    slit: 0.35,
    signal: { pulse: false, last: false },
    lie: levelLie(yaw),
    since: 0,
  };
}

/** Sets the body down at a point: for a restored save, a story that lets go of it, or a test. */
export function placeVoyager(v: VoyagerState, at: Vec3, yaw = v.yaw, pace = 0): void {
  const b = newBody(at.x, at.z, yaw);
  Object.assign(b, { y: at.y, vx: -Math.sin(yaw) * pace, vz: -Math.cos(yaw) * pace });
  Object.assign(v, { body: b, at: { ...at }, vel: v3(b.vx, 0, b.vz), yaw, mode: 'skim', since: 0 });
  delete v.on;
}

/** A story lets go of the Voyager in the air where it is, going the way it was carried, `pace` metres a second. */
export function release(v: VoyagerState, pace: number): void {
  placeVoyager(v, v.at, v.yaw, pace);
  Object.assign(v.body, { mode: 'lift', touching: 'air', support: 0, air: 5, room: 1 });
  v.body.glide.value = 1;
  v.mode = 'lift';
}

export function stepBody(ctx: BodyCtx, state: WorldState, hands: Hands, dt: number): void {
  const v = state.voyager;
  const b = v.body;
  ctx.state = state;
  v.since += dt;
  // While the story carries it the body is closed.
  if (v.mode === 'adrift') {
    v.touch = { medium: 'air' };
    return;
  }

  // Whatever it rides moved since the last step, and takes the body with it.
  if (v.on) {
    const now = poseOf(state, v.on.part);
    if (now !== v.on.pose) {
      const there = apply(now, v.on.local);
      const vel = qRot(qMul(now.q, qConj(v.on.pose.q)), v3(b.vx, b.vy, b.vz));
      Object.assign(b, { x: there.x, y: there.y, z: there.z, vx: vel.x, vy: vel.y, vz: vel.z });
    }
  }

  const before = v.mode;
  const { pace = 1 } = ctx.plan;
  const tuning = (ctx.tuning ??= { ...TUNING, open: TUNING.open * pace, soar: TUNING.soar * pace });
  stepBodyPhysics(b, hands, bodyWorld(ctx), tuning, dt, (e) => state.events.push(e));

  // Mirror the body for the world.
  v.at.x = b.x; v.at.y = b.y; v.at.z = b.z;
  v.vel.x = b.vx; v.vel.y = b.vy; v.vel.z = b.vz;
  v.yaw = b.yaw;
  v.mode = b.mode;
  if (v.mode !== before) v.since = 0;
  const q = qMul(qAxis(v3(0, 1, 0), v.yaw), qMul(qAxis(v3(1, 0, 0), b.pitch.value), qAxis(v3(0, 0, 1), b.roll.value)));
  v.lie = { fwd: qRot(q, v3(0, 0, -1)), up: qRot(q, v3(0, 1, 0)) };

  // The part it rides.
  const under = ctx.frame.floorAt(v.at.x, v.at.y, v.at.z, 0.5, RIDE + 3);
  delete v.on;
  v.touch = { medium: b.touching };
  if (!under || under.normal.y <= 0.5 || !under.part) return;
  const pose = poseOf(state, under.part);
  v.on = { part: under.part, local: unapply(pose, v.at), pose };
  if (b.touching === 'structure') v.touch.part = under.part;
}
