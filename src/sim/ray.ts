import type { RealmDefinition } from '../realms/types';
import { clamp, damp, lerp, lerpAngle, smoothstep, spring, stepSpring, wrapAngle, type Vec3 } from './math';
import { newHit, type Solids } from './solids';
import type { GatePhase, RelayPhase } from './world';

/**
 * The tide ray: a 38 m creature asleep in the lagoon beside the astrolabe. The first relay wakes it, it rides the
 * crossing beside the pilgrim, waits on the way to the gate, and climbs into the sky there when the gate opens.
 * The game owns it and steps it on the fixed clock. Everything it reacts to is read from `RaySense`.
 */

export interface RaySense {
  time: number;
  craft: Vec3 & { vx: number; vz: number };
  relays: readonly { phase: RelayPhase }[];
  gate: GatePhase;
}

export type RayMoment = 'stir' | 'breach' | 'splash' | 'call';

/** A moment worth a sound or a splash. `amount` in 0..1 is how big it is. */
export interface RayEvent {
  kind: 'ray';
  moment: RayMoment;
  at: Vec3;
  amount: number;
}

export type RayMode = 'dormant' | 'waking' | 'swimming';

/** Everything the renderer needs to draw it, and to blend between two steps. */
export interface RayPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  /** Wing phase in radians and stroke depth 0..1. */
  beat: number;
  stroke: number;
  /** How the wings are held: 1 swept back and tucked, 0 at ease, -1 spread wide and flat. */
  sweep: number;
  /** 0..1, the relay's light running through its veins, and how far out from the shrine it has spread. */
  glow: number;
  reach: number;
}

/** Closest the ray lets the craft come once awake, centre to centre. */
export const RAY_KEEP_AWAY = 30;
/** Height of the ray's centre while its back plates and shrine cut the surface. */
export const RAY_CRUISE_Y = -0.6;
/** Asleep it hovers this far down: the shrine's roof just under the surface, the body a shadow beneath. */
export const RAY_SLEEP_Y = -4.2;
/** Where it starts easing aside from the craft. */
const YIELD = 50;

const GRAVITY = 9.81;
/** Below the centre: belly, drooping wings and a margin. */
const KEEL = 2.6;
/** Half the span with room to spare: stone never gets closer than this to the centre. */
const STONE_CLEAR = 26;
const STONE_HARD = 21;
/** The den: metres out from the first relay toward what it reveals, then aside toward the sun, in open water. */
const DEN = { out: 250, aside: 60 };
const STIR_SECONDS = 0.8;
/**
 * The waking leap: apex, speed along the ground, depth it rises from, how far from the craft and how many radians off the
 * sightline to what is rising it may break the surface, nearest first, and the directions it tries, as parts back
 * toward the craft and across the sightline. It comes up as the camera arrives, in front of what the relay raises.
 */
const LEAP = {
  height: 23,
  run: 15,
  /**
   * How unevenly it spends its time in the air: it bursts out faster than a thrown body would, hangs at the top on
   * spread wings, and goes in fast, all in the time and over the water a thrown body would take.
   */
  hang: 0.5,
  /** How far it rolls its back toward the camera at the top of the leap. */
  show: 1.05,
  rise: 13,
  distances: [75, 85, 95, 105, 120, 140, 165, 195, 230],
  bearings: [0.3, -0.3, 0.1, -0.1, 0.5, -0.5, 0.75, -0.75, 1, -1],
  /** How far from the middle of what is rising it keeps. */
  berth: 190,
  approach: { least: 4.8, most: 5.2 },
  /** Seconds of the craft's present speed it will still cover before the leap. */
  glide: 3,
  /** Seconds before it breaks the surface that the camera starts to turn. */
  notice: 2,
  ways: [
    [0.3, 1],
    [-0.3, 1],
    [0.8, 0.8],
    [-0.8, 0.8],
    [0.3, -1],
    [-0.3, -1],
    [-0.8, -0.8],
  ],
} as const;
/** The faint light its veins keep once the wake has passed through them. */
const SETTLED_GLOW = 0.2;
const TURN_ACCEL = 0.35;
const CROSSING = 'crossing';
const MAX_SPEED = 90;
/** The slowest: a near-hover with lazy beats. */
const IDLE_SPEED = 0.8;
/**
 * The ride: where it holds station on a craft carried along the crossing, in metres ahead of the craft and out to the
 * sunny side; how fast the craft must go before it counts as riding; and how far off the crossing it still counts.
 */
const RIDE = { ahead: 34, aside: 22, pace: 12, reach: 70, call: 140 };
/** While the craft dawdles near the crossing, it hovers ahead of it, its back just under the surface. */
const WAIT = { ahead: 45, aside: 30, depth: -2.4 };
/** Holding station: how hard it closes on its place, how fast it may close, and its strongest pull. */
const STATION = { gain: 0.9, ride: 30, wait: 14, accel: 26, near: 150, far: 210 };
/** The one leap of the ride: dive, surge, a long hang in the air, then back in. */
const HOP = { after: 4, dip: 0.9, depthDip: -3.4, launch: 9.5, thrust: 15, glide: 0.6 };
/**
 * Where it waits once two relays are awake, and rises from when the gate opens: open water that the pilgrim at the
 * last relay sees past every monument, between `from` and `to` of the way from the gate toward that relay and
 * within `aside` of the line, near enough to fill the view of the gate opening and far enough to sit inside it.
 */
const WATCH = { from: 0.25, to: 0.65, aside: 330, step: 30, sight: 12, best: 560 };
const CHART_CELL = 20;
/** Once the gate opens it climbs from where it waited and circles there, below the eye of the pilgrim at the last relay. */
const SKY = { radius: 100, altitude: 170, speed: 21, climb: 6.5, look: 90 };

type Flat = Pick<Vec3, 'x' | 'z'>;

interface Leap {
  den: Vec3;
  exit: Vec3;
  /** Unit horizontal direction of the leap. */
  dx: number;
  dz: number;
  run: number;
  flight: number;
  /** Vertical speed of the thrown body it moves like, and its own as it breaks the surface. */
  rise: number;
  burst: number;
  /** Which way it rolls to show its back to the camera. */
  side: number;
}

interface Path {
  points: readonly Vec3[];
  /** Cumulative length at each point. */
  at: number[];
  length: number;
}

interface OnPath {
  s: number;
  /** Signed distance to the left of the path. */
  lateral: number;
  distance: number;
  /** Unit direction of the segment it lies on. */
  dx: number;
  dz: number;
}

