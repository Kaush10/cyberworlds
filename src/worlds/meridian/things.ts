import {
  AdditiveBlending, BoxGeometry, BufferGeometry, Color, CylinderGeometry, DoubleSide, Euler, ExtrudeGeometry, Group, InstancedBufferAttribute, InstancedMesh,
  Matrix4, Mesh, Path, type Points, Quaternion, RingGeometry, type ShaderMaterial, ShaderMaterial as Shader, Shape, SphereGeometry, Vector3,
} from 'three';
import { lampPoints, type Shared, stoneMaterial } from '../../render/matter';
import { CASTS } from '../../render/pipeline';
import { DEG, POSE0, type Pose, type Vec3 } from '../../sim/world/space';
import type { Solid } from '../../sim/world/types';
import type { MeridianPicture } from './picture';
import { CROWN_LAMP } from './house';
import { LAKES } from './panes';
import { DRIVE_AT, LIT_NOW, PINION_EYE, RAMP_PIVOT, SLAT } from './plan';
import { MULLIONS, tearEnd } from './ring';
import { shards } from './shards';
import { brokenBlade, type MeridianStage } from './stage';
import { Stirred } from './stirred';
import type { MeridianPlan } from './world';

/**
 * What the play moves and the stage does not draw: every blade of the lens where the world has it, the shard that tilts,
 * the signal, the crown's lamp, and the air and water that something has stirred. All of it is read from the picture of one
 * instant; it decides nothing.
 */

/** Boxes of the plan the stage has no shape for, and the matter each is of. The rest is the stage's own stone. */
const MATTER: Record<string, 'iron' | 'stone'> = { walkway: 'iron', shoe: 'iron', 'fallen-lamp': 'iron' };
/** The drawn blade is this deep where the solid one is 28: its frame closes the gaps the light would come through. */
const DRAWN_DEPTH = 32;
/** How wrong a blade lies until the restart sets it, radians either way. */
const WRONG = 0.08;
const SIGNAL = new Color(0.55, 0.9, 1.1);
const LAMPLIGHT = new Color(9, 4.6, 1.5);

interface Blade { part: string; local: Matrix4; seed: number; length: number }

const quat = (e: Vec3) => new Quaternion().setFromEuler(new Euler(e.x, e.y, e.z, 'YZX'));
const place = (m: Matrix4, p: Pose) => m.compose(new Vector3(p.p.x, p.p.y, p.p.z), new Quaternion(p.q.x, p.q.y, p.q.z, p.q.w), new Vector3(1, 1, 1));
const localOf = (s: Solid) => new Matrix4().compose(new Vector3(s.at.x, s.at.y, s.at.z), s.rot ? quat(s.rot) : new Quaternion(), new Vector3(1, 1, 1));
const NOWHERE = new Matrix4().makeScale(0, 0, 0);
const seedOf = (i: number) => (Math.sin(i * 127.1 + 11.7) * 43758.5453) % 1;

