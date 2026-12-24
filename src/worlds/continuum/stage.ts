import { BufferAttribute, BufferGeometry, DirectionalLight, Group, HemisphereLight, LinearFilter, LinearMipmapLinearFilter, Mesh, NoColorSpace, type PerspectiveCamera, RepeatWrapping, Sphere, type Texture, TextureLoader, Vector3, type WebGLRenderer } from 'three';
import type { Shared } from '../../render/matter';
import type { Scenery } from '../../render/pipeline';
import { Voyager } from '../../voyager/model';
import type { VoyagerPose } from '../../voyager/pose';
import { Air } from './air';
import { clouds } from './cloud';
import { grain } from './grain';
import { Ground } from './ground';
import { falls } from './falls';
import { type Hearth, hearths, Fires } from './fire';
import { Heel } from './heel';
import type { Moment } from './hours';
import { fold, People, type Person, SPAN } from './people';
import { Plan } from './plan';
import { Rafts } from './rafts';
import { Shape } from './shape';
import { Heavens } from './sky';
import { stone } from './stone';
import { Sparks } from './sparks';
import { Water } from './water';
import { ways } from './ways';

/** All the picture needs to know of the world at one moment. */
export interface StageState {
  time: number;
  hour: Moment;
  /** How brightly each of the six worlds answers, 0 to 1. */
  six: readonly number[];
  /** Seconds since the first of them shone, below 0 before it: by it the crowd looks up. */
  since: number;
  /** How far the fires have burned down, 0 to 1. */
  low: number;
  camera: PerspectiveCamera;
  /** Which water the eye looks over: its mirror is drawn. */
  waterline: number;
  voyager: { x: number; y: number; z: number; heading: number; pitch: number; bank: number; pose: VoyagerPose };
}

/** The scenes that have people in them, in the order the scripts placed them (assets/blender/continuum/folk.py). */
export const SCENES = ['ending', 'crossing', 'rafts', 'plan', 'cost'] as const;
export type SceneName = (typeof SCENES)[number];

const span = (shape: Shape, scene: number): [number, number] => {
  const [from, count] = Array.from(shape.read('folk.spans').subarray(scene * SPAN + 2, scene * SPAN + 4)) as [number, number];
  return [from, from + count];
};
const map = (name: string): Promise<Texture> =>
  new TextureLoader().loadAsync(`${import.meta.env.BASE_URL}continuum/${name}.webp`).then((t) => Object.assign(t, { colorSpace: NoColorSpace, wrapT: name.startsWith('arc') ? RepeatWrapping : t.wrapT, anisotropy: 4, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, needsUpdate: true }));

/**
 * World VII as a picture. It reads the shape the design scripts exported and the maps beside it, and decides nothing:
 * `update` puts the sky at its moment, the six where they have answered, the people where they are, and the Voyager.
 */
export class ContinuumStage {
  readonly scenery: Scenery;
  /** How far the eye has opened. */
  private adapt = 1;
  private scene: SceneName | null = null;
  private readonly sun = new DirectionalLight();
  private readonly fill = new HemisphereLight();

  private constructor(
    private readonly air: Air,
    private readonly heavens: Heavens,
    private readonly water: Water,
    private readonly people: People,
    private readonly fires: Fires,
    private readonly rafts: Rafts,
    private readonly plan: Plan,
    private readonly wreck: Mesh,
    private readonly folk: Readonly<Record<SceneName, readonly Person[]>>,
    private readonly hearths: Readonly<Record<SceneName, readonly Hearth[]>>,
    private readonly renderer: WebGLRenderer,
    readonly voyager: Voyager,
    group: Group,
  ) {
    group.add(voyager.object, this.sun, this.sun.target, this.fill);
    this.scenery = { group, singlePass: true, shell: [group], bounds: new Sphere(new Vector3(0, 0, -5000), 9000), basin: [0, 1, 0, 1], waterline: 0, opens: () => this.adapt };
  }

