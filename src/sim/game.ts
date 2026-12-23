import { CONDUIT_OPENS, relayMoving, relaySolids } from '../realms/relay';
import { placeWaymarks, waymarkSolids, type Waymark } from '../realms/waymarks';
import type { RealmDefinition } from '../realms/types';
import { blendView, copyView, DEPART_SECONDS, Director, newView, type Focus, type Look, type View } from './camera';
import { newCraft, stepCraft, type Craft, type CraftEvent, type Intent, RIDE_HEIGHT, type Surroundings } from './craft';
import { Flow, newFlow } from './flow';
import { clamp, lerp, lerpAngle, smoothstep, vec, wrapAngle, type Vec3 } from './math';
import { Sea } from './sea';
import { poseMoving, Solids, type Moving, type Solid } from './solids';
import { World, type Progress, type WorldEvent } from './world';

export const STEP = 1 / 120;
/** A stalled tab resumes gently instead of replaying the gap. */
const MAX_FRAME = 0.1;

export type Phase = 'title' | 'departing' | 'playing' | 'epilogue';
export type GameEvent = CraftEvent | WorldEvent;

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

/** The whole deterministic game: craft, camera and realm on one fixed clock. No rendering, audio or DOM. */
export class Game {
  readonly sea: Sea;
  readonly solids: Solids;
  readonly waymarks: readonly Waymark[];
  readonly flow: Flow;
  readonly world: World;
  readonly craft: Craft;
  readonly air = newFlow();
  phase: Phase = 'title';
  time = 0;
  focus: Focus | null = null;
  /** Seconds since the current phase began. */
  phaseTime = 0;
  /** The player prefers reduced motion. */
  steady = false;
  private readonly events: GameEvent[] = [];
  private readonly camera: Director;
  private steer = 0;
  private readonly homing: Intent = { ...IDLE, throttle: 0.7, ascend: 0.55 };
  private readonly previousCraft: Craft;
  private readonly previousView = newView();
  private readonly view = newView();
  private readonly frame: Frame;
  private readonly surroundings: Surroundings;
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
      flow: this.air,
      stone: (x, y, z, reach, out) => this.solids.nearest(x, y, z, reach, out),
    };
    const at = resume?.craft ?? { ...realm.spawn, y: 0 };
    this.craft = newCraft(at.x, Math.max(at.y, this.sea.support(at.x, at.z, 0) + RIDE_HEIGHT), at.z, at.yaw);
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
    this.debt += Math.min(elapsed, MAX_FRAME);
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
    if (e.kind === 'gate-cross') this.enter('epilogue');
  };

  private step(controls: Controls, pulse: boolean): void {
    const c = this.craft;
    Object.assign(this.previousCraft, c);
    copyView(this.view, this.previousView);
    this.time += STEP;
    this.phaseTime += STEP;

    const free = this.phase === 'playing' || this.phase === 'departing';
    this.steer = free ? controls.steer : 0;
    const intent = free ? controls : this.phase === 'epilogue' ? this.sunward() : IDLE;
    if (free && (pulse || this.pendingPulse)) this.world.sendPulse(c, this.emit);
    this.pendingPulse = false;

    this.flow.sample(c, c.height, this.world.isOpen, this.air);
    stepCraft(c, intent, this.surroundings, STEP, this.emit);
    this.world.step(this.previousCraft, c, STEP, this.emit);
    this.poseMovers();

    if (this.focus && (this.focus.left -= STEP) <= 0) this.focus = null;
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
   * After the crossing the skiff flies on by itself, climbing and banking gently into the low sun, then wheels slowly
   * round, before the edge of the realm can turn it, to look back over the world it woke.
   */
  private sunward(): Intent {
    const sun = this.realm.sun;
    const off = wrapAngle(Math.atan2(-sun.x, -sun.z) - this.craft.yaw);
    this.homing.steer = lerp(clamp(-off * 1.2, -0.35, 0.35), -0.22, smoothstep(10, 14, this.phaseTime));
    return this.homing;
  }

  private stepCamera(look: Look, dt: number): void {
    const here = this.camera.view.position;
    const floor = Math.max(this.sea.height(here.x, here.z, this.time), this.realm.ground(here.x, here.z));
    const cue = { phase: this.phase, since: this.phaseTime, time: this.time, focus: this.focus, look, steer: this.steer, steady: this.steady };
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