interface Goal {
  speed: number;
  y: number;
  climb: number;
  /** Hold the place in `station` instead of steering for `aim`. */
  station: boolean;
  /** The way to `aim` is known to be clear, so it need not feel its way. */
  charted?: boolean;
}

interface Loop {
  x: number;
  z: number;
  radius: number;
}

const heading = (dx: number, dz: number): number => Math.atan2(-dx, -dz);
const approach = (value: number, target: number, step: number): number => value + clamp(target - value, -step, step);
const newOnPath = (): OnPath => ({ s: 0, lateral: 0, distance: 0, dx: 0, dz: 0 });

function makePath(points: readonly Vec3[]): Path {
  const at = [0];
  for (let i = 1; i < points.length; i++) at.push(at[i - 1]! + Math.hypot(points[i]!.x - points[i - 1]!.x, points[i]!.z - points[i - 1]!.z));
  return { points, at, length: at[at.length - 1]! };
}

function project(path: Path, x: number, z: number, out: OnPath): OnPath {
  out.distance = Infinity;
  for (let i = 0; i + 1 < path.points.length; i++) {
    const a = path.points[i]!;
    const b = path.points[i + 1]!;
    const ex = b.x - a.x;
    const ez = b.z - a.z;
    const len = Math.hypot(ex, ez);
    const t = clamp(((x - a.x) * ex + (z - a.z) * ez) / (len * len), 0, 1);
    const cx = x - a.x - ex * t;
    const cz = z - a.z - ez * t;
    const d = Math.hypot(cx, cz);
    if (d < out.distance) {
      out.distance = d;
      out.s = path.at[i]! + len * t;
      // Left of travel when facing along (ex, ez) with +Y up is (ez, -ex).
      out.lateral = (cx * ez - cz * ex) / len;
      out.dx = ex / len;
      out.dz = ez / len;
    }
  }
  return out;
}

function pointAt(path: Path, s: number, lateral: number, out: Vec3): Vec3 {
  const d = clamp(s, 0, path.length);
  let i = 0;
  while (i + 2 < path.points.length && path.at[i + 1]! < d) i++;
  const a = path.points[i]!;
  const b = path.points[i + 1]!;
  const len = path.at[i + 1]! - path.at[i]!;
  const t = (d - path.at[i]!) / len;
  out.x = a.x + (b.x - a.x) * t + ((b.z - a.z) / len) * lateral;
  out.z = a.z + (b.z - a.z) * t - ((b.x - a.x) / len) * lateral;
  return out;
}

/** The realm's tide ray, if it has the crossing such a creature keeps company along. */
export function tideRayFor(realm: RealmDefinition, solids: Solids, state: Pick<RaySense, 'relays' | 'gate'>): TideRay | null {
  return realm.streams.some((s) => s.id === CROSSING && typeof s.opens === 'number') ? new TideRay(realm, solids, state) : null;
}

export class TideRay implements RayPose {
  mode: RayMode = 'dormant';
  x = 0;
  y = 0;
  z = 0;
  vx = 0;
  vy = 0;
  vz = 0;
  /** Facing, with the craft's convention: forward is (-sin yaw, 0, -cos yaw). */
  yaw = 0;
  yawRate = 0;
  pitch = 0;
  roll = 0;
  beat = 0;
  stroke = 0.04;
  sweep = 0;
  glow = 0;
  reach = 0;
  /** 0..1 glow of its lines. */
  wake = 0;
  /** The pose before the latest step, for drawing between steps. */
  readonly last: RayPose;

  private clock = 0;
  private period = 11;
  /** 0..1, how hard it is driving forward; deepens and quickens the beat. */
  private effort = 0;
  private speed = 0;
  private leap: Leap | null = null;
  /** Accumulated displacement from the craft, added to the scripted leap. */
  private readonly shove = { x: 0, z: 0 };
  private readonly opener: number;
  private readonly den: Vec3;
  private readonly denYaw: number;
  private readonly reveal: Vec3;
  private readonly crossing: Path;
  private readonly sunX: number;
  private readonly sunZ: number;
  private readonly sky: Vec3;
  private readonly loop: Loop;
  /** The way to where it waits, corner by corner, charted when it is first needed. */
  private route: Vec3[] | null = null;
  /** Seconds the craft has been riding the crossing with the ray beside it, or 0. */
  private ride = 0;
  private rested = 0;
  /** Seconds into the ride's leap, or -1. */
  private hop = -1;
  private hopped = false;
  private greeted = false;
  private launched = false;
  /** Height it rises to while something tall stands between it and its circle in the sky. */
  private skyClimb = 0;
  private readonly onCraft = newOnPath();
  private readonly onRay = newOnPath();
  private readonly aim: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly slot: Vec3 = { x: 0, y: 0, z: 0 };
  /** The place it holds beside the crossing, how fast that place moves, how hard it may close, and which way to face. */
  private readonly station = { x: 0, z: 0, vx: 0, vz: 0, cap: 0, yaw: 0 };
  private stationed = false;
  /** Sideways slip left over from holding station, shed over a second or so once it steers again. */
  private readonly drift = { x: 0, z: 0 };
  private holding = false;
  private readonly hit = newHit();
  private readonly heave = spring(0);

  constructor(
    private readonly realm: RealmDefinition,
    private readonly solids: Solids,
    state: Pick<RaySense, 'relays' | 'gate'>,
  ) {
    const stream = realm.streams.find((s) => s.id === CROSSING)!;
    this.opener = stream.opens as number;
    this.crossing = makePath(stream.path);
    const relay = realm.relays[this.opener]!;
    this.reveal = relay.reveal;
    const sun = Math.hypot(realm.sun.x, realm.sun.z);
    this.sunX = realm.sun.x / sun;
    this.sunZ = realm.sun.z / sun;
    const ux = this.reveal.x - relay.at.x;
    const uz = this.reveal.z - relay.at.z;
    const u = Math.hypot(ux, uz);
    const sunny = (uz * this.sunX - ux * this.sunZ) / u >= 0 ? 1 : -1;
    const dx = relay.at.x + (ux / u) * DEN.out + (uz / u) * sunny * DEN.aside;
    const dz = relay.at.z + (uz / u) * DEN.out - (ux / u) * sunny * DEN.aside;
    this.den = { x: dx, y: Math.max(RAY_SLEEP_Y, realm.ground(dx, dz) + KEEL), z: dz };
    // Asleep it lies across the line from the relay, so the first look from the islet sees its whole span.
    this.denYaw = heading(ux, uz) + Math.PI / 2;
    this.loop = this.waitingLoop();
    this.sky = { x: this.loop.x, y: SKY.altitude, z: this.loop.z };
    this.last = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, beat: 0, stroke: 0, sweep: 0, glow: 0, reach: 0 };

