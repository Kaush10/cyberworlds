import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  FrontSide,
  type Group,
  type IUniform,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearMipmapLinearFilter,
  type Material,
  Matrix4,
  type Mesh,
  RepeatWrapping,
  ShaderMaterial,
  type Texture,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  Vector3,
} from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * World I's harbour: the bay of ribs under the leaning ring, x 440 to 1,390 along the north shore of the basin.
 * Engine axes: x east, y up, z south; sea level 0. Its light is traced offline (assets/blender/harbour/bake.py) in
 * two parts, the sun alone and the sky with the lamps, for the ring at its first lean (50 degrees) and risen to 10,
 * so that the open light flooding in as the ring rises is a blend of two traced states.
 */

/** Towards the sun: north-west, 46 degrees north of west, 7 up. Blender's (-0.69, 0.71, 0.12) as (x, z, -y). */
export const SUN_DIR = new Vector3(-Math.cos((46 * Math.PI) / 180), Math.tan((7 * Math.PI) / 180), -Math.sin((46 * Math.PI) / 180)).normalize();
export const SUN_COLOR = new Color(1.0, 0.72, 0.47);

/** Light shared by everything in the bay's air; a host can hand the same objects to its own materials. */
export const light = {
  uSunDir: { value: SUN_DIR } as IUniform<Vector3>,
  uSunColor: { value: SUN_COLOR } as IUniform<Color>,
  uExposure: { value: 1.0 } as IUniform<number>,
  /** How far the ring has risen: 0 at its first lean, 1 at 10 degrees. */
  uRisen: { value: 0 } as IUniform<number>,
  /** The host's mirror image of the world in the sea, and the matrix from a world point to its place in it. */
  uMirror: { value: null } as IUniform<Texture | null>,
  uMirrorMatrix: { value: new Matrix4() } as IUniform<Matrix4>,
  /** 0 while the mirror itself is being drawn, or for a host without one. */
  uMirrorOn: { value: 0 } as IUniform<number>,
};

/**
 * The air over the sea, as in the stills: thin haze, densest at the water and thinning with height (160 m), lit
 * by the sky all round and by the sun scattered forward. Applied to whatever is seen through it.
 */
export const HAZE = /* glsl */ `
uniform vec3 uSunDir;
uniform vec3 uSunColor;
float hazeDepth(vec3 a, vec3 b) {
  float h0 = clamp(a.y, 0.0, 420.0), h1 = clamp(b.y, 0.0, 420.0), dh = h1 - h0;
  float e0 = exp(-h0 / 160.0), e1 = exp(-h1 / 160.0);
  float mean = abs(dh) < 0.5 ? e0 : (e0 - e1) * 160.0 / dh;
  return 0.00004 * length(b - a) * mean;
}
vec3 hazeLight(vec3 dir) {
  float c = dot(dir, uSunDir);
  float hg = 0.0509 / pow(1.36 - 1.2 * c, 1.5);
  return vec3(0.85, 0.8, 0.76) * (vec3(0.16, 0.15, 0.16) + uSunColor * 6.0 * hg * 0.55);
}
vec3 haze(vec3 col, vec3 world) {
  // the evening's air thickens out at sea: close in it is clear, at five kilometres it nearly closes
  float t = exp(-hazeDepth(cameraPosition, world) * (1.0 + min(length(world - cameraPosition), 6000.0) / 2500.0));
  return col * t + hazeLight(normalize(world - cameraPosition)) * (1.0 - t);
}
`;

/**
 * The photographed sky, stored as cbrt(L / 6) in an equirectangular map: u runs with the bearing from east
 * towards north, v with height. `airEnd` is where a sight line leaves the slab of haze over the sea.
 */
export const SKY = /* glsl */ `
uniform sampler2D uSky;
vec2 skyUv(vec3 d) { return vec2(0.5 + atan(-d.z, d.x) / 6.2831853, 0.5 + asin(clamp(d.y, -1.0, 1.0)) / 3.1415927); }
vec3 skyAt(vec3 d) { vec3 t = textureLod(uSky, skyUv(d), 0.0).rgb; return t * t * t * 6.0; }
vec3 skyBlur(vec3 d, float lod) { vec3 t = textureLod(uSky, skyUv(d), lod).rgb; return t * t * t * 6.0; }
vec3 airEnd(vec3 o, vec3 d) {
  vec3 lo = vec3(-7500.0, -2.0, -9000.0), hi = vec3(10500.0, 420.0, 9000.0);
  vec3 t1 = max((lo - o) / d, (hi - o) / d);
  return o + d * max(min(min(t1.x, t1.y), t1.z), 0.0);
}
`;

/**
 * What a wet surface gives back. Its ray is followed to the bay (an arc about x 930, z -1150, opening north), and
 * that point is looked up in the sea's mirror image, taken from just under the eye; well past its edge, the sky.
 * `sigma` is the slope of the ripples too fine to draw: taps are strung along it, so lights stretch into streaks.
 * Needs HAZE and SKY, and a mirror texture with mipmaps and anisotropy.
 */
