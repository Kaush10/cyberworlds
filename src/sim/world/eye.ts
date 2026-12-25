import { Follow, type Framing, type Glance } from '../follow';
import { clamp, smoothstep, spring, stepSpring } from '../math';
import { newHit } from '../solids';
import type { World as BodyWorld } from '../voyager';
import { add, cross, dot, len, lerpV, norm, qAxis, qRot, scale, sub, v3, type Quat, type Vec3 } from './space';
import type { WorldState } from './types';

/** What to draw from: where the eye is, what it looks at, which way is up in the frame, and the lens in degrees. */
export interface Eye {
  position: Vec3;
  look: Vec3;
  up: Vec3;
  fov: number;
}

/** One way of holding a view: where the eye is from the Voyager, where it gazes, which way is up in the frame, the lens. */
interface Hold {
  from: Vec3;
  gaze: Vec3;
  up: Vec3;
  fov: number;
}

const UP = v3(0, 1, 0);
const LEVEL = spring(0);
/** 1/s: how a view the story holds is taken up, and given back. */
const STAGES = 0.9;
const GIVES = 2.2;
/** Seconds the hand's own look is kept on what a story shows, and how far it reaches, radians. */
const HAND_HOLDS = 1.5;
/** Farther than this from the player's own eye, metres, a view the story lets go of is cut from: no eye can fly that. */
const CUTS = 120;
/** Trace the chase at 0.8 m. Give the lens extra room at endpoints and tight corners. */
const ROOM = 0.8;
const CLEARANCE = 1;
/** Nearest chase distance in metres, and how fast the view goes out again, 1/s. */
const NEAREST = 4.5;
const LETS = 1.4;
/** Metres from the Voyager within which a wall holds the eye to its own side. */
const WALL = 5;
/** 1/s: how firmly it does. */
const SLIDES = 30;
const hit = newHit();

/** The eye on the Voyager in any world: the chase, and whatever the story asks to be watched from. */
export class WorldEye {
  readonly view: Eye = { position: v3(), look: v3(), up: UP, fov: 58 };
  private readonly follow: Follow;
  private readonly hand = { yaw: 0, pitch: 0, idle: 9 };
  private readonly mix = new Mix();
  /** 0 the player's own eye .. 1 the story's. */
  private readonly staged = spring(0);
  private shot?: Hold;
  private telling: number | undefined;
  /** What share of the way out from the Voyager to where the eye would be is clear. */
  private clear = 1;
  /** How far a wall holds it off to the side, eased. */
  private aside = v3();

  constructor(state: WorldState, framing: Framing) {
    this.follow = new Follow(state.voyager.body, framing);
  }

  step(state: WorldState, world: BodyWorld, glance: Glance, dt: number): void {
    this.hold(state, world, glance, dt);
    const { view } = this;
    const { at } = state.voyager;
    const back = sub(view.position, at);
    if (len(back) > CUTS) return placeEye(view, view.position, world);
    // Along a wall it slides with the Voyager, on the same side.
    const wall = world.solid(at.x, at.y, at.z, hit);
    const n = v3(wall.nx, wall.ny, wall.nz);
    const into = Math.max(0, ROOM - wall.distance - dot(back, n)) * (1 - smoothstep(WALL / 2, WALL, wall.distance));
    this.aside = lerpV(this.aside, scale(n, into), 1 - Math.exp(-SLIDES * dt));
    const out = add(back, this.aside);
    // Nothing solid ever stands between it and the Voyager: it is drawn in at once, and goes out again slowly.
    this.clear = Math.min(open(world, at, out), 1 - (1 - this.clear) * Math.exp(-LETS * dt));
    placeEye(view, add(at, scale(out, this.clear)), world, at);
  }

  /** Where the eye would be if there were nothing in its way. */
  private hold(state: WorldState, world: BodyWorld, glance: Glance, dt: number): void {
    const { shot, voyager } = state;
    const { view, follow, hand } = this;
    // While the story carries the Voyager its body rests; the eye goes with what is seen.
    const { at, vel, yaw } = voyager;
    const body = voyager.mode === 'adrift' ? { ...voyager.body, ...at, vx: vel.x, vy: vel.y, vz: vel.z, yaw, yawRate: 0, roll: LEVEL } : voyager.body;
    follow.step(body, world, shot ? { yaw: 0, pitch: 0 } : glance, dt, state.goal?.at);
    Object.assign(view, { position: { ...follow.view.position }, look: { ...follow.view.look }, up: leaning(yaw, follow.view.bank), fov: follow.view.fov });

    // The hand still looks about on what the story shows.
    hand.idle = Math.abs(glance.yaw) + Math.abs(glance.pitch) > 1e-5 ? 0 : hand.idle + dt;
    if (shot) {
      hand.yaw = clamp(hand.yaw + glance.yaw, -2.6, 2.6);
      hand.pitch = clamp(hand.pitch + glance.pitch, -1, 1);
    }
    if (hand.idle > HAND_HOLDS || !shot) {
      hand.yaw *= Math.exp(-2.5 * dt);
      hand.pitch *= Math.exp(-2.5 * dt);
    }

    stepSpring(this.staged, shot ? 1 : 0, shot ? STAGES : GIVES, dt);
    // A cut is taken at once.
    if (shot && shot.cut !== this.telling && shot.cut !== undefined) this.staged.value = 1;
    if (!shot && this.shot && len(sub(add(at, this.shot.from), view.position)) > CUTS) this.staged.value = this.staged.velocity = 0;
    this.telling = shot?.cut;
    if (shot) this.shot = { from: sub(shot.position, voyager.at), gaze: shot.gaze, up: UP, fov: shot.fov };
    const w = this.staged.value;
    if (!this.shot || w <= 0.002) return;
    const own: Hold = { from: sub(view.position, voyager.at), gaze: norm(sub(view.look, view.position)), up: view.up, fov: view.fov };
    const across = norm(cross(this.shot.gaze, UP));
    const turned = qRot(qAxis(UP, hand.yaw), qRot(qAxis(across, hand.pitch), this.shot.gaze));
    const seen = this.mix.of(own, { ...this.shot, gaze: norm(turned) }, w);
    Object.assign(view, { position: add(voyager.at, seen.from), up: seen.up, fov: seen.fov });
    view.look = add(view.position, scale(seen.gaze, 60));
  }
}