  static async load(shared: Shared, renderer: WebGLRenderer, fine: boolean): Promise<ContinuumStage> {
    const names = ['island', 'near', 'arc0', 'arc1'] as const;
    const [shape, voyager, ...maps] = await Promise.all([Shape.load(), Voyager.load(), ...names.map(map)]);
    const air = new Air(shape, shared);
    const { heights, leans } = grain(renderer, 8);
    Object.assign(air.uniforms, { uHeights: { value: heights }, uLeans: { value: leans } });
    const fires = new Fires(air.uniforms, fine ? 2048 : 1024);
    Object.assign(air.uniforms, { uHearths: { value: fires.map.texture }, uHearthsAt: { value: fires.mapAt } });
    const group = new Group();
    const ground = new Ground(shape, air.uniforms, { island: maps[0]!, near: maps[1]!, arc0: maps[2]!, arc1: maps[3]! });
    const water = new Water(air.uniforms, renderer, ground.land);
    const heavens = new Heavens(shape, air.uniforms);
    const coast = shape.floats('folk.coast');
    const sparks = new Sparks(air.uniforms, Array.from({ length: coast.length / 3 }, (_, i) => [coast[i * 3]!, coast[i * 3 + 2]!, -coast[i * 3 + 1]!] as const));
    const people = new People(air.uniforms, sparks);
    const roads = ways(shape);
    const lit = hearths(shape);
    const rafts = new Rafts(air.uniforms, shape, lit);
    // Those out on the land are there whichever scene it is.
    const abroad = fold(shape, SCENES.length, lit, roads);
    const folk = Object.fromEntries(SCENES.map((name, i) => [name, [...fold(shape, i, lit, roads), ...abroad]])) as Record<SceneName, Person[]>;
    const plan = new Plan(air.uniforms, shape, abroad.slice(-shape.floats('folk.pairs').length / 3));
    const fallen = new BufferGeometry();
    const at = shape.floats('fallen.at');
    fallen.setAttribute('position', new BufferAttribute(new Float32Array(at.length).map((_, i) => (i % 3 === 0 ? at[i]! : i % 3 === 1 ? at[i + 1]! : -at[i - 1]!)), 3));
    fallen.setIndex(new BufferAttribute(shape.read('fallen.tri'), 1));
    fallen.computeVertexNormals();
    const wreck = new Mesh(fallen, stone(air.uniforms, 0));
    group.add(plan.group, wreck, people.group, rafts.group, ground.group, falls(air.uniforms, shape), water.group, sparks.points, fires.group, new Heel(air.uniforms).group, clouds(air.uniforms, water.bed), heavens.group);
    voyager.detail = 'near';
    const stage = new ContinuumStage(air, heavens, water, people, fires, rafts, plan, wreck, folk, Object.fromEntries(SCENES.map((name, i) => [name, lit.slice(...span(shape, i))])) as Record<SceneName, Hearth[]>, renderer, voyager, group);
    stage.enter('ending');
    return stage;
  }

  get ready() {
    return this.air.ready;
  }

  /** Sends for the skies of an hour before it is drawn; `ready` tells when they are here. */
  prepare(hour: Moment) {
    this.air.prepare(hour);
  }

  /** Puts a scene's people and fires in. */
  enter(scene: SceneName) {
    if (scene === this.scene) return;
    this.scene = scene;
    const folk = this.folk[scene];
    this.people.enter(folk);
    this.fires.enter(this.hearths[scene], folk);
    this.wreck.visible = scene === 'cost';
    this.plan.group.visible = scene === 'plan';
    // The low sun's shadows are drawn finely where the eye is; the far land shades itself by the way it leans.
    this.scenery.bounds.set(new Vector3(-900, 0, -7750), 1500);
    this.rafts.enter(SCENES.indexOf(scene));
  }

  update(state: StageState) {
    this.air.set(state.hour);
    this.scenery.waterline = state.waterline;
    this.heavens.answer(state.six);
    const { now } = this.air;
    this.adapt = 2 ** now.exposure;
    this.water.set(now.chop);
    this.fires.flicker(state.time, state.low);
    this.people.update(state.time, state.since, state.camera, state.waterline);
    this.plan.update(this.people.feet);
    this.rafts.update(state.camera.position);
    const ahead = state.camera.getWorldDirection(new Vector3()).setY(0).normalize();
    this.fires.throwLight(this.renderer, state.camera.position, ahead, this.people.feet);
    const v = state.voyager;
    const o = this.voyager.object;
    o.position.set(v.x, v.y, v.z);
    o.rotation.set(v.pitch, v.heading, v.bank, 'YXZ');
    this.voyager.apply(v.pose);
    this.lightVoyager(o.position);
  }

  /** The Voyager alone is lit by three's own lights; they take the hour's. */
  private lightVoyager(at: Vector3) {
    const u = this.air.uniforms;
    const { now } = this.air;
    const day = now.sun > 0;
    const [dir, col] = day ? [u.uSunDir!.value as Vector3, now.sunColor.map((c) => c * now.sun)] : [u.uStarWay!.value as Vector3, [0.52 * now.star, 0.7 * now.star, now.star]];
    this.sun.position.copy(at).addScaledVector(dir, 100);
    this.sun.target.position.copy(at);
    this.sun.color.setRGB(col[0]!, col[1]!, col[2]!);
    this.sun.intensity = 1;
    const l = u.uLight!.value as Vector3[];
    const seen = (sign: number) => l[0]!.clone().multiplyScalar(0.282095).addScaledVector(l[2]!, 0.488603 * sign).addScaledVector(l[6]!, 0.630784).multiplyScalar(Math.PI);
    const [up, down] = [seen(1), seen(-1)];
    this.fill.color.setRGB(up.x, up.y, up.z);
    this.fill.groundColor.setRGB(Math.max(down.x, 0), Math.max(down.y, 0), Math.max(down.z, 0));
    this.fill.intensity = 1;
  }
}
