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
/** The orbital ring: kilometres above the sea, the radius of its tube, and the tilt and turn of its plane. */
const RING = { altitude: 9000, half: 130, tilt: 72, turn: -60 };
const MOON = { bearing: 24, elevation: 21, radius: 0.0125 };
/** Image-based light is refreshed this many times across the awakening. */
const LIGHT_STEPS = 16;

const radians = (deg: number) => (deg * Math.PI) / 180;
const toward = (bearing: number, elevation: number) =>
  new Vector3(Math.sin(radians(bearing)) * Math.cos(radians(elevation)), Math.sin(radians(elevation)), -Math.cos(radians(bearing)) * Math.cos(radians(elevation)));

function ringFrame() {
  const t = radians(RING.tilt);
  const y = radians(RING.turn);
  const normal = new Vector3(Math.sin(t) * Math.sin(y), Math.cos(t), Math.sin(t) * Math.cos(y));
  // `along` points from the planet's centre toward the part of the ring overhead, so the angle around it is near 0 where it shows.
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
  const float SEGMENTS = 8.0;
  const float RIBS = 210.0;
  const float LAMPS = 15.0;
  /** Angular radius of the sun's disc in radians, over twice the true one so it reads as a disc at game distances. */
  const float SUN_RADIUS = 0.012;

  float hash(float n) {
    return fract(sin(n * 12.9898) * 43758.5453);
  }

  float wobble(float x) {
    float i = floor(x);
    return mix(hash(i), hash(i + 1.0), smoothstep(0.0, 1.0, fract(x)));
  }

  /** A line of half-width w at distance d, filtered over fw. Lines thinner than a pixel dim instead of flickering. */
  float line(float d, float w, float fw) {
    float wide = max(w, fw);
    return w / wide * clamp((wide - abs(d)) / max(fw, 1e-6) + 0.5, 0.0, 1.0);
  }

  /** Thickness of air toward a direction, for anything beyond the atmosphere. */
  float airClear(vec3 dir) {
    return exp(-(0.16 + uFog * uFogHeight * 0.9) / (max(dir.y, 0.0) + 0.025));
  }

  vec3 orbitalRing(vec3 dir) {
    // A lattice tube around the planet. Seen from thousands of kilometres its section is tiny, so the ray is
    // linearised where it crosses the ring's plane: closest approach to the ring's circle, then the tube's section.
    vec3 eye = vec3(0.0, EARTH, 0.0);
    float dy = dot(dir, uRingN);
    dy = dy < 0.0 ? min(dy, -1e-4) : max(dy, 1e-4);
    float t = -dot(eye, uRingN) / dy;
    vec3 p = eye + dir * t;
    float r = length(p);
    vec3 radial = p / r;
    float e = r - RING_RADIUS;
    float k = dot(dir, radial);
    float len = sqrt(k * k + dy * dy);
    vec2 w = vec2(k, dy) / len;
    float impact = -dy * e / len;
    float s = impact / RING_HALF;
    // Where the ray enters the tube, as a point on its unit section: x along the radial, y along the normal.
    vec2 closest = vec2(e + k * (-e * k / (len * len)), dy * (-e * k / (len * len)));
    vec2 section = (closest - w * sqrt(max(RING_HALF * RING_HALF - impact * impact, 0.0))) / RING_HALF;
    float strand = (impact + dy * 1.9 * RING_HALF / len) / RING_HALF;
    float phi = atan(dot(p, uRingB), dot(p, uRingA));
    float seg = phi * SEGMENTS;
    float rib = phi * RIBS;
    float lamp = phi * LAMPS;
    float rail = atan(section.y, section.x) * 0.95493;
    vec2 railGrad = vec2(dFdx(rail), dFdy(rail));
    railGrad -= floor(railGrad / 6.0 + 0.5) * 6.0;
    float frail = abs(railGrad.x) + abs(railGrad.y);
    float fs = fwidth(s);
    float fseg = fwidth(seg);
    float frib = fwidth(rib);
    float flamp = fwidth(lamp);
    // The derivatives feed the exit test, so the compiler cannot sink them past it, where quads on its edge would read garbage.
    float pinned = (fs + fseg + frib + flamp + frail) * 1e-9;
    if (t <= 0.0 || dir.y < -0.02 || abs(s) > 2.0 + pinned) return vec3(0.0);

    // Broken spans: a few segments gone. Their neighbours end in a torn edge, and some rails still bridge the gap.
    float id = floor(seg);
    float f = fract(seg);
    float tear = 0.02 + 0.12 * wobble(rail * 2.0 + id * 3.7);
    float gone = 1.0 - step(0.1, hash(id));
    float skin = (1.0 - gone)
      * (1.0 - (1.0 - step(0.1, hash(id - 1.0))) * step(f, tear))
      * (1.0 - (1.0 - step(0.1, hash(id + 1.0))) * step(1.0 - tear, f));
    float body = 1.0 - smoothstep(1.0 - fs, 1.0, abs(s));
    float rails = line(fract(rail + 0.5) - 0.5, 0.045, frail);
    float bridge = rails * step(0.55, hash(floor(rail) + id * 7.3)) * (1.0 - skin);
    skin = mix(skin, 0.85, smoothstep(0.25, 0.9, fseg)) * body;
    float ribs = mix(line(fract(rib) - 0.5, 0.08, frib), 0.16, smoothstep(0.2, 0.7, frib));
    // Bulkheads where segments meet.
    float joint = line(abs(f - 0.5) - 0.5, 0.02, fseg);
    float relief = 0.8 + 0.3 * ribs + 0.25 * rails + 0.5 * joint;
    // A thin companion strand that survived where the tube did not.
    float thread = line(strand, 0.03, fs) * (0.5 + 0.5 * step(0.3, hash(floor(rib * 0.2))));

    vec3 sun = uSunDir;
    vec3 normal = radial * section.x + uRingN * section.y;
    float diffuse = max(dot(normal, sun), 0.0);
    // The planet's shadow, reddened where sunlight grazes the air on its way.
    float b = dot(p, sun);
    float graze = dot(p, p) - b * b;
    float day = b > 0.0 ? 1.0 : smoothstep(EARTH * EARTH, (EARTH + 160.0) * (EARTH + 160.0), graze);
    vec3 tint = b > 0.0 ? vec3(1.0) : mix(vec3(1.0, 0.42, 0.2), vec3(1.0), smoothstep((EARTH + 60.0) * (EARTH + 60.0), (EARTH + 600.0) * (EARTH + 600.0), graze));
    vec3 ivory = vec3(0.86, 0.83, 0.76);
    vec3 lit = uSunColor * tint * day;
    // The day side of the planet below lights the ring's underside, and the thin skin glows where the sun is behind it.
    float planetshine = 0.04 * (0.4 + 0.6 * max(-dot(normal, radial), 0.0));
    float glow = max(-dot(normal, sun), 0.0) * cloudPhase(dot(dir, sun), 0.6) * 0.06;
    vec3 color = ivory * lit * ((diffuse * 0.22 + planetshine + glow) * relief * skin + (diffuse * 0.22 + planetshine) * (bridge * body + 0.3 * thread));

    // Lamps along the spine kindle one by one as the realm wakes.
    float lampId = floor(lamp);
    vec2 px = vec2((fract(lamp) - 0.5) / max(flamp, 1e-6), s / max(fs, 1e-6));
    float spark = exp(-dot(px, px) * 0.8);
    float kindle = smoothstep(0.0, 0.25, uAwaken - hash(lampId + 0.5) * 0.75) * step(0.55, hash(lampId * 3.1));
    float breathe = 0.75 + 0.25 * sin(uTime * 0.6 + lampId * 2.3);
    color += vec3(1.0, 0.76, 0.46) * 5.0 * spark * kindle * breathe * step(0.1, hash(floor(lamp * SEGMENTS / LAMPS))) * (1.0 - uProbe);

    return color * airClear(dir);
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
    vec4 tower;
    float sheet;
    cloudFetch(dir, tower, sheet);
    // Below the horizon the cloud map has no rows left: its lowest row would smear down past the sea's edge in streaks.
    float aboveSea = smoothstep(-0.004, 0.0, dir.y);
    tower *= aboveSea;
    sheet *= aboveSea;
    float cs = dot(dir, uSunDir);
    float angle = sqrt(max(2.0 - 2.0 * cs, 0.0));
    float x = angle / SUN_RADIUS;
    float fx = fwidth(x);
    float veil = 1.0 - smoothstep(0.0, 1.0, uAwaken);
    vec3 color = overClouds(skyRadiance(dir) + moon(dir) + orbitalRing(dir), dir, tower, sheet);
    // Through the dormant silk the pearl still shows; towers hide it whatever the mood.
    float silk = 1.0 - mix(0.94, 0.55, veil) * highSheet(sheet);
    float clear = silk * (1.0 - tower.b * cloudMist(dir));
    color += (sunDisc(x, fx, veil) * step(0.0, cs) * clear + iceHalo(angle, sheet, veil)) * uSunColor * (1.0 - uProbe);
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
