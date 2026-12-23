import {
  ClampToEdgeWrapping,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  WebGL3DRenderTarget,
  WebGLRenderTarget,
  type Texture,
  type WebGLRenderer,
} from 'three';
import type { Profile, Shared } from './contract';
import { precompile } from './warm';

/**
 * The cloud panorama covers the upper hemisphere, as seen from sea level.
 *   u = azimuth, atan(dir.z, dir.x) over a full turn.  v = sqrt(dir.y), so the horizon gets the most texels.
 *   r = sun-lit radiance per unit of sun light, phase included   g = sky-lit radiance per unit of ambient light
 *   b = opacity (the first two are premultiplied by it)         a = density of the high sheet, 0..1, not yet thresholded
 * Lighting is baked for the realm's fixed sun direction. Colour, coverage and haze are applied live, so one bake serves every mood.
 */
const BAKE: Record<Profile['name'], { width: number; steps: number; light: number; tiles: number }> = {
  high: { width: 4096, steps: 200, light: 6, tiles: 24 },
  medium: { width: 3072, steps: 150, light: 5, tiles: 16 },
  low: { width: 2048, steps: 100, light: 4, tiles: 10 },
};

const NOISE_SIZE = 128;

/** Every shader that draws clouds includes this chunk after AIR_GLSL and spreads `cloudUniforms(shared)`. Fragment stage only. */
export const cloudUniforms = (s: Shared) => ({
  uCloudMap: s.uCloudMap,
  uCloudClock: s.uTime,
  uCloudCover: s.uCloud,
  uCloudWake: s.uAwaken,
  uCloudSunColor: s.uSunColor,
  uCloudZenith: s.uZenith,
  uCloudMid: s.uMid,
  uCloudHorizon: s.uHorizon,
  uCloudFog: s.uFog,
  uCloudFogHeight: s.uFogHeight,
  uCloudSun: s.uSunDir,
});

