import { BufferAttribute, BufferGeometry, CatmullRomCurve3, DoubleSide, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, TubeGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CASTS } from '../../render/pipeline';
import { PLACE, REALM, type Realm, SURFACE } from './air';
import { WEATHER } from './ground';
import { SPAN } from './people';
import type { Shape } from './shape';

export type Raft = { mooring?: Vector3; at: [number, number, number, number]; size: number; seed: number; kind: number; fire: { now: number } | null };

type Level = 0 | 1 | 2;

const REED = 0;
const CORD = 1;
const LEAF = 2;

const tau = Math.PI * 2;
/** A chance that is the same each time. */
const chances = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const made = (g: BufferGeometry, mat: number, hang = 0): BufferGeometry => {
  const out = g.index ? g.toNonIndexed() : g;
  const n = out.getAttribute('position').count;
  const own = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) own.set([mat, hang], i * 2);
  for (const name of Object.keys(out.attributes)) if (name !== 'position' && name !== 'normal') out.deleteAttribute(name);
  out.setAttribute('aMat', new BufferAttribute(own, 2));
  return out;
};
const tube = (p: Vector3[], r: number, steps: number, sides: number, mat: number, closed = false) => made(new TubeGeometry(new CatmullRomCurve3(p, closed), steps, r, sides, closed), mat);

function turned(profile: [number, number][], sides: number, mat: number): BufferGeometry {
  const v: number[] = [];
  const index: number[] = [];
  for (const [r, h] of profile) for (let j = 0; j <= sides; j++) v.push(r * Math.cos((tau * j) / sides), h, r * Math.sin((tau * j) / sides));
  for (let i = 0; i < profile.length - 1; i++) for (let j = 0; j < sides; j++) {
    const a = i * (sides + 1) + j;
    index.push(a, a + sides + 1, a + 1, a + 1, a + sides + 1, a + sides + 2);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(v), 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return made(g, mat);
}

/** A leaf of the sea's own forest, hung by one end: long, with a wave down its edge. */
function leaf(x: number, y: number, z: number, long: number, wide: number, turn: number, seed: number, steps: number): BufferGeometry {
  const v: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= steps; i++) for (const s of [-1, 0, 1]) {
    const t = i / steps;
    const w = wide * (0.55 + 0.6 * Math.sin(Math.PI * Math.min(t * 0.9 + 0.12, 1))) * (t > 0.94 ? 0.5 : 1);
    const wave = 0.09 * Math.sin(t * 9 + seed * 20 + s * 1.4) * t;
    const a = s * w;
    v.push(x + Math.cos(turn) * a - Math.sin(turn) * wave, y - long * t, z + Math.sin(turn) * a + Math.cos(turn) * wave);
  }
  for (let i = 0; i < steps; i++) for (let k = 0; k < 2; k++) index.push(i * 3 + k, i * 3 + k + 3, i * 3 + k + 1, i * 3 + k + 1, i * 3 + k + 3, i * 3 + k + 4);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(v), 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return made(g, LEAF, 1);
}

/** Cord laid down in a heap by a body turning on its foot. */
function coil(x: number, z: number, R: number, turns: number, r: number, fine: boolean): BufferGeometry {
  const n = turns * (fine ? 14 : 7);
  const p = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const a = t * turns * tau;
    const q = R * (0.55 + 0.45 * Math.abs(Math.sin(t * 5.3)));
    return new Vector3(x + q * Math.cos(a), 0.46 + r + 0.3 * t * (turns / 6), z + q * Math.sin(a));
  });
  return tube(p, r, n, fine ? 5 : 3, CORD);
}

/** An arch to live under, as wide and high as one of them: hoops bent from foot to foot. */
const hoop = (x: number, z: number, half: number, high: number, r: number, fine: boolean, along = false) =>
  tube(Array.from({ length: 9 }, (_, i) => {
    const a = (i / 8) * Math.PI;
    const [u, h] = [half * Math.cos(a), 0.4 + high * Math.sin(a) ** 0.75];
    return along ? new Vector3(x, h, z + u) : new Vector3(x + u, h, z);
  }), r, fine ? 14 : 7, fine ? 6 : 3, CORD);

/**
 * A raft: a mat coiled from one long lashed bundle, as a body that turns about its own foot would lay it, six metres
 * from middle to rim. `level` 0 is drawn in full, 1 plainly, 2 as a far shape. Kinds: 0 a home, 1 leaf hung to dry, 2 a bare deck, 3 both, 4 where cord is made, 5 the near one.
 */
