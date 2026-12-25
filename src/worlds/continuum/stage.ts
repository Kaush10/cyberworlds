import { BufferAttribute, BufferGeometry, Color, Group, LinearFilter, LinearMipmapLinearFilter, Mesh, NoColorSpace, type PerspectiveCamera, RepeatWrapping, Sphere, type Texture, TextureLoader, Vector3, type WebGLRenderer } from 'three';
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
import { shore } from './shore';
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
  /** And the seventh, where it has been kindled. */
  seventh?: number;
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
  private readonly sun = new Color();
  private readonly ahead = new Vector3();

  private constructor(
    private readonly air: Air,
    private readonly heavens: Heavens,
    private readonly water: Water,
    private readonly people: People,
    private readonly fires: Fires,
    private readonly rafts: Rafts,
    private readonly plan: Plan,
    private readonly wreck: Mesh,
    private readonly coast: Mesh,
    private readonly folk: Readonly<Record<SceneName, readonly Person[]>>,
    private readonly hearths: Readonly<Record<SceneName, readonly Hearth[]>>,
    private readonly renderer: WebGLRenderer,
    readonly voyager: Voyager,
    group: Group,
    heel: Heel,
    shoreMirrored: (on: boolean) => void,
  ) {
    group.add(voyager.object);
    this.scenery = {
      group,
      ownSky: true,
      shell: [heavens.group],
      bounds: new Sphere(new Vector3(0, 0, -5000), 9000),
      basin: [0, 1, 0, 1],
      waterline: 0,
      opens: () => this.adapt,
      mirrors: (on) => {
        voyager.mirrored(on);
        heel.mirrored(on);
        shoreMirrored(on);
        water.mirrored(on);
      },
    };
  }

  static async load(shared: Shared, renderer: WebGLRenderer, fine: boolean): Promise<ContinuumStage> {
    const names = ['island', 'near', 'arc0', 'arc1'] as const;
    const [shape, voyager, ...maps] = await Promise.all([Shape.load(), Voyager.load(), ...names.map(map)]);
    const air = new Air(shape, shared);
    const { heights, leans } = grain(renderer, 4);
    Object.assign(air.uniforms, { uHeights: { value: heights }, uLeans: { value: leans } });
    const fires = new Fires(air.uniforms, fine ? 1280 : 1024);
    Object.assign(air.uniforms, { uHearths: { value: fires.map.texture }, uHearthsAt: { value: fires.mapAt } });
    const group = new Group();
    const ground = new Ground(shape, air.uniforms, { island: maps[0]!, near: maps[1]!, arc0: maps[2]!, arc1: maps[3]! });
    const heavens = new Heavens(shape, air.uniforms);
    const coast = shape.floats('folk.coast');
    const sparks = new Sparks(air.uniforms, Array.from({ length: coast.length / 3 }, (_, i) => [coast[i * 3]!, coast[i * 3 + 2]!, -coast[i * 3 + 1]!] as const));
    const people = new People(air.uniforms, sparks);
    const roads = ways(shape);
    const lit = hearths(shape);

    // Those out on the land are there whichever scene it is.
    const abroad = fold(shape, SCENES.length, lit, roads);
    const folk = Object.fromEntries(SCENES.map((name, i) => [name, [...fold(shape, i, lit, roads), ...abroad]])) as Record<SceneName, Person[]>;
    const hearthsByScene = Object.fromEntries(SCENES.map((name, i) => [name, lit.slice(...span(shape, i))])) as Record<SceneName, Hearth[]>;
    const coastTown = shore(air.uniforms, hearthsByScene.ending, folk.ending);
    const rafts = new Rafts(air.uniforms, shape, lit, coastTown.boats);
    group.add(coastTown.mesh);
    const water = new Water(air.uniforms, renderer, [...ground.land, coastTown.mesh.geometry]);
    const plan = new Plan(air.uniforms, shape, abroad.slice(-shape.floats('folk.pairs').length / 3));
    const fallen = new BufferGeometry();
    const at = shape.floats('fallen.at');
    fallen.setAttribute('position', new BufferAttribute(new Float32Array(at.length).map((_, i) => (i % 3 === 0 ? at[i]! : i % 3 === 1 ? at[i + 1]! : -at[i - 1]!)), 3));
    fallen.setIndex(new BufferAttribute(shape.read('fallen.tri'), 1));
    fallen.computeVertexNormals();
    const wreck = new Mesh(fallen, stone(air.uniforms, 0));
    const heel = new Heel(air.uniforms);
    group.add(plan.group, wreck, people.group, rafts.group, ground.group, falls(air.uniforms, shape), water.group, sparks.points, fires.group, heel.group, clouds(air.uniforms, water.bed), heavens.group);
    voyager.detail = 'near';
    const stage = new ContinuumStage(air, heavens, water, people, fires, rafts, plan, wreck, coastTown.mesh, folk, hearthsByScene, renderer, voyager, group, heel, coastTown.mirrored);
    stage.enter('ending');
    return stage;
  }

  get ready() {
    return this.air.ready;
  }

  /** The moment's sky and air, for whatever else is to stand in it. */
  get light() {
    return this.air.uniforms;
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
    this.coast.visible = scene === 'ending';
    this.plan.group.visible = scene === 'plan';
    // The low sun's shadows are drawn finely where the eye is; the far land shades itself by the way it leans.
    this.scenery.bounds.set(new Vector3(-900, 0, -7750), 1500);
    this.rafts.enter(SCENES.indexOf(scene));
  }

  update(state: StageState) {
    this.air.set(state.hour);
    this.scenery.waterline = state.waterline;
    this.heavens.six.answer(state.six, state.seventh);
    const { now } = this.air;
    this.adapt = 2 ** now.exposure;
    this.water.set(now.chop);
    this.fires.flicker(state.time, state.low, state.camera.position);
    this.people.update(state.time, state.since, state.camera, state.waterline);
    if (this.plan.group.visible) this.plan.update(this.people.feet);
    this.rafts.update(state.camera.position);
    const ahead = state.camera.getWorldDirection(this.ahead).setY(0).normalize();
    this.fires.throwLight(this.renderer, state.camera.position, ahead, this.people.feet);
    const v = state.voyager;
    const o = this.voyager.object;
    o.position.set(v.x, v.y, v.z);
    this.voyager.detail = state.camera.position.distanceTo(o.position) < 100 ? 'near' : 'far';
    o.rotation.set(v.pitch, v.heading, v.bank, 'YXZ');
    this.voyager.apply(v.pose);
    // The shell shader takes a direction and colour directly. The stars
    // take the place of the sun while the six worlds are answering.
    const u = this.air.uniforms;
    const day = now.sun > 0;
    if (day) this.sun.setRGB(...now.sunColor).multiplyScalar(now.sun);
    else this.sun.setRGB(0.52, 0.7, 1).multiplyScalar(now.star);
    this.voyager.setSun(day ? u.uSunDir!.value : u.uStarWay!.value, this.sun);
  }
}
