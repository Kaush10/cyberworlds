import { CONDUIT_OPENS, relayMoving, relaySolids } from '../realms/relay';
import { placeWaymarks, waymarkSolids, type Waymark } from '../realms/waymarks';
import type { RealmDefinition } from '../realms/types';
import { blendView, copyView, DEPART_SECONDS, Director, newView, type EndingLine, type Focus, type Look, type View } from './camera';
import { newCraft, stepCraft, type Craft, type CraftEvent, type Intent, RIDE_HEIGHT, type Surroundings } from './craft';
import { Flow, newFlow } from './flow';
import { clamp, lerp, lerpAngle, smoothstep, vec, wrapAngle, type Vec3 } from './math';
import { tideRayFor, type RayEvent, type RaySense, type TideRay } from './ray';
import { Sea } from './sea';
import { poseMoving, Solids, type Moving, type Solid } from './solids';
import { World, type Progress, type WorldEvent } from './world';

export const STEP = 1 / 120;
/** A stalled tab resumes gently instead of replaying the gap. */
const MAX_FRAME = 0.1;
/** How slowly the world runs at the instant of crossing, against the clock. */
const CROSSING_PACE = 0.4;
/** How far down its course home the skiff aims, in metres: longer draws wider, calmer curves. */
const COURSE_AHEAD = 70;
/** Seconds before a reveal ends that its echo begins, as the camera starts for home. */
const ECHO_LEAD = 2;
/** The most rudder the game uses when it flies the skiff, so every turn it makes is a wide one. */
const COURSE_RUDDER = 0.42;

export type Phase = 'title' | 'departing' | 'playing' | 'epilogue';
export type GameEvent = CraftEvent | WorldEvent | RayEvent;

export interface Controls extends Intent {
  /** True on the frame the pulse was asked for. */
  pulse: boolean;
  look: Look;
}

/** Interpolated state for one rendered frame. */
export interface Frame {
  craft: Craft;
  view: View;
  time: number;
}

export const controlsAtRest = (): Controls => ({ steer: 0, throttle: 0, ascend: 0, dive: 0, pulse: false, look: { yaw: 0, pitch: 0 } });

const IDLE: Intent = { steer: 0, throttle: 0, ascend: 0, dive: 0 };

const blendCraft = (a: Craft, b: Craft, t: number, out: Craft): Craft => {
  for (const key of Object.keys(b) as (keyof Craft)[]) out[key] = lerp(a[key], b[key], t);
  out.yaw = lerpAngle(a.yaw, b.yaw, t);
  return out;
};

/** A polyline flown the way a steady hand flies it: always aiming a fixed distance on from the nearest point. */
class Course {
  private readonly line: Vec3[] = [];
  private readonly lengths: number[] = [];
  private leg = 0;
  private along = 0;

  /** Starts the line where the skiff is now. */
  restart(from: Vec3, line: readonly Vec3[]): void {
    this.line.length = 0;
    this.lengths.length = 0;
    this.leg = 0;
    this.along = 0;
    let total = 0;
    for (const p of [from, ...line]) {
      const last = this.line[this.line.length - 1];
      if (last) total += Math.hypot(p.x - last.x, p.y - last.y, p.z - last.z);
      this.line.push(vec(p.x, p.y, p.z));
      this.lengths.push(total);
    }
  }

  /** Moves on to the point nearest `p`, never back, puts the point `ahead` further on in `out`, and returns what is left. */
  track(p: Vec3, ahead: number, out: Vec3): number {
    const { line, lengths } = this;
    const last = line.length - 1;
    while (this.leg < last) {
      const a = line[this.leg]!;
      const b = line[this.leg + 1]!;
      const ex = b.x - a.x;
      const ez = b.z - a.z;
      const t = ((p.x - a.x) * ex + (p.z - a.z) * ez) / (ex * ex + ez * ez);
      // The last leg runs on past its end, so the aim stays ahead of a skiff that coasts beyond it.
      const on = this.leg === last - 1 ? Math.max(t, 0) : clamp(t, 0, 1);
      this.along = Math.max(this.along, lerp(lengths[this.leg]!, lengths[this.leg + 1]!, on));
      if (t < 1 || this.leg === last - 1) break;
      this.leg++;
    }
    const total = lengths[last]!;
    const at = this.along + ahead;
    let i = 0;
    while (i < last - 1 && lengths[i + 1]! < at) i++;
    const a = line[i]!;
    const b = line[Math.min(i + 1, last)]!;
    const span = Math.max(lengths[i + 1]! - lengths[i]!, 1e-6);
    // Past the end the aim runs on along the last leg, so the skiff arrives straight instead of circling its mooring.
    const t = (at - lengths[i]!) / span;
    out.x = lerp(a.x, b.x, t);
    out.y = lerp(a.y, b.y, Math.min(t, 1));
    out.z = lerp(a.z, b.z, t);
    return total - this.along;
  }
}

