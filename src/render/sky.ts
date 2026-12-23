import {
  BackSide,
  CubeCamera,
  HalfFloatType,
  Mesh,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  WebGLCubeRenderTarget,
} from 'three';
import { AIR_GLSL, airUniforms } from './atmosphere';
import { bakeClouds, CLOUDS_GLSL, cloudUniforms } from './clouds';
import type { Piece, RenderContext } from './contract';
import { precompile } from './warm';

const EARTH = 6360;
/**
 * The orbital ring: a band round the planet, kilometres above the sea and half as wide, its axis tilted this far
 * from the vertical toward this compass bearing. It rises from the north-east horizon behind the great cloud,
 * crests at 45 degrees in the north-west, well clear of the sun, and sets in the west.
 */
const RING = { altitude: 1500, half: 48, depth: 26, tilt: 80, bearing: 150 };
/** A gibbous day moon high in the south, where a pilot climbing out of a thermal looks up and finds it. */
const MOON = { bearing: 165, elevation: 62, radius: 0.0125 };
/** Image-based light is refreshed this many times across the awakening. */
const LIGHT_STEPS = 16;

const radians = (deg: number) => (deg * Math.PI) / 180;
const toward = (bearing: number, elevation: number) =>
  new Vector3(Math.sin(radians(bearing)) * Math.cos(radians(elevation)), Math.sin(radians(elevation)), -Math.cos(radians(bearing)) * Math.cos(radians(elevation)));

function ringFrame() {
  const t = radians(RING.tilt);
  const b = radians(RING.bearing);
  const normal = new Vector3(Math.sin(t) * Math.sin(b), Math.cos(t), -Math.sin(t) * Math.cos(b));
  // `along` points from the planet's centre toward the ring's crest, so the angle round it is near 0 where it shows
  // and its seam lies on the far side of the planet.
  const along = new Vector3(0, 1, 0).addScaledVector(normal, -normal.y).normalize();
  return { normal, along, side: new Vector3().crossVectors(normal, along) };
}