function raft(kind: number, level: Level): BufferGeometry {
  const fine = level === 0;
  const far = level === 2;
  const R = 6;
  const chance = chances(kind * 77 + 13);
  const sides = [44, 16, 9][level]!;
  const parts: BufferGeometry[] = [];
  const rings = [17, 6, 1][level]!;
  const mat: [number, number][] = [];
  for (let i = 0; i < rings; i++) for (const [f, h] of fine ? [[0, 0.3], [0.28, 0.43], [0.5, 0.46], [0.72, 0.43]] : [[0, 0.38], [0.5, 0.46]]) mat.push([Math.max(0.02, ((i + f!) * R) / rings), h!]);
  mat.push([R, 0.3]);
  parts.push(turned(mat, sides, REED));
  const ring = (h: number, q: number, w: number) => parts.push(tube(Array.from({ length: 16 }, (_, i) => new Vector3(q * Math.cos((i / 16) * tau), h + 0.03 * Math.sin(i * 2.7), q * Math.sin((i / 16) * tau))), w, sides, [8, 4, 3][level]!, REED, true));
  if (far) ring(0.36, R + 0.08, 0.5);
  else {
    ring(0.16, R + 0.15, 0.36);
    ring(0.55, R + 0.02, 0.3);
  }
  if (fine) ring(0.86, R + 0.05, 0.2);
  for (let i = 0; i < (fine ? 14 : 0); i++) {
    const a = (i / 14) * tau;
    parts.push(tube(Array.from({ length: 6 }, (_, k) => {
      const t = -1.4 + k * 0.6;
      const q = R + 0.05 + 0.46 * Math.cos(t);
      return new Vector3(q * Math.cos(a), 0.5 + 0.62 * Math.sin(t), q * Math.sin(a));
    }), 0.06, 8, 5, CORD));
  }
  if (kind === 0 || kind === 3) {
    const [L, high, half, off] = [R * 0.95, R * 0.42, R * 0.46, -R * 0.3];
    const zs = Array.from({ length: 6 }, (_, i) => -L / 2 + (L * i) / 5);
    const g = (z: number) => 1 - 0.3 * Math.abs((z / L) * 2) ** 2;
    if (!far) for (const z of zs) parts.push(hoop(off, z, half * g(z), high * g(z), 0.075, fine));
    // The roof: leaf laid over the hoops, sagging between them, open toward the fire.
    const v: number[] = [];
    const index: number[] = [];
    const m = far ? 5 : 13;
    const rows = [11, 6, 3][level]!;
    for (let i = 0; i < rows; i++) for (let j = 0; j < m; j++) {
      const z = -L / 2 + (L * i) / (rows - 1);
      const a = Math.PI * (0.22 + (0.78 * j) / (m - 1));
      const sag = fine && i % 2 === 1 ? 0.2 : 0;
      v.push(off + half * g(z) * Math.cos(a), 0.42 + high * g(z) * Math.sin(a) ** 0.75 - sag, z + 0.08 * Math.sin(j * 2.1 + i));
    }
    for (let i = 0; i < rows - 1; i++) for (let j = 0; j < m - 1; j++) {
      const a = i * m + j;
      index.push(a, a + 1, a + m, a + 1, a + m + 1, a + m);
    }
    const roof = new BufferGeometry();
    roof.setAttribute('position', new BufferAttribute(new Float32Array(v), 3));
    roof.setIndex(index);
    roof.computeVertexNormals();
    parts.push(made(roof, LEAF));
    if (fine) for (let i = 0; i < 9; i++) parts.push(leaf(off + half * 0.7, 0.4 + high * 0.72, -L / 2 + 0.5 + i * 0.62, 0.7 + 0.8 * chance(), 0.2, 1.3 + chance() * 0.5, chance(), 5));
  }
  if (kind === 1 || kind === 3) {
    // Leaf hung to dry over a line, as high as a crown can reach.
    if (!far) for (const z of [-R * 0.5, 0, R * 0.5]) parts.push(hoop(R * 0.45, z, 0.9, 2.3, 0.06, fine));
    if (!far) parts.push(tube([new Vector3(R * 0.45, 2.68, -R * 0.62), new Vector3(R * 0.45, 2.58, 0), new Vector3(R * 0.45, 2.68, R * 0.62)], 0.05, 6, fine ? 5 : 3, CORD));
    for (let z = -R * 0.52; z < R * 0.55; z += 0.52) if (chance() < 0.85) parts.push(leaf(R * 0.45, 2.62, z, 1.1 + chance() * 0.95, 0.24, 1.2 + chance() * 0.7, chance(), [9, 3, 1][level]!));
  }
  if (far) {
    // At that distance the rest is less than a point.
  } else if (kind === 4 || kind === 5) {
    // Cord is made here: heaps of it, one strand drawn from hoop to hoop, a mat begun from its middle.
    parts.push(hoop(-3.6, 0, 1.3, 2.5, 0.075, fine, true), hoop(3.2, -1.2, 1.2, 2.3, 0.07, fine, true));
    for (let i = 0; i < 4; i++) parts.push(tube([new Vector3(-3.6, 2.75 - i * 0.26, -0.5 + i * 0.3), new Vector3(-0.2, 2.35 - i * 0.24, -0.8 + i * 0.25), new Vector3(3.2, 2.55 - i * 0.26, -1.6 + i * 0.3)], 0.035, 8, fine ? 5 : 3, CORD));
    parts.push(coil(-1.4, 2.9, 0.95, 7, 0.07, fine), coil(1.0, 3.8, 0.7, 5, 0.06, fine));
    const begun: [number, number][] = [];
    for (let i = 0; i < 6; i++) begun.push([0.02 + i * 0.26, 0.5], [0.15 + i * 0.26, 0.6]);
    begun.push([1.6, 0.46]);
    const m = turned(begun, fine ? 28 : 12, REED);
    m.translate(-1.6, 0, -3.4);
    parts.push(m);
  } else parts.push(coil(2.4, -3.6, 0.75, 5, 0.06, fine));
  if (kind !== 5 && kind !== 2 && !far) {
    // A mat rolled up along the rim, and leaf spread flat on the deck.
    parts.push(tube([new Vector3(1.2, 0.72, 4.4), new Vector3(2.6, 0.72, 3.9), new Vector3(3.7, 0.72, 2.9)], 0.27, 6, fine ? 9 : 4, REED));
  }
  const g = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return g;
}

