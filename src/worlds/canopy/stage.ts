import { Group, type PerspectiveCamera, Sphere, Vector3, type Vector4 } from 'three';
import type { Shared } from '../../render/matter';
import type { Scenery } from '../../render/pipeline';
import { shellSea } from '../../voyager/light';
import { Voyager } from '../../voyager/model';
import type { VoyagerPose } from '../../voyager/pose';
import { beams } from './beams';
import { OVER, type Room, UNDER } from './hours';
import { type Land, loadLand } from './land';
import { type GardenUniforms, gardenUniforms, starSeenAt } from './light';
import { type Machine, machine } from './machine';
import { type Surface, surfaces } from './surfaces';
import { type Trees, trees } from './trees';

/** All the picture needs to know of the world at one moment. */
export interface StageState {
  time: number;
  /** Metres the opening in the woven floor has torn wide, on its plane. */
  open: number;
  voyager: { x: number; y: number; z: number; heading: number; pitch: number; bank: number; pose: VoyagerPose };
}

/** Above this the mere's mirror shows nothing anyone could read through the roof. */
const MIRRORED = 1900;
/** Seconds the star takes to swing once round, and the metres it swings. */
const SWING = 97;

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
const between = (a: Room, b: Room, t: number): Room => ({
  k: mix(a.k, b.k, t),
  height: mix(a.height, b.height, t),
  glow: [mix(a.glow[0], b.glow[0], t), mix(a.glow[1], b.glow[1], t), mix(a.glow[2], b.glow[2], t)],
  ambient: [mix(a.ambient[0], b.ambient[0], t), mix(a.ambient[1], b.ambient[1], t), mix(a.ambient[2], b.ambient[2], t)],
  shelter: [mix(a.shelter[0], b.shelter[0], t), mix(a.shelter[1], b.shelter[1], t), mix(a.shelter[2], b.shelter[2], t), mix(a.shelter[3], b.shelter[3], t)],
  veil: mix(a.veil, b.veil, t),
  veilGlow: [mix(a.veilGlow[0], b.veilGlow[0], t), mix(a.veilGlow[1], b.veilGlow[1], t), mix(a.veilGlow[2], b.veilGlow[2], t)],
});

/**
 * World II as a picture: the crater and its mere, the roof of crowns, the trees, the machine and its star, and the
 * light the star lets down. It reads the land the recipe made, as the rules do. It decides nothing.
 */
export class CanopyStage {
  readonly scenery: Scenery;

  private constructor(
    readonly land: Land,
    readonly voyager: Voyager,
    private readonly group: Group,
    private readonly garden: GardenUniforms,
    private readonly air: AirUniforms,
    private readonly surfaces: { earth: Surface; top: Surface; under: Surface },
    private readonly trees: Trees,
    readonly machine: Machine,
  ) {
    this.scenery = {
      group,
      shell: [machine.group, ...trees.great.map((g) => g.far)],
      bounds: new Sphere(new Vector3(0, 700, 0), 9000),
      basin: [0, 1e9, 0, 26],
      mirrorBelow: MIRRORED,
      // The roof's top is never seen in the mere.
      mirrors: (on) => void (surfaces.top.mesh.visible = !on),
    };
  }

  static async load(shared: Shared): Promise<CanopyStage> {
    const [land, voyager] = await Promise.all([loadLand(), Voyager.load(shared)]);
    const garden = gardenUniforms(land);
    const group = new Group();
    const ground = surfaces(shared, garden, land);
    const wood = trees(shared, garden, land);
    const iron = machine(shared, garden, land);
    const blades = beams(shared, garden, land);
    group.add(ground.earth.mesh, ground.under.mesh, ground.top.mesh);
    for (const g of wood.great) group.add(g.near, g.far);
    group.add(wood.boughs, wood.leaves, wood.lesserNear, wood.lesserFar, iron.group, blades.mesh);
    group.add(voyager.object, shellSea(shared));
    return new CanopyStage(land, voyager, group, garden, shared as unknown as AirUniforms, ground, wood, iron);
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
    const inside = roofed ? 1 - Math.min(Math.max((eye.y - under + 30) / (top - under + 60), 0), 1) : 0;

    // All the mere lies under the roof: from over it the water shows nothing worth a mirror.
    const mirrored = inside > 0 && eye.y < MIRRORED;
    this.scenery.mirrorBelow = mirrored ? MIRRORED : -Infinity;
    for (const s of Object.values(this.surfaces)) s.select(camera, mirrored);
    this.trees.update(camera);
    const room = between(OVER, UNDER, inside);
    const u = this.air;
    u.uB0.value.setScalar(room.k);
    u.uH0.value = room.height;
    // The newly exposed star reaches the low mist before it reaches the mere.
    const noon = Math.max(0, (state.open - 155) / 265);
    const light = inside * noon * noon * 5;
    u.uGlow0.value.setRGB(room.glow[0] + light * 0.034, room.glow[1] + light * 0.024, room.glow[2]);
    u.uAmb.value.setRGB(...room.ambient);
    u.uShelter.value.fromArray(room.shelter);
    u.uCanopyFront.value = state.open * 5 - 85;
    u.uShelter.value.x += light * 0.016;
    u.uShelter.value.y += light * 0.009;
    u.uB1.value.setScalar(room.veil);
    u.uGlow1.value.setRGB(...room.veilGlow);

    // Gold-green where one looks toward the star's own air, sea-green among the far trunks.
    const lit = new Vector3(sx, 520, sz).sub(eye).normalize();
    u.uCast.value.set(lit.x, lit.y, lit.z, 13);
    const gold = inside * (1 - 0.8 * Math.min(noon, 1));
    u.uToward.value.setRGB(1 + 6.6 * gold, 1 + 1.9 * gold, 1 + 0.7 * gold);
    u.uAway.value.setRGB(1 - 0.45 * inside, 1 - 0.1 * inside, 1 + 0.05 * inside);

    // The Voyager is lit by the star where it can see it.
    const v = state.voyager;
    const s = garden.uStar.value;
    const to = new Vector3(s.x - v.x, s.y - v.y, s.z - v.z);
    const d2 = Math.max(to.lengthSq(), 1);
    const seen = starSeenAt(land, state.open, v.x, v.y, v.z);
    u.uSunDir.value.copy(to.normalize());
    const c = garden.uStarCol.value;
    u.uSunCol.value.setRGB((c.x * seen) / d2, (c.y * seen) / d2, (c.z * seen) / d2);

    const o = this.voyager.object;
    o.position.set(v.x, v.y, v.z);
    o.rotation.set(v.pitch, v.heading, v.bank, 'YXZ');
    this.voyager.apply(v.pose);
    this.group.updateMatrixWorld();
  }
}
