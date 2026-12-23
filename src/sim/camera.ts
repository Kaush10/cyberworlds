import type { Vista } from '../realms/types';
import { ChaseCamera } from './chase';
import type { Craft } from './craft';
import { Ending, type EndingLine } from './ending';
import type { FlowSample } from './flow';
import type { Phase } from './game';
import { clamp, lerp, lerpAngle, smoothstep, spring, stepAngleSpring, stepSpring, vec, wrapAngle, type Spring, type Vec3 } from './math';
import { Rest } from './rest';
import { CAMERA_RADIUS, clearSide, glideFrom, NEAREST_SIDE, REVEAL_REACH, REVEAL_RISE, stillSees } from './sightline';
import { newHit, type Hit, type Solids } from './solids';
import { aimView, fromPose, mixPose, newPose, newView, RAD, smootherstep, toPose, type Pose, type View } from './view';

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

/** Interpolates two points by bearing, ground distance and height about a centre, so the path turns round it. */
function between(a: Vec3, b: Vec3, t: number, c: Vec3, out: Vec3): Vec3 {
  const bearing = lerpAngle(Math.atan2(a.x - c.x, a.z - c.z), Math.atan2(b.x - c.x, b.z - c.z), t);
  const reach = lerp(Math.hypot(a.x - c.x, a.z - c.z), Math.hypot(b.x - c.x, b.z - c.z), t);
  out.y = lerp(a.y, b.y, t);
  out.x = c.x + Math.sin(bearing) * reach;
  out.z = c.z + Math.cos(bearing) * reach;
  return out;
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
