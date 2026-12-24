import { BoxGeometry, BufferGeometry, DoubleSide, Euler, Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedMesh, type IUniform, MathUtils, Matrix4, Mesh, PlaneGeometry, Quaternion, type ShaderMaterial, Sphere, Vector3 } from 'three';
import { type Shared, stoneMaterial } from '../../render/matter';
import type { Scenery } from '../../render/pipeline';
import { rng } from '../../sim/world/space';
import { CURB, HALF, type Lake, LAKES, LEVEL, waterOf } from './panes';
import { LEAN_NOW } from './ring';
import { NEARBY, onlyNear, PANE_FRAG, PANE_VERT, paneMaterial, type Places } from './starglass';

/**
 * The stair of lakes. Where the tear let go of the panes they swung level by their own weight, and centuries of rain
 * filled them: stars under the water, the evening over it, a dark line of growth where the shore has stood, and threads
 * of rain finding their way down from each lake to the next. Read from `LAKES`; rides the ring.
 */

/** Where the shore runs at x, metres north of a lake's middle; and how far inside the water a point is. */
const SHORE = /* glsl */ `
float shoreAt(float x, float seed, float t0) {
  float wander = noise2(vec2(x * 0.045, seed * 7.7)) * 0.75 + noise2(vec2(x * 0.17, seed * 3.3 + 4.0)) * 0.3;
  return min(t0, ${HALF.toFixed(1)} + 1.5) - 0.2 - 3.4 * wander;
}
/** along: metres from the west end. torn: 1 broken at its east end, -1 at its west. */
float inWater(float along, float t, float len, float seed, float t0, float torn) {
  float w = shoreAt(along, seed, t0) - t;
  if (torn != 0.0) {
    float end = torn > 0.0 ? len - along : along;
    w = min(w, (end - 11.0 - 6.0 * noise2(vec2(t * 0.16, seed * 9.1))) * 0.7);
  }
  return w;
}
`;
/** Per lake: length, slope, where its shore would run straight, a number of its own; torn end; what hangs over it. */
const LAKE_VARY = /* glsl */ `
varying vec4 vLake;
varying vec2 vMore;
`;
const LAKE_VERT = /* glsl */ `
attribute vec4 aLake;
attribute vec2 aMore;
uniform sampler2D uNoise2;
float noise2(vec2 p) { return texture(uNoise2, p * 0.125).r; }
${NEARBY}
${PANE_VERT}
${LAKE_VARY}
${SHORE}
void lake(vec3 local, vec3 normal) {
  vLake = aLake;
  vMore = aMore;
  mat4 m = modelMatrix * instanceMatrix;
  pane(m, local, normal, nearby((m * vec4(aLake.x * 0.5, 0.0, 0.0, 1.0)).xyz));
}
`;

/** What a level face in the stair sees along r from p: the pane that hangs over it, the rim, or the evening. */
const AROUND = /* glsl */ `
uniform mat3 uRingInv;
vec3 around(vec3 p, vec3 r, float t, float over, float lod) {
  // The next pane up: its low edge 8 m north and 20.6 m over the middle of this one, its underside dark.
  if (over > 0.0 && r.y > 0.0) {
    float north = t - r.z / r.y * 20.0;
    float px = 0.05 + fwidth(north);
    float under = smoothstep(8.1 - px, 8.1 + px, north) * (1.0 - smoothstep(over > 1.5 ? 200.0 : 40.9 - px, over > 1.5 ? 400.0 : 40.9 + px, north));
    if (under > 0.0) {
      float lip = 1.0 - smoothstep(1.4, 1.6 + px, north - 8.1);
      vec3 dark = mix(vec3(0.006, 0.02, 0.014), vec3(0.05, 0.17, 0.13) * uAmb, lip);
      return mix(evening(r, lod), dark, under);
    }
  }
  // The rim's inner face, a cylinder about the ring's own axis.
  vec3 pr = uRingInv * p, rr = uRingInv * r;
  vec2 o = pr.xy - vec2(0.0, 500.0);
  float a = dot(rr.xy, rr.xy), b = dot(o, rr.xy), c = dot(o, o) - 1410.0 * 1410.0;
  float s = (-b + sqrt(max(b * b - a * c, 0.0))) / max(a, 1e-5);
  float n = pr.z + rr.z * s;
  if (abs(n) < 47.0) {
    vec3 h = pr + rr * s;
    vec3 inward = transpose(uRingInv) * vec3(-(h.xy - vec2(0.0, 500.0)) / 1410.0, 0.0);
    float th = atan(h.x, h.y - 500.0) * 1410.0;
    vec3 stone = vec3(0.4, 0.375, 0.33) * mix(0.6, 1.2, fbm2(vec2(th, n) * 0.06));
    return stone * (uSunCol * max(dot(inward, uSunDir), 0.0) * 0.9 + uAmb * 0.45);
  }
  return evening(r, lod);
}
`;

