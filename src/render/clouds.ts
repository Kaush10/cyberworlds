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

/** The sleeping realm's low ceiling, in kilometres above the sea, and where it thins out toward the horizon. */
const float DECK_HEIGHT = 1.3;
const float DECK_REACH = 30.0;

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

/** The ceiling tears open over the first two relays; the towers stand up behind it. */
float deckOpen() {
  return smoothstep(0.0, 0.9, uCloudWake);
}
float towerReveal() {
  return smoothstep(0.1, 0.62, uCloudWake);
}

/** Ground mist between the eye and the cloud deck, thicker in the dormant mood. */
float cloudMist(vec3 dir) {
  return exp(-uCloudFog * uCloudFogHeight * 0.4 / (max(dir.y, 0.0) + 0.035));
}

float cloudPhase(float mu, float g) {
  float d = 1.0 + g * g - 2.0 * g * mu;
  return (1.0 - g * g) / (12.566371 * d * sqrt(d));
}

float cloudHash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float cloudNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(cloudHash(i), cloudHash(i + vec2(1.0, 0.0)), f.x), mix(cloudHash(i + vec2(0.0, 1.0)), cloudHash(i + 1.0), f.x), f.y);
}

/** How much direct sun gets through the high sheet. */
float sunVeil() {
  vec2 uv = cloudUv(uCloudSun) + vec2(cloudDrift().y, 0.0);
  return 1.0 - 0.9 * highSheet(textureLod(uCloudMap, uv, 3.0).a);
}

/** tower: the baked towers.  sheet: density of the high sheet.  deck: the same field seen from the far side, standing still, for the ceiling. */
struct CloudSample {
  vec4 tower;
  float sheet;
  float deck;
};

/**
 * The ceiling over the sleeping realm. Returns its opacity; thin is how little it holds there, rim how near the torn edge.
 * fine 1 adds brushwork that only the dome can afford.
 */
float deckCover(vec3 dir, float n, float fine, out float thin, out float rim) {
  float y = max(dir.y, 0.012);
  float dist = DECK_HEIGHT / y;
  vec2 p = dir.xz * dist;
  float detail = 0.5;
  if (fine > 0.0 && dist < 18.0) detail = mix(cloudNoise(p * 1.6) * 0.6 + 0.2 + 0.2 * sin(p.x * 4.3 + 1.7 * sin(p.y * 3.1)), 0.5, smoothstep(6.0, 18.0, dist));
  float open = deckOpen();
  // One long tear crosses the northern sky, from the west-south-west through the sun's place on the ceiling and down behind the gate to the east-north-east.
  vec2 sunAt = normalize(uCloudSun.xz) * DECK_HEIGHT * length(uCloudSun.xz) / max(uCloudSun.y, 0.05);
  vec2 run = vec2(0.85, -0.53);
  float along = dot(p - sunAt, run);
  float across = dot(p - sunAt, vec2(-run.y, run.x)) + 0.3 * sin(along * 0.13 + 0.4);
  float halfWidth = (0.85 + 0.7 * exp(-along * along / 30.0)) * (1.0 + 4.0 * open);
  float edge = abs(across) - halfWidth + (n - 0.5) * 0.6 + (detail - 0.5) * 0.35;
  float tear = smoothstep(-0.06, 0.18, edge);
  rim = exp(-max(edge, 0.0) * 2.5) * tear;
  // Stratus: long soft rolls across the wind over a smooth body. Receding toward the horizon they close into layers.
  float rolls = sin(dot(p, vec2(0.6, -0.8)) * 2.1 + n * 4.0) * 0.6 + sin(dot(p, vec2(0.95, 0.3)) * 0.9 + 1.7) * 0.4;
  // Overhead the panorama is coarse, so the brushwork carries the body there.
  float overhead = smoothstep(0.3, 0.8, y);
  float body = n * mix(0.32, 0.12, overhead) + rolls * 0.14 + (detail - 0.5) * mix(0.1, 0.45, overhead) + 0.47;
  float held = smoothstep(open * 1.15 - 0.1, open * 1.15 + 0.2, body);
  float fade = 1.0 - smoothstep(DECK_REACH * 0.45, DECK_REACH, dist);
  // The ceiling thins toward the tear, so its torn lip catches the light.
  thin = clamp(1.0 - smoothstep(0.25, 0.8, body) + rim * 0.5, 0.0, 1.0);
  return tear * held * fade * (1.0 - smoothstep(0.8, 1.0, open));
}

