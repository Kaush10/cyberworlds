import { clamp, damp, lerp, lerpAngle, smoothstep, spring, stepAngleSpring, stepSpring, wrapAngle, type Spring } from './math';
import { newHit } from './solids';
import { newView } from './view';
import { speedOf, type Voyager, type World } from './voyager';

/** One way of holding the Voyager in frame: metres back and up, the lens in degrees, where the gaze rests. */
export interface Shot {
  distance: number;
  height: number;
  fov: number;
  /** Metres ahead the gaze rests, and how high above the Voyager. */
  ahead: number;
  lookUp: number;
}

/** How the camera sells size: near and low when slow, wide and steady on a run, tipping up under something enormous. */
export interface Framing {
  close: Shot;
  run: Shot;
  /** Seconds of turn the gaze looks ahead into it. */
  lead: number;
  /** Most the camera tips up by itself under a towering face, radians. */
  tipUp: number;
}

/** What the player's hand does to the view this step: radians to swing round and to tilt. */
export interface Glance {
  yaw: number;
  pitch: number;
}

const EYE = 0.6;
/** The fastest rise, m/s, that the eye trails at all. */
const TRAILS = 40;
/** Metres the last guard may move the eye from one step to the next before that is a turn about, and how fast it goes over, 1/s. */
const TURNS = 0.3;
const SLACK = 7;
/** How briskly the camera swings round after the Voyager, close and running, 1/s. */
const YAW_OMEGA = { close: 3.4, run: 2.2 };
/** How briskly it believes a turn, 1/s: a held turn is led, a flick left and right does not whip the view. */
const BELIEVES = 2.5;
/** Seconds the hand's view is kept after the hand goes still, before it eases back behind. */
const HAND_HOLDS = 2.5;
/** Most the gaze may tip up from the Voyager, as a share of half the lens. */
const TIP_KEEPS = 0.7;
/** The elevations it looks up along for a towering face, and how far. */
const TOWER_RAYS = [14, 26, 38, 50, 62, 74].map((d) => (d * Math.PI) / 180);
const TOWER_REACH = 420;
const TOWER_HEIGHT = 60;
const hit = newHit();
/** Within this far of stone the eye starts to be eased away from it. */
const SOFT = 8;

/** Beside a wall, the boom is never aimed into it: it swings at most to lie along the face, so it never has to be
 * caught there. `yaw` points the boom out behind the Voyager. */
function offTheWall(yaw: number, v: Voyager): number {
  if (v.wall.near <= 0) return yaw;
  const face = Math.atan2(v.wall.nx, v.wall.nz);
  const off = wrapAngle(yaw - face);
  const most = Math.acos(0.2);
  if (Math.abs(off) <= most) return yaw;
  return lerpAngle(yaw, face + Math.sign(off) * most, v.wall.near);
}

/** A gap mapped so it never falls below `least`, untouched above `from`, smooth in value and slope where they meet. */
function cushion(gap: number, least: number, from: number): number {
  if (gap >= from) return gap;
  return least + (from - least) * Math.exp((gap - from) / (from - least));
}

/** The chase for the Voyager. Every quantity is a critically damped spring, so nothing the eye sees ever steps. */
export class Follow {
  readonly view = newView();
  private readonly yaw: Spring;
  private readonly lead = spring(0);
  private readonly turning = spring(0);
  private readonly distance: Spring;
  private readonly fov: Spring;
  private readonly ahead: Spring;
  private readonly eye: Spring;
  private readonly gazeY: Spring;
  /** 0 close .. 1 run, from the pace the eye feels. */
  private readonly running = spring(0);
  /** What stone allows, eased twice, so a wall coming into view starts the eye with neither a step nor a kick. */
  private readonly allowed = spring(1);
  private readonly clear = spring(1);
  private readonly rise = spring(0);
  /** Radians the camera has tipped up by itself, and how high the towering face reaches. */
  private readonly tip = spring(0);
  private towering_ = 0;
  /** 0 .. 1 climbing fast: the eye drops below and looks up after it. */
  private readonly climbing = spring(0);
  /** How far the eye has dropped under a climb, 0 .. 1, after the room below is counted. */
  private below = 0;
  private readonly room = spring(0);
  /** How fast the eye goes up or down of itself with the Voyager, m/s. */
  private readonly borne = spring(0);
  /** How far stone is pushing the eye away, eased. */
  /** How the last guard moved the eye, and what is left of where it was when that turned about. */
  private readonly stopped = [0, 0, 0];
  private readonly slack = [0, 0, 0];
  private readonly nudge = { x: spring(0), y: spring(0), z: spring(0) };
  /** The hand's swing and tilt, and seconds since the hand last moved. */
  private readonly hand = { yaw: spring(0), pitch: spring(0), idle: 99 };
  private readonly at = { x: spring(0), y: spring(0), z: spring(0), vx: spring(0), vy: spring(0), vz: spring(0) };
  private pace: number;
  private steps = 0;

