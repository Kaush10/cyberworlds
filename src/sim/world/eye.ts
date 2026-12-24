import { Follow, type Framing, type Glance } from '../follow';
import { clamp, spring, stepSpring } from '../math';
import type { World as BodyWorld } from '../voyager';
import { newHit } from '../solids';
import { along, lineLength, nearestOnLine, rideAt } from './lines';
import { add, apply, cross, dot, len, norm, POSE0, qAxis, qRot, scale, sub, v3, type Quat, type Vec3 } from './space';
import type { Ride } from './ride';
import type { RunLine, WorldState } from './types';

/** What to draw from: where the eye is, what it looks at, which way is up in the frame, and the lens in degrees. */
export interface Eye {
  position: Vec3;
  look: Vec3;
  up: Vec3;
  fov: number;
}

/** One way of holding a ride: where the eye is from the Voyager, where it gazes, which way is up in the frame, the lens. */
interface Hold {
  from: Vec3;
  gaze: Vec3;
  up: Vec3;
  fov: number;
}

/**
 * A ride is held three ways, each eased into the next. On a face, low behind the Voyager with the stone for a floor, so
 * the curl comes over the top of the frame and the whole bay rolls round with it. Hanging from a beam, out to the side,
 * level, looking past it and down at what the ride is seen against. Thrown clear of the stone, over it, looking
 * down on what it left.
 */
const FACE = { back: 15, out: 5.5, ahead: 30, lean: 1, fov: 66 };
const HANG = { aside: 19, back: 5, below: 2.5, down: 0.26, onward: 0.3, fov: 68 };
const FREE = { aside: 21, back: 7, over: 8, down: 0.62, bank: 0.25, fov: 72 };
/** Along a level edge, high behind it and level, so what falls away on either hand is seen, and turned a little to the sight. */
const EDGE = { back: 21, aside: 4, over: 8.5, down: 0.24, toward: 0.3, fov: 72 };
/** Most the gaze may leave the Voyager, as a share of half the lens: it is never out of the frame, nor at its edge. */
const KEEPS = 0.6;
/** The same for the chase, which looks up by itself at what towers ahead. */
const CHASE_KEEPS = 0.75;
/** Radians either side of that limit over which it takes hold, so the gaze meets it without a kick. */
const KNEE = 0.14;
/** Metres ahead on the line that the frame reads what is coming. */
const FORESEES = 26;
/** Metres before a run comes level on an edge that the eye goes up for it, so it is there before the stone turns under. */
const ONTO = 170;
/**
 * 1/s: how fast the ride takes the eye, and gives it back; how the frame rolls after the Voyager; how its place does;
 * how one hold of a ride gives way to the next.
 */
const TAKES = 3.2;
const GIVES = 1.7;
const ROLLS = 3.6;
const MOVES = 7;
const CHANGES = 2;
/** Metres before a ride ends that the chase begins to take the eye back, so it is behind the Voyager as the hands are. */
const HANDS_BACK = 90;
/** Seconds the hand's own look is kept on a ride, and its reach, radians. */
const HAND_HOLDS = 1.5;
const CLEAR = 1.4;
/** 1/s: how fast it gives way to what stands too near it. */
const YIELDS = 7;
/** 1/s: how slowly a view the story holds is taken up and given back. */
const STAGES = 0.9;
/** What the Voyager heeds draws the eye round it: radians at most across and up, how fast (1/s), and the pace at which it lets be. */
const HEEDS = { across: 1.25, up: 0.42, rate: 0.9, pace: 24 };

