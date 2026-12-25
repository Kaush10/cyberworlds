import {
  AdditiveBlending, BoxGeometry, BufferGeometry, Color, CylinderGeometry, DoubleSide, Euler, ExtrudeGeometry, Group, InstancedBufferAttribute, InstancedMesh,
  Matrix4, Mesh, MeshBasicMaterial, Path, type Points, Quaternion, RingGeometry, type ShaderMaterial, ShaderMaterial as Shader, Shape, ShapeGeometry, SphereGeometry, TorusGeometry, Vector2, Vector3,
} from 'three';
import { lampPoints, type Shared, stoneMaterial } from '../../render/matter';
import { CASTS } from '../../render/pipeline';
import { full } from '../../sim/people';
import { POSE0, type Pose, type Vec3 } from '../../sim/world/space';
import type { Solid } from '../../sim/world/types';
import type { MeridianPicture } from './picture';
import { CROWN_LAMP, DOOR, HOUSE } from './house';
import { DRIVE_AT, type MeridianPlan, PINION_EYE, SLAT } from './plan';
import { MULLIONS, tearEnd } from './ring';
import { brokenBlade, type MeridianStage } from './stage';
import { Plume } from './plume';

/**
 * What the play moves and the stage does not draw: every blade of the lens where the world has it, the drive's wheel, the
 * crown's lamp and its beam, the lit door under it, and the water a falling blade throws up. All of it is read from the
 * picture of one instant; it decides nothing.
 */

/** Boxes of the plan the stage has no shape for, and the matter each is of. The rest is the stage's own stone. */
const MATTER: Record<string, 'iron' | 'stone'> = { walkway: 'iron', 'fallen-lamp': 'iron' };
/** The drawn blade is this deep where the solid one is 28: its frame closes the gaps the light would come through. */
const DRAWN_DEPTH = 32;
/** How wrong a blade lies until the restart sets it, radians either way. */
const WRONG = 0.08;
const LAMPLIGHT = new Color(9, 4.6, 1.5);
/** The beam's reach and half its width, metres. */
const BEAM = { long: 9000, wide: 9 };

interface Blade { part: string; local: Matrix4; seed: number; length: number }

const quat = (e: Vec3) => new Quaternion().setFromEuler(new Euler(e.x, e.y, e.z, 'YZX'));
const place = (m: Matrix4, p: Pose) => m.compose(new Vector3(p.p.x, p.p.y, p.p.z), new Quaternion(p.q.x, p.q.y, p.q.z, p.q.w), new Vector3(1, 1, 1));
const localOf = (s: Solid) => new Matrix4().compose(new Vector3(s.at.x, s.at.y, s.at.z), s.rot ? quat(s.rot) : new Quaternion(), new Vector3(1, 1, 1));
const NOWHERE = new Matrix4().makeScale(0, 0, 0);
const seedOf = (i: number) => (Math.sin(i * 127.1 + 11.7) * 43758.5453) % 1;

