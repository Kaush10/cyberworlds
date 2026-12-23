import type { Vista } from '../realms/types';
import type { Craft } from './craft';
import type { FlowSample } from './flow';
import type { Phase } from './game';
import { clamp, lerp, lerpAngle, smoothstep, spring, stepAngleSpring, stepSpring, vec, wrapAngle, type Spring, type Vec3 } from './math';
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
  /** The player asked for reduced motion: no swings of the lens, slower moves. */
  steady: boolean;
}

/** Seconds the title camera takes to sweep round into the chase. */
export const DEPART_SECONDS = 4.6;
/** Seconds to come home from the epilogue camera once the player sails on: longer from further, so it never rushes. */
const RETURN_SECONDS = { least: 3.4, most: 7.5, perMetre: 1 / 20 };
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
const RELEASE = { turn: 4, zoom: 30 };
/** Steps between checks that the subject is still in sight. */
const SIGHT_EVERY = 12;

const CAMERA_RADIUS = 1.3;
const WATER_CLEARANCE = 1.1;
/** How far above the floor the camera starts to be held off it. */
const FLOOR_SOFTNESS = 0.6;
const RAD = Math.PI / 180;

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
        const skiff = Math.atan2(-rise + 2.1, flat);
        const top = Math.atan2(vistaAt.top - craft.y - rise, away + flat);
        const half = (this.fov.value * RAD) / 2;
        const gaze = clamp(top - 0.8 * half, base, skiff + 0.78 * half);
        wantTilt += (gaze - base) * facing;
        wantFov += (clamp((top - skiff) / 1.58 - half, 0, 8 * RAD) * 2 * facing) / RAD;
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
  private readonly orbit = spring(0);
  /** How far the shot stands from the skiff, eased so it never rushes in or out as the craft passes its subject. */
  private reach = spring(20);
  /** Half the shot's vertical field of view, radians, eased so the lens never pumps. */
  private lens = spring(0.5);
  /** Which way round the skiff the shot stands, chosen for a clear sight of the subject. */
  private readonly sight = { turn: 0.42, side: spring(0.42), hidden: 0, tick: 0, eye: vec(), at: vec() };
  private cue: Focus | null = null;
  /** The focus being framed, kept while the shot lets go after it has run out. */
  private framing: Focus | null = null;
  private dismissed = false;
  private insist = 0;
  /** The epilogue's world-anchored camera: it brakes to a stop past the gate and lets the skiff go. */
  private readonly drift = { position: vec(), velocity: vec(), since: 0, home: RETURN_SECONDS.least, lens: spring(58) };
  private phase: Phase;
  /** Coming home from the epilogue camera after the player sails on. */
  private returning = false;
  private readonly clear = spring(1);
  private readonly floor: Spring;
  private readonly hit: Hit = newHit();
  /** The eye's last settled position and its velocity, so the epilogue camera can glide on from it. */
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
  }

  step(craft: Craft, cue: Cue, vistas: readonly Vista[], air: FlowSample, solids: Solids, floor: number, dt: number): void {
    const chase = this.chase;
    chase.step(craft, cue.look, vistas, air, cue.steady, dt);
    const anchor = chase.anchor;
    if (cue.phase !== this.phase) this.enter(cue.phase);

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
        this.epilogue(craft, anchor, cue.steady, dt, this.shot);
        weight = 1;
        break;
      case 'playing':
        this.returning &&= cue.since < this.drift.home;
        if (this.returning) {
          this.epilogue(craft, anchor, cue.steady, dt, this.shot);
          weight = 1 - smootherstep(cue.since / this.drift.home);
        } else {
          weight = this.attend(craft, anchor, cue, solids, dt);
        }
        break;
    }

    toPose(chase.view, anchor, this.chasePose);
    if (weight <= 0) {
      this.turn = 0;
      this.gaze = 0;
      fromPose(this.chasePose, anchor, this.view);
    } else {
      toPose(this.shot, anchor, this.shotPose);
      this.blend(this.chasePose, this.shotPose, weight, depart);
      fromPose(this.blended, anchor, this.view);
    }
    this.settle(anchor, solids, floor, weight, dt);
  }

  private enter(phase: Phase): void {
    if (phase === 'epilogue') {
      const p = this.view.position;
      const d = this.drift;
      Object.assign(d.position, p);
      d.velocity.x = this.motion.x;
      d.velocity.y = this.motion.y;
      d.velocity.z = this.motion.z;
      d.since = 0;
      d.lens = spring(this.view.fov);
    }
    if (phase === 'departing') this.departSide = 0;
    this.returning = this.phase === 'epilogue' && phase === 'playing';
    if (this.returning) {
      const p = this.drift.position;
      const { least, most, perMetre } = RETURN_SECONDS;
      this.drift.home = clamp(Math.hypot(p.x - this.chase.anchor.x, p.y - this.chase.anchor.y, p.z - this.chase.anchor.z) * perMetre, least, most);
    }
    this.phase = phase;
  }

  private blend(a: Pose, b: Pose, w: number, depart: number): void {
    const out = this.blended;
    this.turn += wrapAngle(b.bearing - a.bearing - this.turn);
    this.gaze += wrapAngle(b.heading - a.heading - this.gaze);
    // While the shot owns the frame outright, the chase can circle freely beneath it; take up any whole turns then,
    // where it cannot be seen, so letting go always swings the short way home.
    if (w > 1 - 1e-6) {
      this.turn = wrapAngle(this.turn);
      this.gaze = wrapAngle(this.gaze);
    }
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

  /** Frames the current focus: low behind the skiff with the subject towering past it, then lets go. */
  private attend(craft: Craft, anchor: Vec3, cue: Cue, solids: Solids, dt: number): number {
    const focus = cue.focus;
    if (focus !== this.cue) {
      const engaged = this.engage.value.value > 0.05;
      if (focus && !engaged) this.frameFrom(anchor);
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
      stepSpring(this.engage.value, lead.value, 12, dt);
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
  private beat(focus: Focus, anchor: Vec3): number {
    const age = focus.total - focus.left;
    const t = focus.hold ? smootherstep((age - HOLD_SECONDS) / DRIFT_SECONDS) : 1;
    const at = this.sight.at;
    between(focus.hold ?? focus.at, focus.at, t, anchor, at);
    if (this.carry.from) between(this.carry.from, at, smootherstep(age / DRIFT_SECONDS), anchor, at);
    return t;
  }

  private frameFrom(anchor: Vec3): void {
    this.orbit.value = Math.atan2(this.view.position.x - anchor.x, this.view.position.z - anchor.z);
    this.orbit.velocity = 0;
    this.lens = spring((this.view.fov * RAD) / 2);
    this.reach = spring(Math.hypot(this.view.position.x - anchor.x, this.view.position.z - anchor.z));
    this.sight.turn = 0.42;
    this.sight.side = spring(0.42);
    this.sight.hidden = 0;
  }

  private frame(craft: Craft, anchor: Vec3, focus: Focus, steady: boolean, solids: Solids, dt: number): void {
    const t = this.beat(focus, anchor);
    const at = this.sight.at;
    const { x: sx, y: sy, z: sz } = at;
    const away = Math.max(Math.hypot(sx - anchor.x, sz - anchor.z), 1);

    // Stand on the far side of the skiff from the subject, a little off the line so both read, and on whichever side
    // has a clear sight of it.
    stepSpring(this.reach, lerp(clamp(50 - away, 11, 28), 20, t), 1.2, dt);
    const reach = this.reach.value;
    const y = anchor.y + lerp(-1.1, 0.6, t);
    if (++this.sight.tick % SIGHT_EVERY === 0) this.lookAround(anchor, reach, y, at, solids, SIGHT_EVERY * dt);
    stepSpring(this.sight.side, this.sight.turn * lerp(1, 0.62, t), 1.3, dt);
    const behind = Math.atan2(anchor.x - sx, anchor.z - sz) + this.sight.side.value;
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

  /** Swings to the other side of the skiff, or further round, once stone has hidden the subject for a moment. */
  private lookAround(anchor: Vec3, reach: number, y: number, subject: Vec3, solids: Solids, dt: number): void {
    const sight = this.sight;
    sight.hidden = this.sees(sight.turn, anchor, reach, y, subject, solids) ? 0 : sight.hidden + dt;
    if (sight.hidden < 0.3) return;
    sight.hidden = 0;
    for (const turn of [-sight.turn, sight.turn * 2.4, -sight.turn * 2.4]) {
      if (!this.sees(turn, anchor, reach, y, subject, solids)) continue;
      sight.turn = turn;
      return;
    }
  }

  private sees(turn: number, anchor: Vec3, reach: number, y: number, subject: Vec3, solids: Solids): boolean {
    const bearing = Math.atan2(anchor.x - subject.x, anchor.z - subject.z) + turn;
    const eye = this.sight.eye;
    eye.x = anchor.x + Math.sin(bearing) * reach;
    eye.y = y;
    eye.z = anchor.z + Math.cos(bearing) * reach;
    // March from the eye and stop short of the subject, whose own stone would otherwise always block the view.
    const length = Math.hypot(subject.x - eye.x, subject.y - eye.y, subject.z - eye.z);
    return solids.clearFraction(eye, subject, 0.6) * length > length - 12;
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

  /** After the crossing: the camera glides to a stop past the gate, cranes up, and watches the skiff fly on. */
  private epilogue(craft: Craft, anchor: Vec3, steady: boolean, dt: number, out: View): void {
    const d = this.drift;
    const since = (d.since += dt);
    const dx = craft.x - d.position.x;
    const dy = craft.y - d.position.y;
    const dz = craft.z - d.position.z;
    const far = Math.hypot(dx, dy, dz);
    const brake = Math.exp(-0.8 * dt);
    const trail = Math.max(0, far - 140) * 0.8;
    d.velocity.x = d.velocity.x * brake + (dx / far) * trail * (1 - brake);
    d.velocity.z = d.velocity.z * brake + (dz / far) * trail * (1 - brake);
    const crane = 1.6 * smoothstep(1.5, 6, since) * (1 - smoothstep(14, 30, since));
    d.velocity.y = d.velocity.y * brake + (crane + (dy / far) * trail) * (1 - brake);
    d.position.x += d.velocity.x * dt;
    d.position.y += d.velocity.y * dt;
    d.position.z += d.velocity.z * dt;

    const toCraft = Math.atan2(dx, dz);
    stepSpring(d.lens, lerp(46, steady ? 40 : 22, smoothstep(30, 160, far)), 1.5, dt);
    const fov = d.lens.value;
    // The skiff sits a little low, the sky over it; the first seconds keep the chase's own gaze and horizon.
    const elevation = Math.atan2(dy, Math.hypot(dx, dz)) + 0.32 * (fov * RAD) / 2;
    aimView(out, d.position.x, d.position.y, d.position.z, toCraft, elevation, fov);
    const settle = smoothstep(0.3, 4, since);
    if (settle < 1) {
      toPose(this.chase.view, anchor, this.chasePose);
      toPose(out, anchor, this.shotPose);
      this.shotPose.heading = this.chasePose.heading + wrapAngle(this.shotPose.heading - this.chasePose.heading) * settle;
      this.shotPose.elevation = lerp(this.chasePose.elevation, this.shotPose.elevation, settle);
      this.shotPose.roll = lerp(this.chasePose.roll, this.shotPose.roll, settle);
      fromPose(this.shotPose, anchor, out);
    }
  }

  /**
   * Tucks in briskly when stone comes between and eases back out slowly; the stone and the sea push the rest. A shot
   * pulled in toward the craft turns its gaze onto the craft too, as the chase does, so the skiff never slips off the edge.
   */
  private settle(anchor: Vec3, solids: Solids, floor: number, weight: number, dt: number): void {
    const p = this.view.position;
    const open = solids.clearFraction(anchor, p, CAMERA_RADIUS);
    stepSpring(this.clear, open, open < this.clear.value ? 12 : 2.4, dt);
    const along = clamp(this.clear.value, 0, 1);
    p.x = lerp(anchor.x, p.x, along);
    p.y = lerp(anchor.y, p.y, along);
    p.z = lerp(anchor.z, p.z, along);
    const turn = (1 - along) * weight;
    const look = this.view.look;
    look.x = lerp(look.x, anchor.x, turn);
    look.y = lerp(look.y, anchor.y, turn);
    look.z = lerp(look.z, anchor.z, turn);
    solids.nearest(p.x, p.y, p.z, CAMERA_RADIUS, this.hit);
    const inside = CAMERA_RADIUS - this.hit.distance;
    if (inside > 0) {
      p.x += this.hit.nx * inside;
      p.y += this.hit.ny * inside;
      p.z += this.hit.nz * inside;
    }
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
