import {
  AdditiveBlending, BoxGeometry, BufferGeometry, Color, CylinderGeometry, DoubleSide, Euler, Group, InstancedBufferAttribute, InstancedMesh, LatheGeometry,
  Matrix3, Matrix4, Mesh, type Object3D, type Points, Quaternion, RingGeometry, type ShaderMaterial, ShaderMaterial as Shader, SphereGeometry, Vector2, Vector3,
} from 'three';
import { lampPoints, glassMaterial, type Shared, stoneMaterial } from '../../render/matter';
import { CASTS } from '../../render/pipeline';
import { DEG, POSE0, type Pose, type Vec3 } from '../../sim/world/space';
import type { Solid } from '../../sim/world/types';
import type { MeridianPicture } from './picture';
import { BAYS } from './panes';
import { GIMBAL, LIT_NOW, SLAT } from './plan';
import { MULLIONS, tearEnd } from './ring';
import { brokenBlade, type MeridianStage } from './stage';
import type { MeridianPlan } from './world';

/**
 * What the play moves and the stage does not draw: every blade of the lens where the world has it, the house on its
 * gimbal, the shards, the people, the signal, the crown's lamp. All of it is read from the picture of one
 * instant; it decides nothing.
 */

/** Boxes of the plan the stage has no shape for, and the matter each is of. The rest is the stage's own stone. */
const MATTER: Record<string, 'iron' | 'stone'> = { 'gimbal-arm': 'stone', walkway: 'iron', shoe: 'iron', 'fallen-lamp': 'iron', 'pinion-house': 'stone' };
/** The drawn blade is this deep where the solid one is 28: its frame closes the gaps the light would come through. */
const DRAWN_DEPTH = 32;
/** How wrong a blade lies until the restart sets it, radians either way. */
const WRONG = 0.08;
/** The crown house was modelled standing in the ring's plane, its floor at this height there. */
const HOUSE_BASE = 1996;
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

export class MeridianThings {
  private readonly group = new Group();
  private readonly blades: { mesh: InstancedMesh; list: readonly Blade[]; slat: InstancedBufferAttribute }[] = [];
  private readonly boxes: { mesh: InstancedMesh; list: { part: string; local: Matrix4 }[] }[] = [];
  private readonly house: Object3D | undefined;
  private readonly people: InstancedMesh;
  private readonly keeper: Mesh;
  private readonly keeperLight: Points;
  private readonly crownLight: Points;
  private readonly beam: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly carrier: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly shells: Mesh<BufferGeometry, ShaderMaterial>[];
  private readonly ripples: Mesh<BufferGeometry, ShaderMaterial>[];
  private readonly lamps: { discs: InstancedBufferAttribute; halo: Points } | undefined;
  private readonly poses = new Map<string, number>();
  private lampsLit = LIT_NOW;
  private set = -1;
  /** The story's eye has come clear of the house. */
  private out = false;