/** The whole deterministic game: craft, camera and realm on one fixed clock. No rendering, audio or DOM. */
export class Game {
  readonly sea: Sea;
  readonly solids: Solids;
  readonly waymarks: readonly Waymark[];
  readonly flow: Flow;
  readonly world: World;
  readonly craft: Craft;
  /** The realm's great creature, if it has one. */
  readonly ray: TideRay | null;
  readonly air = newFlow();
  phase: Phase = 'title';
  time = 0;
  focus: Focus | null = null;
  /** Seconds since the current phase began. */
  phaseTime = 0;
  /** The player prefers reduced motion. */
  steady = false;
  private readonly events: GameEvent[] = [];
  /** Echoes uncovered while the realm was still showing what woke: words wait until there is nothing left to look at. */
  private readonly unspoken: GameEvent[] = [];
  private readonly camera: Director;
  private steer = 0;
  private hands = false;
  private readonly helm: Intent = { ...IDLE };
  private readonly course = new Course();
  private readonly aim = vec();
  /** The realm's line the ending is composed along, and the outside of the skiff's first wheel. */
  private readonly ending: EndingLine = { gate: vec(), home: vec(), outside: 1 };
  private readonly previousCraft: Craft;
  private readonly previousView = newView();
  private readonly view = newView();
  private readonly frame: Frame;
  private readonly surroundings: Surroundings;
  private readonly raySense: RaySense;
  /** Structures whose stone rides their clip, with the clip progress their solids were last posed at. */
  private readonly movers: { index: number; moving: Moving; solids: Solid[]; progress: () => number; spun: () => number; posed: number; turned: number }[] = [];
  private debt = 0;
  private pendingPulse = false;
  /** Overrides the camera while set. */
  pinned: View | null = null;

  constructor(
    readonly realm: RealmDefinition,
    resume?: { progress: Progress; craft: { x: number; y: number; z: number; yaw: number } },
  ) {
    this.sea = new Sea(realm.sea, realm.ground);
    this.world = new World(realm, resume?.progress);
    const ease = (wake: number) => smoothstep(0, 1, wake);
    const still = () => 0;
    // A tuning stone opens over the seconds the renderer plays its clip in, once lit; it is read once a step.
    const opening = (lit: () => boolean) => {
      let open = lit() ? 1 : 0;
      return () => ease((open = lit() ? Math.min(1, open + STEP / CONDUIT_OPENS) : 0));
    };
    const bodies = [
      ...realm.structures.map((s, i) => ({ solids: s.solids, moving: s.moving, progress: () => ease(this.world.wakes[i]!), spun: () => this.world.spun[i]! })),
      ...realm.relays.flatMap((r, i) => [
        { solids: relaySolids(r.at), moving: relayMoving(r.at), progress: () => ease(this.world.relays[i]!.bloom), spun: () => this.world.relays[i]!.spun },
        ...r.conduits.map((at, k) => ({ solids: relaySolids(at), moving: relayMoving(at), progress: opening(() => this.world.relays[i]!.conduits[k] === true), spun: still })),
      ]),
    ];
    const monuments = bodies.map(({ solids, moving, progress, spun }, index) => {
      if (!moving) return solids;
      const posed = poseMoving(moving, progress(), spun());
      this.movers.push({ index, moving, solids: posed, progress, spun, posed: progress(), turned: spun() });
      return [...solids, ...posed];
    });
    this.waymarks = placeWaymarks(realm, new Solids(monuments));
    this.solids = new Solids([...monuments, ...waymarkSolids(this.waymarks), realm.cliffs]);
    this.flow = new Flow(realm.streams, realm.thermals, realm.bounds);
    this.surroundings = {
      support: (x, z) => this.sea.support(x, z, this.time),
      land: realm.ground,
      flow: this.air,
      stone: (x, y, z, reach, out) => this.solids.nearest(x, y, z, reach, out),
    };
    this.world = new World(realm, resume?.progress);
    // A save can be edited by hand, and nothing sails outside the realm.
    const kept = resume?.craft;
    const at = kept && Math.hypot(kept.x, kept.y, kept.z) < realm.bounds.hard ? kept : { ...realm.spawn, y: 0 };
    this.craft = newCraft(at.x, Math.max(at.y, this.sea.support(at.x, at.z, 0) + RIDE_HEIGHT), at.z, at.yaw);
    this.ray = tideRayFor(realm, this.solids, this.world);
    this.raySense = { time: 0, craft: this.craft, relays: this.world.relays, gate: this.world.gate };
    this.camera = new Director(this.craft, this.phase);
    this.previousCraft = { ...this.craft };
    this.frame = { craft: { ...this.craft }, view: newView(), time: 0 };
    this.stepCamera({ yaw: 0, pitch: 0 }, STEP);
    copyView(this.view, this.previousView);
  }