/** The eye on the Voyager in any world: the chase over water, air and floors, and its own way of holding a ride. */
export class WorldEye {
  readonly view: Eye = { position: v3(), look: v3(), up: v3(0, 1, 0), fov: 58 };
  private readonly follow: Follow;
  /** 0 the chase .. 1 the ride. */
  private readonly riding = spring(0);
  private readonly hanging = spring(0);
  private readonly thrown = spring(0);
  private readonly quick = spring(0);
  /** Which holds the ride last called for. */
  private hold = { hang: 0, free: 0, edge: false };
  /** What the last ride was to be seen against, and once thrown clear. */
  private sight?: Vec3;
  private beyond?: Vec3 | undefined;
  private up = v3(0, 1, 0);
  private fwd = v3(0, 0, -1);
  private gaze = v3(0, 0, -1);
  /** Along an edge: the way the run goes on, level. */
  private onward = v3(0, 0, -1);
  private eye = v3();
  private push = v3();
  private hand = { yaw: 0, pitch: 0, idle: 9 };
  private readonly hit = newHit();
  private readonly over = new Mix();
  private readonly off = new Mix();
  private readonly back = new Mix();
  private readonly cut = new Mix();
  /** 0 the player's own eye .. 1 the story's. */
  private readonly staged = spring(0);
  private shot?: Hold;
  private telling: number | undefined;
  /** How far round, and up, the eye has gone toward what the Voyager heeds. */
  private readonly across = spring(0);
  private readonly lifted = spring(0);
  /** Which way the player's own eye looks, whatever the story shows: a signal is aimed by this. */
  aim: Vec3 = v3(0, 0, -1);

  constructor(state: WorldState, framing: Framing, cruise: number, run: number) {
    const v = state.voyager;
    this.follow = new Follow(v.body, framing, cruise, run);
    this.eye = { ...v.at };
    this.place(v.at);
  }

  step(state: WorldState, lines: ReadonlyMap<string, RunLine>, world: BodyWorld, glance: Glance, dt: number): void {
    this.own(state, lines, world, glance, dt);
    this.heed(state, world, dt);
    const { view } = this;
    this.aim = norm(sub(view.look, view.position));
    const { shot, voyager } = state;
    stepSpring(this.staged, shot ? 1 : 0, STAGES, dt);
    // A cut is taken at once, there and back.
    if (shot?.cut !== this.telling && (shot?.cut ?? this.telling) !== undefined) this.staged.value = shot ? 1 : 0;
    this.telling = shot?.cut;
    if (shot) this.shot = { from: sub(shot.position, voyager.at), gaze: shot.gaze, up: v3(0, 1, 0), fov: shot.fov };
    const w = this.staged.value;
    if (!this.shot || w <= 0.002) return;
    const own: Hold = { from: sub(view.position, voyager.at), gaze: this.aim, up: view.up, fov: view.fov };
    // The hand still looks about, on what the story shows.
    const across = norm(cross(this.shot.gaze, this.shot.up));
    const turned = qRot(qAxis(this.shot.up, this.hand.yaw), qRot(qAxis(across, this.hand.pitch), this.shot.gaze));
    const seen = this.cut.of(own, { ...this.shot, gaze: norm(turned) }, w);
    view.position = add(voyager.at, seen.from);
    view.look = add(view.position, scale(seen.gaze, 60));
    view.up = seen.up;
    view.fov = seen.fov;
  }

  /** A climb the hands do not carve is held as a ride's face is: from behind along it, its stone for a floor. */
  private climb(state: WorldState, lines: ReadonlyMap<string, RunLine>): Pick<Ride, 'line' | 's' | 'sense' | 'fwd' | 'up' | 'quick'> | undefined {
    const v = state.voyager;
    const line = v.run && lines.get(v.run.line);
    if (!line?.faces) return undefined;
    const pose = state.poses.get(line.part) ?? POSE0;
    const near = nearestOnLine(line, pose, v.at);
    const sense = dot(near.dir, v.vel) >= 0 ? 1 : -1;
    return { line: line.id, s: near.s, sense, fwd: scale(near.dir, sense), up: rideAt(line, pose, near.s).up, quick: 0 };
  }

