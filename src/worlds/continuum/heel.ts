import { BufferAttribute, BufferGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Vector2, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PLACE, REALM, type Realm, SURFACE } from './air';
import { WEATHER } from './ground';
import type { Mark } from './weir';
import { BASIN } from './weir';

/** Where the arc's foot comes down in the basin: a wall, and over the town a vault laid in courses. East and north. */
const LINE = [[1560, 4720], [2150, 3900], [2560, 2900], [2700, 1500]] as const;

function foot(n: number): Mark[] {
  const at = (s: number) => {
    const r = 1 - s;
    const k = [r * r * r, 3 * s * r * r, 3 * s * s * r, s * s * s];
    return new Vector2(LINE.reduce((a, p, i) => a + p[0] * k[i]!, 0), LINE.reduce((a, p, i) => a + p[1] * k[i]!, 0));
  };
  let u = 0;
  const line = Array.from({ length: n }, (_, i) => {
    const p = at(i / (n - 1));
    if (i) u += p.distanceTo(at((i - 1) / (n - 1)));
    const along = at(Math.min(1, (i + 0.5) / (n - 1))).sub(at(Math.max(0, (i - 0.5) / (n - 1)))).normalize();
    return { u, at: p, along, inward: new Vector2(-along.y, along.x) };
  });
  // North of the town it bends back into the land.
  const p = line[0]!.at.clone();
  let way = Math.atan2(-line[0]!.along.y, -line[0]!.along.x);
  for (let i = 1; i <= BACK; i++) {
    way += 0.016;
    const d = new Vector2(Math.cos(way), Math.sin(way));
    p.addScaledVector(d, STEP);
    line.unshift({ u: -i * STEP, at: p.clone(), along: d.clone().negate(), inward: new Vector2(d.y, -d.x) });
  }
  return line;
}
const BACK = 60;
const STEP = 24;

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** How far out from the line, and how high over the basin: a worn plinth, the band of vents, then nine courses out over the water. */
const PROFILE: readonly (readonly [number, number])[] = [
  [-6, -14], [0, -4], [0, 9], [1.4, 9.4], [1.4, 37], [0, 37.5], [0, 40], [3.2, 40.5], [3.2, 43], [2.6, 43], [2.6, 53], [3.2, 53], [3.2, 55.5], [0, 56], [0, 60], [2.4, 61], [2.6, 84], [5, 90],
  ...Array.from({ length: 82 }, (_, i) => {
    const a = i / 81;
    const s = Math.floor(a * 9) / 9 + smooth(0.6, 1, a * 9 - Math.floor(a * 9)) / 9;
    return [5 + 178 * (0.5 * a + 0.5 * s) ** 1.25, 90 + 92 * Math.sin((Math.PI / 2) * Math.min(1, 0.35 * a + 0.65 * s)) + 3.5 * Math.sin(a * 9 * 2 * Math.PI)] as const;
  }),
  [192, 176], [196, 190], [188, 214], [172, 226], [142, 236], [100, 243], [40, 247], [-60, 246], [-220, 236], [-460, 200], [-800, 120], [-1100, 40], [-1300, -20],
];

/** From here up it is a hill. */
const TOP = PROFILE.length - 13;