export const CLOUDS_GLSL = /* glsl */ `
#ifndef CW_CLOUDS
#define CW_CLOUDS
uniform sampler2D uCloudMap;
uniform float uCloudClock;
uniform float uCloudCover;
uniform float uCloudWake;
uniform vec3 uCloudSunColor;
uniform vec3 uCloudZenith;
uniform vec3 uCloudMid;
uniform vec3 uCloudHorizon;
uniform float uCloudFog;
uniform float uCloudFogHeight;
uniform vec3 uCloudSun;

vec2 cloudUv(vec3 dir) {
  return vec2(atan(dir.z, dir.x) * 0.15915494 + 0.5, sqrt(clamp(dir.y, 0.0, 1.0)));
}

/** x: gentle sway of the towers, whose light is baked. y: slow turn of the high sheet, which is lit live. */
vec2 cloudDrift() {
  return vec2(0.0022 * sin(uCloudClock * 0.0105), uCloudClock * 0.0000694);
}

/** How much of the high sheet shows, from the realm's cloud amount. */
float sheetCover() {
  return smoothstep(0.36, 0.8, uCloudCover);
}
float highSheet(float density) {
  float cover = sheetCover();
  return smoothstep(1.0 - cover - 0.2, 1.0 - cover + 0.3, density) * mix(0.6, 0.96, cover);
}

/** Ground mist between the eye and the cloud deck, thicker in the dormant mood. */
float cloudMist(vec3 dir) {
  return exp(-uCloudFog * uCloudFogHeight * 0.4 / (max(dir.y, 0.0) + 0.035));
}

float cloudPhase(float mu, float g) {
  float d = 1.0 + g * g - 2.0 * g * mu;
  return (1.0 - g * g) / (12.566371 * d * sqrt(d));
}

/** How much direct sun gets through the high sheet. */
float sunVeil() {
  vec2 uv = cloudUv(uCloudSun) + vec2(cloudDrift().y, 0.0);
  return 1.0 - 0.9 * highSheet(textureLod(uCloudMap, uv, 3.0).a);
}

/** Lays the high sheet and the cloud towers over radiance arriving from beyond them. */
vec3 overClouds(vec3 behind, vec3 dir, vec4 tower, float sheet) {
  float mu = dot(dir, uCloudSun);
  float veil = sunVeil();
  vec3 sky = uCloudZenith * 0.45 + uCloudMid * 0.35 + uCloudHorizon * 0.35;
  // The sheet is thin: lit by the sky above it and by sun it scatters forward.
  // Where it is deep it is a little darker beneath and lets less sun through, so the overcast keeps its brushwork.
  float a = highSheet(sheet);
  float deep = clamp((sheet - 1.0 + sheetCover()) * 1.5, 0.0, 1.0);
  vec3 sheetLight = sky * mix(1.05, 0.8, deep) + uCloudSunColor * (0.05 + (0.34 * cloudPhase(mu, 0.72) + 0.05 * cloudPhase(mu, 0.2)) * (1.0 - 0.55 * deep));
  // Overhead the sheet sees the deep sky and runs cool; low down it is lit through the long warm air.
  sheetLight *= mix(vec3(0.86, 0.93, 1.04), vec3(1.06, 1.0, 0.92), exp(-max(dir.y, 0.0) * 3.0));
  vec3 color = mix(behind, sheetLight, a);

  float mist = cloudMist(dir);
  float lit = tower.g / max(tower.b, 1e-3);
  vec3 ambient = mix(uCloudZenith * 0.5 + uCloudMid * 0.35, sky * 0.85, lit);
  vec3 radiance = tower.r * uCloudSunColor * veil + tower.g * ambient;
  return color * (1.0 - tower.b * mist) + radiance * mist;
}

/** Fetches with the azimuth seam unwrapped from the derivatives, so it leaves no line. */
void cloudFetch(vec3 dir, out vec4 tower, out float sheet) {
  vec2 uv = cloudUv(dir);
  vec2 dx = dFdx(uv);
  vec2 dy = dFdy(uv);
  dx.x -= floor(dx.x + 0.5);
  dy.x -= floor(dy.x + 0.5);
  vec2 drift = cloudDrift();
  tower = textureGrad(uCloudMap, uv + vec2(drift.x, 0.0), dx, dy);
  sheet = textureGrad(uCloudMap, uv + vec2(drift.y, 0.0), dx, dy).a;
}

/** Clear sky with every cloud over it, for reflections and anything else that sees the sky. */
vec3 skyWithClouds(vec3 dir) {
  vec4 tower;
  float sheet;
  cloudFetch(dir, tower, sheet);
  return overClouds(skyRadiance(dir), dir, tower, sheet);
}

/** The same, softened: blur 0 is sharp, 1 is a broad smear for rough surfaces. Safe in any control flow. */
vec3 skyWithClouds(vec3 dir, float blur) {
  vec2 uv = cloudUv(dir);
  vec2 drift = cloudDrift();
  float lod = blur * 7.0;
  vec4 tower = textureLod(uCloudMap, uv + vec2(drift.x, 0.0), lod);
  float sheet = textureLod(uCloudMap, uv + vec2(drift.y, 0.0), lod).a;
  return overClouds(skyRadiance(dir), dir, tower, sheet);
}
#endif
`;

const QUAD_VERTEX = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

