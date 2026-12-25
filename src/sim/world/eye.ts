import { Follow, type Framing, type Glance } from '../follow';
import { clamp, spring, stepSpring } from '../math';
import type { World as BodyWorld } from '../voyager';
import { add, cross, norm, qAxis, qRot, scale, sub, v3, type Quat, type Vec3 } from './space';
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
/** 1/s: how a view the story holds is taken up, and given back. */
const STAGES = 0.9;
const GIVES = 2.2;
/** Seconds the hand's own look is kept on what a story shows, and how far it reaches, radians. */
const HAND_HOLDS = 1.5;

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

  constructor(state: WorldState, framing: Framing) {
    this.follow = new Follow(state.voyager.body, framing);
  }

  step(state: WorldState, world: BodyWorld, glance: Glance, dt: number): void {
    const { shot, voyager } = state;
    const { view, follow, hand } = this;
    follow.step(voyager.body, world, shot ? { yaw: 0, pitch: 0 } : glance, dt);
    Object.assign(view, { position: { ...follow.view.position }, look: { ...follow.view.look }, up: UP, fov: follow.view.fov });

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
    this.telling = shot?.cut;
    if (shot) this.shot = { from: sub(shot.position, voyager.at), gaze: shot.gaze, up: UP, fov: shot.fov };
    const w = this.staged.value;
    if (!this.shot || w <= 0.002) return;
    const own: Hold = { from: sub(view.position, voyager.at), gaze: norm(sub(view.look, view.position)), up: UP, fov: view.fov };
    const across = norm(cross(this.shot.gaze, UP));
    const turned = qRot(qAxis(UP, hand.yaw), qRot(qAxis(across, hand.pitch), this.shot.gaze));
    const seen = this.mix.of(own, { ...this.shot, gaze: norm(turned) }, w);
    Object.assign(view, { position: add(voyager.at, seen.from), up: seen.up, fov: seen.fov });
    view.look = add(view.position, scale(seen.gaze, 60));
  }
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