const DOME_FRAGMENT = /* glsl */ `
  varying vec3 vDir;
  uniform float uTime;
  uniform float uAwaken;
  uniform float uProbe;
  uniform vec3 uRingN;
  uniform vec3 uRingA;
  uniform vec3 uRingB;
  uniform vec3 uMoon;
  uniform vec3 uMoonX;
  uniform vec3 uMoonY;
  ${AIR_GLSL}
  ${CLOUDS_GLSL}

  const float EARTH = ${EARTH.toFixed(1)};
  const float RING_RADIUS = ${(EARTH + RING.altitude).toFixed(1)};
  const float RING_HALF = ${RING.half.toFixed(1)};
  const float RING_DEPTH = ${RING.depth.toFixed(1)};
  /** Segments round the whole ring, and the span that broke away, counted in segments from the crest. */
  const float SEGMENTS = 180.0;
  const vec2 GAP = vec2(-7.3, -5.0);
  /** Angular radius of the sun's disc in radians, over twice the true one so it reads as a disc at game distances. */
  const float SUN_RADIUS = 0.012;

  float hash(float n) {
    return fract(sin(n * 12.9898) * 43758.5453);
  }

  /** A line of half-width w at distance d, filtered over fw. Lines thinner than a pixel dim instead of flickering. */
  float line(float d, float w, float fw) {
    float wide = max(w, fw);
    return w / wide * clamp((wide - abs(d)) / max(fw, 1e-6) + 0.5, 0.0, 1.0);
  }

  /** Coverage of a sliver of hull drifting at offset d: a leaning lozenge of half-size h, filtered over fw. */
  float shard(vec2 d, vec2 h, vec2 fw) {
    d.x -= d.y * 0.16;
    float edge = 1.0 - abs(d.x) / h.x - abs(d.y) / h.y;
    return clamp(edge / max(fw.x / h.x + fw.y / h.y, 1e-6) + 0.5, 0.0, 1.0);
  }

  /** How far the hull is torn back at v, in segments: long splinters with smaller ones between them. */
  float torn(float v, float seed) {
    float splinter = abs(fract(v * 0.9 + seed) * 2.0 - 1.0);
    return splinter * splinter * 0.62 + abs(fract(v * 3.7 + seed * 5.0) * 2.0 - 1.0) * 0.16;
  }

  /** Thickness of air toward a direction, for anything beyond the atmosphere. */
  float airClear(vec3 dir) {
    return exp(-(0.16 + uFog * uFogHeight * 0.9) / (max(dir.y, 0.0) + 0.025));
  }

  /**
   * The inner face of a band round the planet, seen from inside it: the ray leaves the cylinder the band lies on.
   * From the sea it is a pale plated arch, lit from beneath by the bright planet, its rim catching the sun.
   * Segments, lanes and ribs show as it nears; one span is gone, and a few lamps along its spine still work.
   */
  vec3 orbitalRing(vec3 dir) {
    vec3 eye = vec3(0.0, EARTH, 0.0);
    vec3 ep = eye - uRingN * dot(eye, uRingN);
    vec3 dp = dir - uRingN * dot(dir, uRingN);
    float a = max(dot(dp, dp), 1e-6);
    float b = dot(ep, dp);
    float t = (-b + sqrt(max(b * b - a * (dot(ep, ep) - RING_RADIUS * RING_RADIUS), 0.0))) / a;
    vec3 p = eye + dir * t;
    float v = dot(p, uRingN) / RING_HALF;
    // Far from the band: done. Quads on this edge lie well outside the band, so their derivatives below never matter.
    if (dir.y < -0.02 || abs(v) > 4.0) return vec3(0.0);
    float s = atan(dot(p, uRingB), dot(p, uRingA)) * (SEGMENTS / 6.2831853);
    // The band's side wall on the near side, which the eye sees edge-on beyond the face: depth 0 at the face, 1 at its outer rim.
    float dn = dot(dir, uRingN);
    vec3 w = eye + dir * ((RING_HALF - dot(eye, uRingN)) / min(dn, -1e-5));
    float depth = (length(w - uRingN * RING_HALF) - RING_RADIUS) / RING_DEPTH;
    float fv = fwidth(v);
    float fs = fwidth(s);
    float fd = fwidth(depth);
    // The derivatives feed the exit test, so the compiler cannot sink them past it, where quads on its edge would read garbage.
    if (abs(v) > 3.0 + (fv + fs + fd) * 1e-9) return vec3(0.0);

    float across = abs(v);
    float id = floor(s);
    float f = fract(s);
    float lane = floor(across * 5.0);
    // The edge runs aslant where the hull splintered, so it is filtered over both axes.
    float tornA = GAP.x + torn(v, 0.35);
    float tornB = GAP.y - torn(v, 0.82);
    float ragged = fs + fv * 0.6;
    float kept = clamp((tornA - s) / ragged + 0.5, 0.0, 1.0) + clamp((s - tornB) / ragged + 0.5, 0.0, 1.0);
    // Rails outlived the hull: one hangs far out from each torn end, and a few fragments drift in between.
    float railA = clamp((GAP.x + 1.2 - s) / fs + 0.5, 0.0, 1.0) * step(0.0, v);
    float railB = clamp((s - GAP.y + 0.8) / fs + 0.5, 0.0, 1.0) * step(v, 0.0);
    vec2 fw = vec2(fs, fv);
    float debris = shard(vec2(s + 6.2, v - 0.3), vec2(0.13, 0.5), fw) + shard(vec2(s + 5.95, v + 0.7), vec2(0.07, 0.3), fw);

    float hull = line(across, 1.0, fv) * kept + debris;
    float wall = step(dn, 0.0) * clamp((v - 1.0) / max(fv, 1e-6) + 0.5, 0.0, 1.0) * clamp((1.0 - depth) / max(fd, 1e-6) + 0.5, 0.0, 1.0) * kept;
    // Plates weathered to different greys, a few lost so the dark frame shows; a sunken spine and lanes between them.
    float plate = hash(floor(s * 4.0) * 7.0 + lane * 3.0 + step(0.0, v));
    float panel = mix(0.75 + 0.45 * hash(id * 7.0 + lane), 0.3, step(0.93, plate));
    float joint = line(min(f, 1.0 - f), 0.03, fs);
    float rib = mix(line(fract(s * 8.0 + 0.5) - 0.5, 0.08, fs * 8.0), 0.16, smoothstep(0.25, 0.7, fs * 8.0));
    float lanes = line(across - 0.3, 0.03, fv) + line(across - 0.78, 0.025, fv);
    float spine = 1.0 - 0.5 * line(across, 0.11, fv);
    float relief = panel * spine * (1.0 - 0.55 * joint - 0.25 * rib - 0.45 * lanes);

    vec3 radial = normalize(p - uRingN * dot(p, uRingN));
    float face = max(dot(-radial, uSunDir), 0.0);
    float rimLit = max(dot(sign(v) * uRingN, uSunDir), 0.0);
    // The planet's shadow, reddened where sunlight grazes the air on its way.
    float sb = dot(p, uSunDir);
    float graze = dot(p, p) - sb * sb;
    float day = sb > 0.0 ? 1.0 : smoothstep(EARTH * EARTH, (EARTH + 160.0) * (EARTH + 160.0), graze);
    vec3 tint = sb > 0.0 ? vec3(1.0) : mix(vec3(1.0, 0.42, 0.2), vec3(1.0), smoothstep((EARTH + 60.0) * (EARTH + 60.0), (EARTH + 600.0) * (EARTH + 600.0), graze));
    vec3 lit = uSunColor * tint * day;
    // Beneath, the day side of the planet lights the plating a cool pale grey, like the day moon's; the sun takes the rim.
    vec3 cool = vec3(0.8, 0.86, 0.95);
    vec3 under = cool * (0.07 + face * 0.2) * relief;
    float rim = line(across - 0.97, 0.03, fv) * (kept + railA + railB);
    vec3 color = lit * (under * hull + cool * 0.03 * (1.0 - 0.5 * joint) * wall + vec3(1.0, 0.94, 0.84) * (0.03 + 0.2 * rimLit) * rim);

    // Lamps along the spine and the rims; the few that still work kindle with the last relay.
    float lampId = floor(s + 0.5);
    float lampRow = clamp(floor(v * 1.06 + 0.5), -1.0, 1.0);
    float row = v - lampRow * 0.94;
    vec2 px = vec2((s - lampId) / max(fs, 1e-6), row / max(fv, 1e-6));
    float spark = exp(-dot(px, px) * 0.7) * kept;
    float works = step(0.62, hash(lampId * 3.1 + lampRow * 17.0));
    float kindle = smoothstep(0.0, 0.12, uAwaken - 0.7 - hash(lampId + lampRow + 0.5) * 0.16);
    float breathe = 0.8 + 0.2 * sin(uTime * 0.6 + lampId * 2.3);
    color += vec3(1.0, 0.74, 0.44) * 4.0 * spark * works * kindle * breathe * (1.0 - uProbe);

    return color * airClear(dir);
  }

  /** A sparse field of faint stars round the zenith, there only while the realm sleeps and only where the sky is open. */
  vec3 stars(vec3 dir, float pixel) {
    // Stereographic about the zenith, so cells stay even; pixel, the angle a pixel spans, sizes each star without derivatives here.
    vec2 q = dir.xz / (1.0 + max(dir.y, 0.0)) * 220.0;
    vec2 fq = vec2(pixel * 220.0 / (1.0 + max(dir.y, 0.0)));
    vec2 cell = floor(q);
    vec2 at = cell + 0.15 + 0.7 * vec2(cloudHash(cell), cloudHash(cell + 17.3));
    vec2 d = (q - at) / max(fq, vec2(1e-4));
    float seed = cloudHash(cell + 5.1);
    float star = step(0.9, seed) * pow(cloudHash(cell + 9.7), 3.0) * exp(-dot(d, d) * 0.9);
    float twinkle = 0.75 + 0.25 * sin(uTime * 2.3 + seed * 60.0);
    return vec3(0.82, 0.88, 1.0) * star * twinkle * 0.35 * smoothstep(0.45, 0.85, dir.y) * (1.0 - smoothstep(0.15, 0.55, uAwaken)) * (1.0 - uProbe);
  }

  vec3 moon(vec3 dir) {
    vec2 xy = vec2(dot(dir, uMoonX), dot(dir, uMoonY)) / ${MOON.radius.toFixed(4)};
    float rr = length(xy);
    float disc = clamp((1.0 - rr) / max(fwidth(rr), 1e-4) + 0.5, 0.0, 1.0) * step(0.0, dot(dir, uMoon));
    vec3 n = uMoonX * xy.x + uMoonY * xy.y - uMoon * sqrt(max(1.0 - rr * rr, 0.0));
    float light = smoothstep(-0.04, 0.3, dot(n, uSunDir));
    float maria = smoothstep(0.35, 0.7, sin(xy.x * 3.1 + 1.3) * sin(xy.y * 2.6 - 0.4) + 0.45 * sin(xy.x * 7.0 - xy.y * 5.0));
    // A day moon: a pale wafer only a little brighter than the sky round it, never a second sun.
    return uSunColor * (0.045 - 0.015 * maria) * light * disc * airClear(dir);
  }

  /**
   * The disc and the corona close round it, in units of the sun's radiance. Awake the disc is crisp, its limb
   * dimmer and redder than its centre, and the corona falls from white-gold to peach within a few radii.
   * Dormant it is a pearl behind silk: a soft edge, a fraction of the brightness and a wider, paler corona.
   */
  vec3 sunDisc(float x, float fx, float veil) {
    float edge = mix(fx, 0.3, veil);
    float disc = clamp((1.0 - x) / max(edge, 1e-3) + 0.5, 0.0, 1.0);
    vec3 limb = pow(vec3(sqrt(max(1.0 - x * x, 0.0)) * 0.85 + 0.15), vec3(0.4, 0.55, 0.8));
    float beyond = max(x - 1.0, 0.0);
    vec3 warm = mix(vec3(1.0), vec3(1.0, 0.8, 0.6), 1.0 - exp(-beyond * 0.45));
    vec3 corona = warm * mix(0.5 * exp(-beyond * 1.3), 0.45 * exp(-beyond * 0.45), veil);
    return limb * disc * mix(28.0, 2.6, veil) + corona * (1.0 - disc);
  }

  /** A faint 22 degree halo, only where the high ice sheet is, and mostly while the sun is veiled. Its inner edge is red. */
  vec3 iceHalo(float angle, float sheet, float veil) {
    vec3 d = (angle - vec3(0.379, 0.384, 0.39)) / 0.011;
    vec3 ring = exp(-d * d) + 0.25 * exp(-max(d, 0.0) * 0.35) * step(0.0, d);
    return ring * vec3(1.0, 0.95, 0.9) * 0.028 * highSheet(sheet) * (0.35 + 0.65 * veil);
  }

  void main() {
    vec3 dir = normalize(vDir);
    // Everything that takes screen derivatives runs first, before any branch.
    CloudSample clouds = cloudFetch(dir);
    // Below the horizon the cloud map has no rows left: its lowest row would smear down past the sea's edge in streaks.
    float aboveSea = smoothstep(-0.004, 0.0, dir.y);
    clouds.tower *= aboveSea;
    clouds.sheet *= aboveSea;
    float cs = dot(dir, uSunDir);
    float angle = sqrt(max(2.0 - 2.0 * cs, 0.0));
    float x = angle / SUN_RADIUS;
    float fx = fwidth(x);
    float veil = 1.0 - smoothstep(0.0, 1.0, uAwaken);
    float pixel = length(fwidth(dir));
    vec2 through;
    vec3 color = overClouds(dir, clouds, 1.0, through);
    vec3 beyond = moon(dir) + orbitalRing(dir);
    float open = through.x * through.y;
    if (uAwaken < 0.55 && dir.y > 0.4 && open > 0.06) beyond += stars(dir, pixel) * airClear(dir);
    color += beyond * open;
    // Through the dormant silk the pearl still shows; towers and the ceiling hide it whatever the mood.
    float silk = 1.0 - mix(0.94, 0.55, veil) * highSheet(clouds.sheet);
    float clear = silk * through.x;
    // Beyond 40 radii the corona and beyond 0.7 radians the halo have faded to nothing: most of the sky skips both.
    if (angle < 0.7) {
      vec3 sun = iceHalo(angle, clouds.sheet, veil);
      if (x < 40.0) sun += sunDisc(x, fx, veil) * step(0.0, cs) * clear;
      color += sun * uSunColor * (1.0 - uProbe);
    }
    // Breaks up 8-bit steps in the long gradients once tone mapped.
    float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    gl_FragColor = vec4(color * (1.0 + grain * 0.012 * (1.0 - uProbe)), 1.0);
  }`;