    if (state.relays[this.opener]!.phase === 'dormant') {
      Object.assign(this, { x: this.den.x, y: this.den.y, z: this.den.z, yaw: this.denYaw });
    } else {
      // Resumed after the first relay: already awake and roaming.
      this.mode = 'swimming';
      this.wake = 1;
      this.glow = SETTLED_GLOW;
      this.reach = 1;
      this.stroke = 0.5;
      this.greeted = true;
      if (state.gate !== 'sealed') {
        this.launched = true;
        Object.assign(this, { x: this.sky.x + SKY.radius, y: SKY.altitude, z: this.sky.z, yaw: 0, speed: SKY.speed });
      } else {
        pointAt(this.crossing, this.crossing.length / 2, 0, this.aim);
        Object.assign(this, { x: this.aim.x, y: RAY_CRUISE_Y, z: this.aim.z, yaw: 0, speed: 10 });
      }
      this.vx = -Math.sin(this.yaw) * this.speed;
      this.vz = -Math.cos(this.yaw) * this.speed;
    }
    this.remember();
  }

  step(sense: RaySense, dt: number, emit: (e: RayEvent) => void): void {
    this.remember();
    const wasY = this.y;
    this.clock += dt;
    if (this.mode === 'dormant') {
      if (sense.relays[this.opener]!.phase !== 'dormant') this.wakeUp(sense.craft, emit);
    } else if (this.mode === 'waking') {
      this.followLeap(dt);
    } else {
      this.swim(sense, dt, emit);
    }
    if (this.mode !== 'dormant') {
      this.keepOffStone();
      this.keepAway(sense.craft, dt);
      this.wake = approach(this.wake, 1, dt / 5);
    }
    this.flap(dt);
    this.surface(wasY, emit);
  }

  private remember(): void {
    const p = this.last;
    p.x = this.x;
    p.y = this.y;
    p.z = this.z;
    p.yaw = this.yaw;
    p.pitch = this.pitch;
    p.roll = this.roll;
    p.beat = this.beat;
    p.stroke = this.stroke;
    p.sweep = this.sweep;
    p.glow = this.glow;
    p.reach = this.reach;
  }

  private say(moment: RayMoment, amount: number, emit: (e: RayEvent) => void): void {
    emit({ kind: 'ray', moment, at: { x: this.x, y: this.y, z: this.z }, amount });
  }

  /** Where it waits: the roomiest small circle of open water in the last relay's view of the gate. */
  private waitingLoop(): Loop {
    const gate = this.realm.gate.at;
    const eye = this.realm.relays[this.realm.relays.length - 1]!.at;
    const length = Math.hypot(eye.x - gate.x, eye.z - gate.z);
    const ux = (eye.x - gate.x) / length;
    const uz = (eye.z - gate.z) / length;
    let best: Loop = { x: lerp(gate.x, eye.x, WATCH.to), z: lerp(gate.z, eye.z, WATCH.to), radius: 30 };
    let bestScore = -Infinity;
    const from: Vec3 = { x: 0, y: 0, z: 0 };
    const to: Vec3 = { x: 0, y: 2, z: 0 };
    for (let along = WATCH.from * length; along <= WATCH.to * length; along += WATCH.step) {
      for (let aside = -WATCH.aside; aside <= WATCH.aside; aside += WATCH.step) {
        const cx = gate.x + ux * along - uz * aside;
        const cz = gate.z + uz * along + ux * aside;
        const flat = Math.hypot(cx - eye.x, cz - eye.z);
        // The eye a little out from the relay's own stone, toward the water it looks at.
        Object.assign(from, { x: eye.x + ((cx - eye.x) / flat) * 60, y: eye.y + 20, z: eye.z + ((cz - eye.z) / flat) * 60 });
        Object.assign(to, { x: cx, z: cz });
        if (this.solids.clearFraction(from, to, WATCH.sight) < 1) continue;
        for (let radius = 30; radius <= 70; radius += 10) {
          let room = Infinity;
          for (let k = 0; k < 24 && room > 4; k++) {
            const px = cx + Math.cos((k / 24) * 2 * Math.PI) * radius;
            const pz = cz + Math.sin((k / 24) * 2 * Math.PI) * radius;
            room = Math.min(room, this.stone(px, pz, RAY_CRUISE_Y) - STONE_CLEAR, RAY_CRUISE_Y - KEEL - 3 - this.realm.ground(px, pz));
          }
          const score = Math.min(room, 25) + radius * 0.5 - Math.abs(aside) * 0.08 - Math.abs(flat - WATCH.best) * 0.05;
          if (room > 4 && score > bestScore) {
            bestScore = score;
            best = { x: cx, z: cz, radius };
          }
        }
      }
    }
    return best;
  }

  private navigable(x: number, z: number): boolean {
    return this.realm.ground(x, z) < RAY_CRUISE_Y - KEEL - 4 && this.solids.nearest(x, RAY_CRUISE_Y, z, 60, this.hit).distance > STONE_CLEAR + 14;
  }

  private clearLine(a: Vec3, b: Vec3): boolean {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 8);
    for (let i = 1; i < n; i++) if (!this.navigable(lerp(a.x, b.x, i / n), lerp(a.z, b.z, i / n))) return false;
    return true;
  }

  /**
   * A way through open water from where it is to `to`: a breadth-first search on a coarse grid over the realm, pulled
   * tight to its corners. Empty when the straight line is clear or there is no way.
   */
  private chart(to: Vec3): Vec3[] {
    const from: Vec3 = { x: this.x, y: 0, z: this.z };
    if (this.clearLine(from, to)) return [];
    const half = this.realm.bounds.soft;
    const n = Math.ceil((2 * half) / CHART_CELL);
    const cell = (x: number, z: number) => clamp(Math.round((z + half) / CHART_CELL), 0, n - 1) * n + clamp(Math.round((x + half) / CHART_CELL), 0, n - 1);
    const centre = (i: number): Vec3 => ({ x: (i % n) * CHART_CELL - half, y: 0, z: Math.floor(i / n) * CHART_CELL - half });
    const open = new Int8Array(n * n);
    const isOpen = (i: number): boolean => {
      // Close round where it starts, any water will do: it may already be nearer stone than a chart would go.
      const c = centre(i);
      if (open[i] === 0) open[i] = this.navigable(c.x, c.z) || Math.hypot(c.x - from.x, c.z - from.z) < 60 ? 1 : -1;
      return open[i] === 1;
    };
    const came = new Int32Array(n * n).fill(-1);
    const start = cell(from.x, from.z);
    const goal = cell(to.x, to.z);
    came[start] = start;
    const queue = [start];
    for (let head = 0; head < queue.length && came[goal]! < 0; head++) {
      const c = queue[head]!;
      const cx = c % n;
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = cx + dx;
          const next = c + dz * n + dx;
          if (nx < 0 || nx >= n || next < 0 || next >= n * n || came[next]! >= 0 || !(next === goal || isOpen(next))) continue;
          came[next] = c;
          queue.push(next);
        }
      }
    }
    if (came[goal]! < 0) return [];
    const cells: Vec3[] = [to];
    for (let c = came[goal]!; c !== start; c = came[c]!) cells.push(centre(c));
    cells.push(from);
    cells.reverse();
    // Pull the string: from each corner, run straight to the furthest one in clear sight.
    const corners: Vec3[] = [];
    for (let i = 0; i < cells.length - 1; ) {
      let j = cells.length - 1;
      while (j > i + 1 && !this.clearLine(cells[i]!, cells[j]!)) j--;
      corners.push(cells[j]!);
      i = j;
    }
    return corners;
  }

  /** True from just before it breaks the surface on waking until it is back under: worth looking at. */
  get leaping(): boolean {
    const l = this.leap;
    if (this.mode !== 'waking' || !l) return false;
    const t = this.clock - STIR_SECONDS - l.run;
    return t > -LEAP.notice && t < l.flight + 0.4;
  }

  private wakeUp(moving: RaySense['craft'], emit: (e: RayEvent) => void): void {
    // The leap is planned round where the craft will have glided to by then.
    const craft = { x: moving.x + moving.vx * LEAP.glide, y: moving.y, z: moving.z + moving.vz * LEAP.glide };
    const ux = craft.x - this.reveal.x;
    const uz = craft.z - this.reveal.z;
    const u = Math.max(Math.hypot(ux, uz), 1);
    const toCraft = { x: ux / u, z: uz / u };
    const left = { x: uz / u, z: -ux / u };
    const sunny = left.x * this.sunX + left.z * this.sunZ >= 0 ? 1 : -1;
    // The camera's eye stands this far behind the craft.
    const eye = { x: craft.x + toCraft.x * 17, y: 3, z: craft.z + toCraft.z * 17 };
    const { exit, dx, dz } = this.stage(craft, toCraft, left, sunny, eye) ??
      this.stage(craft, toCraft, left, sunny, null) ?? {
        // Failing all else it comes up over its own den, where the water is known to be open.
        exit: { x: this.den.x, y: 0, z: this.den.z },
        dx: -left.x * sunny,
        dz: -left.z * sunny,
      };
    const vy = Math.sqrt(2 * GRAVITY * LEAP.height);
    const flight = (2 * vy) / GRAVITY;
    // Rolling to its left (positive roll) lifts its back toward an eye on its left: right of travel is (-dz, dx).
    const apex = { x: exit.x + dx * LEAP.run * flight * 0.5, z: exit.z + dz * LEAP.run * flight * 0.5 };
    const side = (eye.x - apex.x) * -dz + (eye.z - apex.z) * dx < 0 ? 1 : -1;
    const run = clamp(Math.hypot(exit.x - this.den.x, exit.z - this.den.z) / 20, LEAP.approach.least, LEAP.approach.most);
    this.leap = { den: { ...this.den }, exit, dx, dz, run, flight, rise: vy, burst: vy * (1 + LEAP.hang / 2), side };
    this.mode = 'waking';
    this.clock = 0;
    this.say('stir', 0.6, emit);
  }

  /**
   * Finds open water to come up in and land in, near the craft and to one side of the sightline to what the camera turns
   * to, so the leap shows its profile. Given an eye, the whole leap is in plain sight of it: the islets' towers
   * stand close enough to hide all of it.
   */
  private stage(craft: Flat, toCraft: Flat, left: Flat, sunny: number, eye: Vec3 | null): Pick<Leap, 'exit' | 'dx' | 'dz'> | null {
    const vy = Math.sqrt(2 * GRAVITY * LEAP.height);
    const range = (LEAP.run * 2 * vy) / GRAVITY + 30;
    const apex = (LEAP.run * vy) / GRAVITY;
    const arc = [0, 0.5, 1, 1.5].map((k) => ({ along: k * apex, y: Math.max(LEAP.height * (1 - (1 - k) ** 2), 2) }));
    for (const distance of LEAP.distances) {
      for (const bearing of LEAP.bearings) {
        const along = Math.cos(bearing) * distance;
        const aside = Math.sin(bearing) * distance * sunny;
        const exit = { x: craft.x - toCraft.x * along + left.x * aside, y: 0, z: craft.z - toCraft.z * along + left.z * aside };
        if (Math.hypot(exit.x - this.reveal.x, exit.z - this.reveal.z) < LEAP.berth) continue;
        if (!this.openWater(exit.x, exit.z) || (eye && !this.inSight(eye, exit.x, 2, exit.z))) continue;
        const over = -Math.sign(aside);
        for (const [back, across] of LEAP.ways) {
          const d = Math.hypot(back, across);
          const dx = (toCraft.x * back + left.x * over * across) / d;
          const dz = (toCraft.z * back + left.z * over * across) / d;
          if (!this.openWater(exit.x + dx * range, exit.z + dz * range)) continue;
          if (eye && !arc.every((a) => this.inSight(eye, exit.x + dx * a.along, a.y, exit.z + dz * a.along))) continue;
          return { exit, dx, dz };
        }
      }
    }
    return null;
  }

  private roomy(at: Vec3): boolean {
    return this.realm.ground(at.x, at.z) < RAY_CRUISE_Y - KEEL - 3 && this.stone(at.x, at.z, RAY_CRUISE_Y) > STONE_CLEAR + 10;
  }

  /** Whether nothing solid stands between an eye and a point. */
  private inSight(eye: Vec3, x: number, y: number, z: number): boolean {
    const d = Math.hypot(x - eye.x, z - eye.z);
    // The camera tucks in past whatever stands right beside it, so only what stands further out can hide the view.
    for (let k = 20; k < d; k += 5) {
      const t = k / d;
      if (this.solids.nearest(lerp(eye.x, x, t), lerp(eye.y, y, t), lerp(eye.z, z, t), 10, this.hit).distance < 3) return false;
    }
    return true;
  }

  private openWater(x: number, z: number): boolean {
    for (const r of [0, 28]) {
      for (let k = 0; k < 6; k++) {
        const px = x + Math.cos(k) * r;
        const pz = z + Math.sin(k) * r;
        if (this.realm.ground(px, pz) > -9 || this.solids.nearest(px, 8, pz, 60, this.hit).distance < (r ? 12 : 34)) return false;
      }
    }
    return true;
  }

  /**
   * The scripted wake: stir, sink and run along the bottom, then one leap. It drives up with its wings swept back,
   * spreads them wide and hangs at the top rolling its back to the camera, then folds them and goes in nose first.
   */
  private followLeap(dt: number): void {
    const l = this.leap!;
    const t = this.clock - STIR_SECONDS;
    let x: number;
    let y: number;
    let z: number;
    if (t < l.run) {
      // A quadratic curve walked at w = u², so it leaves the den from rest and reaches the exit at the leap's speed.
      const w = clamp(t / l.run, 0, 1) ** 2;
      const bx = l.exit.x - (l.dx * LEAP.run * l.run) / 4;
      const bz = l.exit.z - (l.dz * LEAP.run * l.run) / 4;
      x = (1 - w) * (1 - w) * l.den.x + 2 * (1 - w) * w * bx + w * w * l.exit.x;
      z = (1 - w) * (1 - w) * l.den.z + 2 * (1 - w) * w * bz + w * w * l.exit.z;
      // Ease down off its resting depth, then accelerate steadily to the leap's vertical speed at the surface.
      const accel = (l.burst * l.burst) / (2 * LEAP.rise);
      const kick = l.run - l.burst / accel;
      y = t < kick ? lerp(l.den.y, -LEAP.rise, smoothstep(0, kick, Math.max(t, 0))) : -LEAP.rise + 0.5 * accel * (t - kick) ** 2;
      this.sweep = smoothstep(l.run - 1.6, l.run - 0.4, t);
    } else {
      const f = t - l.run;
      // Height is a thrown body's, in a clock that runs fast at the surface and slow at the top.
      const thrown = f + (LEAP.hang / 2) * (l.flight / (2 * Math.PI)) * Math.sin((2 * Math.PI * f) / l.flight);
      x = l.exit.x + l.dx * LEAP.run * f;
      z = l.exit.z + l.dz * LEAP.run * f;
      y = l.rise * thrown - 0.5 * GRAVITY * thrown * thrown;
      const u = clamp(f / l.flight, 0, 1);
      this.sweep = 1 - 2 * smoothstep(0.06, 0.36, u) + 2 * smoothstep(0.6, 0.86, u);
    }
    // It rolls as it rises, so its back is already toward the camera when it breaks the surface.
    this.roll = l.side * LEAP.show * smoothstep(l.run - 0.9, l.run + l.flight * 0.4, t) * (1 - smoothstep(l.run + l.flight * 0.68, l.run + l.flight * 0.98, t));
    // The light sets out from the shrine as it nears the surface and has reached the wing tips by the top of the leap.
    this.reach = smoothstep(l.run - 0.8, l.run + l.flight * 0.5, t);
    this.glow = lerp(this.reach, SETTLED_GLOW, smoothstep(l.run + l.flight * 0.5, l.run + l.flight * 0.5 + 6, t));
    x += this.shove.x;
    z += this.shove.z;
    this.vx = (x - this.x) / dt;
    this.vy = (y - this.y) / dt;
    this.vz = (z - this.z) / dt;
    this.x = x;
    this.y = y;
    this.z = z;
    const flat = Math.hypot(this.vx, this.vz);
    const want = lerpAngle(this.denYaw, heading(this.vx, this.vz), smoothstep(0.5, 9, flat));
    this.yaw = wrapAngle(this.yaw + clamp(wrapAngle(want - this.yaw), -0.8 * dt, 0.8 * dt));
    this.pitch = t > 0 ? Math.atan2(this.vy, Math.max(flat, 1)) * smoothstep(0, 1.5, t) : 0;
    this.speed = flat;
    if (t >= l.run + l.flight) {
      this.mode = 'swimming';
      this.clock = 0;
      this.yaw = heading(l.dx, l.dz);
      this.speed = LEAP.run;
    }
  }

  private swim(sense: RaySense, dt: number, emit: (e: RayEvent) => void): void {
    const target = this.goal(sense, dt, emit);
    if (target.station) this.keepStation(dt);
    else this.steer(sense.craft, target, dt);
    this.holding = target.station;
    if (this.hop >= 0) this.leapOnTheRide(dt);
    else this.holdDepth(target, dt);
    this.keepOffShallows();
    this.pitch = damp(this.pitch, Math.atan2(this.vy, Math.max(this.speed, 4)) * 0.85, 1.6, dt);
    this.roll = damp(this.roll, clamp(this.yawRate * this.speed * 0.09, -0.5, 0.5), 1.2, dt);
    this.sweep = damp(this.sweep, this.hop >= 0 && this.y > 0 ? -0.6 : 0, 0.7, dt);
    this.glow = damp(this.glow, SETTLED_GLOW, 0.3, dt);
  }

  /** Swims for `aim`: a heavy body that turns on a rate, slows to turn and feels its way past stone and shallows. */
  private steer(craft: Vec3, target: Goal, dt: number): void {
    let off = wrapAngle(heading(this.aim.x - this.x, this.aim.z - this.z) - this.yaw);
    // Turning about: commit to the way it is already turning rather than dithering.
    if (Math.abs(off) > 2.4 && this.yawRate * off < 0) off = Math.sign(this.yawRate) * (2 * Math.PI - Math.abs(off));
    // On a charted way it trusts the chart, and only shies from stone it is already close to.
    const feel = !target.charted;
    const ahead = feel ? this.danger(this.yaw) : 0;
    // Slow, it pivots gently; fast, it holds a wide banked curve.
    const maxTurn = this.y > 2 ? clamp(3.4 / this.speed, 0.1, 0.25) : clamp(Math.max(8 / this.speed, this.speed / 140), 0.2, 0.55);
    const turn = clamp(off * 0.55 + this.avoid(craft, ahead, feel), -maxTurn, maxTurn);
    this.yawRate = approach(this.yawRate, turn, TURN_ACCEL * dt);
    this.yaw = wrapAngle(this.yaw + this.yawRate * dt);
    const want = clamp(target.speed, IDLE_SPEED, MAX_SPEED) * lerp(0.06, 1, smoothstep(0.3, 0.95, Math.cos(off))) * (1 - 0.85 * ahead);
    const surge = want > this.speed ? lerp(2.2, 22, smoothstep(3, 30, want - this.speed)) : 0;
    this.speed = approach(this.speed, Math.max(want, IDLE_SPEED), (surge > 0 ? surge : lerp(4.5, 12, ahead)) * dt);
    this.effort = smoothstep(2.2, 22, surge);
    if (this.holding) {
      this.drift.x = this.vx + Math.sin(this.yaw) * this.speed;
      this.drift.z = this.vz + Math.cos(this.yaw) * this.speed;
    }
    const shed = Math.exp(-2 * dt);
    this.drift.x *= shed;
    this.drift.z *= shed;
    this.vx = -Math.sin(this.yaw) * this.speed + this.drift.x;
    this.vz = -Math.cos(this.yaw) * this.speed + this.drift.z;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
  }

  /**
   * Holds the place in `station` as a body with bounded thrust: it matches the place's own motion, closes the gap on
   * a spring, and leans away from stone and shallows. It faces the way it moves, or downstream when it barely moves.
   */
  private keepStation(dt: number): void {
    const st = this.station;
    const ex = st.x - this.x;
    const ez = st.z - this.z;
    const k = Math.min(STATION.gain, st.cap / Math.max(Math.hypot(ex, ez), 1e-6));
    let tx = st.vx + ex * k;
    let tz = st.vz + ez * k;
    const clear = STONE_CLEAR + 12;
    const d = this.stone(this.x, this.z, this.y);
    if (d < clear) {
      const flat = Math.max(Math.hypot(this.hit.nx, this.hit.nz), 1e-3);
      tx += (this.hit.nx / flat) * (clear - d) * 1.5;
      tz += (this.hit.nz / flat) * (clear - d) * 1.5;
    }
    const g = this.realm.ground;
    const shoal = g(this.x, this.z) - (RAY_CRUISE_Y - KEEL - 4);
    if (shoal > 0) {
      const gx = g(this.x + 3, this.z) - g(this.x - 3, this.z);
      const gz = g(this.x, this.z + 3) - g(this.x, this.z - 3);
      const slope = Math.max(Math.hypot(gx, gz), 1e-3);
      tx -= (gx / slope) * shoal * 3;
      tz -= (gz / slope) * shoal * 3;
    }
    const ax = tx - this.vx;
    const az = tz - this.vz;
    const a = Math.hypot(ax, az);
    const reach = Math.min(1, (STATION.accel * dt) / Math.max(a, 1e-6));
    this.vx += ax * reach;
    this.vz += az * reach;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    this.speed = Math.hypot(this.vx, this.vz);
    this.effort = smoothstep(2, 14, a);
    const want = lerpAngle(st.yaw, heading(this.vx, this.vz), smoothstep(2, 8, this.speed));
    this.yawRate = approach(this.yawRate, clamp(wrapAngle(want - this.yaw) * 1.6, -0.8, 0.8), 2 * dt);
    this.yaw = wrapAngle(this.yaw + this.yawRate * dt);
  }

  private holdDepth(target: Goal, dt: number): void {
    if (this.y < 0 && this.vy < -3) {
      // Still plunging from a leap: the water takes its fall before it holds any depth.
      const room = Math.max(this.y - this.realm.ground(this.x, this.z) - KEEL - 1, 0.5);
      this.vy = approach(this.vy, 0, Math.max(10, (this.vy * this.vy) / (2 * room)) * dt);
      this.y += this.vy * dt;
      return;
    }
    // It reads the floor a second or two ahead, so it rises over a shoal before it reaches it.
    const g = this.realm.ground;
    const fx = this.vx * 1.2;
    const fz = this.vz * 1.2;
    const floor = Math.max(g(this.x, this.z), g(this.x + fx, this.z + fz), g(this.x + 2 * fx, this.z + 2 * fz));
    const goalY = Math.max(target.y, floor + KEEL + 1.5);
    if (target.y < 0) {
      this.heave.value = this.y;
      this.heave.velocity = this.vy;
      // Beside the craft it answers briskly; roaming, it lets the water carry it up and down slowly.
      stepSpring(this.heave, goalY, target.station ? 1.5 : 0.75, dt);
      this.y = this.heave.value;
      this.vy = this.heave.velocity;
    } else {
      this.vy = damp(this.vy, clamp((goalY - this.y) * 0.45, -4, target.climb), this.y < 0 ? 1.5 : 0.9, dt);
      this.y += this.vy * dt;
    }
  }

  /** Dips, surges up through the surface, hangs on spread wings beside the craft, and slides back in. */
  private leapOnTheRide(dt: number): void {
    const was = this.hop;
    this.hop += dt;
    if (this.hop < HOP.dip) {
      this.heave.value = this.y;
      this.heave.velocity = this.vy;
      stepSpring(this.heave, HOP.depthDip, 2.6, dt);
      this.y = this.heave.value;
      this.vy = this.heave.velocity;
      return;
    }
    if (this.y < 0 && (this.vy > 0 || was < HOP.dip + 0.05) && this.y > -6 && this.vy < HOP.launch) {
      // Under water, still on the way up.
      this.vy = approach(this.vy, HOP.launch, HOP.thrust * dt);
    } else if (this.y >= 0) {
      this.vy -= GRAVITY * HOP.glide * dt;
    } else {
      // Back in: the water takes its fall, then it settles to cruise.
      this.vy = approach(this.vy, 0, 14 * dt);
      if (this.vy > -0.5) {
        this.hop = -1;
        this.heave.value = this.y;
        this.heave.velocity = this.vy;
      }
    }
    this.y += this.vy * dt;
  }

  /** Water too shallow for the body pushes it downhill, never up onto the beach. */
  private keepOffShallows(): void {
    if (this.y > 2) return;
    const g = this.realm.ground;
    const limit = Math.min(this.y, RAY_CRUISE_Y) - KEEL;
    const excess = g(this.x, this.z) - limit;
    if (excess > 0) {
      const gx = (g(this.x + 2, this.z) - g(this.x - 2, this.z)) / 4;
      const gz = (g(this.x, this.z + 2) - g(this.x, this.z - 2)) / 4;
      const slope = Math.max(Math.hypot(gx, gz), 1e-3);
      const push = Math.min((0.06 * excess) / Math.max(slope, 0.1), 0.6);
      this.nudge((-gx / slope) * push, (-gz / slope) * push);
    }
    this.y = Math.max(this.y, g(this.x, this.z) + KEEL);
  }

  /** Where it wants to be: beside the craft on the crossing, waiting on the way to the gate, or circling in the sky. */
  private goal(s: RaySense, dt: number, emit: (e: RayEvent) => void): Goal {
    if (s.gate !== 'sealed') {
      if (!this.launched) {
        this.launched = true;
        this.say('call', 1, emit);
      }
      this.circle(this.sky.x, this.sky.z, SKY.radius);
      // Over anything tall in its way, rather than round it: it rises until the way ahead is open sky.
      const fx = this.aim.x - this.x;
      const fz = this.aim.z - this.z;
      const f = Math.max(Math.hypot(fx, fz), 1);
      const ahead = this.solids.nearest(this.x + (fx / f) * SKY.look, this.y, this.z + (fz / f) * SKY.look, SKY.look, this.hit).distance;
      this.skyClimb = ahead < SKY.look ? Math.max(this.skyClimb, this.y + SKY.look - ahead + 20) : damp(this.skyClimb, 0, 0.05, dt);
      const blocked = 1 - smoothstep(30, SKY.look, ahead);
      return { speed: lerp(SKY.speed, 6, blocked), y: Math.max(SKY.altitude + 10 * Math.sin(s.time * 0.13), this.skyClimb), climb: lerp(SKY.climb, 12, blocked), station: false };
    }
    // A second relay sends it on to wait where the gate will be watched from.
    if (s.relays.filter((r) => r.phase !== 'dormant').length >= 2) {
      const { x, z, radius } = this.loop;
      this.circle(x, z, radius);
      // The way there goes round the islets; it follows the charted corners until the circle is in clear sight.
      this.route ??= this.chart(this.aim);
      while (this.route.length > 0 && Math.hypot(this.route[0]!.x - this.x, this.route[0]!.z - this.z) < 45) this.route.shift();
      if (this.route.length > 0) {
        this.aim.x = this.route[0]!.x;
        this.aim.z = this.route[0]!.z;
      }
      const far = Math.hypot(this.x - x, this.z - z) - radius;
      return { speed: 13 + clamp((far - 40) * 0.1, 0, 17), y: this.cruiseDepth(s.time), climb: 3, station: false, charted: this.route.length > 0 || Math.abs(far) < 30 };
    }
    return this.escort(s, dt, emit);
  }

  private circle(cx: number, cz: number, radius: number): void {
    const angle = Math.atan2(this.z - cz, this.x - cx) + 0.42;
    this.aim.x = cx + Math.cos(angle) * radius;
    this.aim.z = cz + Math.sin(angle) * radius;
  }

  /** Back plates at the surface, with a slow dive now and then. */
  private cruiseDepth(time: number): number {
    return RAY_CRUISE_Y - 6 * smoothstep(0.55, 0.95, Math.sin(time * ((2 * Math.PI) / 37) + 1));
  }

  /**
   * On the crossing: three-quarters ahead of a craft the current carries, on the side the sun lights, close enough
   * to fill a third of the view. Beside a craft that dawdles near the crossing, it hovers ahead; far off, it patrols.
   */
  private escort(s: RaySense, dt: number, emit: (e: RayEvent) => void): Goal {
    const path = this.crossing;
    const c = s.craft;
    const onCraft = project(path, c.x, c.z, this.onCraft);
    const pace = c.vx * onCraft.dx + c.vz * onCraft.dz;
    const riding = onCraft.distance < RIDE.reach && Math.abs(pace) > RIDE.pace && onCraft.s < path.length - 10;
    const way = pace >= 0 ? 1 : -1;
    // Left of travel along the path, flipped toward the sun.
    const sunny = way * (onCraft.dz * this.sunX - onCraft.dx * this.sunZ) >= 0 ? 1 : -1;
    if (riding) {
      this.rested = 0;
      this.ride += dt;
    } else if ((this.rested += dt) > 5) {
      this.ride = 0;
      this.hopped = false;
    }
    this.stationed = onCraft.distance < (this.stationed ? STATION.far : STATION.near);

    if (!this.stationed) {
      const patrol = path.length * (0.5 - 0.5 * Math.cos((s.time * 2 * Math.PI * 9) / (2 * path.length)));
      pointAt(path, patrol, 0, this.aim);
      return { speed: 9, y: this.cruiseDepth(s.time), climb: 3, station: false };
    }
    const sPlace = clamp(onCraft.s + way * (riding ? RIDE.ahead : WAIT.ahead), 20, path.length - 20);
    const lateral = this.pickSide(sPlace, riding ? onCraft.lateral : 0, way * sunny, riding ? RIDE.aside : WAIT.aside);
    const st = this.station;
    pointAt(path, sPlace, lateral, this.slot);
    st.x = this.slot.x;
    st.z = this.slot.z;
    // The place moves with the craft's progress along the path, turning with the path where it lies.
    const onSlot = project(path, st.x, st.z, this.onRay);
    const moving = riding && sPlace > 20 && sPlace < path.length - 20 ? pace : 0;
    st.vx = onSlot.dx * moving;
    st.vz = onSlot.dz * moving;
    st.cap = riding ? STATION.ride : STATION.wait;
    st.yaw = heading(onSlot.dx * way, onSlot.dz * way);
    const off = Math.hypot(st.x - this.x, st.z - this.z);
    if (!riding) return { speed: 0, y: WAIT.depth, climb: 3, station: true };

    // Far off its place it runs deep and fast; once it holds it, it rides with its back out of the water.
    const placed = 1 - smoothstep(18, 50, off);
    if (!this.greeted && Math.hypot(c.x - this.x, c.z - this.z) < RIDE.call) {
      this.greeted = true;
      this.say('call', 1, emit);
    }
    this.considerLeap(onCraft.s, placed);
    return { speed: 0, y: lerp(-5, RAY_CRUISE_Y, placed), climb: 3, station: true };
  }

  /** The lateral offset for a slot `aside` metres out on side `side`, or nearer, or across, wherever there is room. */
  private pickSide(s: number, base: number, side: number, aside: number): number {
    for (const k of [1, 0.75, 1.35, -1, -1.35]) {
      const lateral = clamp(base, -15, 15) + side * aside * k;
      if (this.roomy(pointAt(this.crossing, s, lateral, this.slot))) return lateral;
    }
    return clamp(base, -15, 15) + side * aside;
  }

  /** The ride's one leap: mid-crossing, once it holds its place, with clear water ahead. */
  private considerLeap(s: number, placed: number): void {
    const mid = s > 220 && s < this.crossing.length - 260;
    if (this.hopped || this.hop >= 0 || !mid || this.ride < HOP.after || placed < 0.9 || this.y < -1.5 || this.danger(this.yaw) > 0.02) return;
    this.hopped = true;
    this.hop = 0;
  }

  /** Turn bias away from shallows, stone and the craft, from probes ahead and to either side. */
  private avoid(craft: Vec3, ahead: number, feel: boolean): number {
    const left = feel ? this.danger(this.yaw + 0.6) : 0;
    const right = feel ? this.danger(this.yaw - 0.6) : 0;
    let bias = (right - left) * 1.4 + ahead * (right > left ? 1.6 : -1.6);
    // Already close to stone: turn to face away from it.
    const close = 1 - smoothstep(STONE_HARD, STONE_CLEAR + 8, this.stone(this.x, this.z, this.y));
    if (close > 0) bias += close * 2 * Math.sign(wrapAngle(heading(this.hit.nx, this.hit.nz) - this.yaw));
    // The craft in the way: pass it on the side the aim lies.
    const d = Math.hypot(craft.x - this.x, craft.z - this.z);
    const toCraft = wrapAngle(heading(craft.x - this.x, craft.z - this.z) - this.yaw);
    if (d < 60 && Math.abs(toCraft) < 1.37) {
      const toAim = wrapAngle(heading(this.aim.x - this.x, this.aim.z - this.z) - this.yaw);
      bias += (1 - smoothstep(35, 60, d)) * (toAim > toCraft ? 0.9 : -0.9);
    }
    return bias;
  }

  /** 0..1, how bad it would be to swim on along `yaw`. */
  private danger(yaw: number): number {
    const swimming = this.y < 4;
    const need = swimming ? KEEL + 1.5 : 30;
    // In water what matters is whether it could swim on at cruising depth, not how deep it is now.
    const level = swimming ? RAY_CRUISE_Y : this.y;
    let worst = 0;
    for (let k = 1; k <= 2; k++) {
      // Looks further ahead the faster it goes: about a second, then two.
      const reach = Math.max(32, this.speed) * k;
      const px = this.x - Math.sin(yaw) * reach;
      const pz = this.z - Math.cos(yaw) * reach;
      const ground = 1 - smoothstep(need, need + 6, level - this.realm.ground(px, pz));
      const stone = 1 - smoothstep(STONE_CLEAR, STONE_CLEAR + 14, this.stone(px, pz, level));
      worst = Math.max(worst, Math.max(ground, stone) * (k === 1 ? 1 : 0.7));
    }
    return worst;
  }

  /** Yields sideways, gently from 50 m and firmly at 30 m: the craft never moves the ray up or down. */
  private keepAway(craft: Vec3, dt: number): void {
    const dx = this.x - craft.x;
    const dy = this.y - craft.y;
    const dz = this.z - craft.z;
    const d = Math.hypot(dx, dy, dz);
    if (d >= YIELD) return;
    const flat = Math.max(Math.hypot(dx, dz), 1e-3);
    const ease = (1 - smoothstep(RAY_KEEP_AWAY, YIELD, d)) ** 2 * 20 * dt;
    const hard = d < RAY_KEEP_AWAY ? Math.sqrt(RAY_KEEP_AWAY * RAY_KEEP_AWAY - dy * dy) - flat : 0;
    this.nudge((dx / flat) * Math.max(ease, hard), (dz / flat) * Math.max(ease, hard));
  }

  /** Pushes out along the gradient of the stone's distance field, which stays steady even between two pillars. */
  private keepOffStone(): void {
    const d = this.stone(this.x, this.z, this.y);
    if (d >= STONE_HARD) return;
    const gx = this.stone(this.x + 1, this.z, this.y) - this.stone(this.x - 1, this.z, this.y);
    const gz = this.stone(this.x, this.z + 1, this.y) - this.stone(this.x, this.z - 1, this.y);
    const g = Math.hypot(gx, gz);
    if (g < 0.2) return;
    this.nudge((gx / g) * (STONE_HARD - d), (gz / g) * (STONE_HARD - d));
  }

  private stone(x: number, z: number, y: number): number {
    return this.solids.nearest(x, y, z, STONE_CLEAR + 14, this.hit).distance;
  }

  private nudge(x: number, z: number): void {
    this.x += x;
    this.z += z;
    if (this.mode === 'waking') {
      this.shove.x += x;
      this.shove.z += z;
    }
  }

  private flap(dt: number): void {
    const air = this.y > 1;
    const scripted = this.mode === 'waking';
    const [period, depth] =
      this.mode === 'dormant'
        ? [11, 0.04]
        : scripted && this.y < 0
          ? [3.4, 0.95]
          : scripted
            ? [6, 0.1]
            : air
              ? [this.launched ? 4.2 : 5.2, this.launched ? 0.8 : 0.35]
            : [lerp(4.6, 3.6, this.effort), lerp(0.55, 0.95, this.effort)];
    this.period = damp(this.period, period, 0.8, dt);
    this.stroke = damp(this.stroke, depth, 0.7, dt);
    this.beat += ((2 * Math.PI) / this.period) * dt;
  }

  /** The centre crossing the surface is a breach going up and a splash coming down. */
  private surface(wasY: number, emit: (e: RayEvent) => void): void {
    // Only a body moving with purpose through the surface counts: not one lifted by a shoal.
    if ((wasY < 0) === (this.y < 0) || this.mode === 'dormant' || Math.abs(this.vy) < 2.5) return;
    const speed = Math.hypot(this.vx, this.vy, this.vz);
    const amount = clamp(Math.abs(this.vy) / 18 + speed / 120, 0.2, 1);
    this.say(this.y >= 0 ? 'breach' : 'splash', amount, emit);
  }
}