const VERT = /* glsl */ `
${PLACE}
attribute vec2 aMat;     // what it is made of; 1 for what hangs and swings
#ifndef ROPE
attribute vec4 iAt;      // place and heading
attribute vec4 iOwn;     // size, chance, light of its fire, how it bobs
#endif
uniform float uTime;
varying vec3 vN;
varying vec3 vOwn;
varying float vMat;
varying vec4 vFire;
varying float vSeed;
void main() {
  vMat = aMat.x;
#ifdef ROPE
  vN = normal; vOwn = position; vFire = vec4(0.0); vSeed = 0.3;
  place(position);
#else
  vec3 q = position;
  float seed = iOwn.y;
  // What hangs moves with the air.
  if (aMat.y > 0.5) q.xz += (2.7 - q.y) * vec2(0.10, 0.04) * sin(uTime * 1.3 + q.z * 1.7 + seed * 30.0);
  vOwn = position + seed * 17.0;
  float c = cos(iAt.w), s = sin(iAt.w);
  mat3 turn = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
  vec2 tilt = iOwn.w * 0.016 * vec2(sin(uTime * 0.7 + seed * 50.0), cos(uTime * 0.6 + seed * 70.0));
  vec3 w = turn * (q * iOwn.x);
  vN = turn * normal;
  vN = normalize(vN + vec3(-tilt.x, 0.0, -tilt.y) * vN.y);
  w.y += dot(tilt, w.xz) + iOwn.w * 0.05 * sin(uTime * 0.8 + seed * 90.0);
  vFire = vec4(iAt.xyz + turn * (vec3(1.9, 1.2, -0.2) * iOwn.x), iOwn.z);
  vSeed = seed;
  place(iAt.xyz + w);
#endif
}
`;