const VERT = /* glsl */ `
${PLACE}
attribute vec3 aHeel;    // metres along, where in the profile, metres out from the line
varying vec3 vN;
varying vec3 vHeel;
void main() { vN = normal; vHeel = aHeel; place(position); }
`;
const FRAG = /* glsl */ `
${REALM}
${SURFACE}
${WEATHER}
varying vec3 vN;
varying vec3 vHeel;
void main() {
  drown();
  vec3 p = vP;
  vec3 n0 = normalize(vN);
  if (dot(n0, toEye()) < 0.0) n0 = -n0;
  float u = vHeel.x, high = p.y + 16.0;
  // Marks run with the courses, and the rain runs across them.
  vec2 q = high > 230.0 ? p.xz * 0.5 : vec2(u, vHeel.y * 330.0);
  vec4 a = texture(uHeights, q / vec2(210.0, 23.0)), b = texture(uHeights, q / vec2(900.0, 130.0) + 0.37), c = texture(uHeights, vec2(q.x / 47.0, q.y / 900.0));
  float far = distance(p, cameraPosition);
  vec3 col = mix(vec3(0.060, 0.056, 0.054), vec3(0.205, 0.185, 0.160), part(a.r * 0.35 + b.r * 0.7, 0.34, 0.74));
  // The vault's nine courses run the length of the town: each stands out over the one below it, and is dark where it does.
  float course = (vHeel.y * float(LAST) - 18.0) / 81.0 * 9.0, vault = step(0.0, course) * step(course, 9.0);
  col = mix(col, vec3(0.120, 0.108, 0.096) * (0.75 + 0.5 * a.r), 0.6 * vault);
  float worn = fract(course + (b.a - 0.5) * 0.12);
  col *= 1.0 - vault * 0.52 * smoothstep(0.42, 0.72, worn) * (1.0 - smoothstep(0.86, 1.0, worn));
  col = mix(col, vec3(0.022, 0.021, 0.021), part(c.r, 0.54, 0.72) * mix(0.5, 0.12, vault));
  col = mix(col, vec3(0.30, 0.27, 0.22), part(b.b * 0.6 + a.b * 0.4, 0.60, 0.72) * 0.35);
  // Over the vault it is a hill like any other: thin soil, bare rock where it breaks.
  float hill = part(vHeel.z, 175.0, 90.0) * step(205.0, high + 180.0 * part(vHeel.z, 0.0, -300.0));
  vec4 h1 = texture(uHeights, p.xz / 47.0), h2 = texture(uHeights, p.xz / 310.0);
  col = mix(col, mix(vec3(0.11, 0.098, 0.082), vec3(0.24, 0.21, 0.172), part(h1.r * 0.5 + h2.r * 0.6, 0.38, 0.72)), hill);
  // Weed and wet as high as the basin has ever stood.
  col = mix(col, vec3(0.022, 0.026, 0.016), part(high + a.r * 5.0, 7.5, 3.0));
  vec3 g = leanAt(p, sides(n0), 1.0 / 211.0) * mix(0.45, 0.1, vault) + leanAt(p, sides(n0), 1.0 / 4.1) * 0.3 * (1.0 - ease(far, 100.0, 500.0));
  // The vents of the band: a dark mouth every 34 m, deep in a worn rim.
  float vent = 0.0;
  if (high > 43.0 && high < 53.0 && vHeel.z > 0.0) {
    vec2 m = vec2((fract((u - 3.0) / 34.0) - 0.5) * 34.0, high - 48.0);
    float d = length(max(abs(m) - vec2(5.0, 0.9), 0.0)) - 1.9;
    vent = 1.0 - smoothstep(-0.15, 0.15 + fwidth(d), d);
    g += vec3(0.0, m.y, 0.0) * 0.14 * exp(-abs(d) * 1.5);
  }
  vec3 n = tilted(n0, g);
  float under = part(-n0.y, 0.1, 0.9);
  float sky = mix(mix(0.62, 0.95, hill), 0.30, under);
  vec3 light = skyLit(n) * sky + uStarLit * max(dot(n, uStarWay), 0.0) * sky;
  // What the basin gives back from the low sky, and the town's fires all together, strongest over the thickest of it.
  light += softSky(vec2(bearing(vec3(n0.x, 0.0, n0.z)).x, 0.05)) * under * 0.20;
  float town = 0.55 + 0.9 * texture(uHeights, vec2(u / 1500.0, 0.37)).r * texture(uHeights, vec2(u / 420.0, 0.71)).r * 2.0;
  town *= smoothstep(0.0, 260.0, u) * (0.30 + 0.70 * exp(-high / 105.0));
  light += vec3(1.0, 0.46, 0.18) * town * 0.42 * (0.35 + 0.65 * clamp(0.45 - 0.55 * n.y, 0.0, 1.0)) * (1.0 + 0.04 * sin(uTime * 2.1 + u * 0.02));
  if (uSunCol.r > 0.0) light += uSunCol * max(dot(n, uSunDir), 0.0) / PI;
  gl_FragColor = vec4(airPath(col * light * (1.0 - 0.94 * vent)), 1.0);
}
`;