/** The growth on the old shore: soot-dark and lumpy, paler where it has dried. */
const GROWTH = /* glsl */ `
vec3 growth(vec2 q, vec3 n) {
  float a = noise2(q * 0.5) * 0.45 + noise2(q * 2.3 + 3.0) * 0.3 + noise2(q * 9.0) * 0.25;
  vec3 col = mix(vec3(0.085, 0.082, 0.064), vec3(0.24, 0.226, 0.172), smoothstep(0.3, 0.7, a));
  col = mix(col, vec3(0.31, 0.293, 0.24), smoothstep(0.5, 0.75, noise2(q * 0.13 + 9.0)));
  return col * (uSunCol * max(dot(n, uSunDir), 0.0) * shadowVis(vP + n * 2.0) + uAmb * (0.55 + 0.45 * n.y));
}
`;

/** Glass: dry above the shore, seen through the rain below it; dark growth along every edge the rain has kept wet. */
const GLASS = /* glsl */ `
${PANE_FRAG}
${LAKE_VARY}
${SHORE}
${AROUND}
${GROWTH}
void main() {
  if (cutAway()) discard;
  vec3 v = eyeTo(), n = normalize(vN);
  if (abs(vL.y) < 0.249 || abs(vL.z) > ${(HALF - 0.01).toFixed(2)}) {
    // Its own edge: thick glass, full of the sky's light.
    vec3 col = vec3(0.1, 0.33, 0.25) * (uAmb + uSunCol * max(dot(n, uSunDir), 0.0));
    gl_FragColor = vec4(airPath(col, vP), 1.0);
    return;
  }
  float t = -vL.z;
  float c = abs(dot(v, n));
  vec3 side = (v + n * sign(-dot(v, n)) * c) / max(c, 0.1);
  vec3 col = lensSky(uRingInv * vP, vec2(side.x, -side.z * 1.25));
  vec3 r = reflect(v, n * sign(-dot(v, n)));
  if (n.y < 0.0) col *= 0.6;
  col = mix(col, vec3(0.55, 0.8, 0.7) * around(vP, r, t, n.y > 0.0 ? vMore.y : 0.0, 4.0), 0.02 + 0.22 * schlick(c, 0.02));
  if (n.y > 0.0) {
    float shore = -inWater(vL.x, t, vLake.x, vLake.w, vLake.z, vMore.x);
    float patchy = noise2(vec2(vL.x * 0.3, t * 0.5) + vLake.w * 20.0) * 0.6 + noise2(vec2(vL.x, t) * 1.7) * 0.4;
    float grown = max(1.0 - abs(shore - 0.7) / 2.3, max(1.0 - (${HALF.toFixed(1)} - t) / 1.9, 0.0));
    float foot = fwidth(shore) + 0.06;
    grown = smoothstep(0.42 - foot, 0.42 + foot, grown * (0.55 + 0.75 * patchy));
    // The film the last rain left above the shore: it darkens the glass and shines.
    float film = smoothstep(6.0, 0.0, shore) * smoothstep(0.35, 0.65, noise2(vec2(vL.x * 0.09, t * 0.2) + 30.0));
    col = mix(col, around(vP, r, t, vMore.y, 2.0), film * 0.5 * schlick(c, 0.02));
    col = mix(col, growth(vL.xz, n), grown);
  }
  gl_FragColor = vec4(airPath(col, vP), 1.0);
}
`;