  /** The player's own eye: the chase, a ride, a climb. */
  private own(state: WorldState, lines: ReadonlyMap<string, RunLine>, world: BodyWorld, glance: Glance, dt: number): void {
    const v = state.voyager;
    this.follow.step(v.body, world, v.ride || state.shot ? { yaw: 0, pitch: 0 } : glance, dt);
    this.look(glance, !!v.ride || !!state.shot, dt);
    const ride = v.ride ?? this.climb(state, lines);
    const line = ride && lines.get(ride.line);
    const leaves = ride && line && (line.up || line.stop) && (ride.sense > 0 ? lineLength(line) - ride.s : ride.s) < HANDS_BACK && ride.s > HANDS_BACK;
    const takes = ride && !leaves;
    stepSpring(this.riding, takes ? 1 : 0, takes ? TAKES : GIVES, dt);
    if (this.riding.value < 0.002 && !takes && !ride) {
      this.up = v3(0, 1, 0);
      this.fwd = { ...v.lie.fwd };
      this.gaze = { ...v.lie.fwd };
      this.eye = { ...this.follow.view.position };
      this.place(v.at);
      return;
    }

    const ahead = norm(v3(this.fwd.x, 0, this.fwd.z));
    // The way ahead, read off the line itself, so the frame turns into the curl before the Voyager does.
    let way = v.lie.fwd;
    let out = v.lie.up;
    // Let go of, it keeps the hold it had while the chase takes it back: one turn at a time, and the body rights itself on its own.
    let { hang, free, edge } = this.hold;
    let sight = this.sight;
    if (ride && line) {
      const pose = state.poses.get(line.part) ?? POSE0;
      const total = lineLength(line);
      const there = clamp(ride.s + FORESEES * ride.sense, 0, total);
      const to = sub(along(line, pose, there).at, along(line, pose, ride.s).at);
      if (len(to) > 6) way = norm(add(scale(norm(to), 0.75), scale(ride.fwd, 0.25)));
      out = ride.up;
      const next = rideAt(line, pose, there);
      free = line.up && next.sway < 0.5 && ride.s > 80 ? 1 : 0;
      // A level run along an edge has a hold of its own, turned toward what is worth seeing over it.
      const on = clamp(ride.s + ONTO * ride.sense, 0, total);
      edge = !line.up && !!line.sight && rideAt(line, pose, on).up.y > 0.5;
      // It does not lean out over the edge with the Voyager and roll through empty sky: it comes level at once, and looks
      // along the run it is coming up onto.
      if (edge) {
        const { dir } = along(line, pose, on);
        this.onward = turn(this.onward, scale(norm(v3(dir.x, 0, dir.z)), ride.sense), 3, dt);
        (out = v3(0, 1, 0)), (way = this.onward);
      } else this.onward = ahead;
      // Thrown clear, it is still held from the side: it never goes back round behind on the way.
      hang = next.hub > 0.02 || free || edge ? 1 : 0;
      this.hold = { hang, free, edge };
      if (line.sight) this.sight = sight = apply(pose, line.sight);
      this.beyond = line.beyond && apply(pose, line.beyond);
    }
    stepSpring(this.hanging, hang, CHANGES, dt);
    stepSpring(this.thrown, free, CHANGES, dt);
    if (ride) {
      this.fwd = turn(this.fwd, ride.fwd, 6, dt);
      this.gaze = turn(this.gaze, way, 5, dt);
      this.up = turn(this.up, out, ROLLS, dt);
    }

    // Out from the stone, square to the way it goes.
    const at = v.at;
    const u = norm(sub(this.up, scale(this.fwd, dot(this.up, this.fwd))));
    const face: Hold = {
      from: add(scale(this.fwd, -FACE.back), scale(u, FACE.out)),
      gaze: norm(add(add(scale(this.gaze, FACE.ahead), scale(this.fwd, FACE.back)), scale(u, FACE.lean - FACE.out))),
      up: u,
      fov: FACE.fov,
    };
    const seen = sight ? norm(v3(sight.x - at.x, 0, sight.z - at.z)) : v3(this.fwd.x, 0, this.fwd.z);
    const aside: Hold = {
      from: add(add(scale(seen, -HANG.aside), scale(this.fwd, -HANG.back)), v3(0, -HANG.below, 0)),
      gaze: norm(add(add(seen, scale(ahead, HANG.onward)), v3(0, -HANG.down, 0))),
      up: v3(0, 1, 0),
      fov: HANG.fov,
    };
    const ridge: Hold = {
      from: add(add(scale(seen, -EDGE.aside), scale(this.onward, -EDGE.back)), v3(0, EDGE.over, 0)),
      gaze: norm(add(add(this.onward, scale(seen, EDGE.toward)), v3(0, -EDGE.down, 0))),
      up: v3(0, 1, 0),
      fov: EDGE.fov,
    };
    const past = this.beyond ? norm(v3(this.beyond.x - at.x, 0, this.beyond.z - at.z)) : seen;
    const clear: Hold = {
      from: add(add(scale(past, -FREE.aside), scale(this.fwd, -FREE.back)), v3(0, FREE.over, 0)),
      gaze: norm(add(past, v3(0, -FREE.down, 0))),
      up: norm(add(v3(0, 1, 0), scale(u, FREE.bank))),
      fov: FREE.fov,
    };
    const held = this.off.of(this.over.of(face, edge ? ridge : aside, this.hanging.value), clear, this.thrown.value);

    // It keeps the Voyager's own speed, and only its place about the Voyager is eased.
    const carried = add(this.eye, scale(v.vel, dt));
    this.eye = add(carried, scale(sub(add(at, held.from), carried), 1 - Math.exp(-MOVES * dt)));
    world.solid(this.eye.x, this.eye.y, this.eye.z, this.hit);
    // Stone and glass push it aside, but as a hand would: a blade it goes through does not throw it.
    const off = this.hit.distance < CLEAR ? scale(v3(this.hit.nx, this.hit.ny, this.hit.nz), CLEAR - this.hit.distance) : v3();
    this.push = add(this.push, scale(sub(off, this.push), 1 - Math.exp(-YIELDS * dt)));

    stepSpring(this.quick, ride ? clamp(ride.quick / 22, 0, 1) : 0, 2, dt);
    this.place(at, kept(held.gaze, sub(at, add(this.eye, this.push)), (KEEPS * held.fov * Math.PI) / 360), held.up, held.fov + 7 * this.quick.value);
  }