/** The way up in a frame that leans so far to the left of one looking along `yaw`. */
const leaning = (yaw: number, bank: number): Vec3 => v3(-Math.cos(yaw) * Math.sin(bank), Math.cos(bank), Math.sin(yaw) * Math.sin(bank));

/** Keep the near plane clear at the short end of the boom and on distant shots. */
function placeEye(view: Eye, position: Vec3, world: BodyWorld, at?: Vec3): void {
  const wall = world.solid(position.x, position.y, position.z, hit);
  if (wall.distance < CLEARANCE) {
    position = add(position, scale(v3(wall.nx, wall.ny, wall.nz), CLEARANCE - wall.distance));
    // Where two surfaces meet the push can place the lens inside the other. Trace back from the clear side.
    if (at && world.solid(position.x, position.y, position.z, hit).distance < ROOM) {
      const out = sub(position, at);
      position = add(at, scale(out, open(world, at, out, 0, CLEARANCE)));
    }
  }
  view.look = add(view.look, sub(position, view.position));
  view.position = position;
}

/** The share of the way `out` from the Voyager that is clear. */
function open(world: BodyWorld, at: Vec3, out: Vec3, near = NEAREST, room = ROOM): number {
  const far = len(out);
  for (let t = near; t < far; ) {
    const k = t / far;
    world.solid(at.x + out.x * k, at.y + out.y * k, at.z + out.z * k, hit);
    if (hit.distance < room) return Math.max(near, t + hit.distance - room) / far;
    t += Math.max(hit.distance - room * 0.5, 0.4);
  }
  return 1;
}

/**
 * Mixes two holds into one. The eye goes round the Voyager with the turn of the frame, so changing sides neither cuts
 * through the middle nor loses it. While a change lasts it keeps to the way round it set out on, however far the two
 * holds turn against each other: the short way flips over at half a turn, and the picture would snap with it.
 */
class Mix {
  private a?: Quat | undefined;
  private b?: Quat | undefined;

  of(a: Hold, b: Hold, w: number): Hold {
    if (w <= 0.002 || w >= 0.998) this.a = this.b = undefined;
    if (w <= 0.002) return a;
    if (w >= 0.998) return b;
    const qa = near(frameOf(a.gaze, a.up), this.a);
    const qb = near(frameOf(b.gaze, b.up), this.b ?? qa);
    this.a = qa;
    this.b = qb;
    const q = slerp(qa, qb, w);
    const from = add(scale(qRot(conj(qa), a.from), 1 - w), scale(qRot(conj(qb), b.from), w));
    return { from: qRot(q, from), gaze: qRot(q, v3(0, 0, -1)), up: qRot(q, v3(0, 1, 0)), fov: a.fov + (b.fov - a.fov) * w };
  }
}

const conj = (q: Quat): Quat => ({ w: q.w, x: -q.x, y: -q.y, z: -q.z });
/** The same turn, written the way that lies nearer another. */
const near = (q: Quat, to?: Quat): Quat =>
  to && q.x * to.x + q.y * to.y + q.z * to.z + q.w * to.w < 0 ? { w: -q.w, x: -q.x, y: -q.y, z: -q.z } : q;

/** The turn that takes looking north with the sky up to looking along `gaze` with `up` up. */
function frameOf(gaze: Vec3, up: Vec3): Quat {
  const z = scale(gaze, -1);
  const x = norm(cross(up, z));
  const y = cross(z, x);
  const t = x.x + y.y + z.z;
  if (t > 0) {
    const s = 0.5 / Math.sqrt(t + 1);
    return { w: 0.25 / s, x: (y.z - z.y) * s, y: (z.x - x.z) * s, z: (x.y - y.x) * s };
  }
  if (x.x > y.y && x.x > z.z) {
    const s = 2 * Math.sqrt(1 + x.x - y.y - z.z);
    return { w: (y.z - z.y) / s, x: 0.25 * s, y: (y.x + x.y) / s, z: (z.x + x.z) / s };
  }
  if (y.y > z.z) {
    const s = 2 * Math.sqrt(1 + y.y - x.x - z.z);
    return { w: (z.x - x.z) / s, x: (y.x + x.y) / s, y: 0.25 * s, z: (z.y + y.z) / s };
  }
  const s = 2 * Math.sqrt(1 + z.z - x.x - y.y);
  return { w: (x.y - y.x) / s, x: (z.x + x.z) / s, y: (z.y + y.z) / s, z: 0.25 * s };
}

function slerp(a: Quat, b: Quat, t: number): Quat {
  const angle = Math.acos(clamp(a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w, -1, 1));
  const k = Math.sin(angle);
  const p = k < 1e-4 ? 1 - t : Math.sin((1 - t) * angle) / k;
  const q = k < 1e-4 ? t : Math.sin(t * angle) / k;
  const m = { x: a.x * p + b.x * q, y: a.y * p + b.y * q, z: a.z * p + b.z * q, w: a.w * p + b.w * q };
  const n = Math.hypot(m.x, m.y, m.z, m.w);
  return { x: m.x / n, y: m.y / n, z: m.z / n, w: m.w / n };
}