/** Still rain: looking down it is clear to the stars, looking along it is the sky. */
const WATER = /* glsl */ `
${PANE_FRAG}
${LAKE_VARY}
${SHORE}
${AROUND}
uniform sampler2D uFloor;
uniform mat4 uFloorVP;
uniform float uFloorOn;
uniform float uLakeY;   // the lake that has a mirror of its own: the one the Voyager is on
varying vec4 vFalls;
/** Rings running out from where a thread of rain comes down. */
vec2 rings(vec2 q, float at, float seed) {
  if (at <= 0.0) return vec2(0.0);
  vec2 d = q - vec2(at, -5.9);
  float l = length(d);
  if (l > 9.0) return vec2(0.0);
  float w = 0.0;
  for (int i = 0; i < 3; i++) {
    float age = fract(uTime * 0.45 + float(i) * 0.333 + seed * 5.0);
    float e = l - age * 9.0;
    w += cos(e * 6.0) * exp(-e * e * 3.0) * (1.0 - age) * (1.0 - age);
  }
  return d / max(l, 0.2) * w * 0.05 * smoothstep(9.0, 5.0, l);
}
void main() {
  if (cutAway()) discard;
  float t = -vL.z;
  float w = inWater(vL.x, t, vLake.x, vLake.w, vLake.z, vMore.x);
  if (w < 0.0) discard;
  vec3 v = eyeTo();
  float px = length(fwidth(vP.xz));
  // A breath of air on it, no more.
  vec2 g = (vec2(noise2(vP.xz * 0.5 + uTime * 0.05), noise2(vP.zx * 0.5 - uTime * 0.04 + 5.0)) - 0.5) * 0.006;
  g += (vec2(noise2(vP.xz * 2.6 + uTime * 0.11), noise2(vP.zx * 2.6 + 2.0)) - 0.5) * 0.004 * (1.0 - smoothstep(0.1, 0.4, px));
  g += rings(vL.xz, vFalls.x, 0.1) + rings(vL.xz, vFalls.y, 0.4) + rings(vL.xz, vFalls.z, 0.7);
  // It climbs a little where it meets the shore and the curb.
  g.y += 0.10 * exp(-w * 5.0);
  vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
  float c = max(dot(-v, n), 0.0);
  vec3 r = reflect(v, n);
  r.y = abs(r.y);
  float mine = uFloorOn * step(abs(vP.y - uLakeY), 0.3) * (1.0 - uReflect);
  vec3 sky = vec3(0.0);
  if (mine < 1.0) sky = around(vP, r, t, vMore.y, 1.0);
  if (mine > 0.0) {
    vec3 x = r * 120.0;
    vec4 clip = uFloorVP * vec4(vP.x + x.x, vP.y - x.y, vP.z + x.z, 1.0);
    sky = mix(sky, textureLod(uFloor, clamp(clip.xy / max(clip.w, 1e-3) * 0.5 + 0.5, 0.002, 0.998), 0.0).rgb, mine);
  }
  // Down through the water, bent, to the glass or to the pane's own thick edge at the curb.
  vec3 d = refract(v, n, 1.0 / 1.333);
  float deep = max((vLake.z - t) * sin(vLake.y), 0.02);
  float go = deep / max(-d.y, 0.2);
  vec3 hit = vP + d * go;
  float th = t - d.z * go;
  vec3 under = lensSky(uRingInv * hit, vec2(d.x, -d.z * 1.25) / max(-d.y, 0.2));
  float wall = ${(-HALF + 0.85).toFixed(2)};
  under = mix(under, vec3(0.1, 0.34, 0.27) * uAmb * (0.8 + 0.4 * noise2(hit.xy)), smoothstep(wall + fwidth(th), wall, th));
  under *= mix(vec3(1.0), vec3(0.86, 0.95, 0.92), min(deep, 1.0));
  // Fine dust has gathered in the shallows.
  under = mix(under, vec3(0.05, 0.052, 0.04) * uAmb, 0.45 * exp(-w * 0.9));
  vec3 col = mix(under, sky, min(schlick(c, 0.03) * 1.2, 1.0));
  gl_FragColor = vec4(airPath(col, vP), 1.0);
}
`;