/** A ragged lower scud, darker, drifting under the ceiling. */
float scudCover(vec3 dir, float n) {
  float dist = 0.55 / max(dir.y, 0.012);
  return smoothstep(0.55, 0.8, n) * (1.0 - smoothstep(8.0, 20.0, dist)) * (1.0 - deckOpen());
}

/**
 * The clear sky with the high sheet, the cloud towers and the sleeping ceiling laid over it.
 * fine adds the detail only the dome can afford. through says how much of anything beyond still shows:
 * x past the towers and the ceiling, y past the high sheet.
 */
vec3 overClouds(vec3 dir, CloudSample c, float fine, out vec2 through) {
  float mu = dot(dir, uCloudSun);
  float veil = sunVeil();
  float mist = cloudMist(dir);
  vec3 sky = uCloudZenith * 0.45 + uCloudMid * 0.35 + uCloudHorizon * 0.35;
  float deck = 0.0;
  float thin = 0.0;
  float rim = 0.0;
  float open = deckOpen();
  // Below its reach the ceiling has faded into the haze.
  bool under = open < 1.0 && dir.y * DECK_REACH > DECK_HEIGHT;
  if (under) deck = deckCover(dir, c.deck, fine, thin, rim) * mist;

  // Where the ceiling is closed nothing above it shows, not even the clear sky, so none of it is lit.
  vec3 color = vec3(0.0);
  float a = 0.0;
  float towerOver = 0.0;
  float solid = 0.0;
  if (deck < 0.999) {
    // The sheet is thin: lit by the sky above it and by sun it scatters forward.
    // Where it is deep it is a little darker beneath and lets less sun through, so the overcast keeps its brushwork.
    float sheet = c.sheet;
    float cirrus = 0.0;
    if (fine > 0.0 && dir.y > 0.4 && deck < 0.85) {
      // Overhead the panorama runs out of texels: fine fibres combed out along the wind aloft carry the high sheet there.
      float overhead = smoothstep(0.4, 0.85, dir.y);
      vec2 w = mat2(0.86, -0.5, 0.5, 0.86) * (dir.xz / dir.y);
      float fibre = cloudNoise(w * vec2(3.0, 26.0)) * 0.55 + cloudNoise(w * vec2(10.0, 100.0) + 3.1) * 0.45;
      sheet = clamp(sheet + (fibre - 0.5) * 0.5 * overhead, 0.0, 1.0);
      // Cirrus come in a few drifting patches, each combed into fibres.
      float clump = smoothstep(0.62, 0.9, cloudNoise(w * vec2(0.7, 1.6) + 2.3) * 0.7 + c.sheet * 0.3);
      cirrus = smoothstep(0.45, 0.8, fibre) * clump * overhead * 0.3;
    }
    a = max(highSheet(sheet), cirrus);
    float deep = clamp((sheet - 1.0 + sheetCover()) * 1.5, 0.0, 1.0);
    vec3 sheetLight = sky * mix(1.05, 0.8, deep) + uCloudSunColor * (0.05 + (0.34 * cloudPhase(mu, 0.72) + 0.05 * cloudPhase(mu, 0.2)) * (1.0 - 0.55 * deep));
    // Overhead the sheet sees the deep sky and runs cool; low down it is lit through the long warm air.
    sheetLight *= mix(vec3(0.86, 0.93, 1.04), vec3(1.06, 1.0, 0.92), exp(-max(dir.y, 0.0) * 3.0));
    color = mix(skyRadiance(dir), sheetLight, a);

    float reveal = towerReveal();
    if (reveal > 0.0) {
      vec4 tower = c.tower * reveal;
      float lit = tower.g / max(tower.b, 1e-3);
      // Shade is never black: blue-violet from the sky above, warmed from below by the bright sea.
      vec3 shade = (uCloudZenith * 0.55 + uCloudMid * 0.4) * vec3(1.3, 0.92, 1.12) + uCloudHorizon * 0.16;
      vec3 ambient = mix(shade, sky * 0.95, lit);
      vec3 radiance = tower.r * uCloudSunColor * veil + tower.g * ambient;
      towerOver = tower.b * mist;
      // The bake holds opacity paled by the miles of air in front, but nothing in the heavens shows through the cloud itself.
      solid = smoothstep(0.06, 0.4, tower.b);
      color = color * (1.0 - towerOver) + radiance * mist;
    }
  }
  through = vec2((1.0 - solid) * (1.0 - deck), 1.0 - a);
  if (!under) return color;

  vec3 ceiling = uCloudZenith * 0.3 + uCloudMid * 0.45 + uCloudHorizon * 0.5;
  vec3 deckLight = ceiling * mix(0.45, 0.95, thin)
    + uCloudSunColor * thin * (0.02 + 0.3 * cloudPhase(mu, 0.6))
    + uCloudSunColor * vec3(1.0, 0.85, 0.7) * rim * 0.1;
  // Through the tear the upper sheet stands in full sun, far brighter than the ceiling's underside.
  float gap = (1.0 - deck) * (1.0 - open) * (1.0 - smoothstep(DECK_REACH * 0.45, DECK_REACH, DECK_HEIGHT / max(dir.y, 0.012)));
  color += uCloudSunColor * vec3(1.0, 0.92, 0.82) * gap * (0.1 + 0.3 * cloudPhase(mu, 0.7));
  color = mix(color, deckLight, deck);
  float scud = scudCover(dir, c.deck) * mist;
  through.x *= 1.0 - scud;
  return mix(color, ceiling * 0.58, scud);
}