const FRAG = /* glsl */ `
${REALM}
${SURFACE}
${WEATHER}
varying vec3 vN;
varying vec3 vOwn;
varying float vMat;
varying vec4 vFire;
varying float vSeed;
void main() {
  drown();
  vec3 p = vP;
  vec3 n = normalize(vN), v = toEye();
  if (dot(n, v) < 0.0) n = -n;
  vec3 col;
  float through = 0.0;
  vec4 a = texture(uHeights, vOwn.xz * 0.23 + vOwn.y * 0.31), b = texture(uHeights, vOwn.xy * vec2(1.7, 0.6) + vOwn.z);
  if (vMat < 0.5) {
    // Reed, lashed: strands run round the mat.
    float r = length(vOwn.xz - vSeed * 17.0);
    float strand = texture(uHeights, vec2(r * 2.3, atan(vOwn.z - vSeed * 17.0, vOwn.x - vSeed * 17.0) * 0.8)).b;
    col = mix(vec3(0.055, 0.043, 0.028), vec3(0.165, 0.125, 0.074), part(strand * 0.7 + a.r * 0.5, 0.4, 0.75));
    float wet = 1.0 - smoothstep(0.05, 0.55, vOwn.y - vSeed * 17.0);
    col *= mix(1.0, 0.45, wet);
  } else if (vMat < 1.5) col = mix(vec3(0.10, 0.074, 0.042), vec3(0.21, 0.155, 0.088), b.b);
  else {
    col = mix(vec3(0.085, 0.078, 0.022), vec3(0.235, 0.165, 0.050), part(a.r * 0.6 + b.r * 0.5 + (vSeed - 0.5) * 0.2, 0.40, 0.74));
    through = 0.55;
  }
  vec3 lit = skyLit(n) * (0.20 + 0.35 * n.y) + through * 0.5 * skyLit(-n) + uStarLit * max(dot(n, uStarWay), 0.0);
  if (uSunCol.r > 0.0) {
    float c = dot(n, uSunDir);
    lit += uSunCol * (max(c, 0.0) + through * max(-c, 0.0)) * shadowVis(p + n * 0.1) / PI;
  }
  vec3 d = vFire.xyz - p;
  float q = dot(d, d), c = dot(n, d) * inversesqrt(max(q, 1e-4));
  lit += vec3(1.0, 0.42, 0.13) * vFire.w / (q + 0.6) * (max((c + 0.15) / 1.15, 0.0) + through * max(-c, 0.0));
  vec3 light = col * lit;
  // Reed is rough: it does not shine, however low it is looked along.
  float F = 0.02 + 0.03 * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0);
  vec3 r = reflect(-v, n);
  light += F * softSky(bearing(normalize(vec3(r.x, abs(r.y) + 0.05, r.z)))) * 0.6;
  gl_FragColor = vec4(airPath(light), 1.0);
}
`;

/** Metres to which a raft is drawn in full, and plainly. */
const REACH = [65, 220] as const;
/** How many of one kind there may be at each level. */
const ROOM = [40, 160, 420] as const;

/** The raft towns: every deck with its trade on it, moored to its neighbours with cord. */
export class Rafts {
  readonly group = new Group();
  /** Of each kind, its three levels. */
  private readonly shapes: { g: InstancedBufferGeometry; mesh: Mesh; at: InstancedBufferAttribute; own: InstancedBufferAttribute }[][];
  private readonly allShapes: { g: InstancedBufferGeometry; mesh: Mesh; at: InstancedBufferAttribute; own: InstancedBufferAttribute }[] = [];
  private readonly ropes: Mesh;
  private list: Raft[] = [];

