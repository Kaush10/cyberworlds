import { BoxGeometry, type BufferGeometry, DataTexture, DoubleSide, FloatType, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NearestFilter, PlaneGeometry, RGBAFormat, ShaderMaterial } from 'three';
import { PATH, type Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import type { LampPart, WorldInfo } from './world';

/** Small lamps: amber, warm, red, teal, in the order of the shapes file, as radiance. */
const COLORS = /* glsl */ `
vec3 lampOf(int k) { return k == 0 ? vec3(5.0, 2.1, 0.55) : k == 1 ? vec3(9.0, 5.0, 1.8) : k == 2 ? vec3(26.0, 0.9, 0.7) : vec3(0.125, 2.0, 1.65); }
/** Never under this many pixels: past that a lamp keeps its size and dims. */
const float LEAST = 2.0;
`;

const LAMP_VERT = /* glsl */ `
${COLORS}
uniform float uReflect;
uniform float uPxPerRad;
uniform vec4 uDraw;        // where a pump drinks the living's share: x, z, metres about it, how much
attribute vec3 iAt;
attribute vec4 iSize;      // across, up, through, turn
attribute float iName;
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec2 vUv;
varying vec3 vCol;
void main() {
  float least = distance(iAt, vec3(cameraPosition.x, abs(cameraPosition.y), cameraPosition.z)) / uPxPerRad * LEAST;
  vec3 s = max(iSize.xyz, vec3(least));
  float c = cos(iSize.w), d = sin(iSize.w);
  vec3 l = position * s;
  vec4 w = modelMatrix * vec4(iAt + vec3(l.x * c - l.z * d, l.y, -(l.x * d + l.z * c)), 1.0);
  vCol = lampOf(int(iName)) * mix(1.0, 0.52, smoothstep(180.0, 720.0, distance(iAt, cameraPosition))) * (iSize.x * iSize.y) / (s.x * s.y) * (1.0 - uDraw.w * (1.0 - smoothstep(uDraw.z * 0.7, uDraw.z, distance(iAt.xz, uDraw.xy))));
  vMirror = w.xyz;
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = -vP.y;
  vN = normal;
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const LAMP_FRAG = /* glsl */ `
${AIR}
${PATH}
varying vec3 vCol;
void main() {
  if (uReflect > 0.5 && vP.y < 0.0) discard;
  gl_FragColor = vec4(airPath(vCol, vP), 1.0);
}
`;

/** The same shape drawn `count` times. */
export function instanced(shape: BufferGeometry, count: number): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry();
  for (const [name, a] of Object.entries(shape.attributes)) g.setAttribute(name, a);
  g.setIndex(shape.index);
  g.instanceCount = count;
  return g;
}

/** Lit boxes that stand still, by the thousand. */
export function lampBoxes(shared: Shared, own: Shared, part: Pick<LampPart, 'rows'>): Mesh {
  const n = part.rows.length / 8;
  const g = instanced(new BoxGeometry(1, 1, 1), n);
  const pick = (from: number, width: number) => {
    const a = new Float32Array(n * width);
    for (let i = 0; i < n; i++) for (let k = 0; k < width; k++) a[i * width + k] = part.rows[i * 8 + from + k]!;
    return new InstancedBufferAttribute(a, width);
  };
  g.setAttribute('iAt', pick(0, 3));
  g.setAttribute('iSize', pick(3, 4));
  g.setAttribute('iName', pick(7, 1));
  const mesh = new Mesh(g, new ShaderMaterial({ uniforms: { ...shared, ...own }, vertexShader: LAMP_VERT, fragmentShader: LAMP_FRAG }));
  mesh.frustumCulled = false;
  return mesh;
}

// ---------------------------------------------------------------- traffic
export const LANE_STEPS = 256;
const STEPS = LANE_STEPS;

/** Where the craft of a lane are now: the lane's points in a texture, one row a lane, equally far apart. */
const LANE = /* glsl */ `
uniform sampler2D uLanes;      // place, and the lane's length in the last number
uniform float uTime;
attribute vec4 iCraft;         // lane, how far along at the start, size, speed
vec3 laneAt(float row, float t) {
  float x = clamp(t, 0.0, 1.0) * ${(STEPS - 1).toFixed(1)};
  int i = int(min(floor(x), ${(STEPS - 2).toFixed(1)}));
  return mix(texelFetch(uLanes, ivec2(i, int(row)), 0).xyz, texelFetch(uLanes, ivec2(i + 1, int(row)), 0).xyz, x - float(i));
}
/** Place, way forward, and size: a craft swells out of the rain at its lane's start and sinks back at the end. */
void craft(out vec3 p, out vec3 f, out float s) {
  float L = texelFetch(uLanes, ivec2(0, int(iCraft.x)), 0).w;
  float t = fract((iCraft.y + iCraft.w * uTime) / L);
  p = laneAt(iCraft.x, t);
  f = normalize(laneAt(iCraft.x, t + 6.0 / L) - laneAt(iCraft.x, t - 6.0 / L));
  p.y += sin(uTime * 0.7 + iCraft.y * 1.3) * 0.7;
  s = iCraft.z * smoothstep(0.0, 0.012, t) * (1.0 - smoothstep(0.988, 1.0, t));
}
`;

/** What a craft too far to see still shows: flat sparks that face the eye. A red at each end, and its riders' rings between them. */
const SPARK_VERT = /* glsl */ `
${COLORS}
uniform float uReflect;
uniform float uPxPerRad;
${LANE}
attribute vec4 iLamp;          // place on the hull, and the name
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec2 vUv;
varying vec3 vCol;
void main() {
  vec3 at, f; float s;
  craft(at, f, s);
  // Near to, the craft shows its own.
  s *= smoothstep(210.0, 250.0, distance(cameraPosition, at));
  vec3 r = normalize(vec3(-f.z, 0.0, f.x));
  vec3 p = at + (f * iLamp.x + vec3(0.0, iLamp.y, 0.0) + r * iLamp.z) * s;
  vec4 w = modelMatrix * vec4(p, 1.0);
  vec4 view = viewMatrix * w;
  vec2 own = (iLamp.w > 1.5 ? vec2(2.4, 1.9) : vec2(1.3, 1.1)) * s;
  float least = -view.z / uPxPerRad * LEAST * 1.4;
  vec2 size = max(own, vec2(least));
  view.xy += position.xy * size;
  view.z += 0.4 * s;
  vCol = lampOf(int(iLamp.w)) * (own.x * own.y) / (size.x * size.y);
  vMirror = w.xyz;
  vP = p;
  vN = f;
  vUv = uv;
  gl_Position = projectionMatrix * view;
}
`;

/** Where the craft are: the lanes at even steps, and each craft's lane, start, size and speed. */
export interface Lanes {
  rows: Float32Array;
  craft: Float32Array;
  count: number;
  /** Tells where each craft is at a moment, which way it goes, and how big: the same sum the sparks are drawn by. */
  each(time: number, tell: (x: number, y: number, z: number, fx: number, fy: number, fz: number, size: number, seed: number) => void): void;
}
const ease = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export function lanes(info: WorldInfo): Lanes {
  const rows = new Float32Array(STEPS * info.lanes.length * 4);
  const list: number[] = [];
  info.lanes.forEach((lane, row) => {
    const cum = [0];
    lane.at.forEach((p, i) => i && cum.push(cum[i - 1]! + Math.hypot(...p.map((v, k) => v - lane.at[i - 1]![k]!))));
    const L = cum.at(-1)!;
    for (let j = 0, i = 0; j < STEPS; j++) {
      const s = (j / (STEPS - 1)) * L;
      while (i < cum.length - 2 && cum[i + 1]! < s) i++;
      const t = (s - cum[i]!) / (cum[i + 1]! - cum[i]!);
      for (let k = 0; k < 3; k++) rows[(row * STEPS + j) * 4 + k] = lane.at[i]![k]! * (1 - t) + lane.at[i + 1]![k]! * t;
      rows[(row * STEPS + j) * 4 + 3] = L;
    }
    const speed = lane.every ? 7 : lane.s > 1.5 ? 34 : 26;
    lane.at.forEach((_, i) => i % (lane.every ?? 1) === 0 && list.push(row, cum[i]!, lane.s, speed));
  });
  const craft = Float32Array.from(list);
  const count = craft.length / 4;
  return {
    rows,
    craft,
    count,
    each(time, tell) {
      for (let c = 0; c < count; c++) {
        const base = craft[c * 4]! * STEPS * 4;
        const L = rows[base + 3]!;
        const start = craft[c * 4 + 1]!;
        const go = (start + craft[c * 4 + 3]! * time) / L;
        const t = go - Math.floor(go);
        const x = t * (STEPS - 1);
        const i = Math.min(Math.floor(x), STEPS - 2);
        const o = base + i * 4;
        const f = x - i;
        const dx = rows[o + 4]! - rows[o]!, dy = rows[o + 5]! - rows[o + 1]!, dz = rows[o + 6]! - rows[o + 2]!;
        // Its nose comes round over a few metres, not in one step at a corner of the lane.
        const w = f < 0.5 ? o - (i > 0 ? 4 : 0) : o + (i < STEPS - 2 ? 4 : 0);
        const k = Math.abs(f - 0.5);
        const ex = rows[w + 4]! - rows[w]!, ey = rows[w + 5]! - rows[w + 1]!, ez = rows[w + 6]! - rows[w + 2]!;
        const fx = dx * (1 - k) + ex * k, fy = dy * (1 - k) + ey * k, fz = dz * (1 - k) + ez * k;
        const l = Math.sqrt(fx * fx + fy * fy + fz * fz) || 1;
        tell(rows[o]! + dx * f, rows[o + 1]! + dy * f + Math.sin(time * 0.7 + start * 1.3) * 0.7, rows[o + 2]! + dz * f, fx / l, fy / l, fz / l, craft[c * 4 + 2]! * ease(0, 0.012, t) * (1 - ease(0.988, 1, t)), (start * 0.137) % 1);
      }
    },
  };
}

/** The sparks of every craft on every lane, moving. */
export function traffic(shared: Shared, { rows, craft, count }: Lanes): Mesh {
  const lanes = new DataTexture(rows, STEPS, rows.length / STEPS / 4, RGBAFormat, FloatType);
  lanes.minFilter = lanes.magFilter = NearestFilter;
  lanes.needsUpdate = true;
  const places = [...[-4.6, -1.5, 1.5, 4.6].map((x) => [x, 0.7, 0, 0]), [-8.7, 2.4, 0, 2], [8.7, 2.4, 0, 2]];
  const spark = instanced(new PlaneGeometry(1, 1), count * places.length);
  spark.setAttribute('iCraft', new InstancedBufferAttribute(Float32Array.from({ length: count * places.length * 4 }, (_, i) => craft[Math.floor(i / 4 / places.length) * 4 + (i % 4)]!), 4));
  spark.setAttribute('iLamp', new InstancedBufferAttribute(new Float32Array(Array.from({ length: count }, () => places).flat(2)), 4));
  const sparks = new Mesh(spark, new ShaderMaterial({ uniforms: { ...shared, uLanes: { value: lanes } }, vertexShader: SPARK_VERT, fragmentShader: LAMP_FRAG, side: DoubleSide }));
  sparks.frustumCulled = false;
  return sparks;
}