  begin(): void {
    if (this.phase === 'title') this.enter('departing');
  }

  /** Settles the camera and interpolation after the craft has been moved by hand. */
  recentre(): void {
    this.camera.recentre(this.craft);
    for (let i = 0; i < 360; i++) this.stepCamera({ yaw: 0, pitch: 0 }, STEP);
    Object.assign(this.previousCraft, this.craft);
    copyView(this.view, this.previousView);
  }

  /** Leaves the epilogue and hands the craft back. */
  sailOn(): void {
    if (this.phase === 'epilogue') this.enter('playing');
  }

  /** Advances by real time in fixed steps and returns the events that happened. */
  advance(elapsed: number, controls: Controls): readonly GameEvent[] {
    this.events.length = 0;
    this.debt += Math.min(elapsed, MAX_FRAME) * this.pace();
    let pulse = controls.pulse;
    while (this.debt >= STEP) {
      this.debt -= STEP;
      this.step(controls, pulse);
      pulse = false;
    }
    if (pulse) this.pendingPulse = true;
    return this.events;
  }

  /** State between the last two steps, so motion is smooth at any refresh rate. */
  sample(): Frame {
    const t = this.debt / STEP;
    blendCraft(this.previousCraft, this.craft, t, this.frame.craft);
    if (this.pinned) copyView(this.pinned, this.frame.view);
    else blendView(this.previousView, this.view, t, this.frame.view);
    this.frame.time = this.time - (1 - t) * STEP;
    return this.frame;
  }

  private readonly emit = (e: GameEvent): void => {
    if (e.kind === 'echo') {
      this.unspoken.push(e);
      return;
    }
    this.events.push(e);
    if (e.kind === 'relay') {
      const relay = this.realm.relays[e.index]!;
      const core = this.world.corePosition(e.index);
      this.attend(relay.reveal, relay.revealSeconds, { ...core, y: core.y + 6 * relay.at.scale });
    }
    if (e.kind === 'gate-open') {
      const { at, centre } = this.realm.gate;
      this.attend({ x: at.x, y: at.y + centre * at.scale, z: at.z }, 11);
    }
    if (e.kind === 'gate-cross') {
      const line = this.realm.gate.homeward;
      this.course.restart(this.craft, line);
      this.sideOn(line);
      this.enter('epilogue');
    }
  };

  private step(controls: Controls, pulse: boolean): void {
    const c = this.craft;
    Object.assign(this.previousCraft, c);
    copyView(this.view, this.previousView);
    this.time += STEP;
    this.phaseTime += STEP;

    const free = this.phase === 'playing' || this.phase === 'departing';
    this.steer = free ? controls.steer : 0;
    this.hands = free && (controls.steer !== 0 || controls.throttle !== 0 || controls.ascend !== 0 || controls.dive !== 0);
    const intent = free ? controls : this.phase === 'epilogue' ? this.homeward() : IDLE;
    if (free && (pulse || this.pendingPulse)) this.world.sendPulse(c, this.emit);
    this.pendingPulse = false;

    this.flow.sample(c, c.height, this.world.isOpen, this.air);
    stepCraft(c, intent, this.surroundings, STEP, this.emit);
    this.world.step(this.previousCraft, c, STEP, this.emit);
    this.poseMovers();
    this.raySense.time = this.time;
    this.raySense.gate = this.world.gate;
    this.ray?.step(this.raySense, STEP, this.emit);
    if (this.focus) this.focus.passing = this.ray?.leaping ? this.ray : null;

    if (this.focus && (this.focus.left -= STEP) <= 0) this.focus = null;
    if (this.unspoken.length > 0 && (this.focus?.left ?? 0) < ECHO_LEAD) this.events.push(this.unspoken.shift()!);
    this.stepCamera(controls.look, STEP);
    if (this.phase === 'departing' && this.phaseTime >= DEPART_SECONDS) this.enter('playing');
  }