/** Light in the air: brightest along the middle of a beam, or at the edge of a sphere, and fading as told. */
function glowMaterial(edge: boolean, color: Color): ShaderMaterial {
  return new Shader({
    uniforms: { uColor: { value: color }, uPower: { value: 0 } },
    vertexShader: /* glsl */ `varying vec3 vN; varying vec3 vW; varying vec2 vUv;
      void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `uniform vec3 uColor; uniform float uPower; varying vec3 vN; varying vec3 vW; varying vec2 vUv;
      void main() { float f = abs(dot(normalize(vN), normalize(cameraPosition - vW)));
        ${edge ? 'float a = 0.05 + pow(1.0 - f, 3.0);' : 'float a = f * f * f * (1.0 - vUv.y) * (1.0 - vUv.y) * smoothstep(15.0, 260.0, distance(cameraPosition, vW));'}
        gl_FragColor = vec4(uColor * uPower * a, 1.0); }`,
    transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
  });
}

/** A ring on the water, soft at both edges. */
function rippleMaterial(): ShaderMaterial {
  const m = glowMaterial(true, SIGNAL);
  m.fragmentShader = /* glsl */ `uniform vec3 uColor; uniform float uPower; varying vec2 vUv; varying vec3 vN; varying vec3 vW;
    void main() { float r = length(vUv - 0.5) * 2.0; float a = smoothstep(0.86, 0.985, r) * (1.0 - smoothstep(0.985, 1.0, r)); gl_FragColor = vec4(uColor * uPower * a, 1.0); }`;
  return m;
}

/** Radius over the teeth of the drive's wheel, metres, and how many it has. */
const WHEEL = { r: 12, teeth: 54, thick: 5 };
/**
 * The drive as the sea has left it: the pinion that turned the ring, half drowned on the stump of its pier, its hub to
 * the sunset, where its ear is. Its first child is the wheel, which turns about z.
 */
function pinion(shared: Shared): Group {
  const iron = stoneMaterial(shared, { albedo: [0.075, 0.062, 0.05], sheen: 0.22, grain: 0.5 });
  const stone = stoneMaterial(shared, { albedo: [0.3, 0.285, 0.25], grain: 0.9 });
  iron.side = stone.side = DoubleSide;
  const face = new Shape();
  const n = WHEEL.teeth * 4;
  for (let i = 0; i <= n; i++) {
    const a = ((i + 0.5) / n) * 2 * Math.PI;
    const r = i % 4 < 2 && ![7, 8, 31, 40].includes(i >> 2) ? WHEEL.r : WHEEL.r - 0.8;
    if (i === 0) face.moveTo(r * Math.cos(a), r * Math.sin(a));
    else face.lineTo(r * Math.cos(a), r * Math.sin(a));
  }
  // Narrow openings near its rim, where the weight was taken out of it.
  for (let k = 0; k < 9; k++) {
    const hole = new Path();
    const [a0, a1] = [(k / 9) * 2 * Math.PI + 0.13, ((k + 1) / 9) * 2 * Math.PI - 0.13];
    hole.absarc(0, 0, 9.3, a0, a1, false);
    hole.absarc(0, 0, 7, a1, a0, true);
    face.holes.push(hole);
  }
  const wheel = new Mesh(new ExtrudeGeometry(face, { depth: WHEEL.thick, bevelEnabled: true, bevelSize: 0.25, bevelThickness: 0.3, bevelSegments: 1, curveSegments: 10 }).translate(0, 0, -WHEEL.thick / 2), iron);
  // A graduated brass race, with one long mark over each spoke. Both turn with the teeth.
  const brass = stoneMaterial(shared, { albedo: [0.24, 0.124, 0.042], sheen: 0.44, grain: 0.9 });
  const lip = -WHEEL.thick / 2 - 0.33;
  for (const [r, width] of [[3.1, 0.48], [5.75, 0.11], [6.35, 0.24], [10.1, 0.16]] as const) {
    wheel.add(new Mesh(new RingGeometry(r, r + width, 72).rotateY(Math.PI).translate(0, 0, lip), brass));
  }
  const marks = new InstancedMesh(new BoxGeometry(0.12, 1, 0.18), brass, WHEEL.teeth);
  for (let i = 0; i < marks.count; i++) {
    const a = i * 2 * Math.PI / marks.count;
    const long = i % 6 === 0;
    const r = long ? 4.7 : 5.3;
    marks.setMatrixAt(i, new Matrix4().makeRotationZ(a).scale(new Vector3(long ? 3 : 1, long ? 1.8 : 0.48, 1))
      .setPosition(-r * Math.sin(a), r * Math.cos(a), lip));
  }
  wheel.add(marks);
  const hub = new Mesh(new CylinderGeometry(2.2, 2.9, 9, 20).rotateX(Math.PI / 2), iron);
  // The pier: worn and broken, wider at the water.
  const pier = new CylinderGeometry(5.2, 8.6, 27, 7, 6).rotateY(0.3);
  const at = pier.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const rough = 1 + 0.16 * Math.sin(y * 0.9 + x * 0.7) * Math.sin(z * 0.8 + y * 0.3);
    at.setXYZ(i, x * rough, y > 13 ? y - 3.2 + 2.6 * Math.sin(x * 1.3 + z) : y, z * rough);
  }
  pier.computeVertexNormals();
  const block = new Mesh(pier, stone);
  block.position.set(0, 0, 9.5);
  const group = new Group().add(wheel, hub, block);
  // Its hub stands where the ear is, looking north-west, and it has sunk over a little.
  const out = new Vector3(PINION_EYE.x - DRIVE_AT.x, 0, PINION_EYE.z - DRIVE_AT.z).normalize();
  group.position.set(PINION_EYE.x - out.x * 4.4, PINION_EYE.y, PINION_EYE.z - out.z * 4.4);
  group.rotation.set(0.05, Math.atan2(-out.x, -out.z), 0.04, 'YXZ');
  return group;
}

export class MeridianThings {
  private readonly group = new Group();
  private readonly blades: { mesh: InstancedMesh; list: readonly Blade[]; slat: InstancedBufferAttribute }[] = [];
  private readonly boxes: { mesh: InstancedMesh; list: { part: string; local: Matrix4 }[] }[] = [];
  private readonly keeper: Mesh;
  private readonly keeperLight: Points;
  private readonly crownLight: Points;
  private readonly beam: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly carrier: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly shells: Mesh<BufferGeometry, ShaderMaterial>[];
  private readonly ripples: Mesh<BufferGeometry, ShaderMaterial>[];
  private readonly lamps: { discs: InstancedBufferAttribute; halo: Points } | undefined;
  private readonly ramp: Group;
  private readonly pinion: Group;
  private readonly ray: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly stirred: Stirred;
  private readonly poses = new Map<string, number>();
  private lampsLit = LIT_NOW;
  private set = -1;

  constructor(stage: MeridianStage, shared: Shared, plan: MeridianPlan) {
    const root = stage.scenery.group;
    root.add(this.group);

    // The blades: the stage's own glass and shapes, laid by the plan, so what is seen is what can be hit and turned.
    const lens = root.getObjectByName('lens')!;
    const [whole, broken, , shoes] = lens.children as InstancedMesh[];
    const glass = whole!.material as ShaderMaterial;
    for (const o of [whole!, broken!, shoes!]) o.visible = false;
    const flat = new Matrix4().makeRotationX(-Math.PI / 2);
    const lists: Record<'whole' | 'broken', Blade[]> = { whole: [], broken: [] };
    const blade = (part: string, s: Solid, to: Blade[]) =>
      to.push({ part, seed: Math.abs(seedOf(to.length + (to === lists.whole ? 0 : 500))), length: s.size.x, local: localOf(s).multiply(flat).scale(new Vector3(s.size.x, ((s.size.z / SLAT.depth) * DRAWN_DEPTH) / 32, 1)) });
    const torn = new Set(plan.slats.filter((s) => tearEnd(s.row) !== null && !MULLIONS.some((m) => Math.abs(m - s.x1) < 9) && s.x1 < 1290).map((s) => s.id));
    // The panes that hang level and those that stand on edge are the stage's to draw, to an eye that is up there. From
    // anywhere else the lens is one closed sheet, so here they lie in it as if they had never moved.
    const lying = new Set<string>(LAKES.flatMap((l) => l.slat ?? []));
    for (const s of plan.slats) if (plan.ears.find((e) => e.id === `${s.id}-e`)?.job === 'still') lying.add(s.id);
    for (const s of plan.slats)
      if (lying.has(s.id)) {
        const to = torn.has(s.id) ? lists.broken : lists.whole;
        to.push({ part: 'ring', seed: Math.abs(seedOf(to.length + (to === lists.whole ? 0 : 500))), length: s.x1 - s.x0, local: new Matrix4().makeTranslation((s.x0 + s.x1) / 2, s.row, 0).scale(new Vector3(s.x1 - s.x0, DRAWN_DEPTH / 32, 1)) });
      }
    const iron: { part: string; local: Matrix4 }[] = [];
    const stone: typeof iron = [];
    for (const part of plan.parts)
      for (const s of part.solids) {
        if (s.is === 'slat') {
          if (!lying.has(part.id)) blade(part.id, s, torn.has(part.id) || part.id.startsWith('hanging') ? lists.broken : lists.whole);
        }
        const matter = MATTER[s.is ?? ''];
        if (matter) (matter === 'iron' ? iron : stone).push({ part: part.id, local: localOf(s).scale(new Vector3(s.size.x, s.size.y, s.size.z)) });
      }
    for (const s of plan.slats)
      for (const x of torn.has(s.id) ? [s.x0 + 2] : [s.x0 + 2, s.x1 - 2]) iron.push({ part: 'ring', local: new Matrix4().makeTranslation(x, s.row, 0).scale(new Vector3(4, 5, 6)) });
    for (const [geo, mat, list] of [[new BoxGeometry(1, 32, 0.4), glass, lists.whole], [brokenBlade(), glass, lists.broken]] as const) {
      const slat = new InstancedBufferAttribute(new Float32Array(list.flatMap((b) => [(b.seed - 0.5) * 2 * WRONG, b.seed, b.length])), 3);
      geo.setAttribute('aSlat', slat);
      const mesh = new InstancedMesh(geo, mat, list.length);
      mesh.renderOrder = 5;
      this.blades.push({ mesh, list, slat });
      stage.scenery.shell.push(mesh);
      this.add(mesh, true);
    }
    // Iron here is the lens's own, bevelled and worn as its shoes are.
    for (const [list, shape, mat] of [[iron, shoes!.geometry, shoes!.material], [stone, new BoxGeometry(1, 1, 1), stoneMaterial(shared, { albedo: [0.42, 0.4, 0.36], grain: 0.8 })]] as const) {
      const mesh = new InstancedMesh(shape, mat, list.length);
      this.boxes.push({ mesh, list });
      this.add(mesh, true);
    }

    // The rim's lamps, which the stage lights once: here they go out and come back one by one.
    const rim = root.getObjectByName('rim-lamps');
    if (rim) this.lamps = { discs: (rim.children[1] as InstancedMesh).geometry.getAttribute('aSlat') as InstancedBufferAttribute, halo: rim.children[2] as Points };

    this.keeper = new Mesh(new BoxGeometry(3.4, 2.4, 2.4), stoneMaterial(shared, { albedo: [0.06, 0.055, 0.05], sheen: 0.2 }));
    this.add(this.keeper);
    this.keeperLight = lampPoints(shared, [0, 0, 0], 2.4, new Color(40, 34, 22));
    this.crownLight = lampPoints(shared, [0, 0, 0], 22, LAMPLIGHT, [0]);
    this.group.add(this.keeperLight, this.crownLight);

    // The one shard that tilts in its shoe, of the same glass as those that lie about it.
    const [c, k] = [Math.cos(40 * DEG), Math.sin(40 * DEG)];
    this.ramp = shards(shared, stage.places, [{
      foot: { x: RAMP_PIVOT.x, y: -0.7, z: RAMP_PIVOT.z }, along: { x: -k, y: 0, z: c }, up: { x: c, y: 0, z: k }, face: { x: 0, y: 1, z: 0 },
      outline: [[-30, 0], [30, 0], [28.5, 19], [17, 24.5], [9, 28], [-6, 23.5], [-14, 27], [-29, 21]], shod: true, sky: [0.08, 0.4],
    }]);
    this.ramp.matrixAutoUpdate = false;
    this.stirred = new Stirred(shared, plan);
    this.group.add(this.ramp, this.stirred.group);

    this.pinion = pinion(shared);
    this.pinion.traverse((o) => o instanceof Mesh && o.layers.enable(CASTS));
    this.group.add(this.pinion);

    const ray = new CylinderGeometry(1, 1, 1, 20, 1, true).translate(0, 0.5, 0);
    this.beam = new Mesh<BufferGeometry, ShaderMaterial>(ray, glowMaterial(false, new Color(3.2, 2.2, 1.1)));
    this.carrier = new Mesh<BufferGeometry, ShaderMaterial>(ray, glowMaterial(false, SIGNAL));
    this.ray = new Mesh<BufferGeometry, ShaderMaterial>(ray, glowMaterial(false, new Color(2.6, 1.5, 0.7)));
    this.shells = Array.from({ length: 5 }, () => new Mesh<BufferGeometry, ShaderMaterial>(new SphereGeometry(1, 40, 20), glowMaterial(true, SIGNAL)));
    this.ripples = Array.from({ length: 5 }, () => new Mesh<BufferGeometry, ShaderMaterial>(new RingGeometry(0.8, 1, 96).rotateX(-Math.PI / 2), rippleMaterial()));
    for (const o of [this.beam, this.carrier, this.ray, ...this.shells, ...this.ripples]) {
      o.frustumCulled = false;
      o.renderOrder = 20;
      this.group.add(o);
    }
  }

  private add(o: Mesh, casts = false): void {
    o.frustumCulled = false;
    if (casts) o.layers.enable(CASTS);
    this.group.add(o);
  }

  /** Puts everything where the picture says. `aim` is where a held signal goes. Returns true when something that throws a shadow moved. */
  update(p: MeridianPicture, aim: Vec3, dt: number): boolean {
    const m = new Matrix4();
    const t = new Matrix4();
    // A part that stands as it stood needs nothing: only the ones that moved are laid again.
    const moved = new Set<string>();
    for (const part of p.parts.keys()) {
      const { p: at, q } = p.parts.get(part)!;
      const sum = at.x + at.y * 1.3 + at.z * 1.7 + q.x * 911 + q.y * 1013 + q.z * 1117 + q.w * 1223;
      if (this.poses.get(part) !== sum) moved.add(part);
      this.poses.set(part, sum);
    }
    for (const part of this.poses.keys())
      if (!p.parts.has(part)) {
        this.poses.delete(part);
        moved.add(part);
      }
    const setting = p.lensSet !== this.set;
    this.set = p.lensSet;
    const wrong = WRONG * 2 * (1 - p.lensSet);
    for (const b of this.blades) {
      let any = false;
      b.list.forEach(({ part, local, seed }, i) => {
        if (!setting && !moved.has(part)) return;
        any = true;
        const pose = p.parts.get(part);
        const off = (seed - 0.5) * wrong;
        b.mesh.setMatrixAt(i, pose ? place(m, pose).multiply(local).multiply(t.makeRotationX(off)) : NOWHERE);
        b.slat.setX(i, off);
      });
      if (!any) continue;
      b.mesh.instanceMatrix.needsUpdate = true;
      b.slat.needsUpdate = true;
    }
    for (const b of this.boxes) {
      let any = false;
      b.list.forEach(({ part, local }, i) => {
        if (!moved.has(part)) return;
        any = true;
        const pose = p.parts.get(part);
        b.mesh.setMatrixAt(i, pose ? place(m, pose).multiply(local) : NOWHERE);
      });
      if (any) b.mesh.instanceMatrix.needsUpdate = true;
    }
    const lit = p.lamps.filter((l) => l.lit).length;
    if (this.lamps && lit !== this.lampsLit) {
      this.lampsLit = lit;
      const { discs, halo } = this.lamps;
      for (let i = 0; i < discs.count; i++) discs.setX(i, i >= discs.count - lit ? 1 : 0);
      const power = halo.geometry.getAttribute('lit');
      for (let i = 0; i < power.count; i++) power.setX(i, i >= power.count - lit ? 1 : 0);
      discs.needsUpdate = power.needsUpdate = true;
    }

    const ring = p.parts.get('ring') ?? POSE0;
    const q = new Quaternion(ring.q.x, ring.q.y, ring.q.z, ring.q.w);
    this.keeper.position.set(p.keeper.at.x, p.keeper.at.y, p.keeper.at.z);
    this.keeper.quaternion.copy(q);
    this.keeperLight.position.copy(this.keeper.position).add(new Vector3(0, 0, -3.2).applyQuaternion(q));
    this.keeperLight.geometry.getAttribute('lit').setX(0, 0.25 + p.keeper.blink);
    this.keeperLight.geometry.getAttribute('lit').needsUpdate = true;

    // The crown's lamp stands on the house, and sends along the line the lens sees.
    const crown = new Vector3(CROWN_LAMP.x, CROWN_LAMP.y, CROWN_LAMP.z).applyQuaternion(q).add(new Vector3(ring.p.x, ring.p.y, ring.p.z));
    this.crownLight.position.copy(crown);
    this.crownLight.geometry.getAttribute('lit').setX(0, p.crown.lamp);
    this.crownLight.geometry.getAttribute('lit').needsUpdate = true;
    this.shine(this.beam, crown, new Vector3(0, 0, 1).applyQuaternion(q), 5, 9000, p.crown.beam);

    const tilted = p.parts.get('ramp');
    if (tilted) {
      place(this.ramp.matrix, tilted);
      this.ramp.matrixWorldNeedsUpdate = true;
    }
    this.pinion.children[0]!.rotation.z = p.pinion;
    // It throws the low sun across the water onto the drive's ear.
    const [from, to] = [new Vector3(RAMP_PIVOT.x + 8, 9, RAMP_PIVOT.z + 7), new Vector3(PINION_EYE.x, PINION_EYE.y, PINION_EYE.z)];
    this.shine(this.ray, from, to.clone().sub(from), 1.6, from.distanceTo(to), 0.5 * p.ray);
    this.stirred.update({ blows: (id) => !p.lulled.has(id), splashes: p.splashes, leap: p.leap }, dt);

    const v = p.voyager;
    this.shine(this.carrier, new Vector3(v.at.x, v.at.y, v.at.z), new Vector3(aim.x, aim.y, aim.z), 0.22, 90, v.carrier ? 0.5 + 0.2 * Math.sin(p.time * 9) : 0);
    const recent = p.waves.filter((w) => !w.carrier || w.age < 1.2);
    const show = (o: Mesh<BufferGeometry, ShaderMaterial>, w: (typeof recent)[number] | undefined, life: number, power: number, y?: number) => {
      o.visible = !!w && w.age < life;
      if (!o.visible) return;
      const r = w!.medium === 'structure' ? 4 + w!.age * 45 : Math.min(w!.radius, 1800);
      o.position.set(w!.origin.x, y ?? w!.origin.y, w!.origin.z);
      o.scale.setScalar(Math.max(r, 0.5));
      o.material.uniforms.uPower!.value = power * (1 - w!.age / life) ** 2;
    };
    const inWater = recent.filter((w) => w.medium === 'water').reverse();
    const about = recent.filter((w) => w.medium === 'air' || w.medium === 'structure').reverse();
    this.ripples.forEach((o, i) => show(o, inWater[i], 3, 0.8, 0.12));
    this.shells.forEach((o, i) => show(o, about[i], 1.6, 0.35));
    // The hanging blades sway for ever; their shadows are not worth the drawing.
    return [...moved].some((part) => !part.startsWith('hanging'));
  }

  private shine(o: Mesh<BufferGeometry, ShaderMaterial>, from: Vector3, dir: Vector3, width: number, length: number, power: number): void {
    o.visible = power > 0.002;
    if (!o.visible) return;
    o.position.copy(from);
    o.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize());
    o.scale.set(width, length, width);
    o.material.uniforms.uPower!.value = power;
  }
}
