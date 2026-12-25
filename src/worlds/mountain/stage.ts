import { ClampToEdgeWrapping, Group, LinearFilter, Mesh, type Object3D, type PerspectiveCamera, Sphere, Vector3 } from 'three';
import { arrive } from '../../render/arrivals';
import { flock } from '../../render/flock';
import { type Shared, stoneMaterial } from '../../render/matter';
import { AIR } from '../../render/optics';
import type { Scenery } from '../../render/pipeline';
import { ranges } from '../../render/ranges';
import { shellSea } from '../../voyager/light';
import { Voyager } from '../../voyager/model';
import type { VoyagerPose } from '../../voyager/pose';
import { fallsMesh } from './falls';
import { grainTexture } from './grain';
import { jackMeshes } from './jacks';
import { lake } from './lake';
import { lampField, lampPoints } from './lamps';
import { BASE, gapAt, type Rock } from './rock';
import { Skins } from './skin';
import { layTown } from './town';

/** All the picture needs to know of the world at one moment. */
export interface StageState {
  time: number;
  /** Metres the mountain has come down from where it stood today: under 0, it has gone up. */
  drop: number;
  /** How far round the people have walked the drums, radians. */
  turn: number;
  flow: readonly number[];
  after: number;
  pull: number;
  answers: readonly { at: { x: number; z: number }; born: number }[];
  voyager: { x: number; y: number; z: number; heading: number; pitch: number; bank: number; pose: VoyagerPose };
}

/** Where the west lip stands, for the height of the gap that the light under the roof is read at. */
const WEST_LIP = -2170;

/** The rose waders of the salt: a few always on the wing over the shallows, and all the rest once day comes under the mountain. */
const WADERS = [
  { x: -2300, z: 1500, y: 90, round: 380, speed: 15, span: 7, count: 13 },
  { x: -2700, z: 300, y: 150, round: 420, speed: 16, span: 7, count: 15 },
  { x: 2300, z: -1410, y: 330, round: 150, speed: 15, span: 9, count: 25, woken: true },
  { x: 2440, z: -1130, y: 290, round: 170, speed: 16, span: 9, count: 27, woken: true },
  { x: 2700, z: -200, y: 480, round: 520, speed: 19, span: 12, count: 29, woken: true },
  { x: 3400, z: 300, y: 130, round: 460, speed: 17, span: 10, count: 27, woken: true },
];

/**
 * World V as a picture: the mountain over its stump, the slit between them, the falls, the jacks and the people, over the
 * salt. It reads the files the recipes baked. It decides nothing.
 */
export class MountainStage {
  readonly scenery: Scenery;

  private constructor(
    readonly group: Group,
    shell: Object3D[],
    readonly voyager: Voyager,
    readonly rock: Rock,
    private readonly skins: Skins,
    private readonly lake: Mesh,
    private readonly waders: ReturnType<typeof flock>,
  ) {
    this.scenery = { group, shell, bounds: new Sphere(new Vector3(-50, 1100, 0), 3200), basin: [0, 1, 0, 1], waterline: 0, wakes: true, mirrors: (on) => voyager.mirrored(on) };
  }

  static async load(shared: Shared, rock: Rock): Promise<MountainStage> {
    const slit = arrive(`${BASE}light.webp`);
    const bands = arrive(`${BASE}bands.webp`);
    for (const t of [slit.texture, bands.texture]) {
      t.wrapS = t.wrapT = ClampToEdgeWrapping;
      t.minFilter = t.magFilter = LinearFilter;
      t.generateMipmaps = false;
    }
    const voyager = await Voyager.load(shared);
    const grain = grainTexture();
    const town = layTown(rock);
    const field = lampField(town, rock.info.jacks.map(([x, y]) => [x, y]), rock.info.light);
    const skins = new Skins(shared, rock, grain, bands.texture, { texture: slit.texture, at: rock.info.light }, {
      uLamps: { value: field.texture },
      uLampsAt: { value: field.at },
      uLampPower: { value: 60 },
      uTurn: { value: 0 },
      uFlow: { value: [] },
      uAnswer: { value: new Vector3(0, 0, -100) },
      uDawn: { value: 0 },
    });
    const group = new Group();
    const u = skins.uniforms;
    const water = lake(shared, grain, u);
    // The far shores of the salt, pale with all the air before them.
    const shores = new Mesh(ranges([{ far: 15000, high: 1050, seed: 5, pass: -0.06 }, { far: 27000, high: 2500, seed: 2.1, pass: -0.04 }]), stoneMaterial(shared, { albedo: [0.13, 0.115, 0.15], hills: { folds: 2600, snow: 1100 } }));
    shores.name = 'far shores';
    const waders = flock(shared, WADERS, 'bird', `${AIR}varying vec3 vP;`, 'hazeTo(vec3(0.62, 0.3, 0.29) * (panoAt(vec3(0.0, 1.0, 0.0), 6.0) * 1.4 + panoAt(normalize(vec3(uSunDir.x, 0.12, uSunDir.z)), 5.0) * (0.5 + 0.7 * abs(n.x))), cameraPosition, vP)');
    const lamps = lampPoints(shared, town, rock.info.jacks, u);
    const sea = shellSea(shared);
    group.add(waders.mesh, skins.group, water, shores, jackMeshes(shared, rock.info.jacks, u), lamps, fallsMesh(shared, rock.info.falls, u), voyager.object, sea);
    return new MountainStage(group, [skins.group, shores, lamps, sea], voyager, rock, skins, water, waders);
  }

  /** Puts the picture at the state. */
  update(state: StageState, camera: PerspectiveCamera): void {
    const { drop, voyager: v } = state;
    const west = gapAt(WEST_LIP, drop);
    const levels = this.rock.info.light[4];
    const level = west > this.rock.info.west ? levels - 1 + (west - this.rock.info.west) / 30 : (levels - 1) * Math.sqrt(Math.max(west, 0) / this.rock.info.west);
    camera.updateMatrixWorld();
    this.skins.update(camera, drop, level);
    const u = this.skins.uniforms;
    u.uTurn!.value = state.turn;
    u.uFlow!.value = state.flow;
    u.uLampPower!.value = 60 + 32 * state.pull;
    u.uDawn!.value = state.after;
    this.waders.wake(state.after);
    const answer = state.answers.at(-1);
    if (answer) (u.uAnswer!.value as Vector3).set(answer.at.x, answer.at.z, answer.born);
    // The lake goes with the eye, so its edge is always past the horizon.
    this.lake.position.set(camera.position.x, 0, camera.position.z);
    const o = this.voyager.object;
    o.position.set(v.x, v.y, v.z);
    o.rotation.set(v.pitch, v.heading, v.bank, 'YXZ');
    this.voyager.apply(v.pose);
  }
}
