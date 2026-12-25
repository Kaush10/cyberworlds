import { clamp, damp, lerp, smoothstep, spring, stepAngleSpring, stepSpring, type Spring, type Vec3, wrapAngle } from './math';
import { newHit } from './solids';
import { speedOf, type Voyager, type World } from './voyager';

/** One way of holding the Voyager in frame: metres back, and the lens in degrees. */
export interface Shot {
  distance: number;
  fov: number;
}

/** How the eye holds it: near and close when slow, wider and further back at speed. */
export interface Framing {
  near: Shot;
  fast: Shot;
  /** Metres over the Voyager that the eye goes round, so it rides low in the picture and the way ahead is clear. */
  over: number;
  /** Radians the eye looks down when all is level. */
  down: number;
  /** m/s at which the framing begins to open, and at which it is open. */
  opens: readonly [number, number];
  /** Degrees more the lens opens in a full dive. */
  falls: number;
  /** What share of its lean the frame takes on. */
  banks: number;
}

/** What the player's hand does to the view this step: radians to swing round and to tilt. */
export interface Glance {
  yaw: number;
  pitch: number;
}

/** Metres of room the eye keeps from stone, and within how far it starts to be eased away from it. */
const EYE = 0.9;
const SOFT = 8;
/** How briskly the eye comes round behind the Voyager, 1/s, and what share of a held turn it makes up for. */
const SWINGS = 3;
const LEADS = 0.55;
/** What share of a climb or a dive the eye tilts with. */
const TILTS = 0.55;
/** Seconds the hand's view is kept once the hand is still, and how fast it eases back while the Voyager goes on, 1/s. */
const HAND_HOLDS = 1.6;
const HAND_EASES = 1.5;
/**
 * Flown straight and in the open with no hand on the view, the eye drifts round a little to bring the great thing ahead
 * into the picture: how far round at most, and how far off the way it goes that thing may lie, radians; within how many
 * metres it leaves it be; and how gently it drifts, 1/s.
 */
const VISTA = { most: 0.17, within: 1.1, near: 260, drifts: 0.55 };
const hit = newHit();

/** A gap mapped so it never falls below `least`, untouched above `from`, smooth in value and slope where they meet. */
function cushion(gap: number, least: number, from: number): number {
  return gap >= from ? gap : least + (from - least) * Math.exp((gap - from) / (from - least));
}

/** The chase: a boom out behind the Voyager. Every quantity is a critically damped spring, so nothing the eye sees ever steps. */
export class Follow {
  /** `bank` is how far the frame leans to the left, radians. */
  readonly view = { position: { x: 0, y: 0, z: 0 }, look: { x: 0, y: 0, z: 0 }, fov: 58, bank: 0 };
  private readonly yaw: Spring;
  private readonly turning = spring(0);
  private readonly pitch: Spring;
  private readonly distance: Spring;
  private readonly fov: Spring;
  private readonly vista = spring(0);
  private readonly bank = spring(0);
  /** What share of its length stone leaves the boom, eased. */
  private readonly clear = spring(1);
  private readonly nudge = { x: spring(0), y: spring(0), z: spring(0) };
  /** The hand's swing and tilt, and seconds since it last moved. */
  private readonly hand = { yaw: 0, pitch: 0, idle: 99 };
  private readonly at: Record<'x' | 'y' | 'z', Spring>;
  private readonly going = { x: spring(0), y: spring(0), z: spring(0) };

  constructor(v: Voyager, private readonly framing: Framing) {
    this.yaw = spring(v.yaw);
    this.pitch = spring(-framing.down);
    this.distance = spring(framing.near.distance);
    this.fov = spring(framing.near.fov);
    this.at = { x: spring(v.x), y: spring(v.y), z: spring(v.z) };
  }

