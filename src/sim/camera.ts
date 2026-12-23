import type { Vista } from '../realms/types';
import type { Craft } from './craft';
import type { FlowSample } from './flow';
import type { Phase } from './game';
import { clamp, lerp, lerpAngle, smoothstep, spring, stepAngleSpring, stepSpring, vec, wrapAngle, type Spring, type Vec3 } from './math';
import { CAMERA_RADIUS, clearSide, glideFrom, NEAREST_SIDE, REVEAL_REACH, REVEAL_RISE, stillSees, SUBJECT_RADIUS } from './sightline';
import { newHit, type Hit, type Solids } from './solids';

/** What the renderer needs. Everything here is safe to interpolate. */
export interface View {
  position: Vec3;
  look: Vec3;
  /** Vertical field of view in degrees. */
  fov: number;
  roll: number;
}

export interface Look {
  /** Player's free look, radians, eased back to zero when released. */
  yaw: number;
  pitch: number;
}

/** A sight the camera turns to for a while, framed beside the skiff. */
export interface Focus {
  at: Vec3;
  /** Seconds left. */
  left: number;
  total: number;
  /** Framed first, from low so it towers, before the camera drifts on to `at`. */
  hold?: Vec3;
  /** Something alive that crosses the scene. The gaze goes with it while it is here, then on to `at`. */
  passing?: Vec3 | null;
}

/** What the director is told each step besides the craft. */
export interface Cue {
  phase: Phase;
  /** Seconds since the phase began. */
  since: number;
  time: number;
  focus: Focus | null;
  look: Look;
  steer: number;
  /** The player has a hand on the helm: steering, throttle, climb or dive. */
  helm: boolean;
  /** The player asked for reduced motion: no swings of the lens, slower moves. */
  steady: boolean;
  /** The realm's line the ending is composed along. */
  ending: EndingLine;
}

/** The realm's line from its gate to the skiff's mooring, and which way round is the outside of the skiff's first wheel (+1 or -1). */
export interface EndingLine {
  gate: Vec3;
  home: Vec3;
  outside: number;
}

/** Seconds the title camera takes to sweep round into the chase. */
export const DEPART_SECONDS = 4.6;
/** Seconds to come home from the epilogue camera once the player sails on: longer from further, so it never rushes. */
const RETURN_SECONDS = { least: 3.4, most: 9.5, perMetre: 1 / 14 };
/** How long the hold beat frames the first subject, and how long the drift to the second takes. */
const HOLD_SECONDS = 2.8;
const DRIFT_SECONDS = 3.2;
/** A shot starts letting go this long before its focus runs out. */
const RELEASE_SECONDS = 3.2;
/**
 * Steering past a gentle correction hands the camera back: a firm tap or two is enough, however briefly each is held,
 * while the slight trims of someone watching the shot are left alone. Counted in seconds of full lock.
 */
const INSIST = { gentle: 0.4, enough: 0.15 };
/** Fastest the frame may turn, rad/s, and the lens change, degrees/s, as a dismissed shot swings home: prompt, never a whip. */
const RELEASE = { turn: 3.6, zoom: 30 };
/** Steps between checks that the subject is still in sight. */
const SIGHT_EVERY = 12;

/** A move this long in one step is a cut, not a glide, so the eye is placed rather than carried. */
const CUT = 20;
/** Times the eye may turn along stone it runs into in one step. */
const SLIDES = 2;
/** Where the eye tucks in to when stone comes behind it: metres above the skiff, and at least this share of the way out. */
const SEAT = 3;
const TUCKED = 0.4;
/** Per second, how much of the distance stone held the eye back by it makes up once free, so it never leaps clear. */
const LET_GO = 5;
/** The gliding eye is this much smaller than the one held off stone, so resting against stone never pins it. */
const SKIN = 0.2;
const WATER_CLEARANCE = 1.1;
/** How far above the floor the camera starts to be held off it. */
const FLOOR_SOFTNESS = 0.6;
const RAD = Math.PI / 180;

/** How far from the middle of the frame a tall sight's crown and the skiff's hub may sit, so that neither loses its edge. */
const VISTA_EDGE = { top: 0.8, skiff: 0.72 };
/** Degrees the lens may open for it. */
const VISTA_OPEN = 13;

export const newView = (): View => ({ position: vec(), look: vec(), fov: 58, roll: 0 });

const smootherstep = (t: number): number => {
  const x = clamp(t, 0, 1);
  return x * x * x * (x * (x * 6 - 15) + 10);
};

/**
 * A view described about a centre: where the eye sits (bearing, reach, rise) and where it gazes (heading, elevation,
 * distance). Blending in these terms swings round the craft instead of cutting through it, and turns the gaze
 * instead of sliding its target point across the world.
 */
interface Pose {
  bearing: number;
  reach: number;
  rise: number;
  heading: number;
  elevation: number;
  distance: number;
  fov: number;
  roll: number;
}

const newPose = (): Pose => ({ bearing: 0, reach: 1, rise: 0, heading: 0, elevation: 0, distance: 1, fov: 58, roll: 0 });

function toPose(v: View, c: Vec3, out: Pose): Pose {
  const px = v.position.x - c.x;
  const pz = v.position.z - c.z;
  const gx = v.look.x - v.position.x;
  const gy = v.look.y - v.position.y;
  const gz = v.look.z - v.position.z;
  const flat = Math.hypot(gx, gz);
  out.bearing = Math.atan2(px, pz);
  out.reach = Math.hypot(px, pz);
  out.rise = v.position.y - c.y;
  out.heading = Math.atan2(gx, gz);
  out.elevation = Math.atan2(gy, flat);
  out.distance = Math.hypot(flat, gy);
  out.fov = v.fov;
  out.roll = v.roll;
  return out;
}

function fromPose(p: Pose, c: Vec3, out: View): View {
  out.position.x = c.x + Math.sin(p.bearing) * p.reach;
  out.position.y = c.y + p.rise;
  out.position.z = c.z + Math.cos(p.bearing) * p.reach;
  const flat = Math.cos(p.elevation) * p.distance;
  out.look.x = out.position.x + Math.sin(p.heading) * flat;
  out.look.y = out.position.y + Math.sin(p.elevation) * p.distance;
  out.look.z = out.position.z + Math.cos(p.heading) * flat;
  out.fov = p.fov;
  out.roll = p.roll;
  return out;
}

/** Mixes two poses by `w`, turning the eye round the centre and the gaze with it. `out` may be `a`. */
function mixPose(a: Pose, b: Pose, w: number, out: Pose): Pose {
  const off = lerpAngle(a.heading - a.bearing, b.heading - b.bearing, w);
  out.bearing = lerpAngle(a.bearing, b.bearing, w);
  out.heading = out.bearing + off;
  out.reach = lerp(a.reach, b.reach, w);
  out.rise = lerp(a.rise, b.rise, w);
  out.elevation = lerp(a.elevation, b.elevation, w);
  out.distance = lerp(a.distance, b.distance, w);
  out.fov = lerp(a.fov, b.fov, w);
  out.roll = lerp(a.roll, b.roll, w);
  return out;
}

/** Sets a view from an eye, a gaze heading and elevation, and a lens. */
function aimView(out: View, x: number, y: number, z: number, heading: number, elevation: number, fov: number): void {
  out.position.x = x;
  out.position.y = y;
  out.position.z = z;
  out.look.x = x + Math.sin(heading) * Math.cos(elevation) * 60;
  out.look.y = y + Math.sin(elevation) * 60;
  out.look.z = z + Math.cos(heading) * Math.cos(elevation) * 60;
  out.fov = fov;
  out.roll = 0;
}