/** Light in the air: brightest along the middle of a beam, and fading along it. */
function beamMaterial(color: Color): ShaderMaterial {
  return new Shader({
    uniforms: { uColor: { value: color }, uPower: { value: 0 } },
    vertexShader: /* glsl */ `varying vec3 vN; varying vec3 vW; varying vec2 vUv;
      void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `uniform vec3 uColor; uniform float uPower; varying vec3 vN; varying vec3 vW; varying vec2 vUv;
      void main() { float f = abs(dot(normalize(vN), normalize(cameraPosition - vW)));
        float a = f * f * f * (1.0 - vUv.y) * (1.0 - vUv.y) * smoothstep(15.0, 260.0, distance(cameraPosition, vW));
        gl_FragColor = vec4(uColor * uPower * a, 1.0); }`,
    transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
  });
}

/** The door in the house's west end, in ring space: a lit outline of one of their bodies. */
function doorway(): Mesh {
  const outline = Array.from({ length: 25 }, (_, i) => -1 + (i / 24) * 2);
  const face = new Shape([...outline.map((k) => new Vector2(-DOOR.wide * full(k), k * DOOR.half)), ...outline.reverse().map((k) => new Vector2(DOOR.wide * full(k), k * DOOR.half))]);
  const door = new Mesh(new ShapeGeometry(face), new MeshBasicMaterial({ color: new Color(2.6, 1.5, 0.62), side: DoubleSide }));
  door.rotation.y = -Math.PI / 2;
  door.position.set(-HOUSE.x - 0.12, HOUSE.base + DOOR.y, DOOR.z);
  return door;
}

/** What dresses the governor's house, in ring space: buttresses with tall lit windows between them, a cornice, and a low dome on its roof. */
function dressing(shared: Shared): Group {
  const stone = stoneMaterial(shared, { albedo: [0.36, 0.32, 0.26], grain: 0.8 });
  const patina = stoneMaterial(shared, { albedo: [0.05, 0.095, 0.085], sheen: 0.25, grain: 1 });
  const brass = stoneMaterial(shared, { albedo: [0.3, 0.17, 0.06], sheen: 0.4, grain: 0.5 });
  const lit = stoneMaterial(shared, { albedo: [0.2, 0.12, 0.05], emit: [2.3, 1.25, 0.46] });
  const { x: X, y: Y, z: Z } = HOUSE;
  const blocks: Matrix4[] = [], windows: Matrix4[] = [];
  const put = (list: Matrix4[], x: number, y: number, z: number, w: number, h: number, d: number) => list.push(new Matrix4().makeScale(w, h, d).setPosition(x, y, z));
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) * 11;
      put(blocks, x, Y / 2 - 1, side * (Z + 0.5), 2.6, Y - 2, 2.2);
      put(blocks, x, 3, side * (Z + 1), 4, 8, 3.4);
      if (i < 8) put(windows, x + 5.5, 19, side * (Z + 0.05), 2.4, 20, 0.5);
    }
    for (let i = 0; i < 5; i++) put(blocks, X + 0.5, Y / 2 - 1, (i - 2) * 14, 2.2, Y - 2, 2.6);
    for (let i = 0; i < 4; i++) put(windows, X + 0.05, 19, (i - 1.5) * 14, 0.5, 20, 2.8);
  }
  put(blocks, 0, Y - 1.6, 0, 2 * X + 5, 2.4, 2 * Z + 5);
  for (const [w, d] of [[52, 40], [44, 34]] as const) put(blocks, 0, Y + 2 + (52 - w) * 0.16, 0, w, 1.4, d);
  const copies = (list: readonly Matrix4[], matter: ShaderMaterial) => {
    const mesh = new InstancedMesh(new BoxGeometry(), matter, list.length);
    list.forEach((m, i) => mesh.setMatrixAt(i, m));
    return mesh;
  };
  const dome = new Mesh(new SphereGeometry(15, 32, 8, 0, 2 * Math.PI, 0, Math.PI / 2).scale(1, 0.55, 1), patina);
  dome.position.y = Y + 4;
  const hoop = new Mesh(new TorusGeometry(15.2, 0.7, 6, 40).rotateX(Math.PI / 2), brass);
  hoop.position.y = Y + 4.2;
  const group = new Group().add(copies(blocks, stone), copies(windows, lit), dome, hoop);
  group.position.y = HOUSE.base;
  return group;
}

/** Radius over the teeth of the drive's wheel, metres, and how many it has. */
const WHEEL = { r: 12, teeth: 54, thick: 5 };
/**
 * The drive as the sea has left it: the pinion that turned the ring, half drowned on the stump of its pier, its hub to
 * the sunset, where its ear is. Its first child is the wheel, which turns about z.
 */
function pinion(shared: Shared): Group {
  const iron = stoneMaterial(shared, { albedo: [0.075, 0.062, 0.05], sheen: 0.22, grain: 0.5 });
  // It stands under the leaning glass, where hardly any sky comes: its lamps light it.
  const stone = stoneMaterial(shared, { albedo: [0.4, 0.37, 0.31], emit: [0.042, 0.03, 0.017], grain: 0.9 });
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
  const brass = stoneMaterial(shared, { albedo: [0.24, 0.124, 0.042], emit: [0.12, 0.056, 0.016], sheen: 0.44, grain: 0.9 });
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
  // What is left of its pier: a stepped foot, and two leaning cheeks that hold the axle and let the evening through between them.
  const pier = new Group();
  const course = (r: number, high: number, y: number, matter = stone) => {
    const c = new Mesh(new CylinderGeometry(r, r * 1.07, high, 8).rotateY(Math.PI / 8), matter);
    c.position.y = y;
    pier.add(c);
  };
  course(8.9, 9, -8.4);
  course(7.9, 2.6, -2.8);
  course(8.2, 0.35, -1.35, stoneMaterial(shared, { albedo: [0.24, 0.124, 0.042], emit: [2.4, 1.15, 0.36] }));
  course(6.7, 1.8, -0.4);
  for (const side of [-1, 1]) {
    const cheek = new CylinderGeometry(1.5, 3.1, 11 + side, 4, 5).rotateY(Math.PI / 4).scale(0.62, 1, 1.35);
    const at = cheek.getAttribute('position');
    // The weather has had its way with their tops.
    for (let i = 0; i < at.count; i++) if (at.getY(i) > 4.5) at.setY(i, at.getY(i) - 1.5 + 1.4 * Math.sin(at.getX(i) * 2.3 + at.getZ(i) * 1.7 + side));
    cheek.computeVertexNormals();
    const stands = new Mesh(cheek, stone);
    stands.position.set(side * 3.9, 4.6, 0);
    stands.rotation.z = side * 0.15;
    pier.add(stands);
  }
  const axle = new Mesh(new CylinderGeometry(1.15, 1.15, 14, 16).rotateX(Math.PI / 2), brass);
  axle.position.z = -3.4;
  pier.add(axle);
  pier.position.z = 9.5;
  const group = new Group().add(wheel, hub, pier);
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
  private readonly crownLight: Points;
  private readonly beam: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly pinion: Group;
  private readonly door = doorway();
  private readonly plume: Plume;
  private readonly poses = new Map<string, number>();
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
    const lying = new Set(plan.slats.filter((s) => s.still).map((s) => s.id));
    for (const s of plan.slats)
      if (lying.has(s.id)) {
        const to = torn.has(s.id) ? lists.broken : lists.whole;
        to.push({ part: 'ring', seed: Math.abs(seedOf(to.length + (to === lists.whole ? 0 : 500))), length: s.x1 - s.x0, local: new Matrix4().makeTranslation((s.x0 + s.x1) / 2, s.row, 0).scale(new Vector3(s.x1 - s.x0, DRAWN_DEPTH / 32, 1)) });
      }
    const iron: { part: string; local: Matrix4 }[] = [];
    const shoeList: { part: string; local: Matrix4 }[] = [];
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
      for (const x of torn.has(s.id) ? [s.x0 + 2] : [s.x0 + 2, s.x1 - 2]) shoeList.push({ part: 'ring', local: new Matrix4().makeTranslation(x, s.row, 0).scale(new Vector3(4, 5, 6)) });
    for (const [geo, mat, list] of [[new BoxGeometry(1, 32, 0.4), glass, lists.whole], [brokenBlade(), glass, lists.broken]] as const) {
      const slat = new InstancedBufferAttribute(new Float32Array(list.flatMap((b) => [(b.seed - 0.5) * 2 * WRONG, b.seed, b.length])), 3);
      geo.setAttribute('aSlat', slat);
      const mesh = new InstancedMesh(geo, mat, list.length);
      mesh.renderOrder = 5;
      this.blades.push({ mesh, list, slat });
      stage.scenery.shell.push(mesh);
      this.add(mesh, true);
    }
    // Iron here is the lens's own, bevelled and worn as its shoes are. Blade shoes are sub-pixel in mirrors and shadows.
    for (const [list, shape, mat, castsShadow, hideInMirror] of [
      [iron, shoes!.geometry, shoes!.material, true, false],
      [shoeList, shoes!.geometry, shoes!.material, false, true],
      [stone, new BoxGeometry(1, 1, 1), stoneMaterial(shared, { albedo: [0.42, 0.4, 0.36], grain: 0.8 }), true, false],
    ] as const) {
      const mesh = new InstancedMesh(shape, mat, list.length);
      this.boxes.push({ mesh, list });
      this.add(mesh, castsShadow);
      if (hideInMirror) stage.onMirror((on) => void (mesh.visible = !on));
    }

    this.crownLight = lampPoints(shared, [0, 0, 0], 22, LAMPLIGHT, [0]);
    this.plume = new Plume(shared);
    this.group.add(this.crownLight, this.plume.mesh);
    lens.parent!.add(this.door, dressing(shared));

    this.pinion = pinion(shared);
    this.pinion.traverse((o) => o instanceof Mesh && o.layers.enable(CASTS));
    this.group.add(this.pinion);

    this.beam = new Mesh<BufferGeometry, ShaderMaterial>(new CylinderGeometry(1, 1, 1, 20, 1, true).translate(0, 0.5, 0), beamMaterial(new Color(3.2, 2.2, 1.1)));
    this.beam.frustumCulled = false;
    this.beam.renderOrder = 20;
    this.group.add(this.beam);
  }

  private add(o: Mesh, casts = false): void {
    o.frustumCulled = false;
    if (casts) o.layers.enable(CASTS);
    this.group.add(o);
  }

  /** Puts everything where the picture says. Returns true when something that throws a shadow moved. */
  update(p: MeridianPicture): boolean {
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
    const ring = p.parts.get('ring') ?? POSE0;
    const q = new Quaternion(ring.q.x, ring.q.y, ring.q.z, ring.q.w);

    // The crown's lamp stands on the house, and sends along the line the lens sees.
    const crown = new Vector3(CROWN_LAMP.x, CROWN_LAMP.y, CROWN_LAMP.z).applyQuaternion(q).add(new Vector3(ring.p.x, ring.p.y, ring.p.z));
    this.crownLight.position.copy(crown);
    this.crownLight.geometry.getAttribute('lit').setX(0, p.crown.lamp);
    this.crownLight.geometry.getAttribute('lit').needsUpdate = true;
    this.beam.visible = p.crown.beam > 0.002;
    this.beam.position.copy(crown);
    this.beam.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(0, 0, 1).applyQuaternion(q));
    this.beam.scale.set(BEAM.wide, BEAM.long, BEAM.wide);
    this.beam.material.uniforms.uPower!.value = p.crown.beam;

    this.pinion.children[0]!.rotation.z = p.pinion;
    this.plume.update(p.splashes);
    // The hanging blades sway for ever; their shadows are not worth the drawing.
    return [...moved].some((part) => !part.startsWith('hanging'));
  }
}