  constructor(v: Voyager, private framing: Framing, private cruise: number, private runSpeed: number) {
    const c = framing.close;
    this.yaw = spring(v.yaw);
    this.distance = spring(c.distance);
    this.fov = spring(c.fov);
    this.ahead = spring(c.ahead);
    this.eye = spring(v.y + c.height);
    this.gazeY = spring(v.y + c.lookUp);
    this.pace = cruise;
    this.at.x.value = v.x;
    this.at.y.value = v.y;
    this.at.z.value = v.z;
    this.place();
  }

  /** Changes the framing without a cut: every spring eases to the new one. */
  retune(framing: Framing, cruise: number, runSpeed: number): void {
    this.framing = framing;
    this.cruise = cruise;
    this.runSpeed = runSpeed;
  }

  /** Radians the camera is tipped up by itself just now. */
  get tipped(): number {
    return this.tip.value;
  }

  /** How high a face stands over the Voyager ahead, 0..1, as the camera last measured it. */
  get towering(): number {
    return this.towering_;
  }

  step(v: Voyager, w: World, glance: Glance, dt: number): void {
    const f = this.framing;
    const speed = speedOf(v);
    this.pace = damp(this.pace, speed, 1.1, dt);
    stepSpring(this.running, smoothstep(this.cruise * 1.4, this.runSpeed * 0.8, this.pace), 1.3, dt);
    const run = clamp(this.running.value, 0, 1);
    const air = smoothstep(0, 0.6, v.air);

    // The Voyager as the eye follows it: its velocity fed forward so it never lags, any kick in it eased out.
    for (const [p, q, s] of [[this.at.x, this.at.vx, 'x'], [this.at.y, this.at.vy, 'y'], [this.at.z, this.at.vz, 'z']] as const) {
      stepSpring(q, s === 'x' ? v.vx : s === 'y' ? v.vy : v.vz, 10, dt);
      p.value += q.value * dt;
      stepSpring(p, v[s], 6, dt);
    }

    // The hand: it takes the view at once, from wherever the camera's own tilt had it, and lets go slowly.
    const moved = Math.abs(glance.yaw) + Math.abs(glance.pitch) > 1e-5;
    if (moved && this.hand.idle > 0.3) {
      this.hand.pitch.value += this.tip.value;
      this.tip.value = 0;
      this.tip.velocity = 0;
    }
    this.hand.idle = moved ? 0 : this.hand.idle + dt;
    if (moved) {
      this.hand.yaw.value += glance.yaw;
      this.hand.pitch.value = clamp(this.hand.pitch.value + glance.pitch, -0.6, 0.9);
      this.hand.yaw.velocity = this.hand.pitch.velocity = 0;
    } else if (this.hand.idle > HAND_HOLDS) {
      stepSpring(this.hand.yaw, 0, 1.4, dt);
      stepSpring(this.hand.pitch, 0, 1.4, dt);
    }

    // Heading: where it points, drawn toward where it goes. A critically damped spring trails a steady turn by 2/omega
    // seconds of it, so it is aimed that far round: level with a held turn, and no swing past as the turn unwinds.
    const omega = lerp(YAW_OMEGA.close, YAW_OMEGA.run, run);
    const travel = speed > 3 ? Math.atan2(-v.vx, -v.vz) : v.yaw;
    const heading = lerpAngle(v.yaw, travel, 0.3);
    stepSpring(this.turning, v.yawRate, BELIEVES, dt);
    stepAngleSpring(this.yaw, offTheWall(heading + (this.turning.value * 2) / omega, v), omega, dt);
    stepSpring(this.lead, clamp(this.turning.value * f.lead, -0.5, 0.5), 2.5, dt);

    const shot = (k: keyof Shot) => lerp(f.close[k], f.run[k], run);
    // Give the skyline more room only where the boom is free to draw back.
    const vista = this.towering_ * (1 - v.engage.value) * (1 - run) * this.clear.value * (1 - this.below);
    stepSpring(this.distance, shot('distance') + air * 3 + 4.5 * vista, 1.4, dt);
    stepSpring(this.fov, shot('fov') + air * 4 + 4 * vista + 0.45 * v.surge, 1.2, dt);
    stepSpring(this.ahead, shot('ahead'), 1.2, dt);

    // Under a towering face it tips up by itself, gently, and drops the eye so the Voyager stays in frame.
    if (this.steps++ % 4 === 0) this.towering_ = this.measureTower(v, w);
    const tipTo = this.hand.idle > 3 ? f.tipUp * this.towering_ * (1 - run * 0.7) : 0;
    stepSpring(this.tip, tipTo, 0.9, dt);
    // Looking up, by itself or by hand, drops the eye the same way, so the hand taking over moves nothing.
    const tipped = clamp((this.tip.value + Math.max(this.hand.pitch.value, 0)) / Math.max(f.tipUp, 1e-6), 0, 1);

    const y = this.at.y.value;
    // A lift that is about to give out lets the eye come back up before the Voyager clears the rim.
    const lifting = w.lift(v.x, v.y, v.z);
    const leaving = lifting > 4 ? clamp(w.lift(v.x, v.y + v.vy * 0.8, v.z) / lifting, 0, 1) : 1;
    // Only a climb that goes up more than it goes on: borne fast up a long slope of air, it is still seen from behind.
    const steep = smoothstep(0.3, 0.65, v.vy / Math.max(Math.hypot(speed, v.vy), 1)) * (1 - smoothstep(40, 80, speed));
    stepSpring(this.climbing, smoothstep(4, 12, v.vy) * leaving * steep, 2.5, dt);
    // The eye drops below only as far as there is room under the Voyager for it.
    // The floor under it steps at every edge it crosses, so the room is eased, never taken as it is.
    stepSpring(this.room, smoothstep(4, 18, y - w.floor(v.x, v.z, v.y)), 3, dt);
    this.below = clamp(this.climbing.value, 0, 1) * clamp(this.room.value, 0, 1);
    const climb = this.below;
    // The eye trails a rise or a fall a little; what a great wind adds to a rise it goes along with, or it would be left under it.
    const felt = Math.min(v.vy, TRAILS);
    stepSpring(this.borne, air * (felt * lerp(0.8, 0.55, climb) + v.vy - felt), 6, dt);
    this.eye.value += this.borne.value * dt;
    this.gazeY.value += this.borne.value * dt;
    stepSpring(this.eye, y + shot('height') * (1 - tipped * 0.55) + air * 1.5 * (1 - climb) - climb * 14, 2.6, dt);
    stepSpring(this.gazeY, y + shot('lookUp') - air * 0.5 + climb * 3, 3, dt);

    // Stone between the Voyager and the eye, now or up to a second and a half from now, draws the eye in early and
    // slowly, and up a little; it lets go more slowly still.
    const free = Math.min(this.reachable(v, 0, w), this.reachable(v, 0.5, w), this.reachable(v, 1, w), this.reachable(v, 1.5, w));
    stepSpring(this.allowed, free, free < this.allowed.value ? 4 : 1.2, dt);
    stepSpring(this.clear, this.allowed.value, this.allowed.value < this.clear.value ? 3 : 1, dt);
    stepSpring(this.rise, (1 - this.clear.value) * 2.5, 2, dt);
    this.place(w, dt);
  }

