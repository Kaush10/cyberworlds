import { landmarks } from '../render/resonance';
import { Resonance } from '../sim/world/resonance';
import type { WorldSave } from '../sim/world/save';
import { WORLDS } from './worlds';
import { PerspectiveCamera } from 'three';
import { drift } from '../render/drift';
import { newShell, stepShell } from '../sim/shell';
import { FEELS } from '../sim/tunings';
import { bodyWorld } from '../sim/world/body';
import { type Eye, WorldEye } from '../sim/world/eye';
import type { Vec3 } from '../sim/world/space';
import { step, STEP } from '../sim/world/step';
import type { WorldState } from '../sim/world/types';
import { type Hands, NO_HANDS } from '../sim/world/voyager';
import { Life } from '../voyager/life';
import { fromShell } from '../voyager/pose';
import { Feels, towardIt } from './feels';
import type { Realm, Voice } from './realm';

/** Whoever moves the Voyager: the player, or a scripted one that shows the way. */
export type Player = (state: WorldState, dt: number) => Hands;

const { framing, tuning } = FEELS[1]!;
/** Seconds of standing still in which the eye comes to rest behind the Voyager. */
const RESTS = 8;

/** One world being played: the rules' clock, the eye that follows, and the shell that feels. */
export class Play {
  readonly camera = new PerspectiveCamera(58, 1, 0.3, 120000);
  /** How far the player has turned the eye since the last step; taken as it is read. */
  readonly glance = { yaw: 0, pitch: 0 };
  voice: Voice | undefined;
  private readonly body;
  private readonly air;
  private readonly shell = newShell();
  private readonly life = new Life();
  private readonly feels;
  private eye!: WorldEye;
  private view!: Eye;
  private aim!: Vec3;
  private debt = 0;
  private moved;

  readonly run: Resonance;
  private readonly landmarks;

  constructor(readonly realm: Realm, world: number, saved?: Partial<WorldSave>) {
    const { trail, hues } = WORLDS[world]!;
    this.run = new Resonance(trail, saved);
    this.landmarks = landmarks(realm.pipeline.mirror, this.run, world, hues[0], realm.pipeline.shared);
    this.air = drift(realm.pipeline, realm.world.plan);
    this.body = bodyWorld(realm.world.body);
    this.feels = new Feels(realm.world, realm.feels && (() => realm.feels!()));
    this.moved = realm.moved;
    this.settle();
  }

  /** Sets the eye down where it would have come to rest: at the first frame, and when the rules move the world under everyone. */
  private settle(): void {
    const { state, world } = this.realm;
    this.eye = new WorldEye(state, framing, tuning.cruise, tuning.run);
    for (let t = 0; t < RESTS; t += 1 / 30) this.eye.step(state, world.lines, this.body, { yaw: 0, pitch: 0 }, 1 / 30);
    this.view = this.realm.stepped?.(this.eye.view, NO_HANDS, this.glance, 0) ?? this.eye.view;
    this.aim = this.eye.aim;
  }

  /** Moves the world on by `seconds`. */
  advance(seconds: number, player: Player): void {
    const { realm, glance } = this;
    const { world, state } = realm;
    this.debt += seconds;
    while (this.debt >= STEP) {
      this.debt -= STEP;
      const asked = player(state, STEP);
      this.aim = asked.aim ?? this.eye.aim;
      const hands = { ...asked, aim: this.aim };
      const from = state.voyager.at;
      step(world, state, hands, STEP);
      const strike = this.run.step(from, state.voyager, state.time);
      if (strike !== undefined) this.voice?.resonate?.(strike);
      if (realm.moved !== this.moved) {
        this.moved = realm.moved;
        this.settle();
      }
      this.eye.step(state, world.lines, this.body, glance, STEP);
      this.view = realm.stepped?.(this.eye.view, hands, glance, STEP) ?? this.eye.view;
      glance.yaw = glance.pitch = 0;
      stepShell(this.shell, state.voyager.body, hands.steer, state.heed ? [{ ...state.heed.at, urgent: true }] : realm.sights, 0, STEP);
      this.feels.step(state, hands, this.shell.pose.mood, STEP);
      this.air(state);
      this.voice?.step?.();
    }
  }

  /** The rules wait; the water, the birds and the light go on by `seconds`. */
  linger(seconds: number): void {
    this.view = this.realm.linger?.(seconds) ?? this.view;
  }

  /** Draws the world as it stands; `dt` is the time since it was last drawn. */
  draw(dt: number, frame?: (eye: Eye) => Eye): void {
    const { realm, camera, feels, view, aim } = this;
    const pose = this.life.step(fromShell(this.shell.pose), feels.moment, dt, feels.about && towardIt(realm.state, feels.about));
    const { voyager, time } = realm.state;
    this.landmarks(voyager, time);
    const age = time - this.run.passed;
    const eye = age < 1 && !realm.state.shot ? { ...view, fov: view.fov + 5 * (1 - age) ** 2 } : view;
    realm.draw({ camera, eye: frame ? frame(eye) : eye, aim, pose, dt });
    this.voice?.frame(camera, dt);
  }
}