  /** Moves the stone of every structure whose clip has moved since it was last posed. */
  private poseMovers(): void {
    for (const m of this.movers) {
      const progress = m.progress();
      const spun = m.spun();
      if (progress === m.posed && spun === m.turned) continue;
      m.posed = progress;
      m.turned = spun;
      poseMoving(m.moving, progress, spun, m.solids);
      this.solids.moved(m.index);
    }
  }

  /**
   * After the crossing the pilot is a passenger: the skiff climbs out beyond the gate in one wide wheel and flies itself
   * home along the gate's homeward line, at an easy height and pace, to settle on the water where it ends.
   */
  private homeward(): Intent {
    const c = this.craft;
    const helm = this.helm;
    const left = this.course.track(c, COURSE_AHEAD, this.aim);
    const off = wrapAngle(Math.atan2(c.x - this.aim.x, c.z - this.aim.z) - c.yaw);
    helm.steer = clamp(-off * 1.6 + c.yawRate * 0.5, -COURSE_RUDDER, COURSE_RUDDER);
    const rise = this.aim.y - c.y;
    helm.ascend = clamp(rise / 10, 0, 1);
    helm.dive = clamp(-rise / 45, 0, 0.3);
    // An easy cruise, a long slowing glide in, then a gentle run over the water easing off to rest where the course ends.
    helm.throttle = lerp(lerp(-0.8, 0.2, smoothstep(300, 750, left)), 0.32 * smoothstep(10, 170, left), c.skim);
    return helm;
  }

  /** The line from the gate to the mooring at the end of the homeward course, and the outside of the skiff's first wheel. */
  private sideOn(line: readonly Vec3[]): void {
    const c = this.craft;
    const { at } = this.realm.gate;
    const [a, b] = [line[0]!, line[Math.min(2, line.length - 1)]!];
    Object.assign(this.ending.gate, at);
    Object.assign(this.ending.home, line[line.length - 1]);
    this.ending.outside = (a.x - c.x) * (b.z - a.z) - (a.z - c.z) * (b.x - a.x) > 0 ? 1 : -1;
  }

  /** How fast the world runs against the clock: a breath of slow motion either side of the instant of crossing. */
  pace(): number {
    const since = this.phase === 'epilogue' ? this.phaseTime : -this.untilCrossing();
    return 1 - (1 - CROSSING_PACE) * smoothstep(-0.35, -0.05, since) * (1 - smoothstep(0.15, 0.65, since));
  }

  /** Seconds until the skiff passes through the open gate on its present course, or Infinity. */
  private untilCrossing(): number {
    const { at, centre, radius } = this.realm.gate;
    const c = this.craft;
    if (this.phase !== 'playing' || this.world.gate !== 'open') return Infinity;
    const nx = Math.sin(at.yaw);
    const nz = Math.cos(at.yaw);
    const side = (c.x - at.x) * nx + (c.z - at.z) * nz;
    const closing = -Math.sign(side) * (c.vx * nx + c.vz * nz);
    const across = (c.x - at.x) * nz - (c.z - at.z) * nx;
    if (closing <= 1 || Math.hypot(across, c.y - at.y - centre * at.scale) > radius * at.scale) return Infinity;
    return Math.abs(side) / closing;
  }

  private stepCamera(look: Look, dt: number): void {
    const here = this.camera.view.position;
    const floor = Math.max(this.sea.height(here.x, here.z, this.time), this.realm.ground(here.x, here.z));
    const cue = { phase: this.phase, since: this.phaseTime, time: this.time, focus: this.focus, look, steer: this.steer, helm: this.hands, steady: this.steady, ending: this.ending };
    this.camera.step(this.craft, cue, this.realm.vistas, this.air, this.solids, floor, dt);
    copyView(this.camera.view, this.view);
  }

  private attend(at: Vec3, seconds: number, hold?: Vec3): void {
    this.focus = { at: vec(at.x, at.y, at.z), left: seconds, total: seconds, ...(hold && { hold }) };
  }

  private enter(phase: Phase): void {
    this.phase = phase;
    this.phaseTime = 0;
  }

  /** 0..1 closeness to the nearest relay still asleep. */
  relayNearness(): number {
    let best = 0;
    this.world.relays.forEach((r, i) => {
      if (r.phase !== 'dormant') return;
      const p = this.world.corePosition(i);
      best = Math.max(best, 1 - clamp((Math.hypot(p.x - this.craft.x, p.y - this.craft.y, p.z - this.craft.z) - 20) / 120, 0, 1));
    });
    return best;
  }
}
