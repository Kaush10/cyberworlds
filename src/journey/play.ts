import { WORLDS } from './worlds';
import { Color, PerspectiveCamera } from 'three';
import { Beacon } from '../render/beacon';
import { company } from '../render/company';
import { waylights } from '../render/constellation';
import { drift } from '../render/drift';
import { thermals } from '../render/thermals';
import { newShell, stepShell } from '../sim/shell';
import { newHit } from '../sim/solids';
import { FRAMING } from '../sim/tunings';
import { bodyWorld } from '../sim/world/body';
import { type Eye, WorldEye } from '../sim/world/eye';
import { clamp, dist } from '../sim/world/space';
import { step, STEP } from '../sim/world/step';
import type { WorldState } from '../sim/world/types';
import { type Hands, NO_HANDS } from '../sim/world/voyager';
import { Life } from '../voyager/life';
import { fromShell } from '../voyager/pose';
import { trail } from '../voyager/trail';
import { Feels, towardIt } from './feels';
import type { Realm } from './realm';

/** Whoever moves the Voyager: the player, or a scripted one that shows the way. */
export type Player = (state: WorldState, dt: number) => Hands;

/** Seconds of standing still in which the eye comes to rest behind the Voyager. */
const RESTS = 8;
/** Whoever asked for less motion keeps a level frame and an even lens. */
const HELD = matchMedia('(prefers-reduced-motion: reduce)').matches ? { ...FRAMING, falls: 0, banks: 0 } : FRAMING;

/** Metres from the lens to where the picture begins with the eye a metre from a wall, as near as it comes to one, and in the open. */
const NEAR = 0.6;
const NEAR_OPEN = 1.5;
/** Metres from the Voyager's middle that hold all of it. */
const VOYAGER = 3;
const hit = newHit();

/** One world being played: the rules' clock, the eye that follows, and the shell that feels. */
export class Play {
  readonly camera = new PerspectiveCamera(58, 1, NEAR, 120000);
  /** How far the player has turned the eye since the last step; taken as it is read. */
  readonly glance = { yaw: 0, pitch: 0 };
  /** Told after every step of the rules, with what has just happened in them. */
  stepped: ((state: WorldState) => void) | undefined;
  private readonly body;
  private readonly air;
  private readonly trail;
  private readonly warm;
  private readonly company;
  private readonly lights;
  private readonly shell = newShell();
  private readonly life = new Life();
  private readonly feels;
  private eye!: WorldEye;
  private view!: Eye;
  private moved;
  private readonly beacon;

  constructor(readonly realm: Realm, world: number) {
    this.beacon = new Beacon(realm.pipeline.mirror, WORLDS[world]!.hues[0]);
    this.air = drift(realm.pipeline, realm.world.plan);
    this.trail = trail(realm.pipeline, new Color(WORLDS[world]!.hues[0]));
    this.warm = thermals(realm.pipeline, realm.world.plan);
    this.company = company(realm.pipeline, realm.world.plan, WORLDS.map((w) => w.hues[0]));
    const { lights } = WORLDS[world]!;
    this.lights = lights === undefined ? undefined : waylights(realm.pipeline, world, lights);
    this.body = bodyWorld(realm.world.body);
    this.feels = new Feels(realm.world, realm.feels && (() => realm.feels!()));
    this.moved = realm.moved;
    this.settle();
  }

  /** Sets the eye down where it would have come to rest: at the first frame, and when the rules move the world under everyone. */
  private settle(): void {
    const { state } = this.realm;
    this.eye = new WorldEye(state, HELD);
    for (let t = 0; t < RESTS; t += 1 / 30) this.eye.step(state, this.body, { yaw: 0, pitch: 0 }, 1 / 30);
    this.view = this.realm.stepped?.(this.eye.view, NO_HANDS, this.glance, 0) ?? this.eye.view;
  }

  /** Moves the world on by `seconds`. */
  advance(seconds: number, player: Player): void {
    const { realm, glance } = this;
    const { world, state } = realm;
    // As many equal steps as reach the very moment that is drawn: on a screen of any rate no frame shows a stale one.
    const steps = Math.ceil(seconds / STEP - 1e-6);
    const dt = seconds / steps;
    for (let i = 0; i < steps; i++) {
      const hands = player(state, dt);
      step(world, state, hands, dt);
      if (realm.moved !== this.moved) {
        this.moved = realm.moved;
        this.settle();
      }
      this.eye.step(state, this.body, glance, dt);
      this.view = realm.stepped?.(this.eye.view, hands, glance, dt) ?? this.eye.view;
      glance.yaw = glance.pitch = 0;
      stepShell(this.shell, state.voyager.body, hands.steer, state.goal ? [state.goal.at] : realm.sights, 0, dt);
      this.feels.step(state, hands, this.shell.pose.mood, dt);
      this.air(state);
      this.trail(state);
      this.warm(state);
      this.company(state, realm.joined?.() ?? (state.story.act === 'after' ? Infinity : 0), dt);
      this.stepped?.(state);
    }
  }

  /** The rules wait; the water, the birds and the light go on by `seconds`. */
  linger(seconds: number): void {
    this.view = this.realm.linger?.(seconds) ?? this.view;
  }

  /** Draws the world as it stands; `dt` is the time since it was last drawn. */
  draw(dt: number, frame?: (eye: Eye) => Eye): void {
    const { realm, camera, feels, view } = this;
    const pose = this.life.step(fromShell(this.shell.pose), feels.moment, dt, feels.about && towardIt(realm.state, feels.about));
    this.beacon.update(realm.world.plan, realm.state, view.position, dt);
    // A photograph is of the place, not of the way through it.
    this.beacon.group.visible = !frame;
    this.lights?.(realm.state);
    const eye = frame ? frame(view) : view;
    // Depth that cannot be kept reversed is coarse far off, and finer the farther from the lens it begins.
    if (!realm.pipeline.renderer.capabilities.reversedDepthBuffer) {
      const { x, y, z } = eye.position;
      camera.near = clamp(NEAR * Math.min(this.body.solid(x, y, z, hit).distance, dist(eye.position, realm.state.voyager.at) - VOYAGER), NEAR, NEAR_OPEN);
    }
    realm.draw({ camera, eye, pose, dt });
  }
}
