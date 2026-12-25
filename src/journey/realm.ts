import { Euler, Matrix4, type PerspectiveCamera, Vector3, type WebGLRenderer } from 'three';
import type { Pipeline } from '../render/pipeline';
import type { Glance } from '../sim/follow';
import type { Eye } from '../sim/world/eye';
import type { WorldSave } from '../sim/world/save';
import type { Vec3 } from '../sim/world/space';
import type { World } from '../sim/world/step';
import type { WorldState } from '../sim/world/types';
import type { Hands } from '../sim/world/voyager';
import type { VoyagerPose } from '../voyager/pose';
import type { Felt } from './feels';

/**
 * One world as the journey plays it: its rules, its picture and its voice, behind one face, so the journey can hold any
 * of the seven the same way and load the next behind the one being played. The journey owns the clock, the hands, the
 * eye that follows, the Voyager's shell, the words on screen and the file of saves; a world owns everything else.
 */
export interface Realm {
  readonly world: World<unknown>;
  readonly state: WorldState;
  readonly pipeline: Pipeline;
  /** What the Voyager may look up at when nothing nearer calls: the great things of the place. */
  readonly sights: readonly Vec3[];
  /** All that its first sight is drawn with has come and is built. */
  readonly ready: boolean;
  /** False while something is still to come that is shown only later, for a world that has such places. */
  readonly whole?: boolean;
  /**
   * After each step of the rules and of the eye. What this world keeps beside its rules goes on by as much; the eye it
   * gives back is the one to see through, for a world that has rooms the eye must stay in.
   */
  stepped?(eye: Eye, hands: Hands, glance: Glance, dt: number): Eye;
  /**
   * The rules wait and the picture goes on by `dt`: while the title stands over it, and as play then comes up to pace.
   * Gives the eye to see through for as long as nothing has moved.
   */
  linger?(dt: number): Eye | undefined;
  /** What this world gives the Voyager to feel now, before anything it feels of itself. */
  feels?(): Felt | undefined;
  /** Counts up each time the rules have moved the world under everyone at once: the eye is then set down anew. */
  readonly moved?: number;
  /** Draws the world as its rules now stand. */
  draw(sight: Sight): void;
  save(journey: number): WorldSave;
  /** What only this world has to say, from the player's first press on: all that worlds share is sounded for it (`Sound`). */
  voice?(context: BaseAudioContext, out: AudioNode): Voice;
}

/** What one drawing of a world is made with. */
export interface Sight {
  camera: PerspectiveCamera;
  /** The eye in the rules' space. The world sets the camera to it, moved as its picture is moved. */
  eye: Eye;
  /** Which way a held signal goes. */
  aim: Vec3;
  /** The Voyager's shell as it is held now. */
  pose: VoyagerPose;
  dt: number;
}

export interface Voice {
  readonly ready?: Promise<unknown>;
  /** It brings a score of its own: the journey's then keeps silent. */
  readonly scored?: boolean;
  /** After each step of the rules, with what reached the Voyager in it (`state.heard`, `state.events`). */
  step?(): void;
  resonate?(strike: number): void;
  /** Once a frame. */
  frame(camera: PerspectiveCamera, dt: number): void;
  stop(): void;
}

export type Fineness = 'high' | 'medium';

/**
 * How a world is made, on a card of its own that is thrown away with it: from where a save left it, or from its beginning. Every world begins with the Voyager in open air
 * or on open water, going the way of its first sight, with nothing near the eye: the crossing's cloud thins into it.
 * Its story is over when its act is `departed`: from then on it carries the Voyager up and out, for as long as the next
 * world takes to come.
 */
export type OpenRealm<R extends Realm = Realm> = (renderer: WebGLRenderer, fineness: Fineness, saved?: WorldSave) => Promise<R>;

/** Puts the camera at the eye. `lift` is how far the picture stands above the rules. */
export function see(camera: PerspectiveCamera, { position, look, up, fov }: Eye, lift = 0): void {
  camera.position.set(position.x, position.y + lift, position.z);
  camera.up.set(up.x, up.y, up.z);
  camera.lookAt(look.x, look.y + lift, look.z);
  camera.fov = fov;
  camera.updateProjectionMatrix();
}

const basis = new Matrix4();
const back = new Vector3(), right = new Vector3(), top = new Vector3();
const rotation = new Euler();
/** How a body lies, as the turn the pictures take it by: heading about y, then pitch, then bank. */
export function turnOf({ fwd, up }: { fwd: Vec3; up: Vec3 }): { heading: number; pitch: number; bank: number } {
  back.set(-fwd.x, -fwd.y, -fwd.z).normalize();
  right.set(up.x, up.y, up.z).cross(back).normalize();
  const { x, y, z } = rotation.setFromRotationMatrix(basis.makeBasis(right, top.crossVectors(back, right), back), 'YXZ');
  return { heading: y, pitch: x, bank: z };
}