const CUP_VERT = /* glsl */ `
${PLACE}
attribute vec4 iCup;    // foot of its cord, chance
attribute float aHot;
uniform float uTime;
varying float vHot;
varying vec3 vN;
varying float vSeed;
void main() {
  vHot = aHot;
  vN = normal;
  vSeed = iCup.w;
  // They have begun to climb: each cup of coals goes up its cord, hand over hand, and is let down again.
  float t = fract(uTime / 190.0 * (0.7 + 0.6 * iCup.w) + iCup.w * 7.3);
  float up = 6.0 + 158.0 * smoothstep(0.0, 1.0, t < 0.7 ? t / 0.7 : (1.0 - t) / 0.3);
  up += 0.35 * sin(uTime * 2.4 + iCup.w * 40.0) * step(t, 0.7);
  vec2 sway = 0.6 * vec2(sin(uTime * 0.35 + iCup.w * 50.0), cos(uTime * 0.31 + iCup.w * 30.0)) * (1.0 - up / 176.0);
  place(vec3(iCup.x + sway.x, iCup.y + up, iCup.z + sway.y) + position * 2.1);
}
`;
const CUP_FRAG = /* glsl */ `
${REALM}
${SURFACE}
varying float vHot;
varying vec3 vN;
varying float vSeed;
void main() {
  drown();
  vec3 n = normalize(vN);
  vec3 light = vec3(0.05) * skyLit(n);
  if (vHot > 0.5) {
    float t = uTime * 5.0 + vSeed * 60.0;
    light = mix(vec3(1.0, 0.30, 0.06), vec3(1.0, 0.55, 0.2), vHot - 1.0) * (7.0 + 2.0 * sin(t) + 1.5 * sin(t * 1.7));
  }
  gl_FragColor = vec4(airPath(light), 1.0);
}
`;

const CORD_FRAG = /* glsl */ `
${REALM}
${SURFACE}
varying vec3 vN;
void main() { drown(); gl_FragColor = vec4(airPath(vec3(0.16, 0.118, 0.066) * (skyLit(normalize(vN)) * 0.8 + vec3(1.0, 0.44, 0.15) * 0.08 * exp(-(vP.y + 16.0) / 60.0))), 1.0); }
`;

/** The heel of the arc over the raft town, and the cords its people have let down from the lip of the vault. */
export class Heel {
  readonly group = new Group();
  private readonly wall: Mesh;
  private readonly fullIndex: BufferAttribute;
  private readonly mirrorIndex: BufferAttribute;

