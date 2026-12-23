import {
  BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  type Group,
  IcosahedronGeometry,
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
  TorusGeometry,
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
  vec3 sky = skyBlur(r, lod);
  if (uMirrorOn < 0.5) return sky;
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
  return mix(sky, seen, q.w > 0.0 ? e.x * e.y : 0.0);
}
float dither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec3 wetGlint(vec3 p, vec3 n, vec3 v, float sigma, float lod, float f0) {
  vec3 away = normalize(vec3(-v.x, 0.0, -v.z) + 1e-5), sum = vec3(0.0);
  float j = (dither(gl_FragCoord.xy) - 0.5) * 0.5, wsum = 0.0;
  // each tap is as tall as the gap to the next, or a lamp breaks into dots; the filter keeps it narrow
  float tall = sigma * float(textureSize(uMirror, 0).y);
  n = normalize(n + v * max(0.03 - dot(n, v), 0.0));  // a ripple seen at all is seen from its near side
  for (int i = 0; i < 8; i++) {
    float s = (float(i) + 0.5 + j - 4.0) / 1.9;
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
  glow?: [number, number, number];
}

const PARTS: Record<string, Part> = {
  wall: { plates: true, wet: true },
  hollow: { plates: true },
  paving: { wet: true },
  iron: { metal: 1 },
  rod: { metal: 1, rod: true },
  leaf: { metal: 1 },
  slit: { glow: [60, 30, 10.8] },
};

/**
 * Stone, iron and the rest, one shader. From far off, the bake speaks: the masses of stain, tide, salt and green in
 * the parts' own colour, under the traced sky, lamps and sun. Nearer, joints and the runs below them are drawn sharp
 * along the bay's own directions, and at arm's length the surface library's scanned grain, raked by the same sun.
 */
function bayMaterial(part: Part, maps: { lm: [Texture, Texture]; albedo: Texture; grain: Texture; sky: Texture }, meta: Meta): ShaderMaterial {
  const t0 = meta.sunTint['50'] ?? [1, 1, 1];
  const t1 = meta.sunTint['10'] ?? t0;
  const defines: Record<string, number> = {};
  if (part.metal) defines.METAL = 1;
  if (part.plates) defines.PLATES = 1;
  if (part.wet) defines.WET = 1;
  if (part.rod) defines.RODS = meta.rods.length;
  return new ShaderMaterial({
    defines,
    uniforms: {
      ...light,
      uLm0: { value: maps.lm[0] },
      uLm1: { value: maps.lm[1] },
      uAlbedo: { value: maps.albedo },
      uGrain: { value: maps.grain },
      uSky: { value: maps.sky },
      uTint0: { value: new Color(...t0) },
      uTint1: { value: new Color(...t1) },
      uEmit: { value: new Color(...(part.glow ?? [0, 0, 0])) },
      ...(part.rod && { uRods: { value: meta.rods.map((p) => new Vector3(...p)) } }),
    },
    vertexShader: /* glsl */ `
      varying vec2 vLm;
      varying vec3 vWorld;
      varying vec3 vNormal;
      #ifdef RODS
        attribute vec2 uv1; // which beam, counted from 1, over 32
        uniform vec3 uRods[RODS];
        uniform float uRisen;
      #endif
      void main() {
        vLm = uv;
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
      uniform vec3 uEmit;
      varying vec2 vLm;
      varying vec3 vWorld;
      varying vec3 vNormal;
      ${HAZE}
      ${SKY}
      ${MIRROR}
      // the grain at two scales, turned against each other so the tile never shows: colour detail, slope
      vec3 grainAt(vec2 p) {
        vec3 a = texture2D(uGrain, p / 2.4).rgb - 0.5;
        vec3 b = texture2D(uGrain, vec2(p.x * 0.8 - p.y * 0.6, p.x * 0.6 + p.y * 0.8) / 11.0).rgb - 0.5;
        b.yz = vec2(b.y * 0.8 + b.z * 0.6, -b.y * 0.6 + b.z * 0.8);
        return a + b * 0.8;
      }
      float line(float d, float w) { float f = fwidth(d) * 0.75 + 1e-4; return (1.0 - smoothstep(w, w + f, abs(d))) * min(1.0, w * 2.0 / f); }
      void main() {
        vec4 l0 = texture2D(uLm0, vLm), l1 = texture2D(uLm1, vLm);
        l0 *= l0;
        l1 *= l1;
        vec3 sky = mix(l0.rgb, l1.rgb, uRisen) * ${meta.range.toFixed(1)};
        float sunY = mix(l0.a, l1.a, uRisen) * ${meta.range.toFixed(1)};
        vec3 tint = mix(uTint0, uTint1, uRisen);
        vec4 a = texture2D(uAlbedo, vLm);
        vec3 alb = a.rgb;
        float rough = a.a;
        vec3 n0 = normalize(vNormal);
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
        vec3 gu = grainAt(q.yz), gv = grainAt(q.xz), gy = grainAt(q.xy);
        float g = gu.x * k.x + gv.x * k.y + gy.x * k.z;
        vec3 bump = (S * gu.y + vec3(0, 1, 0) * gu.z) * k.x + (T * gv.y + vec3(0, 1, 0) * gv.z) * k.y + (T * gy.y + S * gy.z) * k.z;
        #ifdef METAL
          bump *= 0.4;
          g *= 0.5;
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
          // standing water in the hollows of the slabs: sharp-edged, and a true mirror
          float pool = texture2D(uGrain, vWorld.xz * 0.021).r * 0.65 + texture2D(uGrain, vWorld.zx * 0.083 + 0.4).r * 0.35;
          pool = smoothstep(0.5, 0.6, pool + g * 0.06) * (1.0 - smoothstep(0.2, 0.35, rough));
          rough = mix(rough, 0.05, pool);
          diffuse *= 1.0 - 0.15 * pool;
          float wet = (1.0 - smoothstep(0.18, 0.35, rough + g * 0.12)) * smoothstep(0.8, 0.95, n0.y);
          if (wet > 0.01) {
            // the water lies in slow swells over worn slabs: lights bend in it before they blur
            vec2 slow = textureLod(uGrain, vWorld.xz / 17.0, 3.0).gb + textureLod(uGrain, vWorld.zx / 41.0 + 0.3, 3.0).gb - 1.0;
            vec3 film = normalize(n0 + vec3(slow.x, 0.0, slow.y) * 0.05 + bump * vec3(0.08, 0.0, 0.08) * smoothstep(0.06, 0.2, rough));
            sheen = mix(sheen, wetGlint(vWorld, film, v, 0.02 + rough * 0.22, 0.6 + rough * 6.0, 0.07), wet);
            glint *= 1.0 - wet;
          }
        #endif
        vec3 col = (diffuse * (sky + sun) + glint + sheen + uEmit) * uExposure;
        gl_FragColor = vec4(haze(col, vWorld), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/** One lamp, its glass of radius 1 at the origin, held in a round iron frame; below it a post to y = -1000. */
function lampShape(): BufferGeometry {
  const glass = new IcosahedronGeometry(1, 4);
  const frame = new TorusGeometry(1.2, 0.12, 6, 28).toNonIndexed();
  const pin = new CylinderGeometry(0.1, 0.14, 0.4, 8).translate(0, 1.45, 0).toNonIndexed();
  const post = new CylinderGeometry(0.13, 0.24, 1, 10, 1, true).translate(0, -0.5, 0).toNonIndexed();
  const parts = [glass, frame, pin, post];
  const kind = parts.flatMap((g, i) => new Array<number>(g.getAttribute('position').count).fill(i === 0 ? 0 : i === 3 ? 2 : 1));
  const join = (name: string) => new Float32BufferAttribute(parts.flatMap((g) => Array.from(g.getAttribute(name).array)), 3);
  const out = new BufferGeometry();
  out.setAttribute('position', join('position'));
  out.setAttribute('normal', join('normal'));
  out.setAttribute('aKind', new Float32BufferAttribute(kind, 1));
  return out;
}

/** Every lamp of the bay in one draw. As the ring rises they rise with it, from where people set them to 4 m. */
function lampPosts(lamps: number[][]): InstancedMesh {
  const material = new ShaderMaterial({
    uniforms: { ...light },
    vertexShader: /* glsl */ `
      attribute float aKind;
      attribute vec2 aLamp; // height, radius
      uniform float uRisen;
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying float vKind;
      varying vec3 vFrom; // from the glass's middle, in its radii
      void main() {
        float h = mix(aLamp.x, max(aLamp.x, 4.0), uRisen), r = aLamp.y;
        vec3 p = position * r;
        if (aKind > 1.5) p.y = -1.2 * r + position.y * (h - 1.2 * r);
        vFrom = mat3(instanceMatrix) * p / r;
        vNormal = mat3(instanceMatrix) * normal;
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
      ${HAZE}
      void main() {
        vec3 n = normalize(vNormal), v = normalize(cameraPosition - vWorld);
        const vec3 flame = vec3(90.0, 49.5, 18.0);
        vec3 col = flame * mix(0.12, 1.0, pow(max(dot(n, v), 0.0), 0.7));  // thinner light at the glass's edge
        if (uMirrorOn < 0.5) col *= 2.4;  // in the mirror image the flame inside counts too, as it does in the traced target
        if (vKind > 0.5) {
          float d2 = dot(vFrom, vFrom);
          vec3 glow = flame * (max(dot(n, -vFrom) / sqrt(d2), 0.0) + 0.02) / d2;
          float s = pow(max(dot(n, normalize(v + uSunDir)), 0.0), 24.0);
          col = vec3(0.05, 0.04, 0.032) * (glow + vec3(0.3) + uSunColor * 2.0 * max(dot(n, uSunDir), 0.0)) + uSunColor * s * 0.12;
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
  // the frames face the sea, each turned a little its own way
  lamps.forEach(([x, y, z], i) => mesh.setMatrixAt(i, m.makeRotationY(Math.atan2(x! - 930, z! + 1150) + Math.PI + Math.sin(i * 12.9) * 0.5).setPosition(x!, y!, z!)));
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
      t.anisotropy = 8;
      if (srgb) t.colorSpace = SRGBColorSpace;
      return t;
    });
  const [gltf, meta, lm0, lm1, albedo, grain] = await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(base + 'bay.glb'),
    fetch(base + 'harbour.json').then((r) => r.json() as Promise<Meta>),
    tex('lm-50.webp'),
    tex('lm-10.webp'),
    tex('albedo.webp', true),
    tex('grain.webp'),
  ]);
  grain.wrapS = grain.wrapT = RepeatWrapping;
  const maps = { lm: [lm0, lm1] as [Texture, Texture], albedo, grain, sky };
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