  /** Climbing, the eye comes in under the Voyager, so a shaft never shuts it out. */
  private reachOut(): number {
    return 1 - 0.75 * this.below;
  }

  /** How high a face stands over the Voyager ahead: 0 nothing above the low sky .. 1 a wall to the zenith. */
  private measureTower(v: Voyager, w: World): number {
    let top = 0;
    // Ahead, and ahead to either side, so walls that close in beside count as well as a face in front.
    for (const side of [-0.7, 0, 0.7])
    for (const e of TOWER_RAYS) {
      const yaw = this.yaw.value + this.hand.yaw.value + side;
      const dx = -Math.sin(yaw);
      const dz = -Math.cos(yaw);
      const c = Math.cos(e);
      const s = Math.sin(e);
      let t = 2;
      while (t < TOWER_REACH) {
        w.solid(v.x + dx * c * t, v.y + 1 + s * t, v.z + dz * c * t, hit);
        if (hit.distance < 1) break;
        t += Math.max(hit.distance, 1);
      }
      // Only a face that stands far over it counts: a ceiling close above is not a mountain.
      if (t < TOWER_REACH && s * t > TOWER_HEIGHT) top = Math.max(top, e);
    }
    return smoothstep(TOWER_RAYS[0]!, TOWER_RAYS[TOWER_RAYS.length - 2]!, top);
  }

