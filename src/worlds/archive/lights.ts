import { BoxGeometry, type BufferGeometry, type Color, DataTexture, DoubleSide, FloatType, InstancedBufferAttribute, InstancedBufferGeometry, type IUniform, Mesh, NearestFilter, PlaneGeometry, RGBAFormat, ShaderMaterial } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PATH, type Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import { DYNAMIC } from './matter';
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
  vCol = lampOf(int(iName)) * (iSize.x * iSize.y) / (s.x * s.y) * (1.0 - uDraw.w * (1.0 - smoothstep(uDraw.z * 0.7, uDraw.z, distance(iAt.xz, uDraw.xy))));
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
const STEPS = 256;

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

const HULL_VERT = /* glsl */ `
uniform float uReflect;
${LANE}
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec2 vUv;
void main() {
  vec3 at, f; float s;
  craft(at, f, s);
  vec3 r = normalize(vec3(-f.z, 0.0, f.x));
  vec3 u = cross(r, f);
  vec4 w = modelMatrix * vec4(at + (f * position.x + u * position.y + r * position.z) * s, 1.0);
  vN = f * normal.x + u * normal.y + r * normal.z;
  vMirror = w.xyz;
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = -vP.y;
  vUv = position.xz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const HULL_FRAG = /* glsl */ `
${AIR}
${PATH}
${DYNAMIC}
void main() {
  vec3 n = normalize(vN);
  vec3 v = -eyeTo();
  vec3 e = lightOn(vP, n);
  vec3 r = reflect(-v, n);
  float F = 0.06 + 0.6 * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0);
  vec3 col = vec3(0.045, 0.034, 0.028) * e + F * panoAt(vec3(r.x, abs(r.y), r.z), 5.0) * step(0.0, r.y);
  gl_FragColor = vec4(airPath(col, vP), 1.0);
}
`;

/** Lamps on the craft: flat sparks that face the eye. Two reds at each end, a run of amber along each side. */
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

/** Every craft on every lane, moving: one drawing for the hulls, one for their lamps. */
export function traffic(shared: Shared, uCity: IUniform<Color>, info: WorldInfo): Mesh[] {
  const rows = new Float32Array(STEPS * info.lanes.length * 4);
  const craft: number[] = [];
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
    lane.at.forEach((_, i) => i % (lane.every ?? 1) === 0 && craft.push(row, cum[i]!, lane.s, speed));
  });
  const lanes = new DataTexture(rows, STEPS, info.lanes.length, RGBAFormat, FloatType);
  lanes.minFilter = lanes.magFilter = NearestFilter;
  lanes.needsUpdate = true;
  const uniforms = { ...shared, uLanes: { value: lanes } };
  const crafts = new InstancedBufferAttribute(new Float32Array(craft), 4);
  const n = craft.length / 4;

  const boxes = [
    [17, 3.4, 6.4, 1.7],
    [13.6, 1.5, 5, 4.15],
    [11.9, 1.3, 4, -0.55],
  ].map(([x, y, z, up]) => new BoxGeometry(x, y, z).translate(0, up!, 0));
  const hull = instanced(mergeGeometries(boxes), n);
  hull.setAttribute('iCraft', crafts);
  const hulls = new Mesh(hull, new ShaderMaterial({ uniforms: { ...uniforms, uCity }, vertexShader: HULL_VERT, fragmentShader: HULL_FRAG }));

  const places: number[][] = [];
  for (const x of [-5, -1.7, 1.7, 5]) for (const z of [-3.4, 3.4]) places.push([x, 1.9, z, 0]);
  for (const x of [-8.7, 8.7]) for (const z of [-2.6, 2.6]) places.push([x, 2.1, z, 2]);
  const spark = instanced(new PlaneGeometry(1, 1), n * places.length);
  spark.setAttribute('iCraft', new InstancedBufferAttribute(Float32Array.from({ length: n * places.length * 4 }, (_, i) => craft[Math.floor(i / 4 / places.length) * 4 + (i % 4)]!), 4));
  spark.setAttribute('iLamp', new InstancedBufferAttribute(new Float32Array(Array.from({ length: n }, () => places).flat(2)), 4));
  const sparks = new Mesh(spark, new ShaderMaterial({ uniforms, vertexShader: SPARK_VERT, fragmentShader: LAMP_FRAG, side: DoubleSide }));
  for (const m of [hulls, sparks]) m.frustumCulled = false;
  return [hulls, sparks];
}