  /** `sight` is the great thing the way leads to, if there is one. */
  step(v: Voyager, w: World, glance: Glance, dt: number, sight?: Vec3): void {
    const { framing: f, at, going, hand } = this;
    const speed = speedOf(v);
    // The Voyager as the eye follows it: its velocity fed forward so the eye never lags, and any kick in it eased out.
    for (const k of ['x', 'y', 'z'] as const) {
      stepSpring(going[k], k === 'x' ? v.vx : k === 'y' ? v.vy : v.vz, 9, dt);
      at[k].value += going[k].value * dt;
      stepSpring(at[k], v[k], 7, dt);
    }

    // The hand goes round it at once, and lets go slowly, and only once the Voyager goes on.
    const moved = Math.abs(glance.yaw) + Math.abs(glance.pitch) > 1e-5;
    hand.idle = moved ? 0 : hand.idle + dt;
    hand.yaw += glance.yaw;
    hand.pitch = clamp(hand.pitch + glance.pitch, -0.95, 0.8);
    if (hand.idle > HAND_HOLDS && speed > 4) {
      hand.yaw = damp(hand.yaw, 0, HAND_EASES, dt);
      hand.pitch = damp(hand.pitch, 0, HAND_EASES, dt);
    }

    stepSpring(this.turning, v.yawRate, 4, dt);
    stepAngleSpring(this.yaw, v.yaw + (this.turning.value * 2 * LEADS) / SWINGS, SWINGS, dt);
    stepSpring(this.pitch, clamp(Math.atan2(v.vy, Math.max(speed, 18)), -0.8, 0.8) * TILTS - f.down, 2.2, dt);
    const open = smoothstep(f.opens[0], f.opens[1], Math.hypot(speed, v.vy));
    stepSpring(this.distance, lerp(f.near.distance, f.fast.distance, open), 1.4, dt);
    stepSpring(this.fov, lerp(f.near.fov, f.fast.fov, open) + f.falls * smoothstep(14, 50, -v.vy), 1.2 + smoothstep(0.4, 1.6, v.idle), dt);

    stepSpring(this.vista, sight && hand.idle > HAND_HOLDS ? this.toward(v, sight, speed) : 0, VISTA.drifts, dt);

    const yaw = this.yaw.value + this.vista.value + hand.yaw;
    const pitch = clamp(this.pitch.value + hand.pitch, -1.35, 1.1);
    const dir = { x: -Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) };
    const over = at.y.value + f.over;
    // Stone behind it, or that will be in half a second, draws the eye in early and lets it go slowly.
    const free = Math.min(this.reachable(w, dir, over, 0), this.reachable(w, dir, over, 0.5));
    stepSpring(this.clear, free, free < this.clear.value ? 5 : 1.4, dt);

    const boom = this.distance.value * this.clear.value;
    const p = this.view.position;
    p.x = at.x.value - dir.x * boom;
    p.y = over - dir.y * boom;
    p.z = at.z.value - dir.z * boom;
    const level = w.waterline ?? 0;
    p.y = level + cushion(p.y - level, 1.1, 3);
    // It is eased off whatever stands near it, never stopped at it.
    w.solid(p.x, p.y, p.z, hit);
    const push = hit.distance < SOFT ? cushion(hit.distance, EYE, SOFT) - hit.distance : 0;
    for (const [k, n] of [['x', hit.nx], ['y', hit.ny], ['z', hit.nz]] as const) {
      stepSpring(this.nudge[k], n * push, 9, dt);
      p[k] += this.nudge[k].value;
    }
    // It looks the way the boom points, lifted off the water or not.
    this.view.look = { x: p.x + dir.x * 60, y: p.y + dir.y * 60, z: p.z + dir.z * 60 };
    this.view.fov = this.fov.value;
    stepSpring(this.bank, f.banks * v.roll.value, 5, dt);
    this.view.bank = this.bank.value;
  }

  /** How far round the eye would go for a sight: less the more it turns, the slower it is and the less room it has. */
  private toward(v: Voyager, sight: Vec3, speed: number): number {
    const dx = sight.x - v.x, dz = sight.z - v.z;
    const off = wrapAngle(Math.atan2(-dx, -dz) - v.yaw);
    const calm = (1 - smoothstep(0.03, 0.2, Math.abs(v.yawRate))) * smoothstep(20, 60, speed) * v.room;
    const there = smoothstep(VISTA.near, 2 * VISTA.near, Math.hypot(dx, dz)) * (1 - smoothstep(0.6 * VISTA.within, VISTA.within, Math.abs(off)));
    return clamp(off * 0.5, -VISTA.most, VISTA.most) * calm * there;
  }

  /** The share of its length the boom can have, held out behind where the Voyager will be `ahead` seconds from now. */
  private reachable(w: World, dir: { x: number; y: number; z: number }, over: number, ahead: number): number {
    const { at, going } = this;
    const x = at.x.value + going.x.value * ahead;
    const y = over + going.y.value * ahead;
    const z = at.z.value + going.z.value * ahead;
    const length = this.distance.value;
    for (let t = 0; t < length; ) {
      w.solid(x - dir.x * t, y - dir.y * t, z - dir.z * t, hit);
      if (hit.distance < EYE) return ahead && t === 0 ? 1 : clamp((t - EYE) / length, 0.3, 1);
      t += Math.max(hit.distance - EYE * 0.5, 0.6);
    }
    return 1;
  }
}
