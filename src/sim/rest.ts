import type { Vista } from '../realms/types';
import type { Cue } from './camera';
import type { Craft } from './craft';
import { clamp, lerp, smoothstep, spring, stepSpring, vec, wrapAngle, type Vec3 } from './math';
import { CAMERA_RADIUS, clearSide, NEAREST_SIDE, stillSees, SUBJECT_RADIUS } from './sightline';
import { newHit, type Hit, type Solids } from './solids';
import { aimView, ASPECT, newPose, newView, RAD, toPose, type Pose } from './view';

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
  /** How far the gaze rises for each radian the player looks up, as it does in the chase. */
  raise: 0.7,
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
export class Rest {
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
    // Looking down lifts the eye over the skiff. Looking up only raises the gaze, for the eye is already at the water.
    const pitch = cue.look.pitch - this.look.pitch;
    const over = Math.max(pitch, 0);
    const reach = this.reach.value * Math.cos(over);
    const x = anchor.x + Math.sin(orbit + yaw) * reach;
    const y = anchor.y + REST.rise + Math.sin(over) * this.reach.value;
    const z = anchor.z + Math.cos(orbit + yaw) * reach;
    // The hull rides about 0.9 m below the point the rig orbits.
    const skiff = Math.atan2(anchor.y - 0.9 - y, Math.hypot(craft.x - x, craft.z - z));
    const crown = Math.atan2(s.top - y, Math.hypot(s.at.x - x, s.at.z - z));
    const { least, most, steady } = REST_LENS;
    const half = clamp((crown - skiff) / (REST_EDGE.top + REST_EDGE.skiff), (least * RAD) / 2, ((cue.steady ? steady : most) * RAD) / 2);
    const elevation = clamp(crown - REST_EDGE.top * half, skiff + REST_EDGE.skiff * half, skiff + REST_EDGE.floor * half) + REST.raise * (over - pitch);
    const toSkiff = Math.atan2(craft.x - x, craft.z - z);
    const ax = Math.cos(s.facing) * s.spread;
    const az = -Math.sin(s.facing) * s.spread;
    const toSight = Math.atan2(s.at.x - x, s.at.z - z);
    const middle = wrapAngle(toSight - toSkiff) + (wrapAngle(Math.atan2(s.at.x + ax - x, s.at.z + az - z) - toSight) + wrapAngle(Math.atan2(s.at.x - ax - x, s.at.z - az - z) - toSight)) / 2;
    // The gaze leans toward the sight, and lets go of it as the player looks round to where it lies behind the eye.
    const keep = Math.atan(Math.tan(half) * ASPECT * 0.55);
    const lean = clamp(middle, -keep, keep) * (1 - smoothstep(1.2, 2.4, Math.abs(middle)));
    aimView(this.view, x, y, z, toSkiff + lean, elevation, (2 * half) / RAD);
  }
}