  constructor(private readonly stage: MeridianStage, shared: Shared, plan: MeridianPlan) {
    const root = stage.scenery.group;
    root.add(this.group);

    // The blades: the stage's own glass and shapes, laid by the plan, so what is seen is what can be hit and turned.
    const lens = root.getObjectByName('lens')!;
    const [whole, broken, , shoes] = lens.children as InstancedMesh[];
    const glass = whole!.material as ShaderMaterial;
    for (const o of [whole!, broken!, shoes!]) o.visible = false;
    const flat = new Matrix4().makeRotationX(-Math.PI / 2);
    const lists: Record<'whole' | 'broken' | 'shard', Blade[]> = { whole: [], broken: [], shard: [] };
    const blade = (part: string, s: Solid, to: Blade[]) =>
      to.push({ part, seed: Math.abs(seedOf(to.length + (to === lists.whole ? 0 : 500))), length: s.size.x, local: localOf(s).multiply(flat).scale(new Vector3(s.size.x, (s.size.z / SLAT.depth) * (to === lists.shard ? 0.9 : DRAWN_DEPTH / 32), 1)) });
    const torn = new Set(plan.slats.filter((s) => tearEnd(s.row) !== null && !MULLIONS.some((m) => Math.abs(m - s.x1) < 9) && s.x1 < 1290).map((s) => s.id));
    const iron: { part: string; local: Matrix4 }[] = [];
    const stone: typeof iron = [];
    for (const part of plan.parts)
      for (const s of part.solids) {
        if (s.is === 'slat') {
          blade(part.id, s, torn.has(part.id) || part.id.startsWith('hanging') ? lists.broken : lists.whole);
        } else if (s.is === 'shard') blade(part.id, s, lists.shard);
        const matter = MATTER[s.is ?? ''];
        if (matter) (matter === 'iron' ? iron : stone).push({ part: part.id, local: localOf(s).scale(new Vector3(s.size.x, s.size.y, s.size.z)) });
      }
    for (const s of plan.slats)
      for (const x of torn.has(s.id) ? [s.x0 + 2] : [s.x0 + 2, s.x1 - 2]) iron.push({ part: 'ring', local: new Matrix4().makeTranslation(x, s.row, 0).scale(new Vector3(4, 5, 6)) });
    // A shard lies apart from the lens: it shows its strip of the field as if the sea were the ring's plane.
    const shardGlass = glassMaterial(shared, 0, 1410, new Matrix3().set(1, 0, 0, 0, 0, -1, 0, 1, 0), { value: 2.2 });
    for (const [geo, mat, list] of [[new BoxGeometry(1, 32, 0.4), glass, lists.whole], [brokenBlade(), glass, lists.broken], [brokenBlade(), shardGlass, lists.shard]] as const) {
      const slat = new InstancedBufferAttribute(new Float32Array(list.flatMap((b) => [(b.seed - 0.5) * 2 * WRONG, b.seed, b.length])), 3);
      geo.setAttribute('aSlat', slat);
      const mesh = new InstancedMesh(geo, mat, list.length);
      mesh.renderOrder = 5;
      this.blades.push({ mesh, list, slat });
      this.add(mesh, true);
    }
    // Iron here is the lens's own, bevelled and worn as its shoes are.
    for (const [list, shape, mat] of [[iron, shoes!.geometry, shoes!.material], [stone, new BoxGeometry(1, 1, 1), stoneMaterial(shared, { albedo: [0.42, 0.4, 0.36], grain: 0.8 })]] as const) {
      const mesh = new InstancedMesh(shape, mat, list.length);
      this.boxes.push({ mesh, list });
      this.add(mesh, true);
    }

    // The house at the crown hangs level: taken off the ring it was modelled on and hung from the gimbal.
    this.house = root.getObjectByName('crown');
    if (this.house) {
      this.group.add(this.house);
      this.house.matrixAutoUpdate = false;
      // The light baked for its old place is wrong here, and its walls are single sheets that the player goes inside.
      const wall = stoneMaterial(shared, { albedo: [0.42, 0.4, 0.36], grain: 0.8 });
      wall.side = DoubleSide;
      this.house.traverse((o) => o instanceof Mesh && (o.material = wall));
    }

    // The rim's lamps, which the stage lights once: here they go out and come back one by one.
    const rim = root.getObjectByName('rim-lamps');
    if (rim) this.lamps = { discs: (rim.children[1] as InstancedMesh).geometry.getAttribute('aSlat') as InstancedBufferAttribute, halo: rim.children[2] as Points };

    // Stand-ins: tall, cloaked, no faces.
    const cloak = new LatheGeometry([[0.02, 2.45], [0.13, 2.36], [0.15, 2.2], [0.09, 2.05], [0.27, 1.85], [0.3, 1.2], [0.42, 0.1], [0.4, 0]].map(([x, y]) => new Vector2(x, y)), 14);
    this.people = new InstancedMesh(cloak, stoneMaterial(shared, { albedo: [0.1, 0.085, 0.07] }), 8);
    this.add(this.people);
    this.keeper = new Mesh(new BoxGeometry(3.4, 2.4, 2.4), stoneMaterial(shared, { albedo: [0.06, 0.055, 0.05], sheen: 0.2 }));
    this.add(this.keeper);
    this.keeperLight = lampPoints(shared, [0, 0, 0], 2.4, new Color(40, 34, 22));
    this.crownLight = lampPoints(shared, [0, 0, 0], 22, LAMPLIGHT, [0]);
    this.group.add(this.keeperLight, this.crownLight);

    const ray = new CylinderGeometry(1, 1, 1, 20, 1, true).translate(0, 0.5, 0);
    this.beam = new Mesh<BufferGeometry, ShaderMaterial>(ray, glowMaterial(false, new Color(3.2, 2.2, 1.1)));
    this.carrier = new Mesh<BufferGeometry, ShaderMaterial>(ray, glowMaterial(false, SIGNAL));
    this.shells = Array.from({ length: 5 }, () => new Mesh<BufferGeometry, ShaderMaterial>(new SphereGeometry(1, 40, 20), glowMaterial(true, SIGNAL)));
    this.ripples = Array.from({ length: 5 }, () => new Mesh<BufferGeometry, ShaderMaterial>(new RingGeometry(0.8, 1, 96).rotateX(-Math.PI / 2), rippleMaterial()));
    for (const o of [this.beam, this.carrier, ...this.shells, ...this.ripples]) {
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
  update(p: MeridianPicture, aim: Vec3, eye: Vec3, staged: boolean): boolean {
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
    // The sheets of the bays stand as the world has turned them.
    const lens = p.parts.get('ring');
    BAYS.rows.forEach((row, i) => {
      const sheet = p.parts.get(`slat-${row}-c900`);
      if (lens && sheet) this.stage.bays.turn(i, 2 * (Math.atan2(sheet.q.x, sheet.q.w) - Math.atan2(lens.q.x, lens.q.w)));
    });
    const setting = p.lensSet !== this.set;
    this.set = p.lensSet;
    const wrong = WRONG * 2 * (1 - p.lensSet);
    for (const b of this.blades) {
      const lens = b !== this.blades[2];
      let any = false;
      b.list.forEach(({ part, local, seed }, i) => {
        if (!setting && !moved.has(part)) return;
        any = true;
        const pose = p.parts.get(part);
        const off = lens ? (seed - 0.5) * wrong : 0;
        b.mesh.setMatrixAt(i, pose ? place(m, pose).multiply(local).multiply(t.makeRotationX(off)) : NOWHERE);
        if (lens) b.slat.setX(i, off);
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
    // While the story takes the eye up out of the house, the house is not in its way.
    this.out = staged && (this.out || Math.hypot(eye.x - p.voyager.at.x, eye.y - p.voyager.at.y, eye.z - p.voyager.at.z) > 75);
    if (this.house) this.house.visible = !staged || this.out;
    this.house?.matrix.copy(place(m, p.parts.get('governor') ?? POSE0).multiply(t.makeTranslation(0, GIMBAL.y - 3.6 - HOUSE_BASE, GIMBAL.z)));

    const lit = p.lamps.filter((l) => l.lit).length;
    if (this.lamps && lit !== this.lampsLit) {
      this.lampsLit = lit;
      const { discs, halo } = this.lamps;
      for (let i = 0; i < discs.count; i++) discs.setX(i, i >= discs.count - lit ? 1 : 0);
      const power = halo.geometry.getAttribute('lit');
      for (let i = 0; i < power.count; i++) power.setX(i, i >= power.count - lit ? 1 : 0);
      discs.needsUpdate = power.needsUpdate = true;
    }

    p.people.forEach((one, i) => {
      m.makeTranslation(one.at.x, one.at.y, one.at.z).multiply(t.makeRotationY(one.yaw));
      if (one.pose === 'lie') m.multiply(t.makeRotationX(-80 * DEG));
      this.people.setMatrixAt(i, m);
    });
    this.people.instanceMatrix.needsUpdate = true;

    const ring = p.parts.get('ring') ?? POSE0;
    const q = new Quaternion(ring.q.x, ring.q.y, ring.q.z, ring.q.w);
    this.keeper.position.set(p.keeper.at.x, p.keeper.at.y, p.keeper.at.z);
    this.keeper.quaternion.copy(q);
    this.keeperLight.position.copy(this.keeper.position).add(new Vector3(0, 0, -3.2).applyQuaternion(q));
    this.keeperLight.geometry.getAttribute('lit').setX(0, 0.25 + p.keeper.blink);
    this.keeperLight.geometry.getAttribute('lit').needsUpdate = true;

    // The crown's lamp stands on the house, and sends along the line the lens sees.
    const crown = new Vector3(0, GIMBAL.y + 56, GIMBAL.z).applyQuaternion(q).add(new Vector3(ring.p.x, ring.p.y, ring.p.z));
    this.crownLight.position.copy(crown);
    this.crownLight.geometry.getAttribute('lit').setX(0, p.crown.lamp);
    this.crownLight.geometry.getAttribute('lit').needsUpdate = true;
    this.shine(this.beam, crown, new Vector3(0, 0, 1).applyQuaternion(q), 5, 9000, p.crown.beam);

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
