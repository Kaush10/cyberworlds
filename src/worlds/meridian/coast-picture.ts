import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Euler, Float32BufferAttribute, Frustum, Group, InstancedMesh,
  type Material, Matrix4, Mesh, type Object3D, type PerspectiveCamera, Quaternion, type ShaderMaterial, Sphere, Vector3,
} from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { lampPoints, type Shared, stoneMaterial } from '../../render/matter';
import { CASTS } from '../../render/pipeline';
import { ranges } from '../../render/ranges';
import type { Shore } from '../../render/shore';
import { smooth } from '../../sim/world/space';
import { COAST, type Isle, onIsle, type Piece, section, type Site, wayTo } from './coast';
import { fallMatter, FLARE, kitMatter, landMatter } from './coast-matter';
import { RING } from './ring';

/** From how far off an isle is drawn by its plainer pieces, past its own shore, metres. */
const PLAIN = 620;
const FAR = 1;
/** All the lights burn, metres down the fairway. */
export const LIT = 1e5;

/** An isle's ground: rings of points that follow its terraces, so every edge that was cut stays an edge. */
function ground(isle: Isle, around: number, between: number): BufferGeometry {
  const cuts = Array.from({ length: around }, (_, i) => {
    const a = (i / around) * 2 * Math.PI;
    return { a, cut: section(isle, a) };
  });
  const knots = cuts[0]!.cut.out.length;
  const at: number[] = [], normal: number[] = [], look: number[] = [], uv: number[] = [], index: number[] = [];
  const side = new Vector3(), down = new Vector3(), n = new Vector3();
  const point = (i: number, k: number, t: number) => {
    const { a, cut } = cuts[(i + around) % around]!;
    return onIsle(isle, a, cut.out[k]! + (cut.out[k + 1]! - cut.out[k]!) * t, cut);
  };
  for (let k = 0; k < knots - 1; k++) {
    const riser = k >= 6 && k % 2 === 0 && k < 6 + 2 * isle.steps;
    const rows = riser ? 1 + Number(between > 1) : k < 5 ? 1 + Number(between > 1) : between;
    for (let r = 0; r < rows; r++) {
      const first = at.length / 3;
      for (const t of [r / rows, (r + 1) / rows]) for (let i = 0; i <= around; i++) {
        const p = point(i, k, t), { cut } = cuts[i % around]!;
        const [l, m] = [point(i - 1, k, t), point(i + 1, k, t)];
        const [o, q] = [point(i, k, Math.max(t - 0.3, 0)), point(i, k, Math.min(t + 0.3, 1))];
        n.crossVectors(down.set(q.x - o.x, q.y - o.y, q.z - o.z), side.set(m.x - l.x, m.y - l.y, m.z - l.z)).normalize();
        if (n.y < 0) n.negate();
        if (n.lengthSq() < 0.5) n.set(0, 1, 0);  // the very top, where the ring is a point
        at.push(p.x, p.y, p.z);
        normal.push(n.x, n.y, n.z);
        const foot = cut.y[k]!, high = riser ? cut.y[k + 1]! - foot : 0;
        // Dark in the corner at the foot of a wall, on the wall and on the floor before it.
        const under = !riser && k >= 7 && k + 1 < knots - 1 ? 1 - 0.42 * t ** 5 : 1;
        look.push(riser ? 0.55 + 0.45 * t : under, cut.wild, high, isle.town ? 1 : 0);
        const reach = Math.hypot(p.x - isle.x, p.z - isle.z);
        uv.push((i / around) * 2 * Math.PI * isle.r * Math.round((cut.out[k]! + 0.08) * 6) / 6, riser ? p.y - foot : reach);
      }
      for (let i = 0; i < around; i++) {
        const a = first + i, b = a + around + 1;
        index.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(at, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setAttribute('aLand', new Float32BufferAttribute(look, 4));
  g.setIndex(index);
  g.computeBoundingSphere();
  return g;
}

/** Threads of water from a broken channel, off its lip and down to the sea. */
function falls(sites: readonly Site[]): BufferGeometry {
  const at: number[] = [], normal: number[] = [], uv: number[] = [], index: number[] = [];
  const steps = 14;
  for (const { lip, yaw, wide } of sites.flatMap((s) => s.falls)) {
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    const first = at.length / 3;
    const last = Math.sqrt((2 * lip.y) / 9.81);
    for (let j = 0; j <= steps; j++) {
      const t = (j / steps) * last, u = 6.5 * t, half = (wide / 2) * (1 + 0.9 * (j / steps) ** 2);
      for (const side of [-1, 1]) {
        at.push(lip.x + u * c + side * half * s, lip.y - 4.905 * t * t, lip.z - u * s + side * half * c);
        normal.push(c, 0.2, -s);
        uv.push((side + 1) / 2, (4.905 * t * t) / 90);
      }
      if (j) index.push(first + 2 * j - 2, first + 2 * j - 1, first + 2 * j, first + 2 * j, first + 2 * j - 1, first + 2 * j + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(at, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

/** Copies of one piece: room for all of them, and only as many drawn as are wanted. */
class Copies {
  readonly mesh: InstancedMesh;
  constructor(g: BufferGeometry, m: Material, room: number) {
    this.mesh = new InstancedMesh(g, m, room);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }
  lay(rows: readonly Float32Array[]) {
    let n = 0;
    for (const r of rows) {
      (this.mesh.instanceMatrix.array as Float32Array).set(r, n);
      n += r.length;
    }
    this.mesh.count = n / 16;
    this.mesh.visible = n > 0;
    this.mesh.instanceMatrix.clearUpdateRanges();
    this.mesh.instanceMatrix.addUpdateRange(0, n);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

const KIT = `${import.meta.env.BASE_URL}harbour/coast.glb`;

async function loadKit(): Promise<Map<string, BufferGeometry>> {
  const kit = new Map<string, BufferGeometry>();
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(KIT);
  scene.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    // Two pieces that came out alike share one shape.
    const g = o.geometry as BufferGeometry;
    if (g.hasAttribute('color')) g.setAttribute('aLook', g.getAttribute('color')).deleteAttribute('color');
    let named: Object3D = o;
    while (!named.name && named.parent) named = named.parent;
    kit.set(named.name, g);
  });
  return kit;
}

/** The islands, their towns and aqueducts, drawn finely where the eye is and plainly elsewhere, in the mirror and in the shadow. */
export class Coast {
  readonly group = new Group();
  readonly shore: Shore;
  private readonly fine = new Group();
  private readonly plain = new Group();
  private readonly mirrorPlain = new Group();
  private readonly pieces: { near: Copies; far: Copies; mirror: Copies; rows: (Float32Array | undefined)[] }[] = [];
  private readonly grounds: ({ near: Mesh; far: Mesh; mirror: Mesh } | undefined)[];
  private readonly balls = COAST.sites.map((s) => new Sphere(new Vector3(s.at.x, s.at.y, s.at.z), s.radius));
  private readonly mirrorBall = new Sphere();
  private shown = '';
  /** How far down the fairway each light stands. */
  private readonly lights: { ways: Float32Array; lit: BufferAttribute }[];
  private readonly kindled = { value: LIT };
  private readonly frustum = new Frustum();
  private readonly mirrorFrustum = new Frustum();
  private readonly view = new Matrix4();
  private readonly flipY = new Matrix4().makeScale(1, -1, 1);
  private readonly scratchRows: Float32Array[] = [];

  private constructor(shared: Shared, kit: Map<string, BufferGeometry>) {
    const stuff = kitMatter(shared, this.kindled), land = landMatter(shared);
    const { sites } = COAST;
    const [m, q, e] = [new Matrix4(), new Quaternion(), new Euler()];
    const rows = new Map<Piece, (Float32Array | undefined)[]>();
    sites.forEach((site, i) => {
      const own = new Map<Piece, number[]>();
      for (const { piece, at, yaw, size } of site.placed) {
        m.compose(new Vector3(at.x, at.y, at.z), q.setFromEuler(e.set(0, yaw, 0)), new Vector3(size.x, size.y, size.z));
        own.has(piece) || own.set(piece, []);
        own.get(piece)!.push(...m.elements);
      }
      for (const [piece, list] of own) {
        rows.has(piece) || rows.set(piece, new Array(sites.length).fill(undefined));
        rows.get(piece)![i] = new Float32Array(list);
      }
    });
    for (const [piece, list] of rows) {
      const room = list.reduce((n, r) => n + (r ? r.length / 16 : 0), 0);
      const [g, plain] = [kit.get(piece)!, kit.get(`${piece}-far`)!];
      const near = new Copies(g, stuff, room), far = new Copies(plain, stuff, room), mirror = new Copies(plain, stuff, room), all = new Copies(plain, stuff, room);
      all.lay(list.filter((r) => r !== undefined));
      this.fine.add(near.mesh, far.mesh);
      this.mirrorPlain.add(mirror.mesh);
      this.plain.add(all.mesh);
      this.pieces.push({ near, far, mirror, rows: list });
    }
    this.grounds = sites.map(({ isle }) => {
      if (!isle) return undefined;
      const near = new Mesh(ground(isle, isle.r > 160 ? 132 : 84, 3), land), far = new Mesh(ground(isle, 44, 1), land), mirror = new Mesh(far.geometry, land);
      near.frustumCulled = far.frustumCulled = mirror.frustumCulled = false;
      this.fine.add(near, far);
      this.mirrorPlain.add(mirror);
      this.plain.add(new Mesh(far.geometry, land));
      return { near, far, mirror };
    });
    // The plain ones alone throw shadows; mirrors use the frustum-culled mirrorPlain set.
    for (const o of this.plain.children) o.layers.set(CASTS);
    this.mirrorPlain.visible = false;
    // Close to, the windows themselves are lit; from afar each is a spark. The lanterns have a warm air about them.
    const glimmer = lampPoints(shared, sites.flatMap((s) => s.lights.flatMap(({ x, y, z }) => [x, y, z])), 0.5, new Color(7, 3.1, 0.95));
    (glimmer.material as ShaderMaterial).uniforms.uGrow!.value = 2.6;
    const lanterns = sites.flatMap((s) => s.placed.flatMap(({ piece, at, size }) => (piece === 'lantern' ? [at.x, at.y + 18 * size.y, at.z] : [])));
    const halo = lampPoints(shared, lanterns, 17, new Color(0.62, 0.27, 0.075));
    this.lights = [glimmer, halo].map(({ geometry }) => {
      const at = geometry.getAttribute('position');
      return { ways: Float32Array.from({ length: at.count }, (_, i) => wayTo(at.getX(i), at.getZ(i))), lit: geometry.getAttribute('lit') as BufferAttribute };
    });
    this.group.add(this.fine, this.mirrorPlain, this.plain, new Mesh(falls(sites), fallMatter(shared)), glimmer, halo);
    this.group.name = 'coast';
    const walls = sites.flatMap((s) => s.placed.flatMap(({ piece, at, size }): [number, number, number][] =>
      piece === 'foot' ? [[at.x, at.z, 21 * size.x]] : piece === 'lantern' ? [[at.x, at.z, 6]] : piece.startsWith('rock') && at.y < 1.5 && at.y + size.y * 0.7 > 0.4 ? [[at.x, at.z, size.x * 1.05]] : []));
    for (const { lip, yaw } of sites.flatMap((s) => s.falls)) {
      const out = 6.5 * Math.sqrt((2 * lip.y) / 9.81);
      walls.push([lip.x + out * Math.cos(yaw), lip.z - out * Math.sin(yaw), 7]);
    }
    this.shore = { ground: this.grounds.flatMap((g) => (g ? [g.near] : [])), walls, over: [800, 500, 3300] };
  }

  static async load(shared: Shared): Promise<Coast> {
    return new Coast(shared, await loadKit());
  }

  /** Chooses what is drawn finely, plainly or not at all from this eye. */
  seenFrom(camera: PerspectiveCamera): void {
    camera.updateMatrixWorld();
    this.view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.view, camera.coordinateSystem, camera.reversedDepth);
    this.mirrorFrustum.setFromProjectionMatrix(this.view.multiply(this.flipY), camera.coordinateSystem, camera.reversedDepth);
    let now = '';
    const how = new Uint8Array(this.balls.length);
    const inMirror = new Uint8Array(this.balls.length);
    for (let i = 0; i < this.balls.length; i++) {
      const b = this.balls[i]!;
      const direct = this.frustum.intersectsSphere(b);
      const h = !direct ? 2 : b.distanceToPoint(camera.position) > PLAIN ? FAR : 0;
      this.mirrorBall.center.copy(b.center);
      this.mirrorBall.radius = b.radius + 10;
      const m = direct || this.mirrorFrustum.intersectsSphere(this.mirrorBall) ? 1 : 0;
      how[i] = h;
      inMirror[i] = m;
      now += String(h * 2 + m);
    }
    if (now === this.shown) return;
    this.shown = now;
    this.grounds.forEach((g, i) => {
      if (!g) return;
      g.near.visible = how[i] === 0;
      g.far.visible = how[i] === FAR;
      g.mirror.visible = inMirror[i] === 1;
    });
    const out = this.scratchRows;
    for (const { near, far, mirror, rows } of this.pieces) {
      out.length = 0;
      for (let i = 0; i < rows.length; i++) if (rows[i] && how[i] === 0) out.push(rows[i]!);
      near.lay(out);
      out.length = 0;
      for (let i = 0; i < rows.length; i++) if (rows[i] && how[i] === FAR) out.push(rows[i]!);
      far.lay(out);
      out.length = 0;
      for (let i = 0; i < rows.length; i++) if (rows[i] && inMirror[i] === 1) out.push(rows[i]!);
      mirror.lay(out);
    }
  }

  /** The lights burn as far as `metres` down the fairway, and flare where they have just caught. */
  kindle(metres: number): void {
    if (metres === this.kindled.value) return;
    this.kindled.value = metres;
    for (const { ways, lit } of this.lights) {
      ways.forEach((way, i) => {
        const past = metres - way;
        lit.setX(i, 0.22 + 0.78 * smooth(past / 90) + FLARE * Math.exp(-(((past - 170) / 130) ** 2)));
      });
      lit.needsUpdate = true;
    }
  }

  /** The water is too rough to show more than the plain shapes. */
  mirrored(on: boolean): void {
    this.fine.visible = !on;
    this.mirrorPlain.visible = on;
  }
}

/** The hills round the bay: three ranges, each showing through the passes of the one before it. */
export function headlands(shared: Shared): Mesh {
  const hills = ranges([{ far: 4700, high: 390, seed: 3, pass: 0.12 }, { far: 7700, high: 930, seed: 1.3, pass: 0.12 }, { far: 14500, high: 2500, seed: 4.1, pass: 0.02 }]);
  // The furthest stand only behind the sunset: the south is open sea.
  const at = hills.getAttribute('position');
  for (let i = 0; i < at.count; i++) if (Math.hypot(at.getX(i), at.getZ(i)) > 12500) at.setY(i, at.getY(i) - 3000 * smooth((at.getZ(i) + 6000) / 7000));
  const mesh = new Mesh(hills, stoneMaterial(shared, { albedo: [0.17, 0.125, 0.125], grain: 0.7 }));
  mesh.name = 'headlands';
  return mesh;
}

/** The divisions round the ring's seaward face, opposite the keeper's lamps. They kindle as it rises. */
export function divisions(shared: Shared): { ticks: InstancedMesh; kindle: (rise: number, flare: number) => void } {
  const matter = stoneMaterial(shared, { albedo: [0.26, 0.1, 0.04], emit: [6, 2.2, 0.36] });
  const ticks = new InstancedMesh(new BoxGeometry(), matter, 360);
  const r = (RING.outer + RING.inner) / 2;
  for (let i = 0; i < ticks.count; i++) {
    const a = (i * Math.PI) / 180;
    ticks.setMatrixAt(i, new Matrix4().makeRotationZ(a).scale(new Vector3(i % 5 ? 9 : 33, 3.3, 2)).setPosition(r * Math.cos(a), RING.centreY + r * Math.sin(a), RING.width / 2 + 1));
  }
  return { ticks, kindle: (rise, flare) => matter.uniforms.uEmit!.value.setRGB(5 + 9 * rise, 1.8 + 13 * rise, 0.28 + 9 * rise).multiplyScalar(1 + 4 * flare) };
}