/** Interpolates two points by bearing, ground distance and height about a centre, so the path turns round it. */
function between(a: Vec3, b: Vec3, t: number, c: Vec3, out: Vec3): Vec3 {
  const bearing = lerpAngle(Math.atan2(a.x - c.x, a.z - c.z), Math.atan2(b.x - c.x, b.z - c.z), t);
  const reach = lerp(Math.hypot(a.x - c.x, a.z - c.z), Math.hypot(b.x - c.x, b.z - c.z), t);
  out.y = lerp(a.y, b.y, t);
  out.x = c.x + Math.sin(bearing) * reach;
  out.z = c.z + Math.cos(bearing) * reach;
  return out;
}

/** Third-person rig. Angles, distance and height are critically damped; position follows from them. */
export class ChaseCamera {
  /** Where the rig would put the eye, before stone and water have their say. */
  readonly view = newView();
  /** The smoothed point on the craft the rig orbits. */
  readonly anchor = vec();
  private readonly yaw: Spring;
  private readonly pitch = spring(0.13);
  private readonly distance = spring(12);
  private readonly anchorY: Spring;
  private readonly fov = spring(58);
  private readonly tilt = spring(0);
  /** The frame's roll, which leans with the skiff's bank but eases, so reversing a turn never whips the horizon. */
  private readonly horizon = spring(0);
  private readonly lead = { x: spring(0), z: spring(0) };
  private readonly pull = spring(0);
  /** The last vista the craft came near; kept after it leaves, so the pull fades out instead of cutting off. */
  private vistaAt: Vista | null = null;

  constructor(craft: Craft) {
    this.yaw = spring(craft.yaw);
    this.anchorY = spring(craft.y);
  }

  step(craft: Craft, look: Look, vistas: readonly Vista[], air: FlowSample, steady: boolean, dt: number): void {
    const lift = 1 - craft.skim;
    const speed = Math.hypot(craft.vx, craft.vz);
    const pace = smoothstep(10, 70, speed);

    let vista = 0;
    for (const v of vistas) {
      const w = 1 - smoothstep(v.radius * 0.5, v.radius, Math.hypot(craft.x - v.x, craft.z - v.z));
      if (w > vista) {
        vista = w;
        this.vistaAt = v;
      }
    }
    const calmTurn = 1 - smoothstep(0.15, 0.6, Math.abs(craft.yawRate));
    stepSpring(this.pull, vista * calmTurn, 1.1, dt);

    const travel = speed > 6 ? Math.atan2(-craft.vx, -craft.vz) : craft.yaw;
    let wantYaw = lerpAngle(craft.yaw, travel, 0.35 * smoothstep(6, 20, speed));
    const wantPitch = lerp(0.15, 0.1, pace) - craft.pitch * 0.55 * lift;
    let wantTilt = 0;
    let wantFov = lerp(56, 71, pace) + lift * 2;
    const vistaAt = this.vistaAt;
    if (vistaAt) {
      // Let go of the view smoothly as it leaves the frame, and before the craft is close enough to whip it round.
      const dx = craft.x - vistaAt.look.x;
      const dz = craft.z - vistaAt.look.z;
      const away = Math.hypot(dx, dz);
      const toward = wrapAngle(Math.atan2(dx, dz) - wantYaw);
      const ahead = 1 - smoothstep(0.9, 1.3, Math.abs(toward));
      wantYaw += clamp(toward, -0.24, 0.24) * ahead * smoothstep(40, 120, away) * this.pull.value;
      // Lift the gaze and open the lens until the whole silhouette fits above the skiff, then let both down again
      // as the craft passes beneath. Angles are taken from where the eye sits now.
      const facing = (1 - smoothstep(0.5, 1.2, Math.abs(toward))) * this.pull.value;
      if (vistaAt.top !== undefined && facing > 0) {
        const reach = this.distance.value;
        const flat = Math.cos(this.pitch.value) * reach;
        const rise = Math.sin(this.pitch.value) * reach + 2.6;
        const base = Math.atan2(1.1 - Math.sin(this.pitch.value) * (reach + 26), flat + 26 * Math.cos(this.pitch.value));
        const skiff = Math.atan2(-rise + 0.2, flat);
        const top = Math.atan2(vistaAt.top - craft.y - rise, away + flat);
        const half = (this.fov.value * RAD) / 2;
        const gaze = clamp(top - VISTA_EDGE.top * half, base, skiff + VISTA_EDGE.skiff * half);
        wantTilt += (gaze - base) * facing;
        wantFov += clamp((2 * (top - skiff)) / (VISTA_EDGE.top + VISTA_EDGE.skiff) / RAD - wantFov, 0, VISTA_OPEN) * facing;
      }
      wantFov -= this.pull.value * 2;
    }

    // Thermals and dives: open the lens and look the way the craft is going, a little, never enough to swim.
    if (!steady) {
      const climb = smoothstep(3, 22, craft.vy) * lift;
      const thermal = climb * smoothstep(0.1, 0.6, air.liftStrength);
      const dive = smoothstep(6, 36, -craft.vy) * lift;
      wantTilt += climb * 0.09 - dive * 0.11;
      wantFov += thermal * 5 + dive * 5;
    }

    // A dive or climb is fed forward, so the craft holds its place on screen instead of sinking out of frame; over
    // water the bob of the swell is left to the spring, which keeps the horizon still.
    this.anchorY.value += craft.vy * lift * dt;
    stepAngleSpring(this.yaw, wantYaw, 4.6, dt);
    stepSpring(this.pitch, wantPitch, 4.2, dt);
    stepSpring(this.anchorY, craft.y, 9, dt);
    stepSpring(this.tilt, wantTilt, 2.2, dt);
    stepSpring(this.distance, lerp(10.5, 13.5, lift) + pace * 3 + this.pull.value * (vistaAt?.pull ?? 0), 2.6, dt);
    stepSpring(this.fov, steady ? Math.min(wantFov, 64) : wantFov, 2.4, dt);
    stepSpring(this.lead.x, craft.vx * 0.2, 3.2, dt);
    stepSpring(this.lead.z, craft.vz * 0.2, 3.2, dt);

    const yaw = this.yaw.value + look.yaw;
    const pitch = clamp(this.pitch.value + look.pitch, -1.1, 1.3);
    const anchor = this.anchor;
    anchor.x = craft.x;
    anchor.y = this.anchorY.value + 1.5;
    anchor.z = craft.z;
    const reach = this.distance.value;
    const flat = Math.cos(pitch);
    const p = this.view.position;
    p.x = anchor.x + Math.sin(yaw) * flat * reach;
    p.y = anchor.y + Math.sin(pitch) * reach + 1.1;
    p.z = anchor.z + Math.cos(yaw) * flat * reach;

    // Look past the craft along the view, so the horizon and not the hull owns the frame.
    const ahead = 26;
    this.view.look.x = anchor.x - Math.sin(yaw) * flat * ahead + this.lead.x.value;
    this.view.look.y = anchor.y - Math.sin(pitch) * ahead + 2.2 + Math.tan(this.tilt.value) * (ahead + reach) * flat;
    this.view.look.z = anchor.z - Math.cos(yaw) * flat * ahead + this.lead.z.value;
    this.view.fov = this.fov.value;
    stepSpring(this.horizon, craft.roll * lerp(0.1, 0.24, lift), 3.5, dt);
    this.view.roll = this.horizon.value;
  }
}


/** Where the ending's eye sits about the skiff, metres: near at the crossing, far once the realm is in view. */
const ENDING_REACH = { start: 20, wheel: 60, home: 130 };
/** Seconds the ending's eye takes to swing round the skiff, under the light of the crossing. */
const ENDING_SWING = 3;
/** The ending's lens, degrees: wide through the crossing, never narrower than the realm needs. */
const ENDING_LENS = { crossing: 84, least: 44, most: 62 };
/** How near stone, metres, the ending's eye begins to lean away from it: passing through the gate, and in the open. */
const ENDING_BERTH = { gate: 5, open: 60 };
/** The ending's eye keeps at least about this high above the sea, metres. */
const ENDING_FLOOR = 20;
/** An assumed landscape frame, for fitting the realm across it. */
const ASPECT = 1.6;