export const MIRROR = /* glsl */ `
uniform sampler2D uMirror;
uniform mat4 uMirrorMatrix;
uniform float uMirrorOn;
vec3 mirrored(vec3 p, vec3 r, float lod, float tall) {
  vec2 o = p.xz - vec2(930.0, -1150.0);
  float a = dot(r.xz, r.xz), b = dot(o, r.xz), c = dot(o, o) - 988036.0;
  float d = b * b - a * c, t = d > 0.0 ? (sqrt(d) - b) / max(a, 1e-5) : 0.0;
  if (t < 1.0 || t > 20000.0) t = 20000.0;  // it misses the bay
  vec4 q = uMirrorMatrix * vec4(p + r * t, 1.0);
  vec2 uv = q.xy / q.w;
  // a little past the image's edge what hangs there still goes on; far past it, only sky
  vec2 e = 1.0 - smoothstep(0.25, 1.2, max(-uv, uv - 1.0));
  vec2 px = 1.0 / vec2(textureSize(uMirror, 0));
  tall = max(tall, exp2(lod)) * px.y;
  // under the waterline the image is empty: hold the tap clear of it by half its height
  vec4 w = uMirrorMatrix * vec4(p.x + r.x * t, 0.0, p.z + r.z * t, 1.0);
  float line = w.y / w.w, up = uv.y - line;
  uv.y = line + (up < 0.0 ? min(up, -tall) : max(up, tall));
  vec3 seen = textureGrad(uMirror, clamp(uv, 0.0, 1.0), vec2(exp2(lod) * px.x, 0.0), vec2(0.0, tall)).rgb;
  float held = q.w > 0.0 && uMirrorOn > 0.5 ? e.x * e.y : 0.0;
  return held > 0.99 ? seen : mix(skyBlur(r, lod), seen, held);
}
float dither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec3 wetGlint(vec3 p, vec3 n, vec3 v, float sigma, float lod, float f0) {
  vec3 away = normalize(vec3(-v.x, 0.0, -v.z) + 1e-5), sum = vec3(0.0);
  float j = (dither(gl_FragCoord.xy) - 0.5) * 0.5, wsum = 0.0;
  // each tap is as tall as the gap to the next, or a lamp breaks into dots; the filter keeps it narrow
  float tall = 1.2 * sigma * float(textureSize(uMirror, 0).y);
  n = normalize(n + v * max(0.03 - dot(n, v), 0.0));  // a ripple seen at all is seen from its near side
  for (int i = 0; i < 4; i++) {
    float s = (float(i) + 0.5 + j - 2.0) / 0.95;
    vec3 m = normalize(n - away * s * sigma);
    float c = dot(m, v), w = exp(-0.5 * s * s) * max(c, 0.0) + 1e-4;
    vec3 r = reflect(-v, m);
    r.y = abs(r.y) + 0.002;
    sum += mirrored(p, normalize(r), lod, tall) * w * (f0 + (1.0 - f0) * pow(1.0 - clamp(c, 0.0, 1.0), 5.0));
    wsum += w;
  }
  return sum / max(wsum, 1e-4);
}
`;

interface Meta {
  range: number;
  sunTint: Record<string, [number, number, number]>;
  /** foot x, y, z (engine), height of the glass above it, radius of the glass */
  lamps: number[][];
  /** where each roof beam hangs in its rib's head, engine axes */
  rods: [number, number, number][];
  /** where the split pipe stains the wall, metres along the bay */
  leak: number;
  /** the bay's ends, metres along it */
  span: [number, number];
}

interface Part {
  /** 1 for iron: its colour is its shine. */
  metal?: number;
  /** Cast in plates, 9 by 5 m, laid along the bay. */
  plates?: boolean;
  /** Wet stone underfoot that mirrors the bay. */
  wet?: boolean;
  /** Roof beams: each turns about its rib's head as the ring rises, and stays along the glass. */
  rod?: boolean;
  /** Laid line: its strands twist along it. */
  rope?: boolean;
  /** Cut out of its sheet: a net's meshes, or strands of weed. */
  cut?: 'net' | 'weed';
  /** Stains that run down from what is pushed and handled. */
  runs?: boolean;
  /** Broken glass of the ring. */
  glass?: boolean;
  glow?: boolean;
}

const PARTS: Record<string, Part> = {
  wall: { plates: true, wet: true },
  hollow: { plates: true },
  paving: { wet: true },
  iron: { metal: 1 },
  rod: { metal: 1, rod: true },
  leaf: { metal: 1, runs: true },
  slit: { glow: true },
  rope: { rope: true },
  net: { cut: 'net' },
  weed: { cut: 'weed' },
  shard: { glass: true },
};