/** Tileable Perlin-Worley and Worley octaves: r low-frequency billows, g b a ever finer erosion. */
const NOISE_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  uniform float uLayer;
  /** Always 27. A uniform bound stops the D3D compiler unrolling every Worley call, which costs a fifth of a second at load. */
  uniform int uCells;

  uvec3 pcg(uvec3 v) {
    v = v * 1664525u + 1013904223u;
    v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
    v ^= v >> 16u;
    v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
    return v;
  }
  vec3 hash(ivec3 c, int period) {
    return vec3(pcg(uvec3((c + period) % period))) * (1.0 / 4294967295.0);
  }
  float worley(vec3 p, int period) {
    ivec3 c = ivec3(floor(p));
    vec3 f = fract(p);
    float d = 9.0;
    for (int i = 0; i < uCells; i++) {
      ivec3 o = ivec3(i % 3, i / 3 % 3, i / 9) - 1;
      vec3 r = vec3(o) + hash(c + o, period) - f;
      d = min(d, dot(r, r));
    }
    return 1.0 - sqrt(d);
  }
  float perlin(vec3 p, int period) {
    ivec3 c = ivec3(floor(p));
    vec3 f = fract(p);
    vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float n[8];
    for (int i = 0; i < 8; i++) {
      ivec3 o = ivec3(i & 1, (i >> 1) & 1, i >> 2);
      vec3 g = normalize(hash(c + o, period) * 2.0 - 1.0);
      n[i] = dot(g, f - vec3(o));
    }
    return mix(mix(mix(n[0], n[1], u.x), mix(n[2], n[3], u.x), u.y), mix(mix(n[4], n[5], u.x), mix(n[6], n[7], u.x), u.y), u.z);
  }
  void main() {
    vec3 p = vec3(vUv, (uLayer + 0.5) / ${NOISE_SIZE}.0);
    float pn = perlin(p * 4.0, 4) * 0.55 + perlin(p * 8.0, 8) * 0.28 + perlin(p * 16.0, 16) * 0.17;
    pn = pn * 0.5 + 0.5;
    // The three Worley fbms share octaves 4..64: five evaluations instead of nine.
    float o[5];
    for (int i = 0; i < 5; i++) o[i] = worley(p * float(4 << i), 4 << i);
    float w = o[0] * 0.625 + o[1] * 0.25 + o[2] * 0.125;
    float pw = clamp(w + (pn - 0.5) * 1.1 - 0.12, 0.0, 1.0);
    gl_FragColor = vec4(pw, w, o[1] * 0.625 + o[2] * 0.25 + o[3] * 0.125, o[2] * 0.625 + o[3] * 0.25 + o[4] * 0.125);
  }`;

const PANORAMA_FRAGMENT = /* glsl */ `
  precision highp sampler3D;
  uniform sampler3D uNoise;
  uniform vec2 uSize;
  uniform vec3 uSun;
  /** Per tower: centre xz, bounding radius, crown height. Per puff: x, height, z, radius. Kilometres. */
  uniform vec4 uTowers[TOWERS];
  uniform vec4 uPuffs[TOWERS * PUFFS];

  const float RE = 6360.0;
  const float BASE = 1.5;
  const float CEILING = 13.5;
  const float SHEET = 14.0;
  const float FAR = 170.0;
  // Fewer steps stride further, so every profile still reaches the towers far out.
  const float STRIDE = 200.0 / float(STEPS);
  const vec3 EYE = vec3(0.0, RE + 0.02, 0.0);

  float shell(vec3 d, float radius) {
    float b = dot(EYE, d);
    float c = dot(EYE, EYE) - radius * radius;
    return -b + sqrt(max(b * b - c, 0.0));
  }
  float remap(float v, float a, float b) {
    return clamp((v - a) / (b - a), 0.0, 1.0);
  }
  float smax(float a, float b, float k) {
    float h = max(k - abs(a - b), 0.0) / k;
    return max(a, b) + h * h * k * 0.25;
  }

  /** Small scattered cumulus: domes whose height follows a smooth coverage map. */
  float field(vec3 q, out float hf) {
    vec4 w = texture(uNoise, vec3(q.xz / 95.0, 0.21));
    vec4 v = texture(uNoise, vec3(q.xz / 22.0 + 0.37, 0.67));
    // Clear overhead so the great towers own the horizon.
    float cover = remap(w.r * 0.55 + v.r * 0.45, 0.52, 0.85) * smoothstep(18.0, 45.0, length(q.xz)) * (1.0 - smoothstep(100.0, 150.0, length(q.xz)));
    float rise = (q.y - BASE) / 2.8;
    hf = rise / max(cover, 0.05);
    return cover - rise;
  }

  /** 0 at a cloud's skin, rising toward 1 deep inside. hf is the height within that cloud: 0 at its base, 1 at its crown. */
  float coverage(vec3 q, out float hf) {
    float cover = field(q, hf);
    for (int i = 0; i < TOWERS; i++) {
      vec4 t = uTowers[i];
      vec2 off = q.xz - t.xy;
      if (dot(off, off) > t.z * t.z || q.y > t.w) continue;
      float c = -1.0;
      for (int j = 0; j < PUFFS; j++) {
        vec4 b = uPuffs[i * PUFFS + j];
        c = smax(c, 1.0 - length(q - b.xyz) / b.w, 0.2);
      }
      if (c > cover) {
        cover = c;
        hf = (q.y - BASE) / (t.w - BASE);
      }
    }
    // Everything condenses at one level, so every base is flat.
    return clamp(cover, 0.0, 1.0) * smoothstep(BASE, BASE + 0.15, q.y);
  }

  float density(vec3 p, bool fine, out float hf) {
    hf = 0.0;
    float h = length(p) - RE;
    if (h < BASE || h > CEILING) return 0.0;
    vec3 q = vec3(p.x, h, p.z);
    float cover = coverage(q, hf);
    if (cover <= 0.0) return 0.0;
    vec4 n = texture(uNoise, q / 7.0);
    float d = remap(cover + (n.r * 0.6 + n.g * 0.4 - 0.55) * 0.5, 0.06, 0.36);
    if (fine && d > 0.0) {
      vec4 e = texture(uNoise, q / 4.5 + vec3(0.0, 0.0, 0.31));
      float billow = e.g * 0.8 + e.b * 0.2;
      // Billows up top, ragged wisps along the flat base.
      float erode = mix(1.0 - billow, billow, smoothstep(0.04, 0.25, hf));
      d = remap(d, erode * 0.38, 1.0);
    }
    return d;
  }

  float phase(float mu, float g) {
    float d = 1.0 + g * g - 2.0 * g * mu;
    return (1.0 - g * g) / (12.566371 * d * sqrt(d));
  }

  float sunDepth(vec3 p) {
    float depth = 0.0;
    float dt = 0.12;
    float t = 0.0;
    for (int i = 0; i < LIGHT; i++) {
      t += dt * 0.5;
      float hf;
      depth += density(p + uSun * t, i < 2, hf) * dt;
      t += dt * 0.5;
      dt *= 2.0;
    }
    return depth;
  }

  float sheetDensity(vec3 d) {
    float t = shell(d, RE + SHEET);
    vec2 xz = (EYE + d * t).xz;
    // Far off, detail would only alias: let the sheet settle to its mean.
    float detail = exp(-t / 140.0);
    vec2 wind = vec2(xz.x * 0.86 + xz.y * 0.5, xz.y * 0.86 - xz.x * 0.5);
    float broad = texture(uNoise, vec3(xz / 160.0, 0.43)).r * 0.5 + texture(uNoise, vec3(xz / 61.0, 0.11)).r * 0.32 + texture(uNoise, vec3(xz / 23.0, 0.77)).r * 0.18;
    // Soft rippled cells, and a few streaks combed out by the wind aloft.
    float cells = texture(uNoise, vec3(wind.x / 9.0, wind.y / 6.0, 0.57)).g;
    float streak = texture(uNoise, vec3(wind.x / 42.0, wind.y / 13.0, 0.83)).g;
    float v = broad * 0.72 + (cells * 0.55 + streak * 0.45) * 0.28 * detail + 0.28 * 0.55 * (1.0 - detail);
    return clamp((v - 0.22) * 2.0, 0.0, 1.0);
  }

  void main() {
    vec2 uv = gl_FragCoord.xy / uSize;
    float az = (uv.x - 0.5) * 6.2831853;
    float sy = uv.y * uv.y;
    float cy = sqrt(1.0 - sy * sy);
    vec3 d = vec3(cy * cos(az), sy, cy * sin(az));

    float t0 = shell(d, RE + BASE);
    float t1 = min(shell(d, RE + CEILING), FAR);
    float mu = dot(d, uSun);
    vec3 acc = vec3(0.0);
    float transmit = 1.0;
    float jitter = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
    float t = t0 + jitter * clamp(t0 * 0.0045 + 0.07, 0.07, 0.55) * STRIDE;
    float fine = 0.0;
    for (int i = 0; i < STEPS; i++) {
      if (t > t1 || transmit < 0.01) break;
      float coarse = clamp(t * 0.0045 + 0.07, 0.07, 0.55) * STRIDE;
      float small = clamp(t * 0.0011 + 0.025, 0.025, 0.14);
      vec3 p = EYE + d * t;
      float hf;
      float rho = density(p, true, hf);
      if (rho > 0.0 && fine <= 0.0) {
        // Just entered: step back and walk in finely, so the skin lands where it should.
        t = max(t - coarse, t0);
        fine = coarse / small + 8.0;
        continue;
      }
      float dt = fine > 0.0 ? small : coarse * 1.6;
      fine -= 1.0;
      if (rho > 0.0) {
        fine = max(fine, 6.0);
        float sigma = rho * 42.0;
        float depth = sunDepth(p) * 42.0;
        // Multiple scattering as fading octaves; powder darkens the dense hearts that face away from the sun.
        float sun = 0.0;
        float a = 1.0, b = 1.0, c = 1.0;
        for (int o = 0; o < 3; o++) {
          sun += a * exp(-depth * b) * mix(phase(mu, 0.8 * c), phase(mu, -0.2 * c), 0.3);
          a *= 0.6; b *= 0.25; c *= 0.6;
        }
        float powder = mix(1.0, 1.0 - exp(-sigma * 0.35), 0.5 - 0.5 * mu);
        // Sky light reaches in from above: two coarse looks upward stand in for the occlusion.
        float shade;
        float above = density(p + normalize(p) * 0.35, false, shade) * 0.35 + density(p + normalize(p) * 1.1, false, shade) * 0.75;
        float sky = mix(0.3, 1.0, smoothstep(-0.05, 0.9, hf)) * exp(-above * 42.0 * 0.12);
        float air = exp(-t / 300.0);
        float absorbed = transmit * (1.0 - exp(-sigma * dt)) * air;
        acc += absorbed * vec3(sun * powder * 8.0, sky, 1.0);
        transmit *= exp(-sigma * dt);
      }
      t += dt;
    }
    gl_FragColor = vec4(acc, sheetDensity(d));
  }`;

interface Tower {
  /** Compass bearing in degrees, 0 toward -z, 90 toward +x. */
  bearing: number;
  distance: number;
  /** Half-width of the column, and the crown's height. Kilometres. */
  radius: number;
  top: number;
  /** Drift of the crown across the line of sight, per kilometre of height. */
  lean: number;
  seed: number;
}

const CLOUD_BASE = 1.5;
const PUFFS = 20;

/** Monumental towers placed by hand around the horizon. */
const TOWERS: readonly Tower[] = [
  { bearing: 25, distance: 42, radius: 6, top: 12.5, lean: 0.06, seed: 1 },
  { bearing: -85, distance: 50, radius: 6.5, top: 11.5, lean: -0.05, seed: 2 },
  { bearing: 95, distance: 38, radius: 5, top: 10, lean: 0.04, seed: 3 },
  { bearing: 155, distance: 55, radius: 7.5, top: 13, lean: 0.08, seed: 4 },
  { bearing: -140, distance: 46, radius: 5.5, top: 10.5, lean: -0.05, seed: 5 },
  { bearing: -12, distance: 85, radius: 6, top: 9, lean: 0.03, seed: 6 },
  { bearing: 60, distance: 80, radius: 6.5, top: 10, lean: -0.07, seed: 7 },
  { bearing: -170, distance: 90, radius: 8, top: 12, lean: 0.05, seed: 8 },
  { bearing: -50, distance: 70, radius: 4.5, top: 7.5, lean: 0, seed: 9 },
  { bearing: 175, distance: 34, radius: 4, top: 8.5, lean: 0.05, seed: 10 },
];

const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** Builds a tower from overlapping puffs: a broad skirt, a rising column, side turrets and a cauliflower crown. */
function sculpt(tower: Tower): { bound: Vector4; puffs: Vector4[] } {
  const rng = random(tower.seed * 7919);
  const b = (tower.bearing * Math.PI) / 180;
  const along = [Math.sin(b), -Math.cos(b)] as const;
  const across = [Math.cos(b), Math.sin(b)] as const;
  const cx = along[0] * tower.distance;
  const cz = along[1] * tower.distance;
  const r = tower.radius;
  const rise = tower.top - CLOUD_BASE;
  const puffs: Vector4[] = [];
  const put = (x: number, y: number, z: number, radius: number) =>
    puffs.push(new Vector4(cx + across[0] * x + along[0] * z, y, cz + across[1] * x + along[1] * z, radius));
  const ring = (count: number, reach: number, height: (f: number) => number, size: () => number) => {
    for (let i = 0; i < count; i++) {
      const a = ((i + rng()) / count) * Math.PI * 2;
      const f = rng();
      const d = r * reach * (0.6 + 0.4 * rng());
      put(Math.cos(a) * d + tower.lean * (height(f) - CLOUD_BASE), height(f), Math.sin(a) * d, size());
    }
  };
  // A broad flat-bottomed bank, wider across the line of sight than along it.
  for (let i = 0; i < 6; i++) {
    const x = ((i + 0.5) / 6 - 0.5) * r * 3.2 + (rng() - 0.5) * r * 0.4;
    const size = r * (0.42 + 0.2 * rng()) * (1 - Math.abs(x) / (r * 3.6));
    put(x, CLOUD_BASE + size * 0.2, (rng() - 0.5) * r * 0.8, size);
  }
  // A main column and two lesser ones, each crowned.
  const column = (x: number, height: number, width: number, puffs: number) => {
    for (let j = 0; j < puffs; j++) {
      const f = j / (puffs - 1);
      const y = CLOUD_BASE + width * 0.35 + f * (height - CLOUD_BASE - width * 0.75);
      put(x + tower.lean * (y - CLOUD_BASE) + (rng() - 0.5) * width * 0.3, y, (rng() - 0.5) * width * 0.3, width * (0.62 - 0.2 * f) * (0.9 + 0.2 * rng()));
    }
  };
  column(0, tower.top, r, 4);
  column(-r * 0.85, CLOUD_BASE + rise * (0.5 + 0.15 * rng()), r * 0.7, 3);
  column(r * 0.9, CLOUD_BASE + rise * (0.6 + 0.15 * rng()), r * 0.72, 3);
  ring(4, 0.3, (f) => tower.top - r * (0.28 + 0.15 * f), () => r * (0.24 + 0.1 * rng()));
  const reach = Math.max(...puffs.map((p) => Math.hypot(p.x - cx, p.z - cz) + p.w));
  return { bound: new Vector4(cx, cz, reach, tower.top), puffs };
}

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Raymarches the clouds once into a panorama, a few strips per frame, and returns it. */
export async function bakeClouds(
  renderer: WebGLRenderer,
  sunDir: Vector3,
  quality: Profile['name'],
  onProgress: (ratio: number) => void,
): Promise<{ texture: Texture; dispose(): void }> {
  const plan = BAKE[quality];
  const width = plan.width;
  const height = width / 4;
  const camera = new OrthographicCamera();
  const quad = new Mesh(new PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const scene = new Scene().add(quad);
  const autoClear = renderer.autoClear;
  renderer.autoClear = false;

  const noise = new WebGL3DRenderTarget(NOISE_SIZE, NOISE_SIZE, NOISE_SIZE, { depthBuffer: false });
  noise.texture.wrapS = noise.texture.wrapT = noise.texture.wrapR = RepeatWrapping;
  noise.texture.minFilter = noise.texture.magFilter = LinearFilter;
  noise.texture.generateMipmaps = false;
  const noiseMaterial = new ShaderMaterial({ uniforms: { uLayer: { value: 0 }, uCells: { value: 27 } }, vertexShader: QUAD_VERTEX, fragmentShader: NOISE_FRAGMENT });

  const target = new WebGLRenderTarget(width, height, {
    type: HalfFloatType,
    depthBuffer: false,
    wrapS: RepeatWrapping,
    wrapT: ClampToEdgeWrapping,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    generateMipmaps: true,
    anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()),
  });
  const towers = TOWERS.map(sculpt);
  const material = new ShaderMaterial({
    defines: { TOWERS: TOWERS.length, PUFFS, STEPS: plan.steps, LIGHT: plan.light },
    uniforms: {
      uNoise: { value: noise.texture },
      uSize: { value: new Vector2(width, height) },
      uSun: { value: sunDir.clone().normalize() },
      uTowers: { value: towers.map((t) => t.bound) },
      uPuffs: { value: towers.flatMap((t) => t.puffs) },
    },
    vertexShader: QUAD_VERTEX,
    fragmentShader: PANORAMA_FRAGMENT,
  });
  // Both programs link side by side, and the page keeps moving while they do.
  await precompile(renderer, () => {
    quad.material = noiseMaterial;
    renderer.setRenderTarget(noise, 0);
    renderer.render(scene, camera);
    quad.material = material;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
  });
  quad.material = noiseMaterial;
  for (let layer = 0; layer < NOISE_SIZE; layer++) {
    noiseMaterial.uniforms.uLayer!.value = layer;
    renderer.setRenderTarget(noise, layer);
    renderer.render(scene, camera);
  }
  quad.material = material;
  target.scissorTest = true;
  const rows = Math.ceil(height / plan.tiles);
  for (let i = 0; i < plan.tiles; i++) {
    target.scissor.set(0, i * rows, width, rows);
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    onProgress((i + 1) / plan.tiles);
    await nextFrame();
  }
  target.scissorTest = false;
  renderer.setRenderTarget(null);
  renderer.autoClear = autoClear;

  noise.dispose();
  noiseMaterial.dispose();
  material.dispose();
  quad.geometry.dispose();
  return { texture: target.texture, dispose: () => target.dispose() };
}