const MOSS_VERT = /* glsl */ `
${LAKE_VERT}
varying float vRise;
void main() {
  float x = position.x * aLake.x;
  float t = min(shoreAt(x, aLake.w, aLake.z) + 0.7, ${(HALF - 0.6).toFixed(1)}) + position.z * 2.0;
  float w = max(1.0 - abs(position.z) * 1.05, 0.0);
  float lump = noise2(vec2(x * 0.16 + aLake.w * 30.0, t * 0.3)) - 0.42;
  float small = noise2(vec2(x * 0.9, t * 0.9)) - 0.5;
  vRise = w * (0.22 + 1.5 * lump + 0.55 * small) - 0.08;
  if (aMore.x != 0.0 && (aMore.x > 0.0 ? aLake.x - x : x) < 15.0) vRise = -1.0;
  lake(vec3(x, 0.25 + max(vRise, -0.4), -t), vec3(0.0, 1.0, 0.0));
}
`;
const MOSS = /* glsl */ `
${PANE_FRAG}
${GROWTH}
varying float vRise;
void main() {
  if (cutAway() || vRise < 0.0) discard;
  vec3 n = normalize(cross(dFdx(vP), dFdy(vP)));
  n *= sign(dot(n, -eyeTo()));
  n = normalize(n + (vec3(noise2(vP.xz * 5.0), 0.5, noise2(vP.zx * 5.0 + 3.0)) - 0.5) * 0.9 + vec3(0.0, 0.35, 0.0));
  gl_FragColor = vec4(airPath(growth(vL.xz, n) * (0.5 + 0.5 * smoothstep(0.0, 0.35, vRise)), vP), 1.0);
}
`;

/** Threads of rain, falling as slow as they are far: uv.y is metres down, x across the thread. */
const FALL_VERT = /* glsl */ `
${NEARBY}
${PANE_VERT}
attribute vec4 aFall;    // width at the top, how it widens, how long it falls, a number of its own
varying vec4 vFall;
varying vec2 vUv;
void main() {
  vFall = aFall;
  vUv = uv;
  pane(modelMatrix, position, vec3(0.0, 0.0, 1.0), nearby((modelMatrix * vec4(position, 1.0)).xyz));
}
`;
const FALL = /* glsl */ `
${PANE_FRAG}
varying vec4 vFall;
varying vec2 vUv;
void main() {
  if (cutAway()) discard;
  float down = vUv.y * vFall.z;
  // It speeds as it falls: the streaks stretch, and the thread breaks into beads.
  float fell = sqrt(max(down, 0.0) * 2.0 + 0.5);
  float across = vUv.x * vFall.x;
  float s = noise2(vec2(across * 7.0 + vFall.w * 40.0, (fell - uTime * 1.6) * 1.7)) * 0.6 + noise2(vec2(across * 19.0, (fell - uTime * 1.6) * 5.0)) * 0.4;
  // Too far to tell its strands apart, it is a veil.
  float veil = smoothstep(0.25, 0.8, max(fwidth(across) * 7.0, fwidth(fell) * 1.7));
  s = mix(s, 0.35 + 0.35 * noise2(vec2(across * 1.3 + vFall.w * 40.0, 0.5)), veil);
  float edge = 1.0 - abs(vUv.x * 2.0 - 1.0);
  float gone = 1.0 - smoothstep(0.35, 1.0, vUv.y) * step(40.0, vFall.z);
  float a = smoothstep(0.36 + 0.12 * vUv.y, 0.76, s) * smoothstep(0.0, 0.45 + 0.55 * veil, edge) * (0.9 - 0.5 * veil) * gone;
  vec3 v = eyeTo();
  float through = pow(max(dot(v, uSunDir), 0.0), 6.0);
  vec3 col = vec3(0.8, 0.82, 0.85) * (1.1 * uAmb + uSunCol * (0.28 + 1.4 * through));
  gl_FragColor = vec4(airPath(col, vP), a);
}
`;

/** A strip along the shore: across it, -1 to 1 in 8 steps. */
function shoreStrip(steps: number): BufferGeometry {
  const g = new PlaneGeometry(1, 2, steps, 8).rotateX(-Math.PI / 2).translate(0.5, 0, 0);
  return g;
}

