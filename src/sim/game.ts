import { relaySolids } from '../realms/relay';
import { placeWaymarks, waymarkSolids, type Waymark } from '../realms/waymarks';
import type { RealmDefinition } from '../realms/types';
import { blendView, ChaseCamera, copyView, newView, type Focus, type Look, type View } from './camera';
import { newCraft, stepCraft, type Craft, type CraftEvent, type Intent, RIDE_HEIGHT, type Surroundings } from './craft';
import { Flow, newFlow } from './flow';
import { clamp, lerp, lerpAngle, smoothstep, vec, type Vec3 } from './math';
import { tideRayFor, type RayEvent, type RaySense, type TideRay } from './ray';
import { Sea } from './sea';
import { Solids } from './solids';
import { World, type Progress, type WorldEvent } from './world';

export const STEP = 1 / 120;
/** A stalled tab resumes gently instead of replaying the gap. */
const MAX_FRAME = 0.1;
const DEPART_SECONDS = 3.6;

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
  private readonly events: GameEvent[] = [];
  private camera: ChaseCamera;
  private readonly previousCraft: Craft;
  private readonly previousView = newView();
  private readonly view = newView();
  private readonly orbit = newView();
  private readonly frame: Frame;
  private readonly surroundings: Surroundings;
  private readonly raySense: RaySense;
  private debt = 0;
  private pendingPulse = false;
  /** Overrides the camera while set. */
  pinned: View | null = null;

  constructor(
    readonly realm: RealmDefinition,
    resume?: { progress: Progress; craft: { x: number; y: number; z: number; yaw: number } },
  ) {
    this.sea = new Sea(realm.sea, realm.ground);
    const monuments = [...realm.structures.map((s) => s.solids), ...realm.relays.flatMap((r) => [r.at, ...r.conduits].map(relaySolids))];
    this.waymarks = placeWaymarks(realm, new Solids(monuments));
    this.solids = new Solids([...monuments, ...waymarkSolids(this.waymarks)]);
    this.flow = new Flow(realm.streams, realm.thermals, realm.bounds);
    this.surroundings = {
      support: (x, z) => this.sea.support(x, z, this.time),
      flow: this.air,
      stone: (x, y, z, reach, out) => this.solids.nearest(x, y, z, reach, out),
    };
    this.world = new World(realm, resume?.progress);
    const at = resume?.craft ?? { ...realm.spawn, y: 0 };
    this.craft = newCraft(at.x, Math.max(at.y, this.sea.support(at.x, at.z, 0) + RIDE_HEIGHT), at.z, at.yaw);
    this.ray = tideRayFor(realm, this.solids, this.world);
    this.raySense = { time: 0, craft: this.craft, relays: this.world.relays, gate: this.world.gate };
    this.camera = new ChaseCamera(this.craft);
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
    this.camera = new ChaseCamera(this.craft);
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
    if (e.kind === 'relay') this.attend(this.realm.relays[e.index]!.reveal, 7.5);
    if (e.kind === 'gate-open') this.attend({ ...this.realm.gate.at, y: this.realm.gate.centre }, 8);
    if (e.kind === 'gate-cross') this.enter('epilogue');
  };

  private step(controls: Controls, pulse: boolean): void {
    const c = this.craft;
    Object.assign(this.previousCraft, c);
    copyView(this.view, this.previousView);
    this.time += STEP;
    this.phaseTime += STEP;

    const free = this.phase === 'playing' || this.phase === 'departing';
    const intent = free ? controls : this.phase === 'epilogue' ? { ...IDLE, throttle: 0.7, ascend: 0.55 } : IDLE;
    if (free && (pulse || this.pendingPulse)) this.world.sendPulse(c, this.emit);
    this.pendingPulse = false;

    this.flow.sample(c, c.height, this.world.isOpen, this.air);
    stepCraft(c, intent, this.surroundings, STEP, this.emit);
    this.world.step(this.previousCraft, c, STEP, this.emit);
    this.raySense.time = this.time;
    this.raySense.gate = this.world.gate;
    this.ray?.step(this.raySense, STEP, this.emit);

    if (this.focus && (this.focus.left -= STEP) <= 0) this.focus = null;
    this.stepCamera(controls.look, STEP);
    if (this.phase === 'departing' && this.phaseTime >= DEPART_SECONDS) this.enter('playing');
  }

  private stepCamera(look: Look, dt: number): void {
    const c = this.craft;
    const here = this.camera.view.position;
    const floor = Math.max(this.sea.height(here.x, here.z, this.time), this.realm.ground(here.x, here.z));
    this.camera.step(c, look, this.focus, this.realm.vistas, this.solids, floor, dt);
    if (this.phase === 'title') {
      this.titleView(this.time, this.orbit);
      copyView(this.orbit, this.view);
    } else if (this.phase === 'departing') {
      // The orbit keeps turning while it hands over, swinging round the craft instead of through it.
      this.titleView(this.time, this.orbit);
      const t = smoothstep(0, 1, smoothstep(0, DEPART_SECONDS, this.phaseTime));
      this.swing(this.orbit, this.camera.view, t, this.view);
    } else {
      copyView(this.camera.view, this.view);
    }
  }

  private titleView(time: number, out: View): void {
    const c = this.craft;
    const yaw = c.yaw + 0.27 + 0.2 * Math.sin(time * 0.055);
    const reach = 15.5 + 1.5 * Math.sin(time * 0.041);
    out.position.x = c.x + Math.sin(yaw) * reach;
    out.position.z = c.z + Math.cos(yaw) * reach;
    out.position.y = 2.6 + 0.5 * Math.sin(time * 0.07);
    out.look.x = c.x - Math.sin(yaw) * 30;
    out.look.z = c.z - Math.cos(yaw) * 30;
    out.look.y = 13.5;
    out.fov = 58;
    out.roll = 0;
  }

  /** Blends two views in cylindrical coordinates about the craft. */
  private swing(a: View, b: View, t: number, out: View): void {
    const c = this.craft;
    const polar = (p: Vec3) => ({ yaw: Math.atan2(p.x - c.x, p.z - c.z), reach: Math.hypot(p.x - c.x, p.z - c.z) });
    const from = polar(a.position);
    const to = polar(b.position);
    blendView(a, b, t, out);
    const yaw = lerpAngle(from.yaw, to.yaw, t);
    const reach = lerp(from.reach, to.reach, t);
    out.position.x = c.x + Math.sin(yaw) * reach;
    out.position.z = c.z + Math.cos(yaw) * reach;
  }

  private attend(at: Vec3, seconds: number): void {
    this.focus = { at: vec(at.x, at.y, at.z), left: seconds, total: seconds };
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