/**
 * The ending, shot about the skiff while the game flies it home. The eye swings out round the outside of the skiff's
 * wheel and falls back behind and below it as it comes about, so the gate, the astrolabe and the arch swing into view
 * over its shoulder; the gaze is composed every step to hold the skiff and as much of the woken realm as fits.
 * Everything is a spring started from the frame the chase left, so the crossing has no seam.
 */
class Ending {
  /** The eye about the skiff: bearing, ground distance and height. */
  private readonly bearing = spring(0);
  private readonly reach = spring(20);
  private readonly rise = spring(3);
  /** The gaze, as its turn away from the skiff, so the skiff itself is never lagged behind. */
  private readonly heading = spring(0);
  private readonly elevation = spring(0);
  private readonly lens = spring(58);
  /** What is left of the bank the frame came in with. */
  private readonly roll = spring(0);
  private since = 0;
  private from = 0;
  private line: EndingLine = { gate: vec(), home: vec(), outside: 1 };
  private readonly eye = vec();
  private readonly hit: Hit = newHit();
  /** How far the eye is leaning aside from stone. */
  private readonly aside = { x: spring(0), y: spring(0), z: spring(0) };
  private readonly gaze = { lo: 0, hi: 0, low: 0, high: 0, sights: 0 };

  begin(view: View, velocity: Vec3, craft: Craft, line: EndingLine): void {
    const ox = view.position.x - craft.x;
    const oz = view.position.z - craft.z;
    const vx = velocity.x - craft.vx;
    const vz = velocity.z - craft.vz;
    const flat = Math.max(Math.hypot(ox, oz), 1);
    this.bearing.value = this.from = Math.atan2(ox, oz);
    this.bearing.velocity = (oz * vx - ox * vz) / (flat * flat);
    this.reach.value = flat;
    this.reach.velocity = (ox * vx + oz * vz) / flat;
    this.rise.value = view.position.y - craft.y;
    this.rise.velocity = velocity.y - craft.vy;
    const toSkiff = Math.atan2(-ox, -oz);
    const skiffUp = Math.atan2(craft.y - view.position.y, flat);
    const gx = view.look.x - view.position.x;
    const gy = view.look.y - view.position.y;
    const gz = view.look.z - view.position.z;
    this.heading.value = wrapAngle(Math.atan2(gx, gz) - toSkiff);
    this.heading.velocity = 0;
    this.elevation.value = Math.atan2(gy, Math.hypot(gx, gz)) - skiffUp;
    this.elevation.velocity = 0;
    this.lens.value = view.fov;
    this.lens.velocity = 0;
    this.roll.value = view.roll;
    this.roll.velocity = 0;
    this.since = 0;
    this.line = line;
    for (const a of [this.aside.x, this.aside.y, this.aside.z]) a.value = a.velocity = 0;
  }

  step(craft: Craft, vistas: readonly Vista[], solids: Solids, steady: boolean, dt: number, out: View): void {
    const since = (this.since += dt);
    // Swing round the outside of the wheel to the far side of the skiff from home, under the light of the crossing; drift
    // across behind it as it comes about; then fall in low on its own track, the line it has already flown clear of stone.
    const { gate, home, outside } = this.line;
    const away = Math.atan2(gate.x - home.x, gate.z - home.z);
    const swing = this.from + wrapAngle(away + outside * 0.4 - this.from) * smootherstep(since / ENDING_SWING);
    const across = swing - outside * 0.8 * smootherstep((since - 3) / 8);
    const behind = Math.hypot(craft.vx, craft.vz) > 4 ? Math.atan2(-craft.vx, -craft.vz) : across;
    const bearing = across + wrapAngle(behind - across) * smootherstep((since - 12) / 10);
    const slow = steady ? 0.7 : 1;
    stepAngleSpring(this.bearing, bearing, 2.4 * slow, dt);
    stepSpring(this.reach, lerp(lerp(ENDING_REACH.start, ENDING_REACH.wheel, smootherstep((since - 1) / 6)), ENDING_REACH.home, smootherstep((since - 6) / 12)), slow, dt);
    // Low over the water, but never down in the spray: the height wanted is floored softly, so the eye lifts as the skiff
    // lands. A skiff leaving the sea climbs past an eye still close to the water.
    const floor = ENDING_FLOOR * smootherstep(since / 8);
    const low = craft.y + lerp(lerp(3, 9, smootherstep(since / 3)), -32, smootherstep((since - 5) / 10));
    stepSpring(this.rise, floor + 8 * Math.log1p(Math.exp((low - floor) / 8)) - craft.y, slow, dt);
    const eye = this.eye;
    eye.x = craft.x + Math.sin(this.bearing.value) * this.reach.value;
    eye.y = craft.y + this.rise.value;
    eye.z = craft.z + Math.cos(this.bearing.value) * this.reach.value;
    // Stone near the path of the eye leans it aside, early and gently, long before it could touch. The berth opens out only
    // once the gate is behind: in its mouth there is stone all round, and its sill would throw a low eye into the sky.
    const aside = this.aside;
    const berth = lerp(ENDING_BERTH.gate, ENDING_BERTH.open, smootherstep((since - 1) / 5));
    solids.nearest(eye.x + aside.x.value, eye.y + aside.y.value, eye.z + aside.z.value, berth, this.hit);
    const lean = berth - Math.min(this.hit.distance, berth);
    const hold = lean > 0 ? 1.6 : 0.5;
    stepSpring(aside.x, aside.x.value + this.hit.nx * lean, hold, dt);
    stepSpring(aside.y, aside.y.value + Math.max(this.hit.ny, 0) * lean, hold, dt);
    stepSpring(aside.z, aside.z.value + this.hit.nz * lean, hold, dt);
    if (lean === 0) {
      stepSpring(aside.x, 0, 0.35, dt);
      stepSpring(aside.y, 0, 0.35, dt);
      stepSpring(aside.z, 0, 0.35, dt);
    }
    eye.x += aside.x.value;
    eye.y += aside.y.value;
    eye.z += aside.z.value;

    const toSkiff = Math.atan2(craft.x - eye.x, craft.z - eye.z);
    const skiffUp = Math.atan2(craft.y + 1 - eye.y, Math.hypot(craft.x - eye.x, craft.z - eye.z));
    this.compose(toSkiff, skiffUp, eye, vistas);
    const g = this.gaze;
    const halfWide = Math.max((g.hi - g.lo) / 2, 0.01);
    const halfTall = Math.max((g.high - g.low) / 2, 0.01);
    const fit = Math.max(halfTall, Math.atan(Math.tan(halfWide) / ASPECT)) * 2;
    const crossing = steady ? 0 : 1 - smoothstep(0.2, 3, since);
    const fov = lerp(clamp(fit / RAD, ENDING_LENS.least, ENDING_LENS.most), ENDING_LENS.crossing, crossing);
    const rate = lerp(3, steady ? 0.9 : 1.3, smoothstep(0.5, 5, since));
    // Any width the lens has to spare goes to the left, so the realm stands right and the card's corner stays open water.
    const spare = Math.atan(Math.tan((this.lens.value * RAD) / 2) * ASPECT) * 0.94 + g.lo;
    stepSpring(this.heading, lerp((g.lo + g.hi) / 2, Math.max(spare, (g.lo + g.hi) / 2), 0.7 * g.sights), rate, dt);
    stepSpring(this.elevation, (g.low + g.high) / 2, rate, dt);
    stepSpring(this.lens, fov, 1.2, dt);
    stepSpring(this.roll, 0, 1.3, dt);
    aimView(out, eye.x, eye.y, eye.z, toSkiff + this.heading.value, skiffUp + this.elevation.value, this.lens.value);
    out.roll = this.roll.value;
  }