export function createSky(ctx: RenderContext): Piece & { prepare(onProgress: (ratio: number) => void): Promise<void> } {
  const { renderer, shared } = ctx;
  const frame = ringFrame();
  const probe = { value: 0 };
  const moonDir = toward(MOON.bearing, MOON.elevation);
  const moonX = new Vector3().crossVectors(moonDir, new Vector3(0, 1, 0)).normalize();
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms: {
      ...airUniforms(shared),
      ...cloudUniforms(shared),
      uTime: shared.uTime,
      uAwaken: shared.uAwaken,
      uProbe: probe,
      uRingN: { value: frame.normal },
      uRingA: { value: frame.along },
      uRingB: { value: frame.side },
      uMoon: { value: moonDir },
      uMoonX: { value: moonX },
      uMoonY: { value: new Vector3().crossVectors(moonX, moonDir) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
        gl_Position.z = gl_Position.w * 0.99999;
      }`,
    fragmentShader: DOME_FRAGMENT,
  });
  const geometry = new SphereGeometry(1000, 48, 24);
  const dome = new Mesh(geometry, material);
  dome.frustumCulled = false;
  // Drawn after the opaque world so covered pixels are rejected by depth before they are shaded.
  dome.renderOrder = 10;
  ctx.scene.add(dome);

  // The light probe sees the same sky and clouds, without the sun's disc, which the sun light already carries.
  const probeScene = new Scene().add(new Mesh(geometry, material));
  const cube = new WebGLCubeRenderTarget(256, { type: HalfFloatType });
  const cubeCamera = new CubeCamera(1, 2000, cube);
  const pmrem = new PMREMGenerator(renderer);
  let environment: WebGLCubeRenderTarget | null = null;
  let clouds: { dispose(): void } | null = null;
  let lit = -1;
  const relight = () => {
    probe.value = 1;
    cubeCamera.update(renderer, probeScene);
    probe.value = 0;
    environment = pmrem.fromCubemap(cube.texture, environment);
    ctx.scene.environment = environment.texture;
  };

  return {
    async prepare(onProgress) {
      // The probe's programs link while the clouds bake.
      const lighting = precompile(renderer, relight);
      const baked = await bakeClouds(renderer, shared.uSunDir.value, ctx.profile.name, onProgress);
      await lighting;
      clouds = baked;
      shared.uCloudMap.value = baked.texture;
      lit = Math.round(shared.uAwaken.value * LIGHT_STEPS);
      relight();
    },
    update() {
      const step = Math.round(shared.uAwaken.value * LIGHT_STEPS);
      if (step !== lit) {
        lit = step;
        relight();
      }
    },
    dispose() {
      material.dispose();
      geometry.dispose();
      cube.dispose();
      environment?.dispose();
      pmrem.dispose();
      clouds?.dispose();
      shared.uCloudMap.value = null;
    },
  };
}