  /** The hand looks about, within the frame a ride or the story holds, and lets it go again. */
  private look(glance: Glance, held: boolean, dt: number): void {
    const moved = Math.abs(glance.yaw) + Math.abs(glance.pitch) > 1e-5;
    this.hand.idle = moved ? 0 : this.hand.idle + dt;
    if (held) {
      this.hand.yaw = clamp(this.hand.yaw + glance.yaw, -2.6, 2.6);
      this.hand.pitch = clamp(this.hand.pitch + glance.pitch, -1, 1);
    }
    if (this.hand.idle > HAND_HOLDS || !held) {
      this.hand.yaw *= Math.exp(-2.5 * dt);
      this.hand.pitch *= Math.exp(-2.5 * dt);
    }
  }

  /** Slow, and with the hand still, the eye goes round the Voyager until it sees past it what the Voyager is looking at. */
  private heed(state: WorldState, world: BodyWorld, dt: number): void {
    const { voyager: v, heed, shot } = state;
    const { view } = this;
    const gaze = norm(sub(view.look, view.position));
    let across = 0;
    let up = 0;
    if (heed && !shot && !v.ride && this.hand.idle > 1) {
      const to = norm(sub(heed.at, view.position));
      const lets = heed.pull * (heed.carried ? 1 : clamp(1.4 - len(v.vel) / HEEDS.pace, 0, 1));
      const off = Math.atan2(-to.x, -to.z) - Math.atan2(-gaze.x, -gaze.z);
      across = clamp(Math.atan2(Math.sin(off), Math.cos(off)), -HEEDS.across, HEEDS.across) * lets;
      up = clamp(Math.asin(clamp(to.y, -1, 1)) - Math.asin(clamp(gaze.y, -1, 1)), -HEEDS.up, HEEDS.up) * lets;
    }
    stepSpring(this.across, across, HEEDS.rate, dt);
    stepSpring(this.lifted, up, HEEDS.rate, dt);
    const goes = Math.abs(this.across.value) + Math.abs(this.lifted.value) >= 1e-3;
    const round = qAxis(v3(0, 1, 0), this.across.value);
    const turned = goes ? qRot(round, gaze) : gaze;
    if (goes) {
      view.position = add(v.at, qRot(round, sub(view.position, v.at)));
      world.solid(view.position.x, view.position.y, view.position.z, this.hit);
      if (this.hit.distance < CLEAR) view.position = add(view.position, scale(v3(this.hit.nx, this.hit.ny, this.hit.nz), CLEAR - this.hit.distance));
      view.up = qRot(round, view.up);
    }
    // However high the thing it looks at, the Voyager stays in the frame. A ride sees to that in its own way.
    const down = Math.asin(clamp(norm(sub(v.at, view.position)).y, -1, 1)) - Math.asin(clamp(turned.y, -1, 1));
    const most = (keeps: number) => down + (keeps * view.fov * Math.PI) / 360;
    const lift = Math.min(this.lifted.value, Math.max(most(KEEPS), Math.min(0, most(CHASE_KEEPS)) * (1 - clamp(this.riding.value, 0, 1))));
    if (goes || lift < 0) view.look = add(view.position, scale(qRot(qAxis(norm(cross(turned, v3(0, 1, 0))), lift), turned), 60));
  }