  /**
   * The angles the frame must span from `eye`, about the skiff: the skiff always, with a margin, and each sight on the
   * realm's line as far as it can be had with it, fading out as it falls too far round to share the frame.
   */
  private compose(toSkiff: number, skiffUp: number, eye: Vec3, vistas: readonly Vista[]): void {
    const g = this.gaze;
    const margin = 7 * RAD;
    g.lo = -margin;
    g.hi = margin;
    g.low = -margin;
    g.high = margin;
    g.sights = 0;
    const widest = Math.atan(Math.tan((ENDING_LENS.most * RAD) / 2) * ASPECT);
    for (const v of vistas) {
      const flat = Math.hypot(v.look.x - eye.x, v.look.z - eye.z);
      const turn = wrapAngle(Math.atan2(v.look.x - eye.x, v.look.z - eye.z) - toSkiff);
      const w = (1 - smoothstep(1.35 * widest, 1.7 * widest, Math.abs(turn))) * (1 - smoothstep(120, 260, this.offLine(v.look)));
      if (w <= 0) continue;
      g.lo = Math.min(g.lo, (turn - margin) * w);
      g.hi = Math.max(g.hi, (turn + margin) * w);
      const base = Math.atan2(v.look.y * 0.4 - eye.y, flat) - skiffUp;
      const top = Math.atan2((v.top ?? v.look.y) - eye.y, flat) + 4 * RAD - skiffUp;
      g.low = Math.min(g.low, base * w);
      g.high = Math.max(g.high, top * w);
      g.sights = Math.min(g.sights + w, 1);
    }
  }

  /** Ground distance of `p` from the realm's line. */
  private offLine(p: Vec3): number {
    const { gate, home } = this.line;
    const ex = home.x - gate.x;
    const ez = home.z - gate.z;
    return Math.abs((p.x - gate.x) * ez - (p.z - gate.z) * ex) / Math.max(Math.hypot(ex, ez), 1);
  }
}

/** The shot a player who lets go and sits on the water is given. */
const REST = {
  /** Seconds with hands off the helm and the skiff still before it begins. */
  wait: 6,
  /** Skiff speeds, m/s: under the first it is at rest; past the second a held shot lets go. */
  still: 1.5,
  stir: 3,
  /** Metres the eye stands from the skiff, nearest and furthest, and above the point it orbits. */
  near: 22,
  far: 90,
  rise: 0.4,
  /** The furthest a sight may stand, metres, and the furthest round from the present view the eye may go for it. */
  sight: 900,
  turn: 1.4,
  /** The slow arc round the skiff: radians either way, and seconds for one breath of it. */
  arc: 0.12,
  period: 110,
  /** How surely the shot eases in, and lets go when nobody asked it to. */
  ease: 0.7,
  part: 1.4,
  /** Fastest the frame may turn, rad/s, zoom, degrees/s, and the eye travel, m/s, as the helm takes it back. */
  turnHome: 2,
  zoomHome: 25,
  moveHome: 40,
};
/**
 * Where the sight's crown and the skiff sit from the middle of the frame, as shares of its half height. The skiff keeps
 * its place unless the lens is as wide as it goes, and then gives way down to `lowest` before the eye backs off further.
 */
const REST_EDGE = { top: 0.78, skiff: 0.62, lowest: 0.75, floor: 0.88 };
const REST_LENS = { least: 44, most: 74, steady: 62 };
/** How far a monument spreads each way, for its height: the realm's are about four fifths as wide as they are tall. */
const REST_SPREAD = 0.8;
/** With no sight to turn to, the eye looks this far on past the bow, at the horizon. */
const REST_HORIZON = 400;
/** A ball this wide, lowered over a sight, finds the crown of its stone; it starts this high. */
const CROWN = { radius: 110, from: 420 };

/**
 * What the resting shot is of: a point to turn to, how high its silhouette reaches, how far it spreads each way across
 * the line it faces down, and the side of the skiff the eye watches it from, in radians round from the line through both.
 */
interface Sight {
  at: Vec3;
  top: number;
  spread: number;
  facing: number;
  side: number;
}

const newSight = (): Sight => ({ at: vec(), top: 0, spread: 0, facing: 0, side: 0 });

const copySight = (from: Sight, to: Sight): Sight => {
  Object.assign(to.at, from.at);
  to.top = from.top;
  to.spread = from.spread;
  to.facing = from.facing;
  to.side = from.side;
  return to;
};

/**
 * Hands off the helm on still water, the camera settles slowly into the most beautiful shot nearby: low and back, the
 * skiff small at the foot of the frame and the best sight in reach standing whole above it, on whichever side stone
 * leaves open, arcing round so slowly it is barely seen to move. Any touch of the helm hands it straight back.
 */
class Rest {
  readonly view = newView();
  readonly pose = newPose();
  /** Seconds the helm has been let go with the skiff still. */
  private idle = 0;
  private readonly lead = spring(0);
  private readonly value = spring(0);
  /** Seconds since the shot was chosen, for its arc. */
  private held = 0;
  private readonly sight = newSight();
  /** The sight being weighed, the best weighed so far for the coming shot, the horizon to fall back on, and how many have been weighed. */
  private readonly trial = newSight();
  private readonly best = { score: 0, sight: newSight() };
  private readonly horizon = newSight();
  private weighed = 0;
  /** The player's look when the shot was chosen; only what they look round from there turns it. */
  private readonly look = { yaw: 0, pitch: 0 };
  private readonly reach = spring(REST.near);
  private readonly eye = vec();
  private readonly hit: Hit = newHit();
  private readonly ball = { from: vec(), to: vec() };

  reset(): void {
    this.idle = 0;
    this.lead.value = this.lead.velocity = this.value.value = this.value.velocity = 0;
  }

  /**
   * Returns how much of the frame the shot owns, its view in `pose` about `anchor`. `free` is whether nothing else wants
   * the frame; `chase` is the chase's pose, which the shot turns from and hands back to.
   */
  step(craft: Craft, anchor: Vec3, cue: Cue, free: boolean, vistas: readonly Vista[], solids: Solids, chase: Pose, dt: number): number {
    const shown = this.value.value > 1e-3;
    const still = craft.skim > 0.9 && Math.hypot(craft.vx, craft.vz) < (shown ? REST.stir : REST.still);
    this.idle = free && still && !cue.helm ? this.idle + dt : 0;
    if (this.idle === 0) this.weighed = this.best.score = 0;
    // Each sight, and the open horizon, is weighed on a step of its own in the last second of waiting, so the stone
    // queries never pile up.
    if (this.idle > REST.wait - 1 && this.weighed <= vistas.length) {
      const next = vistas[this.weighed++];
      if (next) this.weigh(next, anchor, cue.steady, chase, solids);
      else this.weighHorizon(craft, anchor, solids);
    }
    if (this.idle >= REST.wait && this.idle - dt < REST.wait && !shown) this.choose(anchor, cue);
    const wanted = this.idle >= REST.wait ? 1 : 0;
    if (!shown && !wanted) {
      this.lead.value = this.lead.velocity = this.value.velocity = this.value.value = 0;
      return 0;
    }
    this.held += dt;
    this.frame(craft, anchor, cue, dt);
    toPose(this.view, anchor, this.pose);
    if (cue.helm) {
      // Handed back at once and at a steady pace, however far the shot has gone from the chase.
      const p = this.pose;
      const swing = Math.max(Math.abs(wrapAngle(p.bearing - chase.bearing)), Math.abs(wrapAngle(p.heading - chase.heading)), 0.1);
      const zoom = Math.max(Math.abs(p.fov - chase.fov), 1);
      const gap = Math.max(
        Math.hypot(Math.sin(p.bearing) * p.reach - Math.sin(chase.bearing) * chase.reach, p.rise - chase.rise, Math.cos(p.bearing) * p.reach - Math.cos(chase.bearing) * chase.reach),
        1,
      );
      const pace = Math.min(REST.turnHome / swing, REST.zoomHome / zoom, REST.moveHome / gap);
      this.lead.value = Math.max(0, Math.min(this.lead.value, this.value.value) - pace * dt);
      this.lead.velocity = 0;
      stepSpring(this.value, this.lead.value, 16, dt);
    } else {
      const rate = wanted ? (cue.steady ? 0.8 : 1) * REST.ease : REST.part;
      stepSpring(this.lead, wanted, rate, dt);
      stepSpring(this.value, this.lead.value, rate, dt);
    }
    return clamp(this.value.value, 0, 1);
  }