/** A flame behind old glass. Far off, where it is a few pixels, it counts whole, as in the traced stills. */
const FLAME = /* glsl */ `
vec3 flameAt(vec3 near, vec3 world) {
  return mix(near, vec3(90.0, 49.5, 18.0), smoothstep(60.0, 220.0, length(world - cameraPosition)));
}
`;

/**
 * Stone, iron and the rest, one shader. From far off, the bake speaks: the masses of stain, tide, salt and green in
 * the parts' own colour, under the traced sky, lamps and sun. Nearer, joints and the runs below them are drawn sharp
 * along the bay's own directions, and at arm's length the surface library's scanned grain, raked by the same sun.
 */
function bayMaterial(part: Part, maps: { lm: [Texture, Texture]; albedo: Texture; grain: Texture; sky: Texture; tracks: Texture }, meta: Meta): ShaderMaterial {
  const t0 = meta.sunTint['50'] ?? [1, 1, 1];
  const t1 = meta.sunTint['10'] ?? t0;
  const defines: Record<string, number> = {};
  if (part.metal) defines.METAL = 1;
  if (part.plates) defines.PLATES = 1;
  if (part.wet) defines.WET = 1;
  if (part.rod) defines.RODS = meta.rods.length;
  if (part.rope) defines.ROPE = 1;
  if (part.cut) defines[part.cut.toUpperCase()] = 1;
  if (part.runs) defines.RUNS = 1;
  if (part.glass) defines.GLASS = 1;
  if (part.glow) defines.GLOW = 1;
  return new ShaderMaterial({
    defines,
    side: part.cut ? DoubleSide : FrontSide,
    uniforms: {
      ...light,
      uLm0: { value: maps.lm[0] },
      uLm1: { value: maps.lm[1] },
      uAlbedo: { value: maps.albedo },
      uGrain: { value: maps.grain },
      uSky: { value: maps.sky },
      uTint0: { value: new Color(...t0) },
      uTint1: { value: new Color(...t1) },
      uTracks: { value: maps.tracks },
      uSpan: { value: new Vector2(...meta.span) },
      uLeak: { value: meta.leak },
      ...(part.rod && { uRods: { value: meta.rods.map((p) => new Vector3(...p)) } }),
    },
    vertexShader: /* glsl */ `
      varying vec2 vLm;
      varying vec3 vWorld;
      varying vec3 vNormal;
      attribute vec2 uv1; // for a beam: which one, counted from 1, over 32; else a place along it, and how polished
      varying vec2 vWear;
      #ifdef RODS
        uniform vec3 uRods[RODS];
        uniform float uRisen;
      #endif
      void main() {
        vLm = uv;
        vWear = vec2(uv1.x, 1.0 - uv1.y); // glTF counts v from the top
        vNormal = normalize(mat3(modelMatrix) * normal);
        vec4 world = modelMatrix * vec4(position, 1.0);
        #ifdef RODS
          float turn = radians(40.0) * uRisen, c = cos(turn), s = sin(turn);
          mat3 rise = mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c);
          vec3 at = uRods[int(uv1.x * 32.0 + 0.5) - 1];
          world.xyz = at + rise * (world.xyz - at);
          vNormal = rise * vNormal;
        #endif
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uLm0, uLm1, uAlbedo, uGrain;
      uniform float uRisen;
      uniform float uExposure;
      uniform vec3 uTint0, uTint1;
      uniform sampler2D uTracks;
      uniform vec2 uSpan;
      uniform float uLeak;
      varying vec2 vWear;
      varying vec2 vLm;
      varying vec3 vWorld;
      varying vec3 vNormal;
      ${HAZE}
      ${SKY}
      ${MIRROR}
      ${FLAME}
      // the grain at two scales, turned against each other so the tile never shows: colour detail, slope
      const mat2 ASKEW = mat2(0.8, 0.6, -0.6, 0.8);
      vec3 grainAt(vec2 p, vec2 px, vec2 py) {
        vec3 a = textureGrad(uGrain, p / 2.4, px / 2.4, py / 2.4).rgb - 0.5;
        vec3 b = textureGrad(uGrain, ASKEW * p / 11.0, ASKEW * px / 11.0, ASKEW * py / 11.0).rgb - 0.5;
        b.yz = vec2(b.y * 0.8 + b.z * 0.6, -b.y * 0.6 + b.z * 0.8);
        return a + b * 0.8;
      }
      float line(float d, float w) { float f = fwidth(d) * 0.75 + 1e-4; return (1.0 - smoothstep(w, w + f, abs(d))) * min(1.0, w * 2.0 / f); }
      void main() {
        vec4 l0 = texture2D(uLm0, vLm), l1 = l0;
        if (uRisen > 0.0) l1 = texture2D(uLm1, vLm);  // most of the time the ring is down
        l0 *= l0;
        l1 *= l1;
        vec3 sky = mix(l0.rgb, l1.rgb, uRisen) * ${meta.range.toFixed(1)};
        float sunY = mix(l0.a, l1.a, uRisen) * ${meta.range.toFixed(1)};
        vec3 tint = mix(uTint0, uTint1, uRisen);
        vec4 a = texture2D(uAlbedo, vLm);
        vec3 alb = a.rgb;
        float rough = a.a;
        vec3 n0 = normalize(vNormal);
        #if defined(NET) || defined(WEED)
          if (!gl_FrontFacing) n0 = -n0;
        #endif
        // the bright sea lights undersides too; the bake does not follow light off the water
        sky += vec3(0.05, 0.04, 0.036) * (0.6 - 0.4 * n0.y);
        vec3 v = normalize(cameraPosition - vWorld);

        // the bay's own directions: u along the arc, v out to sea, y up
        vec2 rel = vWorld.xz - vec2(930.0, -1150.0);
        float ang = atan(rel.x, rel.y);
        vec3 T = vec3(cos(ang), 0.0, -sin(ang)), S = vec3(-sin(ang), 0.0, -cos(ang));
        vec3 q = vec3(ang * 1000.0, 1000.0 - length(rel), vWorld.y);
        vec3 k = vec3(abs(dot(n0, T)), abs(dot(n0, S)), abs(n0.y));
        k = pow(k, vec3(6.0));
        k /= k.x + k.y + k.z;
        // read only the sides that show, and none where a pixel covers more than the grain does
        vec3 qx = dFdx(q), qy = dFdy(q), gu = vec3(0.0), gv = vec3(0.0), gy = vec3(0.0);
        if (min(length(qx), length(qy)) < 0.5) {
          if (k.x > 0.08) gu = grainAt(q.yz, qx.yz, qy.yz);
          if (k.y > 0.08) gv = grainAt(q.xz, qx.xz, qy.xz);
          if (k.z > 0.08) gy = grainAt(q.xy, qx.xy, qy.xy);
        }
        float g = gu.x * k.x + gv.x * k.y + gy.x * k.z;
        vec3 bump = (S * gu.y + vec3(0, 1, 0) * gu.z) * k.x + (T * gv.y + vec3(0, 1, 0) * gv.z) * k.y + (T * gy.y + S * gy.z) * k.z;
        #ifdef METAL
          bump *= 0.4;
          g *= 0.5;
        #endif
        #ifdef ROPE
          {
            // three strands laid round each other: the twist follows the line's own length and the way its surface turns
            float run = vWear.x * 64.0;
            vec3 px = dFdx(vWorld), py = dFdy(vWorld);
            vec3 along = normalize((cross(py, n0) * dFdx(run) + cross(n0, px) * dFdy(run)) * sign(dot(cross(px, py), n0)) + 1e-6);
            vec3 side = normalize(cross(along, vec3(0.0, 1.0, 0.0)) + 1e-5);
            float turn = atan(n0.y, dot(n0, side)) * 3.0 + run * 24.0, near = 1.0 - smoothstep(0.03, 0.12, fwidth(run));
            alb *= mix(1.0, 0.55 + 0.75 * smoothstep(-1.0, 0.4, sin(turn)), near);
            bump = bump * 0.4 + along * cos(turn) * 0.6 * near;
          }
        #endif
        #ifdef NET
          {
            // knotted in diamonds a hand and a half across; far off, a thin cloth
            vec2 w = vWear * 16.0, m = vec2(w.x + w.y, w.x - w.y) / 0.36, f = fwidth(m);
            vec2 e = abs(fract(m) - 0.5), l = 1.0 - smoothstep(vec2(0.05), 0.05 + f, 0.5 - e);
            float knot = 1.0 - smoothstep(0.1, 0.14 + max(f.x, f.y), length(0.5 - e));
            float solid = mix(max(max(l.x, l.y), knot), 0.3, smoothstep(0.25, 0.8, max(f.x, f.y)));
            if (solid < 0.15 + 0.7 * dither(gl_FragCoord.xy)) discard;
            alb *= 0.7 + 0.6 * knot;
          }
        #endif
        #ifdef WEED
          {
            // strands as wide as two fingers, each its own length, rust-red where they dry and near black in the water
            float s = q.x / 0.05 + 0.7 * sin(q.z * 4.0 + q.x * 1.3) + 0.3 * sin(q.z * 11.0 + q.x * 7.0), id = floor(s);
            float h = fract(sin(id * 12.9898) * 43758.5453), len = 0.75 * h * h + 0.5 * texture2D(uGrain, vec2(q.x * 0.013, 0.4)).r;
            float down = 1.12 - q.z, w = 0.46 * (1.0 - smoothstep(0.55, 1.0, down / (0.25 + len * 1.2)));
            float far = smoothstep(0.4, 1.5, fwidth(s));
            if (mix(step(abs(fract(s) - 0.5), w), step(dither(gl_FragCoord.xy), w * 1.6), far) < 0.5) discard;
            alb = mix(vec3(0.042, 0.021, 0.011), vec3(0.014, 0.016, 0.009), clamp(down * 0.9, 0.0, 1.0)) * (0.6 + 0.8 * h);
            rough = 0.3;
            bump = T * (fract(s) - 0.5) * 1.6;
          }
        #endif
        #ifdef RUNS
          {
            // rust weeps down the plate in threads and tongues; where stilts have pushed, bare bright metal
            float thread = texture2D(uGrain, vec2(q.x * 0.17, q.z * 0.012)).r + 0.7 * texture2D(uGrain, vec2(q.x * 0.043 + 0.2, q.z * 0.02 + 0.6)).r;
            float weep = smoothstep(0.72, 1.0, thread);
            alb = mix(alb * 0.5, vec3(0.05, 0.024, 0.012), 0.75 * weep);
            alb = mix(alb, vec3(0.012, 0.011, 0.01), 0.6 * (1.0 - smoothstep(0.45, 0.62, thread)));
            alb = mix(alb, vec3(0.3, 0.24, 0.18), smoothstep(0.35, 1.0, vWear.y + g * 0.5));
            rough = mix(mix(rough, 0.75, weep), 0.2, smoothstep(0.3, 0.9, vWear.y));
          }
        #endif
        #ifdef PLATES
          float side = step(k.y, k.x);
          float along = mix(q.x, q.y, side);
          float row = floor(q.z / 5.0);
          float across = along + (mod(row, 2.0) < 0.5 ? 4.5 : 0.0);
          float dz = q.z - 5.0 * floor(q.z / 5.0 + 0.5);
          float dx = across - 9.0 * floor(across / 9.0 + 0.5);
          float wallish = 1.0 - k.z;
          float seam = max(line(dz, 0.035), line(dx, 0.03)) * wallish;
          // wet runs from every joint, strongest just under it, gone in three metres
          float under = 5.0 * (floor(q.z / 5.0) + 1.0) - q.z;
          float thread = texture2D(uGrain, vec2(along * 0.11, q.z * 0.004 + row * 0.37)).r + 0.6 * texture2D(uGrain, vec2(along * 0.031 + 0.3, row * 0.21)).r;
          float run = smoothstep(0.82, 1.05, thread) * exp(-under / 1.7) * wallish;
          alb *= 1.0 - 0.55 * run;
          alb *= 1.0 - 0.75 * seam;
          rough = mix(rough, 0.35, run * 0.7);
          // the joint's lower lip catches the light
          alb *= 1.0 + 0.35 * line(dz + 0.07, 0.03) * wallish;
          {
            // a pipe's joint split a century ago: black where it still runs, rust beside it, pale crust at its edges
            float down = clamp((8.0 - q.z) / 5.8, 0.0, 1.0);
            if (abs(q.x - uLeak) < 7.0 && q.y > -3.5 && q.y < 3.5 && q.z < 8.2) {
              float wob = textureLod(uGrain, vec2(q.x * 0.03, q.z * 0.05), 0.0).r - 0.5;
              float x = (q.x - uLeak + (wob * 3.0 + 0.7) * down) / mix(0.6, 2.7, down * (1.7 - 0.7 * down));
              float drip = textureLod(uGrain, vec2(q.x * 0.35, q.z * 0.02), 0.5).r + 0.6 * textureLod(uGrain, vec2(q.x * 0.09 + 0.7, q.z * 0.03), 0.0).r - 0.8, a = abs(x) + drip * 1.7;
              alb = mix(alb, vec3(0.33, 0.3, 0.24) * (0.8 + g), 0.5 * (1.0 - smoothstep(0.95, 1.25, a)));
              alb = mix(alb, alb * vec3(0.5, 0.29, 0.16) + vec3(0.01, 0.004, 0.001), 0.88 * (1.0 - smoothstep(0.7, 0.92, a)));
              float run = (1.0 - smoothstep(0.16, 0.34, a));
              alb = mix(alb, vec3(0.025, 0.021, 0.015), 0.9 * run);
              rough = mix(rough, 0.22, run);
            }
          }
          if (q.z < 1.6 && q.y > 10.0) {
            // weed and slime on whatever the tide covers, its upper edge ragged
            float ragged = textureLod(uGrain, vec2(q.x * 0.05, 0.3), 1.0).r + 0.5 * textureLod(uGrain, vec2(q.x * 0.31, 0.7), 2.0).r;
            float slime = (1.0 - smoothstep(-0.1, 0.35, q.z - 0.1 - ragged * 0.9));
            alb = mix(alb, vec3(0.03, 0.028, 0.011) * (0.8 + g * 1.5), 0.85 * slime);
            rough = mix(rough, 0.28, slime);
          }
        #endif
        alb *= max(1.0 + g * 1.5, 0.1);
        vec3 n = normalize(n0 + bump * 0.9);

        // the sun's traced light, turned to the grain it rakes
        float d0 = dot(n0, uSunDir);
        float relief = d0 > 0.03 ? clamp(dot(n, uSunDir) / d0, 0.0, 2.0) : 1.0;
        vec3 sun = sunY * tint * mix(1.0, relief, 0.8);
        float c = clamp(dot(n, v), 0.0, 1.0);
        float fres = pow(1.0 - c, 5.0);
        #ifdef METAL
          vec3 f0 = mix(vec3(0.03), alb * 1.6, 0.6), diffuse = alb * 0.45;
        #else
          vec3 f0 = vec3(0.026), diffuse = alb;
        #endif
        vec3 F = f0 + (1.0 - f0) * fres * (1.0 - 0.5 * rough);
        vec3 h = normalize(v + uSunDir);
        float m2 = max(rough * rough, 0.01);
        m2 *= m2;
        float nh = max(dot(n, h), 0.0), dn = nh * nh * (m2 - 1.0) + 1.0;
        vec3 glint = sun * F * m2 / (dn * dn) / (4.0 * mix(0.25, 1.0, c)) * step(0.0, d0);
        float open = clamp(dot(sky, vec3(0.333)) / 0.3, 0.0, 1.0);
        vec3 sheen = skyBlur(reflect(-v, n), 2.0 + rough * 6.0) * F * open;
        #ifdef METAL
          sheen += (sky * 0.8) * f0;
        #endif
        #ifdef WET
        if (n0.y > 0.8) {
          float trod = 0.0;
          if (q.z < 3.2) {
            // three stilts, always set down in the same three lines: grooves worn smooth, that hold the rain
            vec2 at = vec2((q.x - uSpan.x) / (uSpan.y - uSpan.x), q.y / 64.0);
            float d = textureLod(uTracks, at, 0.0).r * 3.0 + g * 0.1;
            float wear = 0.65 + 0.7 * textureGrad(uGrain, q.xy / 9.0, qx.xy / 9.0, qy.xy / 9.0).r, soft = 0.07 + max(length(qx), length(qy)) * 0.5;
            trod = max(1.0 - smoothstep(0.09, 0.09 + soft, d), 1.0 - smoothstep(0.08, 0.08 + soft, abs(d - 0.8))) * clamp(wear, 0.0, 1.0);
            float used = 1.0 - smoothstep(0.7, 1.9, d);
            float lip = 1.0 - smoothstep(0.0, 0.06 + soft, min(abs(d - 0.2), min(abs(d - 0.68), abs(d - 0.94))));
            diffuse *= (1.0 + 0.9 * used + 1.6 * lip * wear) * (1.0 - 0.65 * trod);
            rough = mix(rough, 0.24, 0.6 * used * (1.0 - trod));
            // what the split pipe has carried over the stones to the edge
            float seep = 1.0 - smoothstep(0.5, 1.0, abs(q.x - uLeak + 0.7 + g * 4.0) / (2.4 + 0.05 * q.y));
            diffuse = mix(diffuse, vec3(0.085, 0.036, 0.014), 0.65 * seep * step(0.0, q.y) * (1.0 - smoothstep(9.0, 17.0, q.y + g * 6.0)));
          }
          // standing water in the hollows of the slabs: sharp-edged, and a true mirror
          float pool = textureGrad(uGrain, q.xy * 0.021, qx.xy * 0.021, qy.xy * 0.021).r * 0.65 + textureGrad(uGrain, q.yx * 0.083 + 0.4, qx.yx * 0.083, qy.yx * 0.083).r * 0.35;
          pool = smoothstep(0.5, 0.6, pool + g * 0.06) * (1.0 - smoothstep(0.2, 0.35, rough));
          pool = max(pool, trod * step(rough, 0.6));
          rough = mix(rough, 0.05, pool);
          diffuse *= 1.0 - 0.15 * pool;
          float wet = (1.0 - smoothstep(0.18, 0.35, rough + g * 0.12)) * smoothstep(0.8, 0.95, n0.y);
          if (wet > 0.01) {
            // the water lies in slow swells over worn slabs: lights bend in it before they blur
            vec2 slow = textureLod(uGrain, vWorld.xz / 17.0, 3.0).gb + textureLod(uGrain, vWorld.zx / 41.0 + 0.3, 3.0).gb - 1.0;
            vec3 film = normalize(n0 + vec3(slow.x, 0.0, slow.y) * 0.05 + bump * vec3(0.08, 0.0, 0.08) * smoothstep(0.06, 0.2, rough));
            // a quarter more than the taps gather: the traced floor also gets light from slopes too steep for them
            sheen = mix(sheen, wetGlint(vWorld, film, v, 0.02 + rough * 0.22, 0.6 + rough * 6.0, 0.07) * 1.25, wet);
            glint *= 1.0 - wet;
          }
        }
        #endif
        #ifdef GLASS
          // light from behind comes through green, and most along the broken edges
          diffuse = (vec3(0.0015, 0.011, 0.008) + vec3(0.004, 0.05, 0.036) * smoothstep(0.45, 0.9, k.x + k.z)) * (0.7 + g);
          sheen = skyBlur(reflect(-v, normalize(n0 + bump * 0.12)), 1.5) * (0.05 + 0.95 * fres) * max(open, 0.35);
        #endif
        vec3 emit = vec3(0.0);
        #ifdef GLOW
          // a lit room seen past the door's edge: brightest low down, where people keep their lamps
          emit = flameAt(vec3(7.0, 2.7, 0.72) * (0.55 + 0.9 * (1.0 - smoothstep(0.0, 3.2, mod(q.z - 2.3, 5.9)))), vWorld);
        #endif
        vec3 col = (diffuse * (sky + sun) + glint + sheen + emit) * uExposure;
        gl_FragColor = vec4(haze(col, vWorld), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * One lamp, the shape of the people who set it there: a banded seed of a shell, open along its under side, with the
 * glass in its low end, held on one thin stilt that passes through its high end. In glass radii, the glass's middle at
 * the origin, the shell's length along x; the stilt (kind 2) is a unit tube the shader draws from ground to collar.
 */
function lampShape(): BufferGeometry {
  const at: number[] = [], normal: number[] = [], kind: number[] = [], index: number[] = [];
  const sheet = (k: number, m: number, n: number, p: (i: number, j: number) => Vector3) => {
    const base = at.length / 3, e = 1e-3;
    for (let i = 0; i <= m; i++)
      for (let j = 0; j <= n; j++) {
        const u = i / m, v = j / n, o = p(u, v);
        const du = p(Math.min(u + e, 1), v).sub(p(Math.max(u - e, 0), v)), dv = p(u, Math.min(v + e, 1)).sub(p(u, Math.max(v - e, 0)));
        const c = du.cross(dv).normalize();
        at.push(o.x, o.y, o.z);
        normal.push(c.x, c.y, c.z);
        kind.push(k);
        if (i < m && j < n) index.push(base + i * (n + 1) + j, base + (i + 1) * (n + 1) + j, base + i * (n + 1) + j + 1, base + (i + 1) * (n + 1) + j, base + (i + 1) * (n + 1) + j + 1, base + i * (n + 1) + j + 1);
      }
  };
  const HALF = 2.5, MID = 0.75; // the shell's half length, and how far its middle lies uphill of the glass's
  const seed = (t: number) => 1.18 * Math.max(1 - Math.abs(t) ** 2.3, 0) ** 0.72 + 0.015;
  const round = (x: number, r: number, a: number) => new Vector3(x, -r * Math.cos(a), r * Math.sin(a));
  sheet(0, 10, 20, (u, v) => round(-1.35 * Math.cos(u * Math.PI), 0.93 * Math.sin(u * Math.PI) + 1e-3, v * 2 * Math.PI));
  // the shell stands open below: wide at the glass, closing to nothing uphill of it
  const open = (t: number) => 2.15 * Math.max(1 - ((t + 0.4) / 0.75) ** 2, 0) ** 0.6;
  sheet(1, 22, 16, (u, v) => {
    const t = -Math.cos(u * Math.PI), a = open(t);
    return round(MID + t * HALF, seed(t), a + v * (2 * Math.PI - 2 * a));
  });
  sheet(2, 1, 8, (u, v) => new Vector3(Math.cos(v * 2 * Math.PI), u, -Math.sin(v * 2 * Math.PI)));
  const out = new BufferGeometry();
  out.setAttribute('position', new Float32BufferAttribute(at, 3));
  out.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  out.setAttribute('aKind', new Float32BufferAttribute(kind, 1));
  out.setIndex(index);
  return out;
}

/**
 * Every lamp of the bay in one draw. They lean as the people lean, 40 degrees from level with the glass low; as the
 * ring rises they slide up their stilts from where people set them to 4 m, and stand up to 80 degrees.
 */
function lampPosts(lamps: number[][]): InstancedMesh {
  const material = new ShaderMaterial({
    side: DoubleSide,
    uniforms: { ...light },
    vertexShader: /* glsl */ `
      attribute float aKind;
      attribute vec2 aLamp; // height, radius
      uniform float uRisen;
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying float vKind;
      varying vec3 vFrom; // from the glass's middle, in its radii
      varying float vAlong; // up the shell
      void main() {
        float h = mix(aLamp.x, max(aLamp.x, 4.0), uRisen), r = aLamp.y;
        float lean = radians(mix(40.0, 80.0, uRisen)), c = cos(lean), s = sin(lean);
        mat3 tip = mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0);
        vec3 p = tip * position * r, n = tip * normal;
        if (aKind > 1.5) {
          // from its foot on the stone through the shell, and a little beyond
          vec3 foot = vec3(-0.25, -h, 0.0), up = tip * vec3(1.55, 0.0, 0.0) * r - foot;
          float len = length(up);
          up /= len;
          vec3 side = vec3(up.y, -up.x, 0.0);
          p = foot + up * position.y * (len + 0.45) + (side * position.x + vec3(0.0, 0.0, position.z)) * 0.042;
          n = side * normal.x + vec3(0.0, 0.0, normal.z);
        }
        vAlong = position.x;
        vFrom = mat3(instanceMatrix) * p / r;
        vNormal = mat3(instanceMatrix) * n;
        vKind = aKind;
        vec4 world = modelMatrix * instanceMatrix * vec4(p + vec3(0.0, h, 0.0), 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uExposure;
      uniform float uMirrorOn;
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying float vKind;
      varying vec3 vFrom;
      varying float vAlong;
      ${HAZE}
      ${FLAME}
      void main() {
        vec3 n = normalize(vNormal), v = normalize(cameraPosition - vWorld);
        if (dot(n, v) < 0.0) n = -n;
        vec3 col;
        if (vKind < 0.5) {
          // old amber glass, thick at its edges, with one small flame hanging in it
          float edge = 1.0 - max(dot(n, v), 0.0), miss = length(cross(vFrom, v));
          vec3 lit = vec3(1.7, 0.56, 0.1) * mix(1.0, 0.25, edge * edge) + vec3(12.0, 5.4, 1.5) * exp(-miss * miss * 11.0);
          col = uMirrorOn < 0.5 ? vec3(90.0, 49.5, 18.0) * 2.4 : flameAt(lit, vWorld);  // the mirror needs its whole strength for the streaks
        } else {
          float d2 = max(dot(vFrom, vFrom), 0.3);
          vec3 glow = vec3(26.0, 11.0, 3.4) * (max(dot(n, -vFrom) / sqrt(d2), 0.0) + 0.02) / d2;
          float s = pow(max(dot(n, normalize(v + uSunDir)), 0.0), 30.0);
          float band = vKind < 1.5 ? smoothstep(-0.5, 0.5, sin(vAlong * 7.0 + 0.8 * sin(vAlong * 2.3))) : 0.5;
          col = mix(vec3(0.02, 0.016, 0.013), vec3(0.042, 0.031, 0.022), band) * (glow + vec3(0.34, 0.3, 0.3) * (0.7 + 0.5 * n.y) + uSunColor * 1.6 * max(dot(n, uSunDir), 0.0)) + uSunColor * s * 0.12;
        }
        col *= uExposure;
        gl_FragColor = vec4(vKind < 0.5 ? col * exp(-hazeDepth(cameraPosition, vWorld)) : haze(col, vWorld), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const shape = lampShape();
  shape.setAttribute('aLamp', new InstancedBufferAttribute(new Float32Array(lamps.flatMap((l) => [l[3]!, l[4]!])), 2));
  const mesh = new InstancedMesh(shape, material, lamps.length);
  const m = new Matrix4();
  // they lean along the bay, one way or the other, so that from the sea each shows its slant
  lamps.forEach(([x, y, z], i) => mesh.setMatrixAt(i, m.makeRotationY(Math.atan2(x! - 930, z! + 1150) + (Math.sin(i * 7.7) > 0.2 ? Math.PI : 0) + Math.sin(i * 12.9) * 0.6).setPosition(x!, y!, z!)));
  mesh.computeBoundingSphere();
  return mesh;
}

export interface Harbour {
  group: Group;
  /** How far the ring has risen, 0 at its first lean of 50 degrees, 1 at 10. */
  setRisen(r: number): void;
  lamps: number;
}

/**
 * Loads the bay from `base` (public/harbour/) and builds it with its materials. `sky` is the photographed sky
 * (sky.webp there), which the host draws too; the bay takes its sheen from it.
 */
export async function loadHarbour(base: string, sky: Texture): Promise<Harbour> {
  const tex = (name: string, srgb = false) =>
    new TextureLoader().loadAsync(base + name).then((t) => {
      t.flipY = false;
      t.minFilter = LinearMipmapLinearFilter;
      t.anisotropy = 4;
      if (srgb) t.colorSpace = SRGBColorSpace;
      return t;
    });
  const [gltf, meta, lm0, lm1, albedo, grain, tracks] = await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(base + 'bay.glb'),
    fetch(base + 'harbour.json').then((r) => r.json() as Promise<Meta>),
    tex('lm-50.webp'),
    tex('lm-10.webp'),
    tex('albedo.webp', true),
    tex('grain.webp'),
    tex('tracks.webp'),
  ]);
  grain.anisotropy = 2; // it is read many times over; the maps read once keep their sharpness
  grain.wrapS = grain.wrapT = RepeatWrapping;
  const maps = { lm: [lm0, lm1] as [Texture, Texture], albedo, grain, sky, tracks };
  const group = gltf.scene;
  const made = new Map<string, ShaderMaterial>();
  group.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    const name = (mesh.material as Material).name;
    if (!made.has(name)) made.set(name, bayMaterial(PARTS[name] ?? {}, maps, meta));
    mesh.material = made.get(name)!;
  });
  group.add(lampPosts(meta.lamps));
  return {
    group,
    setRisen: (r) => (light.uRisen.value = Math.min(Math.max(r, 0), 1)),
    lamps: meta.lamps.length,
  };
}
