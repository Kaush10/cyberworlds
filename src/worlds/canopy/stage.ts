import { Group, type PerspectiveCamera, Sphere, Vector3, type Vector4 } from 'three';
import { flock } from '../../render/flock';
import type { Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import type { Scenery } from '../../render/pipeline';
import { smoothstep } from '../../sim/math';
import { shellSea } from '../../voyager/light';
import { Voyager } from '../../voyager/model';
import type { VoyagerPose } from '../../voyager/pose';
import { beams } from './beams';
import { caps } from './caps';
import { NOON, OVER, STIRRED, UNDER } from './hours';
import { type Land, loadLand } from './land';
import { GARDEN, type GardenUniforms, gardenUniforms, starSeenAt } from './light';
import { lilies } from './lilies';
import { type Machine, machine } from './machine';
import { SEEDS } from './play';
import { type Surface, surfaces } from './surfaces';
import { type Trees, trees } from './trees';

/** All the picture needs to know of the world at one moment. */
export interface StageState {
  time: number;
  /** Metres the opening in the woven floor has torn wide, on its plane. */
  open: number;
  /** Seconds since each seed woke; 0 while it sleeps. */
  woken: readonly number[];
  voyager: { x: number; y: number; z: number; heading: number; pitch: number; bank: number; pose: VoyagerPose };
}

/** Above this the mere's mirror shows nothing anyone could read through the roof. */
const MIRRORED = 1900;
/** Metres a second at which the light of a waking seed runs out through the wood. */
const RUNS = 120;
/** Seconds the star takes to swing once round, and the metres it swings. */
const SWING = 97;

/** White birds under the roof, and those that come in with the noon and go round and round in its light. */
const WINGS = [
  { x: -160, z: 260, y: 64, round: 210, speed: 11, span: 3.4, count: 7 },
  { x: 420, z: -120, y: 96, round: 260, speed: 12, span: 3.4, count: 8 },
  { x: 0, z: 0, y: 190, round: 130, speed: 15, span: 8, count: 13, woken: true },
  { x: 30, z: -20, y: 330, round: 190, speed: 18, span: 11, count: 17, woken: true },
  { x: -20, z: 10, y: 520, round: 250, speed: 21, span: 14, count: 19, woken: true },
  { x: 180, z: -90, y: 90, round: 120, speed: 12, span: 4, count: 9, woken: true },
];

/** The uniforms of the shared air that change as the eye goes under the roof and out again. */
interface AirUniforms {
  uB0: { value: Vector3 };
  uH0: { value: number };
  uGlow0: { value: { setRGB(r: number, g: number, b: number): void } };
  uAmb: { value: { setRGB(r: number, g: number, b: number): void } };
  uSunDir: { value: Vector3 };
  uSunCol: { value: { setRGB(r: number, g: number, b: number): void } };
  uShelter: { value: Vector4 };
  uCanopyFront: { value: number };
  uCast: { value: Vector4 };
  uToward: { value: { setRGB(r: number, g: number, b: number): void } };
  uAway: { value: { setRGB(r: number, g: number, b: number): void } };
  uB1: { value: Vector3 };
  uGlow1: { value: { setRGB(r: number, g: number, b: number): void } };
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * World II as a picture: the crater and its mere, the roof of crowns, the trees, the machine and its star, and the
 * light the star lets down. It reads the land the recipe made, as the rules do. It decides nothing.
 */
export class CanopyStage {
  readonly scenery: Scenery;
  private readonly tmpV = new Vector3();

  private constructor(
    readonly land: Land,
    readonly voyager: Voyager,
    private readonly group: Group,
    private readonly garden: GardenUniforms,
    private readonly air: AirUniforms,
    private readonly surfaces: { earth: Surface; top: Surface; under: Surface },
    private readonly trees: Trees,
    private readonly birds: ReturnType<typeof flock>,
    private readonly pads: ReturnType<typeof lilies>,
    private readonly fungi: ReturnType<typeof caps>,
    readonly machine: Machine,
  ) {
    this.scenery = {
      group,
      shell: [machine.group, ...trees.great.map((g) => g.far)],
      bounds: new Sphere(new Vector3(0, 700, 0), 9000),
      basin: [0, 1e9, 0, 26],
      mirrorBelow: MIRRORED,
      // The roof's top is never seen in the mere, and a cap in it would be finer than a pixel.
      mirrors: (on) => {
        surfaces.top.mesh.visible = fungi.mesh.visible = !on;
        voyager.mirrored(on);
      },
    };
  }

  static async load(shared: Shared): Promise<CanopyStage> {
    const [land, voyager] = await Promise.all([loadLand(), Voyager.load(shared)]);
    const garden = gardenUniforms(land, SEEDS);
    const group = new Group();
    const ground = surfaces(shared, garden, land);
    const wood = trees(shared, garden, land);
    const iron = machine(shared, garden, land);
    const blades = beams(shared, garden, land);
    const birds = flock({ ...shared, ...garden }, WINGS, 'bird', `${AIR}${GARDEN}varying vec3 vP;`,
      'hazeTo(vec3(0.62, 0.58, 0.5) * (0.5 * starOn(vP, vec3(0.0, 1.0, 0.0), starSeen(vP)) + uAmb * (1.2 + 0.5 * n.y)), cameraPosition, vP)');
    const pads = lilies(shared, garden, land, SEEDS);
    const fungi = caps(shared, garden, land, SEEDS);
    group.add(ground.earth.mesh, ground.under.mesh, ground.top.mesh, pads.group);
    for (const g of wood.great) group.add(g.near, g.far);
    group.add(wood.boughs, wood.leaves, wood.lesserNear, wood.lesserFar, iron.group, blades.mesh, birds.mesh, fungi.mesh);
    group.add(voyager.object, shellSea(shared));
    return new CanopyStage(land, voyager, group, garden, shared as unknown as AirUniforms, ground, wood, birds, pads, fungi, iron);
  }

  /** Puts the picture at the state, for an eye. */
  update(state: StageState, camera: PerspectiveCamera) {
    const { land, garden } = this;
    const eye = camera.position;
    const [sx, sy, sz] = land.info.star.at;
    const swing = land.info.star.sway;
    const a = (state.time / SWING) * Math.PI * 2;
    garden.uStar.value.set(sx + Math.cos(a) * swing, sy + Math.sin(a * 2) * swing * 0.15, sz + Math.sin(a) * swing * 0.7, land.info.star.radius);
    this.machine.star.position.set(garden.uStar.value.x - sx, garden.uStar.value.y - sy, garden.uStar.value.z - sz);
    garden.uOpen.value = state.open;

    // The air: thick and green under the roof, thin over it, and between the two in a rift.
    const top = land.top.at(eye.x, eye.z), under = land.under.at(eye.x, eye.z);
    const roofed = top > 60 && Math.hypot(eye.x, eye.z) < land.info.wall.foot + 200;
    // Up the open well the green thins all the way.
    const well = 1 - smoothstep(state.open * 0.8, state.open, Math.hypot(eye.x, eye.z));
    const inside = roofed ? (1 - Math.min(Math.max((eye.y - under + 30) / (top - under + 60), 0), 1)) * (1 - well * smoothstep(450, 1080, eye.y)) : 0;

    // All the mere lies under the roof: from over it the water shows nothing worth a mirror.
    const mirrored = inside > 0 && eye.y < MIRRORED;
    this.scenery.mirrorBelow = mirrored ? MIRRORED : -Infinity;
    this.surfaces.earth.select(camera, mirrored);
    this.surfaces.top.select(camera, mirrored);
    this.surfaces.under.select(camera, mirrored);
    this.trees.update(camera);
    const noon = smoothstep(155, 420, state.open);
    this.birds.wake(noon);
    this.pads.open(state.woken, noon);
    this.fungi.noon(noon);
    state.woken.forEach((t, i) => void (garden.uSeeds.value[i]!.z = t * RUNS));
    let stirred = 0;
    for (const t of state.woken) stirred += smoothstep(0, 7, t) / state.woken.length;
    const blend = (over: number, under: number, awake: number, noonVal: number) =>
      mix(over, mix(mix(under, awake, stirred), noonVal, noon), inside);
    const u = this.air;
    u.uB0.value.setScalar(blend(OVER.k, UNDER.k, STIRRED.k, NOON.k));
    u.uH0.value = blend(OVER.height, UNDER.height, STIRRED.height, NOON.height);
    u.uGlow0.value.setRGB(
      blend(OVER.glow[0], UNDER.glow[0], STIRRED.glow[0], NOON.glow[0]),
      blend(OVER.glow[1], UNDER.glow[1], STIRRED.glow[1], NOON.glow[1]),
      blend(OVER.glow[2], UNDER.glow[2], STIRRED.glow[2], NOON.glow[2]),
    );
    u.uAmb.value.setRGB(
      blend(OVER.ambient[0], UNDER.ambient[0], STIRRED.ambient[0], NOON.ambient[0]),
      blend(OVER.ambient[1], UNDER.ambient[1], STIRRED.ambient[1], NOON.ambient[1]),
      blend(OVER.ambient[2], UNDER.ambient[2], STIRRED.ambient[2], NOON.ambient[2]),
    );
    u.uShelter.value.set(
      blend(OVER.shelter[0] * noon, UNDER.shelter[0], STIRRED.shelter[0], NOON.shelter[0]),
      blend(OVER.shelter[1] * noon, UNDER.shelter[1], STIRRED.shelter[1], NOON.shelter[1]),
      blend(OVER.shelter[2] * noon, UNDER.shelter[2], STIRRED.shelter[2], NOON.shelter[2]),
      blend(OVER.shelter[3] * noon, UNDER.shelter[3], STIRRED.shelter[3], NOON.shelter[3]),
    );
    u.uCanopyFront.value = state.open * 5 - 85;
    u.uB1.value.setScalar(blend(OVER.veil, UNDER.veil, STIRRED.veil, NOON.veil));
    u.uGlow1.value.setRGB(
      blend(OVER.veilGlow[0], UNDER.veilGlow[0], STIRRED.veilGlow[0], NOON.veilGlow[0]),
      blend(OVER.veilGlow[1], UNDER.veilGlow[1], STIRRED.veilGlow[1], NOON.veilGlow[1]),
      blend(OVER.veilGlow[2], UNDER.veilGlow[2], STIRRED.veilGlow[2], NOON.veilGlow[2]),
    );

    // Gold-green where one looks toward the star's own air, sea-green among the far trunks.
    const lit = this.tmpV.set(sx, 520, sz).sub(eye).normalize();
    u.uCast.value.set(lit.x, lit.y, lit.z, 13);
    const gold = inside * (1 - 0.8 * noon);
    u.uToward.value.setRGB(1 + 6.6 * gold, 1 + 1.9 * gold, 1 + 0.7 * gold);
    const cool = inside * (1 - noon);
    u.uAway.value.setRGB(1 - 0.45 * cool, 1 - 0.1 * cool, 1 + 0.05 * cool);

    // The Voyager is lit by the star where it can see it.
    const v = state.voyager;
    const s = garden.uStar.value;
    const to = this.tmpV.set(s.x - v.x, s.y - v.y, s.z - v.z);
    const d2 = Math.max(to.lengthSq(), 1);
    const seen = starSeenAt(land, state.open, v.x, v.y, v.z);
    u.uSunDir.value.copy(to.normalize());
    const c = garden.uStarCol.value;
    // Close by the star, no whiter than its hull can show.
    const falls = seen / (d2 + c.x / 9);
    u.uSunCol.value.setRGB(c.x * falls, c.y * falls, c.z * falls);

    const o = this.voyager.object;
    o.position.set(v.x, v.y, v.z);
    o.rotation.set(v.pitch, v.heading, v.bank, 'YXZ');
    this.voyager.apply(v.pose);
    this.group.updateMatrixWorld();
  }
}