  /** Scores one sight for the coming shot: near, in clear view, a modest turn away, and whole within a reach the eye can stand at. */
  private weigh(v: Vista, anchor: Vec3, steady: boolean, chase: Pose, solids: Solids): void {
    const near = 1 - smoothstep(v.radius * 0.6, v.radius * 1.5, Math.hypot(anchor.x - v.x, anchor.z - v.z));
    const ground = Math.hypot(anchor.x - v.look.x, anchor.z - v.look.z);
    if (ground > REST.sight || near <= this.best.score) return;
    // A sight faces down the line from it to where it is meant to be seen from, and the eye leans toward that line.
    const s = this.trial;
    const line = Math.atan2(anchor.x - v.look.x, anchor.z - v.look.z);
    s.facing = Math.atan2(v.x - v.look.x, v.z - v.look.z);
    s.top = v.top ?? this.crown(v.look, solids);
    // Stone this near the sight is the sight itself: a tall one's rings and towers reach further out than a small one's.
    const own = Math.max(SUBJECT_RADIUS, Math.min(s.top, ground / 2));
    s.side = clearSide(anchor, v.look, (Math.sign(wrapAngle(s.facing - line)) || 1) * NEAREST_SIDE, solids, own);
    const turn = Math.abs(wrapAngle(line + s.side - chase.bearing));
    if (turn > REST.turn || !stillSees(anchor, v.look, s.side, solids, own)) return;
    Object.assign(s.at, v.look);
    s.spread = REST_SPREAD * s.top;
    const reach = this.fit(anchor, s, line + s.side, steady);
    const eye = this.eye;
    eye.x = anchor.x + Math.sin(line + s.side) * reach;
    eye.y = anchor.y + REST.rise;
    eye.z = anchor.z + Math.cos(line + s.side) * reach;
    if (reach > REST.far || solids.clearFraction(anchor, eye, CAMERA_RADIUS) < 1) return;
    this.best.score = near * (1 - (0.5 * turn) / REST.turn);
    copySight(s, this.best.sight);
  }

  /** The open horizon past the bow, watched from straight behind the skiff, or else from the nearest side clear of stone. */
  private weighHorizon(craft: Craft, anchor: Vec3, solids: Solids): void {
    const s = this.horizon;
    s.at.x = anchor.x - Math.sin(craft.yaw) * REST_HORIZON;
    s.at.y = 0;
    s.at.z = anchor.z - Math.cos(craft.yaw) * REST_HORIZON;
    s.top = s.spread = 0;
    const eye = this.eye;
    eye.x = anchor.x + Math.sin(craft.yaw) * REST.near;
    eye.y = anchor.y + REST.rise;
    eye.z = anchor.z + Math.cos(craft.yaw) * REST.near;
    s.side = solids.clearFraction(anchor, eye, CAMERA_RADIUS) < 1 ? clearSide(anchor, s.at, NEAREST_SIDE, solids) : 0;
  }

  /** Takes the best sight weighed, or with none the open horizon, and starts the arc. */
  private choose(anchor: Vec3, cue: Cue): void {
    const s = copySight(this.best.score > 0 ? this.best.sight : this.horizon, this.sight);
    Object.assign(this.look, cue.look);
    this.held = 0;
    this.reach.value = this.fit(anchor, s, Math.atan2(anchor.x - s.at.x, anchor.z - s.at.z) + s.side, cue.steady);
    this.reach.velocity = 0;
  }

  /**
   * Metres from the skiff the eye must stand, round it on `bearing`, for the whole of the sight to fit the frame: up to
   * its crown with the skiff at the foot, and across its spread.
   */
  private fit(anchor: Vec3, s: Sight, bearing: number, steady: boolean): number {
    const most = ((steady ? REST_LENS.steady : REST_LENS.most) * RAD) / 2;
    const ground = Math.hypot(anchor.x - s.at.x, anchor.z - s.at.z);
    const tall = (s.top - anchor.y - REST.rise) / Math.tan((REST_EDGE.top + REST_EDGE.lowest) * most * 0.94) - ground;
    // The span narrows as the eye backs away, so halve the way to the nearest reach it fits from.
    const across = 2 * Math.atan(ASPECT * Math.tan(most)) * 0.92;
    let wide = REST.near;
    if (this.span(anchor, s, bearing, wide) > across) {
      let far = 4 * REST.far;
      for (let i = 0; i < 10; i++) {
        const mid = (wide + far) / 2;
        if (this.span(anchor, s, bearing, mid) > across) wide = mid;
        else far = mid;
      }
      wide = far;
    }
    return Math.max(tall, wide);
  }

  /** Radians across the sight's spread from an eye `reach` metres round the skiff on `bearing`. */
  private span(anchor: Vec3, s: Sight, bearing: number, reach: number): number {
    const x = anchor.x + Math.sin(bearing) * reach;
    const z = anchor.z + Math.cos(bearing) * reach;
    const ax = Math.cos(s.facing) * s.spread;
    const az = -Math.sin(s.facing) * s.spread;
    return Math.abs(wrapAngle(Math.atan2(s.at.x + ax - x, s.at.z + az - z) - Math.atan2(s.at.x - ax - x, s.at.z - az - z)));
  }

  /** The height of the stone standing round `at`: where a wide ball lowered over it first touches. */
  private crown(at: Vec3, solids: Solids): number {
    const { from, to } = this.ball;
    from.x = to.x = at.x;
    from.z = to.z = at.z;
    from.y = CROWN.from;
    to.y = 0;
    const t = solids.clearFraction(from, to, CROWN.radius);
    if (t === 1) return at.y;
    const y = lerp(CROWN.from, 0, t);
    solids.nearest(at.x, y, at.z, 2 * CROWN.radius, this.hit);
    return y - this.hit.ny * this.hit.distance;
  }

  /** The skiff low in the frame and the sight's crown near its top, with its spread centred across the frame. */
  private frame(craft: Craft, anchor: Vec3, cue: Cue, dt: number): void {
    const s = this.sight;
    const sway = cue.steady ? 0 : REST.arc * Math.sin((2 * Math.PI * this.held) / REST.period);
    const orbit = Math.atan2(anchor.x - s.at.x, anchor.z - s.at.z) + s.side + sway;
    stepSpring(this.reach, this.fit(anchor, s, orbit, cue.steady), 0.6, dt);
    const yaw = cue.look.yaw - this.look.yaw;
    const pitch = cue.look.pitch - this.look.pitch;
    const reach = this.reach.value * Math.cos(pitch);
    const x = anchor.x + Math.sin(orbit + yaw) * reach;
    const y = anchor.y + REST.rise + Math.sin(pitch) * this.reach.value;
    const z = anchor.z + Math.cos(orbit + yaw) * reach;
    // The hull rides about 0.9 m below the point the rig orbits.
    const skiff = Math.atan2(anchor.y - 0.9 - y, Math.hypot(craft.x - x, craft.z - z));
    const crown = Math.atan2(s.top - y, Math.hypot(s.at.x - x, s.at.z - z));
    const { least, most, steady } = REST_LENS;
    const half = clamp((crown - skiff) / (REST_EDGE.top + REST_EDGE.skiff), (least * RAD) / 2, ((cue.steady ? steady : most) * RAD) / 2);
    const elevation = clamp(crown - REST_EDGE.top * half, skiff + REST_EDGE.skiff * half, skiff + REST_EDGE.floor * half) - pitch;
    const toSkiff = Math.atan2(craft.x - x, craft.z - z);
    const ax = Math.cos(s.facing) * s.spread;
    const az = -Math.sin(s.facing) * s.spread;
    const middle = (wrapAngle(Math.atan2(s.at.x + ax - x, s.at.z + az - z) - toSkiff) + wrapAngle(Math.atan2(s.at.x - ax - x, s.at.z - az - z) - toSkiff)) / 2;
    const keep = Math.atan(Math.tan(half) * ASPECT * 0.55);
    aimView(this.view, x, y, z, toSkiff + clamp(middle, -keep, keep), elevation, (2 * half) / RAD);
  }
}