  constructor(realm: Realm) {
    const line = foot(260);
    const m = PROFILE.length;
    const at = new Float32Array(line.length * m * 3);
    const own = new Float32Array(line.length * m * 3);
    const wave = (u: number, k: number) => 2.6 * Math.sin(u / 171 + k * 0.03) * Math.sin(u / 83 + k * 0.02) + 0.35 * Math.sin(u / 31 + k * 0.05);
    line.forEach((q, i) => PROFILE.forEach(([out, up], k) => {
      const w = k > 17 ? wave(q.u, k) : 0;
      // It rises out of the ground there, and leans out over the water only where the town is.
      const grown = smooth(-1380, 420, q.u);
      const leans = smooth(-420, 420, q.u);
      const crag = k > TOP + 4 ? 26 * Math.sin(q.u / 97 + k * 1.3) * Math.sin(q.u / 41 + k * 2.1) : 0;
      const o = (out > 0 ? out * (0.12 + 0.88 * leans) : out) + w + crag;
      at.set([q.at.x + q.inward.x * o, BASIN + (up + (k > 20 ? w * 0.7 : 0) + crag) * grown - 30 * (1 - grown), -(q.at.y + q.inward.y * o)], (i * m + k) * 3);
      own.set([q.u, k / (m - 1), out], (i * m + k) * 3);
    }));
    const index: number[] = [];
    for (let i = 0; i < line.length - 1; i++) for (let k = 0; k < m - 1; k++) {
      const a = i * m + k;
      index.push(a, a + m, a + 1, a + 1, a + m, a + m + 1);
    }
    const coarse: number[] = [];
    const rows: number[] = [];
    for (let i = 0; i < line.length - 1; i += 2) rows.push(i);
    if (rows[rows.length - 1] !== line.length - 1) rows.push(line.length - 1);
    const cols: number[] = [];
    for (let k = 0; k < m - 1; k += 2) cols.push(k);
    if (cols[cols.length - 1] !== m - 1) cols.push(m - 1);
    for (let ri = 0; ri < rows.length - 1; ri++) {
      const i0 = rows[ri]!, i1 = rows[ri + 1]!;
      for (let ci = 0; ci < cols.length - 1; ci++) {
        const k0 = cols[ci]!, k1 = cols[ci + 1]!;
        coarse.push(i0 * m + k0, i1 * m + k0, i0 * m + k1, i0 * m + k1, i1 * m + k0, i1 * m + k1);
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(at, 3));
    g.setAttribute('aHeel', new BufferAttribute(own, 3));
    this.fullIndex = new BufferAttribute(new Uint32Array(index), 1);
    this.mirrorIndex = new BufferAttribute(new Uint32Array(coarse), 1);
    g.setIndex(this.fullIndex);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    this.wall = new Mesh(g, new ShaderMaterial({ uniforms: realm, defines: { LAST: PROFILE.length - 1 }, vertexShader: VERT, fragmentShader: FRAG, side: DoubleSide }));
    this.group.add(this.wall);
    this.cords(realm, line);
  }

  /** Uses every second station and profile ring in the rippled water mirror. */
  mirrored(on: boolean): void {
    this.wall.geometry.setIndex(on ? this.mirrorIndex : this.fullIndex);
  }

  private cords(realm: Realm, line: readonly Mark[]) {
    const cups: number[] = [];
    const strips: BufferGeometry[] = [];
    let u = 200;
    for (let k = 0; u < line[line.length - 1]!.u - 200; k++) {
      const i = line.findIndex((q) => q.u >= u);
      const q = line[i]!;
      const chance = (k * 0.61803) % 1;
      const out = 168 + 14 * chance;
      const p = new Vector3(q.at.x + q.inward.x * out, BASIN, -(q.at.y + q.inward.y * out));
      cups.push(p.x, p.y, p.z, chance);
      // Four thin sides; farther off they are made thicker, or no pixel would hold them.
      const r = 0.07 + u * 0.00012;
      const c = new BufferGeometry();
      const v: number[] = [];
      for (const h of [0, 178]) for (let s = 0; s < 4; s++) v.push(p.x + r * Math.cos((s * Math.PI) / 2), p.y + h, p.z + r * Math.sin((s * Math.PI) / 2));
      c.setAttribute('position', new BufferAttribute(new Float32Array(v), 3));
      c.setIndex([0, 1, 2, 3].flatMap((s) => [s, (s + 1) % 4, s + 4, (s + 1) % 4, ((s + 1) % 4) + 4, s + 4]));
      c.computeVertexNormals();
      strips.push(c);
      u += 38 + 46 * ((k * 0.377) % 1);
    }
    this.group.add(new Mesh(mergeGeometries(strips), new ShaderMaterial({ uniforms: realm, vertexShader: `${PLACE}\nvarying vec3 vN;\nvoid main() { vN = normal; place(position); }`, fragmentShader: CORD_FRAG, side: DoubleSide })));
    const v: number[] = [];
    const hot: number[] = [];
    const index: number[] = [];
    const turned = (profile: readonly (readonly [number, number, number])[]) => {
      const base = v.length / 3;
      for (const [r, h, t] of profile) for (let j = 0; j < 8; j++) {
        v.push(r * Math.cos((j * Math.PI) / 4), h, r * Math.sin((j * Math.PI) / 4));
        hot.push(t);
      }
      for (let i = 0; i < profile.length - 1; i++) for (let j = 0; j < 8; j++) {
        const a = base + i * 8 + j;
        const b = base + i * 8 + ((j + 1) % 8);
        index.push(a, a + 8, b, b, a + 8, b + 8);
      }
    };
    turned([[0.02, 0, 0], [0.8, 0, 0], [1, 0.3, 0], [0.98, 0.6, 0], [0.7, 0.45, 0]]);
    turned([[0.75, 0.5, 1], [0.5, 0.8, 1.2], [0.28, 1.2, 1.5], [0.02, 1.75, 1.1]]);
    const cup = new InstancedBufferGeometry();
    cup.setAttribute('position', new BufferAttribute(new Float32Array(v), 3));
    cup.setAttribute('aHot', new BufferAttribute(new Float32Array(hot), 1));
    cup.setIndex(index);
    cup.computeVertexNormals();
    cup.setAttribute('iCup', new InstancedBufferAttribute(new Float32Array(cups), 4));
    cup.instanceCount = cups.length / 4;
    const mesh = new Mesh(cup, new ShaderMaterial({ uniforms: realm, vertexShader: CUP_VERT, fragmentShader: CUP_FRAG, side: DoubleSide }));
    mesh.frustumCulled = false;
    this.group.add(mesh);
  }
}