/** Fetches with the azimuth seam unwrapped from the derivatives, so it leaves no line. */
CloudSample cloudFetch(vec3 dir) {
  vec2 uv = cloudUv(dir);
  vec2 dx = dFdx(uv);
  vec2 dy = dFdy(uv);
  dx.x -= floor(dx.x + 0.5);
  dy.x -= floor(dy.x + 0.5);
  vec2 drift = cloudDrift();
  // Towers and ceiling are each fetched only while the realm can show them.
  CloudSample c;
  c.tower = vec4(0.0);
  c.deck = 0.0;
  if (towerReveal() > 0.0) c.tower = textureGrad(uCloudMap, uv + vec2(drift.x, 0.0), dx, dy);
  c.sheet = textureGrad(uCloudMap, uv + vec2(drift.y, 0.0), dx, dy).a;
  // The ceiling wants only the broad field, so a plain blurred fetch does.
  if (deckOpen() < 1.0) c.deck = textureLod(uCloudMap, uv + vec2(0.5, 0.0), log2(max(length(dx), length(dy)) * float(textureSize(uCloudMap, 0).x)) + 2.5).a;
  return c;
}

/** Clear sky with every cloud over it, for reflections and anything else that sees the sky. */
vec3 skyWithClouds(vec3 dir) {
  vec2 through;
  return overClouds(dir, cloudFetch(dir), 0.0, through);
}