/**
 * The film director. Free flight belongs to the chase rig; the handful of moments people remember (the title,
 * the sweep into play, a relay waking, the gate, the crossing) are shot here and blended into the chase about the
 * craft, so every seam is a swing and never a cut. Deterministic: it only reads the cue, the craft and the clock.
 */
export class Director {
  readonly view = newView();
  private chase: ChaseCamera;
  private readonly shot = newView();
  private readonly chasePose = newPose();
  private readonly shotPose = newPose();
  private readonly blended = newPose();
  /**
   * How much of the frame the shot owns, 0..1. Two critically damped springs in series, so engaging, letting go and
   * being dismissed all ease in and out without a kick.
   */
  private readonly engage = { lead: spring(0), value: spring(0) };
  /** Unwrapped differences from the chase, so a shot straight behind never flips sides mid-swing. */
  private turn = 0;
  private gaze = 0;
  /** Degrees between the shot's lens and the chase's. */
  private zoom = 0;
  /** Which side the sweep into play swings out to, chosen once so weaving under it never flips the camera across. */
  private departSide = 0;
  /** Where the last shot was looking when a new focus took over from it. */
  private readonly carry: { from: Vec3 | null; point: Vec3 } = { from: null, point: vec() };
  /** How far the gaze has gone over to whatever is passing, and where that was last seen. */
  private readonly glance = { weight: spring(0), at: vec() };
  private readonly orbit = spring(0);
  /** How far the shot stands from the skiff, eased so it never rushes in or out as the craft passes its subject. */
  private reach = spring(20);
  /** Half the shot's vertical field of view, radians, eased so the lens never pumps. */
  private lens = spring(0.5);
  /** Which way round the skiff the shot stands, chosen for a clear sight of the subject. */
  private readonly sight = { turn: NEAREST_SIDE, side: spring(0.42), hidden: 0, tick: 0, at: vec(), stance: vec() };
  private cue: Focus | null = null;
  /** The focus being framed, kept while the shot lets go after it has run out. */
  private framing: Focus | null = null;
  private dismissed = false;
  private insist = 0;
  private readonly ending = new Ending();
  private readonly rest = new Rest();
  /** How far the ending has come home to the title's view, once the skiff rests at its mooring. */
  private readonly moored = spring(0);
  private readonly mooring = newView();
  /** Seconds the camera takes to come home from the ending once the player sails on. */
  private home: number = RETURN_SECONDS.least;
  private phase: Phase;
  /** Coming home from the epilogue camera after the player sails on. */
  private returning = false;
  private readonly clear = spring(1);
  private readonly seat = vec();
  private readonly headroom = spring(SEAT);
  private readonly floor: Spring;
  private readonly hit: Hit = newHit();
  private readonly from = vec();
  private readonly wanted = vec();
  /** How far stone has held the eye back from where the rig wants it, let go of gradually. */
  private readonly held = vec();
  /** The eye's last settled position and its velocity, so the ending can glide on from it. */
  private readonly motion = { at: vec(), x: 0, y: 0, z: 0 };

  constructor(craft: Craft, phase: Phase) {
    this.chase = new ChaseCamera(craft);
    this.floor = spring(craft.y - 1);
    this.phase = phase;
  }

  /** Starts the chase rig afresh round a craft that was moved by hand. */
  recentre(craft: Craft): void {
    this.chase = new ChaseCamera(craft);
    this.engage.lead = spring(0);
    this.engage.value = spring(0);
    this.cue = null;
    this.framing = null;
    this.rest.reset();
  }

  step(craft: Craft, cue: Cue, vistas: readonly Vista[], air: FlowSample, solids: Solids, floor: number, dt: number): void {
    const chase = this.chase;
    chase.step(craft, cue.look, vistas, air, cue.steady, dt);
    const anchor = chase.anchor;
    if (cue.phase !== this.phase) this.enter(cue.phase, craft, cue.ending);

    let weight = 0;
    let depart = -1;
    switch (cue.phase) {
      case 'title':
        this.title(craft, cue.time, this.shot);
        weight = 1;
        break;
      case 'departing':
        this.title(craft, cue.time, this.shot);
        depart = cue.since / DEPART_SECONDS;
        weight = 1 - smootherstep(depart);
        break;
      case 'epilogue':
        this.ending.step(craft, vistas, solids, cue.steady, dt, this.shot);
        this.moor(craft, anchor, cue.time, dt);
        weight = 1;
        break;
      case 'playing':
        this.returning &&= cue.since < this.home;
        if (this.returning) {
          this.ending.step(craft, vistas, solids, cue.steady, dt, this.shot);
          this.moor(craft, anchor, cue.time, dt);
          weight = 1 - smootherstep(cue.since / this.home);
        } else {
          weight = this.attend(craft, anchor, cue, solids, dt);
        }
        break;
    }

    toPose(chase.view, anchor, this.chasePose);
    const free = cue.phase === 'playing' && !this.returning && !cue.focus && this.engage.value.value < 1e-3;
    const rest = this.rest.step(craft, anchor, cue, free, vistas, solids, this.chasePose, dt);
    if (rest > 0) mixPose(this.chasePose, this.rest.pose, rest, this.chasePose);
    if (weight <= 0) {
      this.turn = 0;
      this.gaze = 0;
      fromPose(this.chasePose, anchor, this.view);
    } else {
      toPose(this.shot, anchor, this.shotPose);
      this.blend(this.chasePose, this.shotPose, weight, depart);
      fromPose(this.blended, anchor, this.view);
    }
    const ending = cue.phase === 'epilogue' ? 1 : this.returning ? weight : 0;
    this.settle(anchor, solids, floor, ending, dt);
  }

  private enter(phase: Phase, craft: Craft, line: EndingLine): void {
    if (phase === 'epilogue') this.ending.begin(this.view, this.motion, craft, line);
    if (phase === 'departing') this.departSide = 0;
    this.returning = this.phase === 'epilogue' && phase === 'playing';
    if (this.returning) {
      const p = this.view.position;
      const { least, most, perMetre } = RETURN_SECONDS;
      this.home = clamp(Math.hypot(p.x - this.chase.anchor.x, p.y - this.chase.anchor.y, p.z - this.chase.anchor.z) * perMetre, least, most);
    }
    this.phase = phase;
  }

  private blend(a: Pose, b: Pose, w: number, depart: number): void {
    const out = this.blended;
    this.turn += wrapAngle(b.bearing - a.bearing - this.turn);
    // While the shot owns the frame outright, the chase can circle freely beneath it; take up any whole turns then,
    // where it cannot be seen, so letting go always swings the short way home.
    if (w > 1 - 1e-6) this.turn = wrapAngle(this.turn);
    // The gaze goes round with the eye: unwound on its own it can take the other way, and the skiff falls behind the lens.
    this.gaze = this.turn + wrapAngle(b.heading - b.bearing - (a.heading - a.bearing));
    out.bearing = a.bearing + this.turn * w;
    out.reach = lerp(a.reach, b.reach, w);
    out.rise = lerp(a.rise, b.rise, w);
    out.heading = a.heading + this.gaze * w;
    out.elevation = lerp(a.elevation, b.elevation, w);
    out.distance = lerp(a.distance, b.distance, w);
    out.fov = lerp(a.fov, b.fov, w);
    this.zoom = Math.abs(b.fov - a.fov);
    out.roll = lerp(a.roll, b.roll, w);
    if (depart < 0) return;
    // The sweep into play swings out alongside the skiff and drops low to show it off, then settles in behind.
    const bump = Math.sin(Math.PI * smootherstep(depart)) ** 2;
    const side = (this.departSide ||= Math.sign(this.turn) || 1);
    out.bearing += side * 0.8 * bump;
    out.reach *= 1 - 0.22 * bump;
    out.rise -= 1.1 * bump;
    const atCraft = out.bearing + Math.PI;
    out.heading = lerpAngle(out.heading, atCraft + side * 0.12, 0.5 * bump);
    out.elevation = lerp(out.elevation, Math.atan2(-out.rise + 0.4, out.reach), 0.4 * bump);
  }