/** A pane of unit length along x from 0, half a metre thick, whose far end can be broken: 14 steps across. */
function paneBox(): BufferGeometry {
  return new BoxGeometry(1, 0.5, 2 * HALF, 1, 1, 14).translate(0.5, 0, 0);
}

/** Whole blades of the lens next to the lakes: row, x from, x to. */
const EDGES: readonly [number, number, number][] = [
  [626, 303, 597], [626, 3, 297], [658, 3, 297], ...[370, 402, 434].flatMap((row) => [303, 603].map((x): [number, number, number] => [row, x, x + 294])),
];

export class Lakes {
  readonly group = new Group();
  /** The still water the eye is over, as a floor with a mirror of its own. */
  private readonly floors: { lake: Lake; floor: NonNullable<Scenery['floor']> }[];
  private readonly lakeY: IUniform<number> = { value: -1 };

  private readonly still: IUniform<number>;

  constructor(shared: Shared, places: Places) {
    this.still = places.uStill;
    this.group.name = 'lakes';
    const r = rng(77);
    const level = new Quaternion().setFromEuler(new Euler(LEVEL, 0, 0));
    /** From a lake's own frame, level, its west end at 0, to the ring's. */
    const frames = LAKES.map((l) => new Matrix4().compose(new Vector3(l.x0, l.s, l.n), level, new Vector3(1, 1, 1)));
    const slopes = LAKES.map((l) => new Matrix4().makeRotationX(l.slope));
    const seeds = LAKES.map((l) => ((l.s * 7 + l.x0 * 3 + 6000) % 101) / 101);
    const own = new Float32Array(LAKES.flatMap((l, i) => [l.x1 - l.x0, l.slope, -HALF + 1.025 / Math.sin(l.slope), seeds[i]!]));
    const next = (l: Lake) => LAKES.some((o) => o.s === l.s + 32 && o.x0 < l.x1 && o.x1 > l.x0);
    const more = new Float32Array(LAKES.flatMap((l) => [l.torn === 'east' ? 1 : l.torn === 'west' ? -1 : 0, next(l) ? 1 : l.id === 'landing' ? 0 : 2]));

    // Where each lake's rain runs over: along its low curb, down 20.6 m onto the next.
    const threads: { from: number; x: number; w: number; long: number }[] = [];
    LAKES.forEach((l, i) => {
      for (let k = Math.floor(r() * 3.4); k > 0; k--) threads.push({ from: i, x: l.x0 + 12 + r() * (l.x1 - l.x0 - 40), w: 0.7 + 2.6 * r(), long: 20 });
    });
    const falls = new Float32Array(LAKES.flatMap((l) => {
      const on = threads.filter((f) => LAKES[f.from]!.s === l.s + 32 && f.x > l.x0 && f.x < l.x1).map((f) => f.x - l.x0);
      return [on[0] ?? 0, on[1] ?? 0, on[2] ?? 0, 0];
    }));

    const instanced = (g: BufferGeometry, m: ShaderMaterial, place: (i: number) => Matrix4) => {
      g.setAttribute('aLake', new InstancedBufferAttribute(own, 4));
      g.setAttribute('aMore', new InstancedBufferAttribute(more, 2));
      const mesh = new InstancedMesh(g, m, LAKES.length);
      LAKES.forEach((_, i) => mesh.setMatrixAt(i, place(i)));
      this.add(mesh);
      return mesh;
    };
    const onGlass = (i: number) => frames[i]!.clone().multiply(slopes[i]!);
    instanced(paneBox(), paneMaterial(shared, { ...places }, /* glsl */ `${LAKE_VERT}
      void main() {
        vec3 q = vec3(position.x * aLake.x, position.y - 0.25, position.z);
        // Glass breaks straight, in a few long cracks.
        float end = aMore.x > 0.0 ? position.x : 1.0 - position.x;
        if (aMore.x != 0.0 && end > 0.5) q.x -= aMore.x * 9.0 * abs(fract(position.z * 0.071 + aLake.w * 3.0) - 0.5) * (1.0 + sin(position.z + aLake.w * 40.0));
        lake(q, normal);
        vL.y = position.y;
      }`, GLASS), onGlass);
    const moss = instanced(shoreStrip(260), paneMaterial(shared, { ...places }, MOSS_VERT, MOSS, DoubleSide), onGlass);
    moss.renderOrder = 1;
    const water = new PlaneGeometry(1, 2 * HALF - 0.8, 1, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0);
    water.setAttribute('aFalls', new InstancedBufferAttribute(falls, 4));
    instanced(water, paneMaterial(shared, { ...places, uLakeY: this.lakeY }, `${LAKE_VERT}\nattribute vec4 aFalls;\nvarying vec4 vFalls;\nvoid main() { vFalls = aFalls; lake(vec3(position.x * aLake.x, 0.0, position.z), normal); }`, WATER), (i) =>
      frames[i]!.clone().multiply(new Matrix4().makeTranslation(0, -HALF * Math.sin(LAKES[i]!.slope) + 1.025, 0)),
    );

    this.iron(shared, places, frames, slopes);
    this.threads(shared, places, threads);
    this.floors = LAKES.map((l) => {
      const y = waterOf(l);
      const mid = (l.x0 + l.x1) / 2;
      return { lake: l, floor: { y, reach: new Sphere(new Vector3(mid, y, -(l.s * Math.sin(LEAN_NOW) - l.n * Math.cos(LEAN_NOW))), 260) } };
    });
  }