/** The same, softened: blur 0 is sharp, 1 is a broad smear for rough surfaces. Safe in any control flow. */
vec3 skyWithClouds(vec3 dir, float blur) {
  vec2 uv = cloudUv(dir);
  vec2 drift = cloudDrift();
  float lod = blur * 7.0;
  CloudSample c;
  c.tower = textureLod(uCloudMap, uv + vec2(drift.x, 0.0), lod);
  c.sheet = textureLod(uCloudMap, uv + vec2(drift.y, 0.0), lod).a;
  c.deck = textureLod(uCloudMap, uv + vec2(0.5, 0.0), lod + 2.5).a;
  vec2 through;
  return overClouds(dir, c, 0.0, through);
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
  /** Per cloud: centre xz, bounding radius, top. Its shape: how flat its puffs are, its flat base, how crisp its skin. Per puff: x, height, z, radius. Kilometres. */
  uniform vec4 uClouds[CLOUDS];
  uniform vec4 uShapes[CLOUDS];
  uniform vec4 uPuffs[CLOUDS * PUFFS];

  const float RE = 6360.0;
  const float LOW = 0.6;
  const float CEILING = 16.5;
  const float SHEET = 14.0;
  const float FAR = 120.0;
  /** Haze extinction per kilometre at the sea and its scale height: it swallows the bases and leaves the crowns clear. */
  const float HAZE = 0.05;
  const float HAZE_HEIGHT = 1.4;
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

  /** 0 at a cloud's skin, rising toward 1 deep inside. hf is the height within that cloud, 0 at its base and 1 at its top; crisp is its skin. */
  float coverage(vec3 q, out float hf, out float crisp) {
    float cover = 0.0;
    hf = 0.0;
    crisp = 0.5;
    for (int i = 0; i < CLOUDS; i++) {
      vec4 t = uClouds[i];
      vec4 s = uShapes[i];
      vec2 off = q.xz - t.xy;
      if (dot(off, off) > t.z * t.z || q.y > t.w || q.y < s.y - 0.4) continue;
      float c = -1.0;
      for (int j = 0; j < PUFFS; j++) {
        vec4 b = uPuffs[i * PUFFS + j];
        c = smax(c, 1.0 - length((q - b.xyz) * vec3(1.0, s.x, 1.0)) / b.w, 0.2);
      }
      // Towers condense at one level, so their bases are flat.
      c *= smoothstep(s.y, s.y + 0.15, q.y);
      if (c > cover) {
        cover = c;
        hf = (q.y - s.y) / (t.w - s.y);
        crisp = s.z;
      }
    }
    return clamp(cover, 0.0, 1.0);
  }

  float density(vec3 p, bool fine, out float hf) {
    hf = 0.0;
    float h = length(p) - RE;
    if (h < LOW - 0.4 || h > CEILING) return 0.0;
    vec3 q = vec3(p.x, h, p.z);
    float crisp;
    float cover = coverage(q, hf, crisp);
    if (cover <= 0.0) return 0.0;
    vec4 n = texture(uNoise, q / 8.0);
    // Crowns are crisp cauliflower; skirts and strata trail off softly.
    float soft = mix(0.42, 0.13, crisp * smoothstep(0.08, 0.5, hf));
    float d = remap(cover + (n.r * 0.6 + n.g * 0.4 - 0.55) * 0.5, 0.05, 0.05 + soft);
    if (fine && d > 0.0) {
      vec4 e = texture(uNoise, q / 4.0 + vec3(0.0, 0.0, 0.31));
      float billow = e.g * 0.8 + e.b * 0.2;
      // Billows up top, ragged wisps along the flat base.
      float erode = mix(1.0 - billow, billow, smoothstep(0.04, 0.25, hf));
      d = remap(d, erode * mix(0.5, 0.36, crisp), 1.0);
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

  /** Where along the ray any cloud's bounding column lies, so the march skips the empty sky. */
  vec2 span(vec3 d) {
    vec2 s = vec2(1e9, -1e9);
    float a = dot(d.xz, d.xz);
    if (a < 1e-6) return s;
    for (int i = 0; i < CLOUDS; i++) {
      vec4 t = uClouds[i];
      float b = dot(d.xz, t.xy);
      float disc = b * b - a * (dot(t.xy, t.xy) - t.z * t.z);
      if (disc < 0.0) continue;
      float r = sqrt(disc);
      float near = max((b - r) / a, 0.0);
      // Already over its top on arrival: the ray only climbs from there.
      if (near * d.y + near * near / (2.0 * RE) > t.w) continue;
      s = vec2(min(s.x, near), max(s.y, (b + r) / a));
    }
    return s;
  }

  void main() {
    vec2 uv = gl_FragCoord.xy / uSize;
    float az = (uv.x - 0.5) * 6.2831853;
    float sy = uv.y * uv.y;
    float cy = sqrt(1.0 - sy * sy);
    vec3 d = vec3(cy * cos(az), sy, cy * sin(az));

    vec2 bounds = span(d);
    float t0 = max(shell(d, RE + LOW), bounds.x);
    float t1 = min(min(shell(d, RE + CEILING), FAR), bounds.y);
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
          a *= 0.65; b *= 0.25; c *= 0.6;
        }
        float powder = mix(1.0, 1.0 - exp(-sigma * 0.35), 0.4 - 0.4 * mu);
        // Sky light reaches in from above: two coarse looks upward stand in for the occlusion.
        float shade;
        float above = density(p + normalize(p) * 0.35, false, shade) * 0.35 + density(p + normalize(p) * 1.1, false, shade) * 0.75;
        float sky = mix(0.55, 1.0, smoothstep(-0.05, 0.9, hf)) * mix(0.45, 1.0, exp(-above * 1.5));
        float h = length(p) - RE;
        float air = exp(-HAZE * t * HAZE_HEIGHT / max(h, 0.05) * (1.0 - exp(-max(h, 0.05) / HAZE_HEIGHT)));
        float absorbed = transmit * (1.0 - exp(-sigma * dt)) * air;
        acc += absorbed * vec3(sun * powder * 6.0, sky, 1.0);
        transmit *= exp(-sigma * dt);
      }
      t += dt;
    }
    gl_FragColor = vec4(acc, sheetDensity(d));
  }`;

const CLOUD_BASE = 1.5;
const PUFFS = 24;

/** Bearings are compass degrees, 0 toward -z and 90 toward +x. Distances and sizes are kilometres. */
interface Tower {
  bearing: number;
  distance: number;
  /** Half-width of the body, and the crown's height. */
  radius: number;
  top: number;
  /** Drift of the crown across the line of sight, per kilometre of height. */
  lean: number;
  seed: number;
}

/** A long flat layer, its long side turned this many degrees from the line of sight. */
interface Stratum {
  bearing: number;
  distance: number;
  length: number;
  width: number;
  height: number;
  thickness: number;
  turn: number;
  seed: number;
}

/**
 * Composed for the views that matter. Due north stays clear over the arch and the gate, which the great tower
 * at bearing 36 frames from the right; the sun's side in the north-west keeps only a low bank and long strata
 * over the open sea, which it backlights. East is lit full on for the crossing, south for the flight home.
 */
const TOWERS: readonly Tower[] = [
  { bearing: 31, distance: 30, radius: 6.5, top: 15, lean: 0.05, seed: 1 },
  { bearing: 100, distance: 40, radius: 6, top: 12.5, lean: -0.04, seed: 2 },
  { bearing: -104, distance: 44, radius: 5.5, top: 11, lean: 0.04, seed: 3 },
  { bearing: 166, distance: 36, radius: 6.5, top: 13.5, lean: 0.05, seed: 4 },
  { bearing: -148, distance: 54, radius: 5, top: 8.5, lean: -0.03, seed: 5 },
  { bearing: -30, distance: 60, radius: 4.5, top: 6, lean: 0.02, seed: 6 },
  { bearing: 64, distance: 76, radius: 5, top: 9.5, lean: -0.05, seed: 7 },
];

const STRATA: readonly Stratum[] = [
  { bearing: -48, distance: 38, length: 60, width: 9, height: 1.9, thickness: 0.3, turn: 90, seed: 11 },
  { bearing: -26, distance: 62, length: 70, width: 12, height: 3.2, thickness: 0.35, turn: 80, seed: 12 },
  { bearing: -70, distance: 26, length: 34, width: 6, height: 1.2, thickness: 0.2, turn: 100, seed: 13 },
];

const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

interface Sculpted {
  bound: Vector4;
  shape: Vector4;
  puffs: Vector4[];
}

/** Places puffs in a frame whose x runs across the line of sight and z along it, centred on the cloud. */
function placer(bearing: number, distance: number, puffs: Vector4[]) {
  const b = (bearing * Math.PI) / 180;
  const along = [Math.sin(b), -Math.cos(b)] as const;
  const across = [Math.cos(b), Math.sin(b)] as const;
  const cx = along[0] * distance;
  const cz = along[1] * distance;
  const put = (x: number, y: number, z: number, radius: number) =>
    puffs.push(new Vector4(cx + across[0] * x + along[0] * z, y, cz + across[1] * x + along[1] * z, radius));
  const finish = (top: number, shape: Vector4): Sculpted => {
    const reach = Math.max(...puffs.map((p) => Math.hypot(p.x - cx, p.z - cz) + p.w));
    return { bound: new Vector4(cx, cz, reach, top), shape, puffs };
  };
  return { put, finish };
}

/** A cumulus tower: a broad flat-bottomed skirt, a leaning main column, two lesser turrets and a cauliflower crown. */
function sculptTower(tower: Tower): Sculpted {
  const rng = random(tower.seed * 7919);
  const puffs: Vector4[] = [];
  const { put, finish } = placer(tower.bearing, tower.distance, puffs);
  const r = tower.radius;
  const rise = tower.top - CLOUD_BASE;
  const jitter = (k: number) => (rng() - 0.5) * k;
  const sway = (y: number) => tower.lean * (y - CLOUD_BASE);
  for (let i = 0; i < 5; i++) {
    const x = ((i + 0.5) / 5 - 0.5) * r * 2.8 + jitter(r * 0.3);
    const size = r * (0.42 + 0.18 * rng()) * (1 - Math.abs(x) / (r * 3.2));
    put(x, CLOUD_BASE + size * 0.3, jitter(r * 0.8), size);
  }
  const column = (x: number, height: number, width: number, count: number) => {
    for (let j = 0; j < count; j++) {
      const f = j / (count - 1);
      const y = CLOUD_BASE + width * 0.4 + f * (height - CLOUD_BASE - width * 0.85);
      put(x + sway(y) + jitter(width * 0.25), y, jitter(width * 0.3), width * (0.7 - 0.26 * f) * (0.9 + 0.2 * rng()));
    }
  };
  column(0, tower.top, r, 6);
  // The crown: a cluster of cauliflower heads round the column's top.
  for (let i = 0; i < 5; i++) {
    const a = ((i + rng() * 0.6) / 5) * Math.PI * 2;
    const y = tower.top - r * (0.3 + 0.22 * rng());
    put(Math.cos(a) * r * 0.22 + sway(y), y, Math.sin(a) * r * 0.2, r * (0.24 + 0.08 * rng()));
  }
  const turret = (x: number, height: number, width: number) => {
    column(x, height, width, 3);
    put(x + sway(height) + jitter(width * 0.3), height - width * 0.3, jitter(width * 0.3), width * 0.4);
  };
  turret(-r * 0.85, CLOUD_BASE + rise * (0.45 + 0.15 * rng()), r * 0.68);
  turret(r * 0.9, CLOUD_BASE + rise * (0.6 + 0.15 * rng()), r * 0.7);
  return finish(tower.top, new Vector4(1, CLOUD_BASE, 1, 0));
}

/** A stratum: flattened puffs strung along its long side, so its edges scallop and fray. */
function sculptStratum(layer: Stratum): Sculpted {
  const rng = random(layer.seed * 104729);
  const puffs: Vector4[] = [];
  const { put, finish } = placer(layer.bearing, layer.distance, puffs);
  const t = (layer.turn * Math.PI) / 180;
  const half = layer.width / 2;
  for (let i = 0; i < PUFFS; i++) {
    const s = ((i + 0.5) / PUFFS - 0.5) * layer.length;
    const off = (rng() - 0.5) * half * 0.8;
    put(Math.sin(t) * s + Math.cos(t) * off, layer.height + (rng() - 0.5) * layer.thickness, Math.cos(t) * s - Math.sin(t) * off, half * (0.6 + 0.5 * rng()));
  }
  return finish(layer.height + layer.thickness * 1.5, new Vector4(half / layer.thickness, layer.height - layer.thickness * 1.5, 0.15, 0));
}

/** Every cloud with exactly PUFFS puffs; a tower's spare slots are filled with puffs too small to show. */
function sculptAll(): Sculpted[] {
  const all = [...TOWERS.map(sculptTower), ...STRATA.map(sculptStratum)];
  for (const cloud of all) while (cloud.puffs.length < PUFFS) cloud.puffs.push(new Vector4(0, -50, 0, 0.001));
  return all;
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
  const clouds = sculptAll();
  const material = new ShaderMaterial({
    defines: { CLOUDS: clouds.length, PUFFS, STEPS: plan.steps, LIGHT: plan.light },
    uniforms: {
      uNoise: { value: noise.texture },
      uSize: { value: new Vector2(width, height) },
      uSun: { value: sunDir.clone().normalize() },
      uClouds: { value: clouds.map((c) => c.bound) },
      uShapes: { value: clouds.map((c) => c.shape) },
      uPuffs: { value: clouds.flatMap((c) => c.puffs) },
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