  /** Once the skiff has come to rest on the water at the end of its course, the shot comes round to the title's view of it. */
  private moor(craft: Craft, anchor: Vec3, time: number, dt: number): void {
    const resting = craft.skim > 0.8 && Math.hypot(craft.vx, craft.vz) < 10 ? 1 : 0;
    stepSpring(this.moored, resting, 0.26, dt);
    const w = smootherstep(this.moored.value);
    if (w < 1e-4) return;
    this.title(craft, time, this.mooring);
    toPose(this.shot, anchor, this.shotPose);
    toPose(this.mooring, anchor, this.blended);
    fromPose(mixPose(this.shotPose, this.blended, w, this.shotPose), anchor, this.shot);
  }

  /** Frames the current focus: low behind the skiff with the subject towering past it, then lets go. */
  private attend(craft: Craft, anchor: Vec3, cue: Cue, solids: Solids, dt: number): number {
    const focus = cue.focus;
    if (focus !== this.cue) {
      const engaged = this.engage.value.value > 0.05;
      if (focus && !engaged) {
        this.frameFrom(anchor);
        this.sight.turn = clearSide(glideFrom(anchor, craft), focus.at, NEAREST_SIDE, solids);
      }
      this.carry.from = focus && engaged ? Object.assign(this.carry.point, this.sight.at) : null;
      this.cue = focus;
      this.framing = focus ?? this.framing;
      this.dismissed = false;
      this.insist = 0;
    }
    this.insist += (Math.max(Math.abs(cue.steer) - INSIST.gentle, 0) / (1 - INSIST.gentle)) * dt;
    if (focus && (Math.abs(cue.look.yaw) + Math.abs(cue.look.pitch) > 0.04 || this.insist > INSIST.enough)) this.dismissed = true;

    const wanted = focus && !this.dismissed && focus.left > RELEASE_SECONDS ? 1 : 0;
    // A shot that has swung far round the skiff lets go more slowly, so the swing home never whips.
    const swing = Math.max(Math.abs(this.turn), Math.abs(this.gaze), 0.1);
    if (this.dismissed) {
      // Handed back at once and at a steady pace, however far round the shot had swung: the frame starts turning home
      // within a tenth of a second and never faster than RELEASE allows.
      const lead = this.engage.lead;
      const pace = Math.min(RELEASE.turn / swing, RELEASE.zoom / Math.max(this.zoom, 1));
      lead.value = Math.max(0, Math.min(lead.value, this.engage.value.value) - pace * dt);
      lead.velocity = 0;
      stepSpring(this.engage.value, lead.value, 16, dt);
    } else {
      const rate = cue.steady ? 2 : wanted ? 3.6 : lerp(2.8, 1.4, smoothstep(0.8, 2.6, swing));
      stepSpring(this.engage.lead, wanted, rate, dt);
      stepSpring(this.engage.value, this.engage.lead.value, rate, dt);
    }
    const engaged = clamp(this.engage.value.value, 0, 1);
    if (!this.framing || (engaged < 1e-3 && !wanted)) {
      this.framing = focus;
      return 0;
    }
    this.frame(craft, anchor, this.framing, cue.steady, solids, dt);
    return engaged;
  }

  /**
   * Puts the subject of a focus, `age` seconds in, into `sight.at` and returns how far the drift from the held subject
   * to the revealed one has gone. A focus that takes over from another drifts on from where the last one looked.
   */
  private beat(focus: Focus, anchor: Vec3, dt: number): number {
    const age = focus.total - focus.left;
    const t = focus.hold ? smootherstep((age - HOLD_SECONDS) / DRIFT_SECONDS) : 1;
    const at = this.sight.at;
    between(focus.hold ?? focus.at, focus.at, t, anchor, at);
    if (this.carry.from) between(this.carry.from, at, smootherstep(age / DRIFT_SECONDS), anchor, at);
    Object.assign(this.sight.stance, at);
    const { weight, at: seen } = this.glance;
    if (focus.passing) Object.assign(seen, { x: focus.passing.x, y: Math.max(focus.passing.y, 4), z: focus.passing.z });
    stepSpring(weight, focus.passing ? 0.85 : 0, 1.7, dt);
    if (weight.value > 1e-3) between(at, seen, weight.value, anchor, at);
    return t;
  }

  private frameFrom(anchor: Vec3): void {
    this.orbit.value = Math.atan2(this.view.position.x - anchor.x, this.view.position.z - anchor.z);
    this.orbit.velocity = 0;
    this.lens = spring((this.view.fov * RAD) / 2);
    this.reach = spring(Math.hypot(this.view.position.x - anchor.x, this.view.position.z - anchor.z));
    this.sight.side = spring(0.42);
    this.sight.hidden = 0;
    this.glance.weight = spring(0);
  }

  private frame(craft: Craft, anchor: Vec3, focus: Focus, steady: boolean, solids: Solids, dt: number): void {
    const t = this.beat(focus, anchor, dt);
    const at = this.sight.at;
    const { x: sx, y: sy, z: sz } = at;
    // Whatever passes by draws the gaze but not the eye, which has chosen its ground for the subject.
    const { stance } = this.sight;
    const away = Math.max(Math.hypot(stance.x - anchor.x, stance.z - anchor.z), 1);

    // Stand on the far side of the skiff from the subject, a little off the line so both read, and on whichever side
    // has a clear sight of it.
    stepSpring(this.reach, lerp(clamp(50 - away, 11, 28), REVEAL_REACH, t), 1.2, dt);
    const reach = this.reach.value;
    const y = anchor.y + lerp(-1.1, REVEAL_RISE, t);
    if (++this.sight.tick % SIGHT_EVERY === 0) this.lookAround(glideFrom(anchor, craft), focus.at, solids, SIGHT_EVERY * dt);
    const turn = this.sight.turn;
    stepSpring(this.sight.side, Math.sign(turn) * Math.max(Math.abs(turn), lerp(0.42, 0, t)), 1.3, dt);
    const behind = Math.atan2(anchor.x - stance.x, anchor.z - stance.z) + this.sight.side.value;
    stepAngleSpring(this.orbit, lerpAngle(craft.yaw, behind, smoothstep(12, 45, away)), steady ? 1.2 : 1.9, dt);
    const x = anchor.x + Math.sin(this.orbit.value) * reach;
    const z = anchor.z + Math.cos(this.orbit.value) * reach;

    // Split the frame: whichever of the skiff and the subject is higher takes the top, the lens just wide enough for
    // both. Every limit is a clamp of a continuous value, so the framing glides however the two move.
    const skiff = Math.atan2(craft.y + 0.6 - y, Math.hypot(craft.x - x, craft.z - z));
    const ground = Math.hypot(sx - x, sz - z);
    const rise = Math.atan2(sy - y, ground);
    // A subject the eye is passing close by sweeps across the view too fast to frame, so it lets the skiff have the
    // frame; one high overhead has no bearing worth turning for, and its bearing spins as the eye passes beneath it.
    const interest = smoothstep(6, 18, Math.hypot(ground, sy - y));
    const level = Math.cos(rise) ** 2 * interest;
    const sight = skiff + (rise - skiff) * interest;
    const above = smoothstep(-0.12, 0.12, sight - skiff);
    const skiffAt = lerp(0.3, -0.6, above);
    const sightAt = lerp(-0.5, 0.45, above);
    const toSkiff = Math.atan2(craft.x - x, craft.z - z);
    const toSight = toSkiff + wrapAngle(Math.atan2(sx - x, sz - z) - toSkiff);
    // Wide enough across, too, for an assumed landscape frame, with the gaze a little nearer the subject.
    const across = Math.atan(Math.tan(Math.min(Math.abs(toSight - toSkiff) * 0.65 * level, 1.3)) / 1.5);
    const [low, high] = steady ? [50, 62] : [34, 74];
    const upright = Math.abs(sight - skiff) / Math.max(Math.abs(sightAt - skiffAt), 0.5);
    stepSpring(this.lens, clamp(Math.max(upright, Math.min(across, 0.45)), (low * RAD) / 2, (high * RAD) / 2), 2.2, dt);
    const half = this.lens.value;
    const framed = clamp(skiff - skiffAt * half, sight - 0.8 * half, sight + 0.8 * half);
    const elevation = clamp(framed, skiff - 0.85 * half, skiff + 0.85 * half);
    // Whatever the subject asks, the skiff stays inside the middle of the frame, so the player never loses it. The
    // sine eases the lean toward a subject swinging round behind the eye back onto the skiff instead of flipping across.
    const keep = Math.atan(Math.tan(half) * 1.5 * 0.62);
    const heading = toSkiff + clamp(0.55 * level * Math.sin(toSight - toSkiff), -keep, keep);
    aimView(this.shot, x, y, z, heading, elevation, (half * 2) / RAD);
  }