  constructor(realm: Realm, private readonly shape: Shape, private readonly fires: readonly { x: number; y: number; z: number; now: number }[], private readonly shore: readonly Raft[]) {
    const material = new ShaderMaterial({ uniforms: realm, vertexShader: VERT, fragmentShader: FRAG, side: DoubleSide });
    const shade = new ShaderMaterial({ uniforms: realm, vertexShader: VERT, fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }', side: DoubleSide });
    this.shapes = [0, 1, 2, 3, 4, 5].map((kind) =>
      ([0, 1, 2] as const).map((level) => {
        const from = raft(kind, level);
        const g = new InstancedBufferGeometry();
        for (const [name, a] of Object.entries(from.attributes)) g.setAttribute(name, a);
        const at = new InstancedBufferAttribute(new Float32Array(ROOM[level] * 4), 4);
        const own = new InstancedBufferAttribute(new Float32Array(ROOM[level] * 4), 4);
        at.setUsage(DynamicDrawUsage);
        own.setUsage(DynamicDrawUsage);
        g.setAttribute('iAt', at);
        g.setAttribute('iOwn', own);
        g.instanceCount = 0;
        const m = new Mesh(g, material);
        m.customDepthMaterial = shade;
        m.frustumCulled = false;
        m.visible = false;
        // The farthest throw no shadow anyone could see.
        if (level < 2) m.layers.enable(CASTS);
        this.group.add(m);
        const entry = { g, mesh: m, at, own };
        this.allShapes.push(entry);
        return entry;
      }));
    this.ropes = new Mesh(new BufferGeometry(), new ShaderMaterial({ defines: { ROPE: 1 }, uniforms: realm, vertexShader: VERT, fragmentShader: FRAG, side: DoubleSide }));
    this.ropes.frustumCulled = false;
    this.group.add(this.ropes);
  }

  enter(scene: number, extra: readonly (readonly [Vector3, Vector3, number, number])[] = []) {
    const [first, count] = Array.from(this.shape.read('folk.spans').subarray(scene * SPAN + 4, scene * SPAN + 6)) as [number, number];
    const a = this.shape.floats('folk.rafts');
    this.list = Array.from({ length: count }, (_, k) => {
      const [x, y, z, R, yaw, kind, seed] = Array.from(a.subarray((first + k) * 7, (first + k + 1) * 7)) as [number, number, number, number, number, number, number];
      const fire = this.fires.find((f) => (f.x - x) ** 2 + (f.z + y) ** 2 < 9 && Math.abs(f.y - z) < 2) ?? null;
      return { at: [x, z, -y, yaw], size: R / 6, seed, kind, fire };
    });
    if (scene === 0) this.list.push(...this.shore);
    this.ropes.geometry.dispose();
    const cords: (readonly [Vector3, Vector3, number, number])[] = [...extra];
    this.list.forEach((p, i) => {
      if (p.mooring) {
        const centre = new Vector3(p.at[0], p.at[1] + 0.6, p.at[2]);
        const from = centre.addScaledVector(p.mooring.clone().sub(centre).normalize(), p.size * 6);
        cords.push([from, p.mooring, 0.27, 0.11]);
      }
      const near = this.list.map((q, j) => ({ q, j, d: Math.hypot(q.at[0] - p.at[0], q.at[2] - p.at[2]) })).filter((n) => n.j > i && n.d < 30).sort((m, n) => m.d - n.d).slice(0, 3);
      for (const { q, d } of near) {
        const u = new Vector3(q.at[0] - p.at[0], 0, q.at[2] - p.at[2]).divideScalar(d);
        const [from, to] = [new Vector3(p.at[0], p.at[1] + 0.6, p.at[2]).addScaledVector(u, p.size * 6), new Vector3(q.at[0], q.at[1] + 0.6, q.at[2]).addScaledVector(u, -q.size * 6)];
        cords.push([from, to, 0.1 + ((i * 0.618) % 1) * 0.35, 0.07]);
      }
    });
    this.ropes.visible = cords.length > 0;
    if (cords.length) this.ropes.geometry = mergeGeometries(cords.map(([from, to, sag, r]) => {
      const p = Array.from({ length: 6 }, (_, i) => from.clone().lerp(to, i / 5).add(new Vector3(0, -sag * 4 * (i / 5) * (1 - i / 5), 0)));
      return tube(p, r, 7, 4, CORD);
    }));
  }

  /** Sorts them into those near enough to draw in full and the rest. */
  update(eye: Vector3) {
    const hasAny = this.list.length > 0;
    this.group.visible = hasAny;
    if (!hasAny) return;
    for (let k = 0; k < this.allShapes.length; k++) this.allShapes[k]!.g.instanceCount = 0;
    for (let k = 0; k < this.list.length; k++) {
      const r = this.list[k]!;
      const d = Math.hypot(r.at[0] - eye.x, r.at[1] - eye.y, r.at[2] - eye.z);
      let level = d < REACH[0] ? 0 : d < REACH[1] ? 1 : 2;
      const s = this.shapes[r.kind]!;
      while (level < 2 && s[level]!.g.instanceCount >= ROOM[level]!) level++;
      const entry = s[level]!;
      const i = entry.g.instanceCount++;
      entry.at.setXYZW(i, r.at[0], r.at[1], r.at[2], r.at[3]);
      entry.own.setXYZW(i, r.size, r.seed, r.fire?.now ?? 0, 1);
    }
    for (let k = 0; k < this.allShapes.length; k++) {
      const entry = this.allShapes[k]!;
      const count = entry.g.instanceCount;
      entry.mesh.visible = count > 0;
      if (count > 0) {
        entry.at.clearUpdateRanges();
        entry.at.addUpdateRange(0, count * 4);
        entry.at.needsUpdate = true;
        entry.own.clearUpdateRanges();
        entry.own.addUpdateRange(0, count * 4);
        entry.own.needsUpdate = true;
      }
    }
  }
}