  /** Share of the wanted distance the eye can sit at, looking from the Voyager `ahead` seconds from now. */
  private reachable(v: Voyager, ahead: number, w: World): number {
    // Where the boom will point by then, too: a swing toward a wall is seen coming, not met.
    const swing = clamp(this.yaw.velocity * ahead, -1.2, 1.2);
    const yaw = this.yaw.value + swing - this.lead.value * 0.25 + this.hand.yaw.value;
    const ax = this.at.x.value + v.vx * ahead;
    const az = this.at.z.value + v.vz * ahead;
    const ay = this.at.y.value + 1.5;
    // A guess that ends inside stone is no guess at all: the Voyager will turn or slide before it gets there.
    if (ahead > 0) {
      w.solid(ax, ay, az, hit);
      if (hit.distance < EYE) return 1;
    }
    const d = this.distance.value * this.reachOut();
    const ex = Math.sin(yaw) * d;
    const ez = Math.cos(yaw) * d;
    const ey = this.eye.value - ay;
    const len = Math.hypot(ex, ey, ez);
    let t = 0.1;
    while (t < 1) {
      w.solid(ax + ex * t, ay + ey * t, az + ez * t, hit);
      if (hit.distance < EYE) return clamp(t - (EYE * 1.5) / len, 0.3, 1);
      t += Math.max(hit.distance - EYE, 0.2) / len;
    }
    return 1;
  }

  private place(w?: World, dt = 0): void {
    const yaw = this.yaw.value - this.lead.value * 0.25 + this.hand.yaw.value;
    const d = this.distance.value * this.reachOut() * this.clear.value;
    const p = this.view.position;
    const bx = this.at.x.value;
    const bz = this.at.z.value;
    const anchor = this.at.y.value + 1.2;
    p.x = bx + Math.sin(yaw) * d;
    p.z = bz + Math.cos(yaw) * d;
    // Climbing, the drop below is open air: stone behind may draw the eye in, never up into the parts.
    const squeeze = lerp(0.45 + 0.55 * this.clear.value, 1, this.below);
    p.y = anchor + (this.eye.value - anchor) * squeeze + this.rise.value - (this.hand.pitch.value + this.tip.value) * d * 0.35;
    if (w) {
      // Water is the one surface that is not stone: roofs and ledges are eased off by the guard below, which is smooth
      // across their edges where the height of the floor under the eye is not.
      const level = w.waterline ?? 0;
      p.y = level + cushion(p.y - level, 0.8, 2.4);
      // Last guard: the eye never sits inside stone, whatever the springs are doing. It is eased away along the face
      // rather than stopped at it, so a boom swung into a wall slides along it without a jolt.
      // The push is itself eased: where two faces meet at an edge the nearest one changes at once, and so would its
      // direction.
      w.solid(p.x, p.y, p.z, hit);
      const push = hit.distance < SOFT ? cushion(hit.distance, EYE, SOFT) - hit.distance : 0;
      stepSpring(this.nudge.x, hit.nx * push, 12, dt);
      stepSpring(this.nudge.y, hit.ny * push, 12, dt);
      stepSpring(this.nudge.z, hit.nz * push, 12, dt);
      p.x += this.nudge.x.value;
      p.y += this.nudge.y.value;
      p.z += this.nudge.z.value;
      // Only if the eased push is outrun does the eye meet a hard stop, and never inside the stone.
      w.solid(p.x, p.y, p.z, hit);
      const stop = Math.max(EYE - hit.distance, 0);
      const { stopped, slack } = this;
      const to = [hit.nx * stop, hit.ny * stop, hit.nz * stop] as const;
      // Through a thin blade, or over an edge, the way out turns about at once: the eye goes over to it, and does not jump.
      const turns = Math.hypot(to[0] - stopped[0]!, to[1] - stopped[1]!, to[2] - stopped[2]!) > TURNS;
      const eases = Math.exp(-SLACK * dt);
      for (let k = 0; k < 3; k++) {
        slack[k] = (slack[k]! + (turns ? stopped[k]! - to[k]! : 0)) * eases;
        stopped[k] = to[k]!;
      }
      p.x += to[0] + slack[0]!;
      p.y += to[1] + slack[1]!;
      p.z += to[2] + slack[2]!;
    }
    const gaze = this.yaw.value + this.lead.value + this.hand.yaw.value;
    const ahead = this.ahead.value * (1 - 0.85 * this.below);
    const lx = bx - Math.sin(gaze) * ahead;
    const lz = bz - Math.cos(gaze) * ahead;
    // Tilt, the camera's own and the hand's, turns the gaze about the eye.
    const flat = Math.hypot(lx - p.x, lz - p.z);
    const base = Math.atan2(this.gazeY.value - p.y, flat);
    // Tipped up by itself, or drawn in close over it by a wall, it still keeps the Voyager in the frame.
    const down = Math.atan2(this.at.y.value - p.y, Math.hypot(bx - p.x, bz - p.z)) - base;
    const tip = Math.min(this.tip.value, down + (TIP_KEEPS * this.fov.value * Math.PI) / 360);
    const pitch = clamp(base + tip + this.hand.pitch.value, -1.2, 1.3);
    this.view.look.x = lx;
    this.view.look.z = lz;
    this.view.look.y = p.y + Math.tan(pitch) * flat;
    this.view.fov = this.fov.value;
    this.view.roll = 0;
  }
}