  private add(o: Mesh) {
    o.frustumCulled = false;
    this.group.add(o);
  }

  /** The frame each pane still hangs in: the curb that holds the water, a lighter bar behind, shoes, ribs under it. */
  private iron(shared: Shared, places: Places, frames: Matrix4[], slopes: Matrix4[]) {
    const iron: Matrix4[] = [];
    const stone: Matrix4[] = [];
    const lit: Matrix4[] = [];
    const box = (x: number, y: number, z: number, w: number, h: number, d: number) => new Matrix4().compose(new Vector3(x, y, z), new Quaternion(), new Vector3(w, h, d));
    LAKES.forEach((l, i) => {
      const m = frames[i]!.clone().multiply(slopes[i]!);
      const len = l.x1 - l.x0;
      const put = (list: Matrix4[], b: Matrix4) => list.push(m.clone().multiply(b));
      const [from, to] = l.torn === 'west' ? [12, len] : [0, len - (l.torn ? 12 : 0)];
      // The curb in lengths, with a hair of a gap between them.
      for (let x = from; x < to - 1; x += 12) {
        const w = Math.min(12, to - x);
        put(iron, box(x + w / 2, 0.3, HALF, w - 0.06, 1.9, 1.1));
      }
      put(iron, box((from + to) / 2, 0, -HALF, to - from, 1.2, 1.0));
      put(lit, box(len / 2, 0, HALF, len, 1.6, 1.6));
      if (l.torn !== 'west') put(iron, box(-1, -0.6, 0, 3.2, 5, 6)), put(stone, box(-1, 1.6, 0, 2.2, 1.2, 4));
      if (l.torn !== 'east') put(iron, box(len + 1, -0.6, 0, 3.2, 5, 6)), put(stone, box(len + 1, 1.6, 0, 2.2, 1.2, 4));
      for (let x = 30; x < len - 15; x += 30) put(iron, box(x, -0.75, 0, 0.35, 0.5, 32));
    });
    // The blades above and below that still lie in the lens show their thick lit edge too.
    for (const [row, x0, x1] of EDGES) lit.push(box((x0 + x1) / 2, row - HALF, 0, x1 - x0, 1.6, 1.6));
    const lists: [Matrix4[], ShaderMaterial][] = [
      [iron, stoneMaterial(shared, { albedo: [0.05, 0.052, 0.056], sheen: 0.22, grain: 0.5 })],
      [stone, stoneMaterial(shared, { albedo: [0.42, 0.4, 0.36], grain: 0.8 })],
      [lit, stoneMaterial(shared, { albedo: [0.09, 0.3, 0.24], sheen: 0.35 })],
    ];
    for (const [list, material] of lists) {
      const mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), onlyNear(material, places), list.length);
      list.forEach((q, i) => mesh.setMatrixAt(i, q));
      this.add(mesh);
    }
  }

  private threads(shared: Shared, places: Places, threads: { from: number; x: number; w: number; long: number }[]) {
    const pos: number[] = [];
    const uv: number[] = [];
    const own: number[] = [];
    const index: number[] = [];
    const steps = 8;
    /** One hanging sheet: its top edge from a to b, falling `long` metres and drifting `out` as it goes. Level frame. */
    const sheet = (m: Matrix4, a: Vector3, b: Vector3, out: Vector3, long: number, seed: number) => {
      const base = pos.length / 3;
      const wide = a.distanceTo(b);
      for (let k = 0; k <= steps; k++) {
        const t = k / steps;
        for (const [side, p] of [[0, a], [1, b]] as const) {
          const q = p.clone().addScaledVector(out, Math.sqrt(t)).add(new Vector3((side - 0.5) * wide * 0.6 * t, -long * t, 0)).applyMatrix4(m);
          pos.push(q.x, q.y, q.z);
          uv.push(side, t);
          own.push(wide, 0, long, seed);
        }
        if (k < steps) index.push(base + 2 * k, base + 2 * k + 1, base + 2 * k + 3, base + 2 * k, base + 2 * k + 3, base + 2 * k + 2);
      }
    };
    const level = new Quaternion().setFromEuler(new Euler(LEVEL, 0, 0));
    const frame = (l: Lake) => new Matrix4().compose(new Vector3(0, l.s, l.n), level, new Vector3(1, 1, 1));
    const low = (l: Lake) => new Vector3(0, -HALF * Math.sin(l.slope) + CURB * 0.8, HALF * Math.cos(l.slope) + 0.7);
    threads.forEach((f, i) => {
      const l = LAKES[f.from]!;
      const p = low(l);
      sheet(frame(l), new Vector3(f.x - f.w / 2, p.y, p.z), new Vector3(f.x + f.w / 2, p.y, p.z), new Vector3(0, 0, 2.2), f.long, (i * 0.37) % 1);
    });
    // Off the torn ends it goes out into the air, and is gone before the sea.
    for (const l of LAKES) {
      if (!l.torn) continue;
      const p = low(l);
      const x = l.torn === 'east' ? l.x1 - 9 : l.x0 + 9;
      sheet(frame(l), new Vector3(x, p.y - 0.4, p.z - 9), new Vector3(x, p.y - 0.6, p.z - 1), new Vector3(l.torn === 'east' ? 9 : -9, 0, 2), 95, (l.s * 0.13) % 1);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    g.setAttribute('aFall', new Float32BufferAttribute(own, 4));
    g.setIndex(index);
    const m = paneMaterial(shared, { ...places }, FALL_VERT, FALL, DoubleSide);
    m.transparent = true;
    m.depthWrite = false;
    const mesh = new Mesh(g, m);
    mesh.renderOrder = 6;
    this.add(mesh);
  }

  /** How far an eye has come up onto the lens, 0 to 1. */
  nearness(eye: Vector3): number {
    const n = eye.y * Math.sin(LEAN_NOW) + eye.z * Math.cos(LEAN_NOW);
    const s = eye.y * Math.cos(LEAN_NOW) - eye.z * Math.sin(LEAN_NOW);
    const street = 1 - MathUtils.smoothstep(Math.max(Math.abs(eye.x - 1050) - 150, Math.abs(s - 546) - 64, Math.abs(n) - 15), 0, 30);
    return Math.max(street, MathUtils.smoothstep(n, -3, 12)) * (1 - MathUtils.smoothstep(Math.hypot(eye.x - 500, s - 700, n), 600, 1000)) * this.still.value;
  }

  /** The lake whose still water lies under p, as the floor that gets a mirror of its own; null away from them all. */
  floorUnder(p: Vector3): NonNullable<Scenery['floor']> | null {
    let best: NonNullable<Scenery['floor']> | null = null;
    let least = 30;
    for (const { lake, floor } of this.floors) {
      const up = p.y - floor.y;
      if (up < -1 || p.x < lake.x0 - 10 || p.x > lake.x1 + 10) continue;
      const off = Math.max(Math.abs(p.z - floor.reach.center.z) - HALF, 0) + up;
      if (off < least) [least, best] = [off, floor];
    }
    this.lakeY.value = best?.y ?? -1;
    return best;
  }
}