  private place(at: Vec3, gaze?: Vec3, up = this.up, fov = 0): void {
    const f = this.follow.view;
    const w = gaze ? clamp(this.riding.value, 0, 1) : 0;
    if (!gaze || w === 0) {
      Object.assign(this.view, { position: { ...f.position }, look: { ...f.look }, up: v3(0, 1, 0), fov: f.fov });
      return;
    }
    const right = norm(cross(gaze, up));
    const seen = qRot(qAxis(up, this.hand.yaw), qRot(qAxis(right, this.hand.pitch), gaze));
    const chase: Hold = { from: sub(f.position, at), gaze: norm(sub(f.look, f.position)), up: v3(0, 1, 0), fov: f.fov };
    const v = this.back.of(chase, { from: sub(add(this.eye, this.push), at), gaze: norm(seen), up, fov }, w);
    this.view.position = add(at, v.from);
    this.view.look = add(this.view.position, scale(v.gaze, 60));
    this.view.up = v.up;
    this.view.fov = v.fov;
  }
}

/** The gaze, drawn toward the Voyager when it strays more than `most` radians from it. */
function kept(gaze: Vec3, to: Vec3, most: number): Vec3 {
  const past = Math.acos(clamp(dot(norm(to), gaze), -1, 1)) - most;
  const pull = past > KNEE ? past : past > -KNEE ? (past + KNEE) ** 2 / (4 * KNEE) : 0;
  return pull > 0 ? norm(qRot(qAxis(norm(cross(gaze, to)), pull), gaze)) : gaze;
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

/** Turns one direction toward another at a rate, never through zero: from straight opposite it goes round. */
function turn(from: Vec3, to: Vec3, rate: number, dt: number): Vec3 {
  const c = clamp(dot(from, to), -1, 1);
  const angle = Math.acos(c);
  if (angle < 1e-5) return to;
  let axis = cross(from, to);
  if (len(axis) < 1e-4) axis = Math.abs(from.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0);
  return norm(qRot(qAxis(norm(axis), angle * (1 - Math.exp(-rate * dt))), from));
}