  /**
   * Swings to the other side of the skiff, or further round, once stone would hide the subject. `anchor` is where the
   * skiff will be when the subject is revealed, so a relay's own pillar is already out of the way by then.
   */
  private lookAround(anchor: Vec3, subject: Vec3, solids: Solids, dt: number): void {
    const sight = this.sight;
    sight.hidden = stillSees(anchor, subject, sight.turn, solids) ? 0 : sight.hidden + dt;
    if (sight.hidden < 0.3) return;
    sight.hidden = 0;
    sight.turn = clearSide(anchor, subject, sight.turn, solids);
  }

  /**
   * The title: a slow arc round the moored skiff with the landmark ahead of it held whole, right of centre, and the
   * horizon low, so the wordmark in the lower left sits over calm water and sky.
   */
  private title(craft: Craft, time: number, out: View): void {
    const sway = Math.sin(time * ((2 * Math.PI) / 150));
    const bearing = craft.yaw + 0.02 + 0.28 * sway;
    const reach = 15.5 + 1.8 * Math.sin(time * 0.037 + 1);
    const x = craft.x + Math.sin(bearing) * reach;
    const z = craft.z + Math.cos(bearing) * reach;
    const y = 2.6 + 0.55 * Math.sin(time * 0.061);
    const sx = craft.x - Math.sin(craft.yaw) * 370;
    const sz = craft.z - Math.cos(craft.yaw) * 370;
    const fov = 56;
    const toSight = Math.atan2(sx - x, sz - z);
    const toSkiff = toSight + wrapAngle(Math.atan2(craft.x - x, craft.z - z) - toSight);
    // Hold the landmark 10 degrees right of centre, giving a little to keep the skiff off the left third.
    const heading = lerp(toSight + 10 * RAD, toSkiff - 4 * RAD, 0.2);
    aimView(out, x, y, z, heading, Math.atan(0.34 * Math.tan((fov * RAD) / 2)), fov);
  }

  /**
   * When stone comes between, tucks in briskly to a seat above the skiff, never into its deck, and eases back out
   * slowly, except in the ending; the stone and the sea push the rest. A shot pulled in toward the craft turns its gaze
   * onto the craft too, as the chase does, so the skiff never slips off the edge.
   */
  private settle(anchor: Vec3, solids: Solids, floor: number, ending: number, dt: number): void {
    const p = this.view.position;
    // The ending stands far off and keeps itself clear of stone; pulling it in past a pillar would whip it across the realm.
    const seat = Object.assign(this.seat, anchor);
    seat.y += SEAT;
    stepSpring(this.headroom, SEAT * solids.clearFraction(anchor, seat, CAMERA_RADIUS), 8, dt);
    seat.y = anchor.y + this.headroom.value;
    const open = lerp(solids.clearFraction(seat, p, CAMERA_RADIUS), 1, ending);
    stepSpring(this.clear, open, open < this.clear.value ? 12 : 2.4, dt);
    const along = clamp(this.clear.value, TUCKED, 1);
    p.x = lerp(seat.x, p.x, along);
    p.y = lerp(seat.y, p.y, along);
    p.z = lerp(seat.z, p.z, along);
    const turn = 1 - along;
    const look = this.view.look;
    look.x = lerp(look.x, anchor.x, turn);
    look.y = lerp(look.y, anchor.y, turn);
    look.z = lerp(look.z, anchor.z, turn);
    this.glide(solids, p, dt);
    stepSpring(this.floor, floor, 8, dt);
    const lowest = this.floor.value + WATER_CLEARANCE;
    const above = (p.y - lowest) / FLOOR_SOFTNESS;
    p.y = lowest + FLOOR_SOFTNESS * (Math.max(above, 0) + Math.log1p(Math.exp(-Math.abs(above))));
    const m = this.motion;
    m.x = (p.x - m.at.x) / dt;
    m.y = (p.y - m.at.y) / dt;
    m.z = (p.z - m.at.z) / dt;
    Object.assign(m.at, p);
  }

  /**
   * Brings the eye from where it last stood to `p` as a sphere that slides over the stone it meets, so it can neither
   * sink into stone nor jump across a thin piece of it, and eases out what stone held it back by once past. Stone that
   * moves into the eye pushes it out.
   */
  private glide(solids: Solids, p: Vec3, dt: number): void {
    const from = Object.assign(this.from, this.motion.at);
    const held = this.held;
    const hit = this.hit;
    const wanted = Object.assign(this.wanted, p);
    if (Math.hypot(p.x - from.x, p.y - from.y, p.z - from.z) < CUT) {
      const keep = Math.exp(-LET_GO * dt);
      p.x -= held.x * keep;
      p.y -= held.y * keep;
      p.z -= held.z * keep;
      for (let slide = 0; slide <= SLIDES; slide++) {
        const t = solids.clearFraction(from, p, CAMERA_RADIUS - SKIN);
        if (t === 1) break;
        from.x = lerp(from.x, p.x, t);
        from.y = lerp(from.y, p.y, t);
        from.z = lerp(from.z, p.z, t);
        if (slide === SLIDES) {
          Object.assign(p, from);
          break;
        }
        solids.nearest(from.x, from.y, from.z, 2 * CAMERA_RADIUS, hit);
        const into = Math.min((p.x - from.x) * hit.nx + (p.y - from.y) * hit.ny + (p.z - from.z) * hit.nz, 0);
        p.x -= hit.nx * into;
        p.y -= hit.ny * into;
        p.z -= hit.nz * into;
      }
    }
    solids.nearest(p.x, p.y, p.z, CAMERA_RADIUS, hit);
    const inside = CAMERA_RADIUS - hit.distance;
    if (inside > 0) {
      p.x += hit.nx * inside;
      p.y += hit.ny * inside;
      p.z += hit.nz * inside;
    }
    held.x = wanted.x - p.x;
    held.y = wanted.y - p.y;
    held.z = wanted.z - p.z;
  }
}

export function blendView(a: View, b: View, t: number, out: View): View {
  for (const key of ['position', 'look'] as const) {
    out[key].x = lerp(a[key].x, b[key].x, t);
    out[key].y = lerp(a[key].y, b[key].y, t);
    out[key].z = lerp(a[key].z, b[key].z, t);
  }
  out.fov = lerp(a.fov, b.fov, t);
  out.roll = lerp(a.roll, b.roll, t);
  return out;
}

export const copyView = (from: View, to: View): View => blendView(from, from, 0, to);
