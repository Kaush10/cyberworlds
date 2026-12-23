import { BufferAttribute, BufferGeometry, Matrix4, MeshStandardMaterial } from 'three';
import type { Model } from './assets';
import { AIR_GLSL, airUniforms } from './atmosphere';
import { Batch, SKIP, type Entry } from './batch';
import type { Piece, RenderContext } from './contract';
import { createFlora } from './flora';
import { createGrass } from './grass';
import { LAND_GLSL } from './land-glsl';
import type { LandTiles } from './land-mesh';
import LandWorker from './land-worker?worker';

const IDENTITY = new Matrix4();

/** Ground that stays this far under the still waterline throws no shadow anyone could see... */
const SHADOWLESS_DEPTH = 3;
/** ...and ground this deep never shows in the water's mirror, troughs included. */
const UNREFLECTED_DEPTH = 1.5;

/**
 * Starts triangulating a realm's landscape in a worker, so loading stays responsive while it runs. Answers with its
 * tiles. Detail is the quality profile's density: lighter profiles get a coarser mesh.
 */
export async function buildLand(realmId: string, detail: number): Promise<Entry[]> {
  const worker = new LandWorker();
  const tiles = await new Promise<LandTiles>((resolve, reject) => {
    worker.onmessage = ({ data }: MessageEvent<LandTiles>) => resolve(data);
    worker.onerror = (event) => reject(new Error(`The landscape could not be built: ${event.message}`));
    worker.postMessage({ id: realmId, detail });
  }).finally(() => worker.terminate());
  return tileEntries(tiles);
}

/** The seabed, islets and mainland, and what grows on them. */
export function createLand(ctx: RenderContext, flora: Model, tiles: readonly Entry[]): Piece {
  const material = landMaterial(ctx);
  const land = new Batch(ctx, material, tiles);
  land.castShadow = true;
  land.receiveShadow = true;
  land.userData.piece = 'land:terrain';
  ctx.scene.add(land);
  const pieces = [createFlora(ctx, flora), createGrass(ctx)];
  return {
    update(frame) {
      for (const piece of pieces) piece.update(frame);
    },
    dispose() {
      for (const piece of pieces) piece.dispose();
      land.removeFromParent();
      land.dispose();
      material.dispose();
    },
  };
}

/** One batch entry per tile, at rest in world space. Deep tiles are left out of the shadow and mirror passes. */
function tileEntries({ positions, normals, paint, index, tiles }: LandTiles): Entry[] {
  const entries: Entry[] = [];
  for (let t = 0; t < tiles.length; t += 4) {
    const [first, count, start, length] = [tiles[t]!, tiles[t + 1]!, tiles[t + 2]!, tiles[t + 3]!];
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions.subarray(first * 3, (first + count) * 3), 3));
    geometry.setAttribute('normal', new BufferAttribute(normals.subarray(first * 3, (first + count) * 3), 3));
    geometry.setAttribute('paint', new BufferAttribute(paint.subarray(first * 3, (first + count) * 3), 3, true));
    geometry.setIndex(new BufferAttribute(index.subarray(start, start + length), 1));
    let top = -Infinity;
    for (let v = first; v < first + count; v++) top = Math.max(top, positions[v * 3 + 1]!);
    const skip = (top < -SHADOWLESS_DEPTH ? SKIP.shadow : 0) | (top < -UNREFLECTED_DEPTH ? SKIP.mirror : 0);
    entries.push({ geometry, matrix: IDENTITY, skip });
  }
  return entries;
}

function landMaterial(ctx: RenderContext): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ roughness: 1, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, airUniforms(ctx.shared), { uTime: ctx.shared.uTime, uAwaken: ctx.shared.uAwaken });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 paint;\nvarying vec3 vPaint;\nvarying vec3 vWorld;\nvarying vec3 vUp;')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvPaint = paint;\nvUp = normal;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vPaint;\nvarying vec3 vWorld;\nvarying vec3 vUp;\n${AIR_GLSL}\n${LAND_GLSL}\n${GROUND_GLSL}`)
      .replace('#include <color_fragment>', 'Ground cw = paintGround(vWorld, normalize(vUp), vPaint);\ndiffuseColor.rgb = cw.albedo;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = cw.roughness;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(cw.bump, 0.0)).xyz);')
      // Dry sand in shade is lit by the sunlit sand round it as much as by the sky, and its grains scatter the sky's
      // glare rather than mirror it: warm grey-violet, never slate.
      .replace(
        '#include <lights_fragment_end>',
        '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= mix(vec3(1.0), mix(vec3(1.14, 1.06, 1.12), vec3(1.4, 1.12, 1.18), smoothstep(0.0, 1.0, uAwaken)), cw.sand);\nreflectedLight.indirectSpecular *= 1.0 - 0.65 * cw.sand;',
      )
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb = throughAir(gl_FragColor.rgb, cameraPosition, vWorld);');
  };
  return material;
}

/** The painter: sand, wet sand, strand litter, seagrass, coral rock, meadow, bedded rock, dressed stone, far landforms. */
const GROUND_GLSL = /* glsl */ `
struct Ground {
  vec3 albedo;
  float roughness;
  vec3 bump;
  /** How much of this is open sand above the water. */
  float sand;
};

/** Metres of world this pixel spans along each axis, measured before any branch: detail finer than this fades out. */
vec3 span;

/** The heading of the second ripple train, a little off the wind. */
const vec2 VEERED = vec2(0.587, 0.81);

/**
 * Slope of a ripple across its crests, leaning downwind and faded out before it can alias. The heading must be the same
 * everywhere: turned from place to place, it would swing the crests by their distance from the origin and pack them
 * into whorls. The warp is what makes them wander.
 */
float ripple(vec2 xz, vec2 dir, float wavelength, float warp) {
  float a = 6.2832 * (dot(xz, dir) / wavelength + warp);
  float fade = 1.0 - smoothstep(0.2, 0.5, dot(abs(dir), span.xz) / wavelength);
  return (1.6 * cos(a + 0.5 * sin(a)) + 0.39) * fade;
}

/** Distance to the nearest edge of a drifting cell network. */
float cellEdge(vec2 p, float t) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float d1 = 8.0;
  float d2 = 8.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(x, y);
      vec2 o = 0.5 + 0.42 * sin(t + 6.2831 * vec2(hash12(i + g), hash12(i + g + 17.0)));
      float d = length(g + o - f);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
  }
  return d2 - d1;
}

/**
 * Small things scattered one to a cell: pebbles, shells, hollows. Returns how much of this point one covers, 0..1,
 * and in kind a 0..1 hash of which one it is; grad is the slope of its dome. Fades out before the cells alias.
 */
float litter(vec2 xz, float cell, float density, out float kind, out vec2 grad) {
  vec2 q = xz / cell;
  vec2 i = floor(q);
  float seen = 1.0 - smoothstep(0.12, 0.35, span.x / cell);
  kind = hash12(i * 1.7 + 3.1);
  grad = vec2(0.0);
  if (seen <= 0.0 || kind > density) return 0.0;
  kind /= density;
  vec2 centre = vec2(hash12(i + 11.3), hash12(i - 7.7)) * 0.56 + 0.22;
  vec2 size = vec2(0.1 + 0.14 * hash12(i + 31.0)) * vec2(1.0, 0.55 + 0.45 * hash12(i - 2.0));
  vec2 d = (fract(q) - centre) / size;
  float r2 = dot(d, d);
  if (r2 >= 1.0) return 0.0;
  grad = -2.0 * d / (size * cell) * (1.0 - r2) * seen;
  return (1.0 - smoothstep(0.55, 1.0, r2)) * seen;
}

/**
 * A bird's tracks across damp sand: three-toed prints stepping left and right along wandering lines, the
 * contours of a slow noise. 0..1, how deep a print is pressed here. Fades out before the toes could alias.
 */
float prints(vec2 xz) {
  vec2 q = xz / 6.0 + 31.0;
  float field = vnoise(q);
  float e = 0.04;
  vec2 grad = vec2(vnoise(q + vec2(e, 0.0)) - field, vnoise(q + vec2(0.0, e)) - field) / (e * 6.0);
  float g = length(grad) + 1e-4;
  float across = (field - 0.5) / g;
  if (abs(across) > 0.09 || vnoise(xz / 21.0 - 5.0) < 0.45) return 0.0;
  vec2 along = vec2(-grad.y, grad.x) / g;
  vec2 local = xz - floor(xz / 8.0) * 8.0;
  float s = dot(local, along) / 0.1;
  float k = floor(s);
  float side = mod(k, 2.0) * 2.0 - 1.0;
  vec2 p = vec2((s - k - 0.3) * 0.1, across - side * 0.022);
  float d = 1.0;
  for (int i = -1; i <= 1; i++) {
    vec2 toe = vec2(cos(float(i) * 0.6), sin(float(i) * 0.6));
    float t = clamp(dot(p, toe), 0.0, 0.042);
    d = min(d, length(p - toe * t));
  }
  float seen = 1.0 - smoothstep(0.004, 0.012, span.x);
  return (1.0 - smoothstep(0.003, 0.007, d)) * seen;
}

/** Bedded rock, far landforms: horizontal beds, pale and dark, with fine partings, read the same at any slope. */
vec3 beds(float h, vec2 xz, vec3 pale, vec3 dark) {
  float drift = vnoise(xz / 170.0) * 1.6 + vnoise(xz / 23.0) * 0.25;
  float thick = smoothstep(0.3, 0.7, vnoise(vec2(h / 31.0 + drift, 0.5)));
  float phase = h / 6.5 + drift * 2.0;
  float fine = sin(phase * 6.2831) * (1.0 - smoothstep(0.25, 0.8, span.y / 6.5 + (span.x + span.z) * 0.03));
  return mix(dark, pale, thick) * (1.0 + 0.1 * fine);
}

/** A landform out beyond the water: cliffs in beds, scrub on the backs, scree aprons, pale masonry on the ruin. */
vec3 farLand(vec3 p, vec3 n, vec3 paint, float wake) {
  float h = p.y;
  float steep = 1.0 - smoothstep(0.45, 0.8, n.y);
  vec3 pale = mix(vec3(0.5, 0.48, 0.43), vec3(0.66, 0.54, 0.4), wake);
  vec3 dark = mix(vec3(0.22, 0.23, 0.24), vec3(0.32, 0.26, 0.22), wake);
  vec3 cliff = beds(h, p.xz, pale, dark);
  float tone = vnoise(p.xz / 130.0);
  vec3 scrub = mix(vec3(0.2, 0.22, 0.2), mix(vec3(0.2, 0.23, 0.13), vec3(0.3, 0.28, 0.15), tone), wake) * (0.8 + 0.35 * tone);
  scrub = mix(scrub, cliff, smoothstep(0.55, 0.85, vnoise(p.xz / 55.0)) * 0.5);
  vec3 scree = mix(pale, cliff, 0.35) * (0.95 + 0.1 * vnoise(p.xz / 9.0));
  vec3 land = mix(scrub, cliff, steep);
  land = mix(land, scree, paint.y * (1.0 - steep) * 0.7);
  if (paint.x > 0.0) {
    // Coursed alabaster, darker where the courses have fallen open into rows of empty windows.
    float course = fract(h / 11.0);
    float window = step(0.55, course) * step(course, 0.85) * step(0.6, fract(dot(p.xz, vec2(0.7, 0.7)) / 26.0)) * steep;
    vec3 masonry = mix(vec3(0.66, 0.64, 0.58), vec3(0.8, 0.7, 0.56), wake) * (0.9 + 0.1 * sin(h / 11.0 * 6.2831));
    land = mix(land, masonry * (1.0 - 0.55 * window), paint.x);
  }
  return land * mix(0.5, 1.0, smoothstep(0.0, 5.0, h));
}

Ground paintGround(vec3 p, vec3 n, vec3 paint) {
  span = fwidth(p);
  Ground g = Ground(vec3(0.0), 1.0, vec3(0.0), 0.0);
  float wake = smoothstep(0.0, 1.0, uAwaken);
  vec2 xz = p.xz;
  float h = p.y;
  float up = n.y;
  if (dot(xz, xz) > 1900.0 * 1900.0) {
    g.albedo = farLand(p, n, paint, wake);
    g.roughness = 0.9;
    return g;
  }
  float n1 = vnoise(xz / 9.0);
  float broad = vnoise(xz / 60.0);
  float field = vnoise(xz / 230.0);
  float n2 = vnoise(xz / 2.3);
  float steep = 1.0 - smoothstep(0.5, 0.78, up);
  float strataPhase = h * 0.9 + n1 * 1.2 + broad * 4.0;
  float strata = mix(sin(strataPhase * 2.4), 0.0, smoothstep(0.3, 1.0, span.y * 0.9 + max(span.x, span.z) * 0.2));
  // Sand at three scales: grain and grit underfoot, patches of coarse shell sand across a beach, broad drifts of tone.
  float grainFade = 1.0 - smoothstep(0.1, 0.5, span.x * 3.0);
  float grain = (vnoise(xz * 3.0) - 0.5) * grainFade;
  float grit = smoothstep(0.45, 0.8, vnoise(xz / 3.7 + 5.0) * 0.7 + n2 * 0.3);
  vec3 dry = mix(vec3(0.6, 0.58, 0.52), vec3(0.8, 0.67, 0.47), wake) * (0.86 + 0.16 * n1 + 0.1 * grain);
  dry = mix(dry, dry * vec3(0.84, 0.82, 0.8), grit * 0.6);
  // Wind streaks: long bands of coarser, darker sand lying downwind, the scale that reads across a beach.
  vec2 crossWind = vec2(-WIND.y, WIND.x);
  float streaks = vnoise(vec2(dot(xz, crossWind) / 1.6, dot(xz, WIND) / 14.0) + n1);
  dry *= 0.9 + 0.16 * smoothstep(0.25, 0.85, streaks);
  dry *= mix(vec3(1.0), vec3(1.05, 0.98, 0.9), broad) * (0.94 + 0.12 * field);

  // The swash: glossy dark sand where the water runs up, a damp band above it, then the strandline.
  float lap = 0.3 + 0.2 * sin(uTime * 0.55 + dot(xz, WIND) * 0.035) + 0.18 * n1;
  float wet = 1.0 - smoothstep(lap - 0.05, lap + 0.4, h);
  float damp = 1.0 - smoothstep(lap + 0.15, lap + 0.75 + 0.3 * n2, h);
  vec3 ground = mix(dry, dry * vec3(0.74, 0.75, 0.74), damp);
  ground = mix(ground, dry * vec3(0.46, 0.49, 0.5), wet);
  float roughness = mix(mix(0.92, 0.7, damp), 0.18, wet);
  vec2 dome = vec2(0.0);
  float above = 1.0 - damp;

  // Seabed: bright sand, seagrass meadows at middle depths, coral-tinted rock on the reefs.
  float depth = max(-h, 0.0);
  float under = 1.0 - smoothstep(-0.7, -0.1, h);
  float seagrass = 0.0;
  if (under > 0.0) {
    vec3 bed = mix(vec3(0.6, 0.58, 0.5), vec3(0.74, 0.66, 0.5), wake) * (0.84 + 0.2 * n1 + 0.08 * n2 + 0.08 * grain);
    bed = mix(bed, bed * 0.8, grit * 0.5);
    seagrass = smoothstep(0.55, 0.64, fbm3(xz / 26.0 + 9.0)) * smoothstep(1.5, 3.5, depth) * (1.0 - smoothstep(13.0, 20.0, depth)) * (1.0 - paint.y);
    float streak = 0.7 + 0.3 * sin(dot(xz, vec2(-WIND.y, WIND.x)) * 4.0 + n2 * 7.0);
    bed = mix(bed, mix(vec3(0.07, 0.11, 0.06), vec3(0.08, 0.16, 0.06), wake) * streak, seagrass);
    if (paint.y > 0.0) {
      vec3 coral = mix(vec3(0.34, 0.24, 0.2), vec3(0.56, 0.31, 0.25), n2 * wake + 0.3 * n1);
      coral = mix(coral, vec3(0.28, 0.31, 0.25), smoothstep(0.45, 0.8, vnoise(xz / 1.7)));
      bed = mix(bed, coral, paint.y * (1.0 - smoothstep(-1.5, -0.3, h)));
    }
    ground = mix(ground, bed, under);
    roughness = mix(roughness, 0.85, under);
  }

  // Meadow: grass and bracken on the heights. Deep in a meadow the ground is the shaded floor between blades.
  float cover = 0.0;
  if (h > 1.1 && up > 0.79) {
    cover = tufted(meadow(p, meadowBase(up, paint)), xz);
    if (cover > 0.0) {
      vec3 grass = meadowColor(p, wake) * mix(1.0, 0.72, smoothstep(0.4, 1.0, cover)) * (0.9 + 0.2 * field);
      vec3 soil = mix(dry, vec3(0.34, 0.29, 0.21), 0.6) * (0.85 + 0.3 * n2 + 0.15 * grain);
      ground = mix(ground, mix(soil, grass, smoothstep(0.05, 0.6, cover)), smoothstep(0.0, 0.2, cover));
      roughness = mix(roughness, 0.95, smoothstep(0.0, 0.2, cover));
    }
  }

  // Rock in beds: basalt on headlands, stacks and reefs, pale weathered stone where an islet's own slope breaks out.
  float rockMask = clamp(max(paint.y, steep * (1.0 - paint.x)) * smoothstep(-0.8, 0.2, h), 0.0, 1.0);
  if (rockMask > 0.0) {
    vec3 basalt = mix(vec3(0.05, 0.05, 0.055), vec3(0.13, 0.12, 0.11), smoothstep(-0.2, 0.9, strata) * 0.7 + 0.3 * n1);
    vec3 outcrop = mix(vec3(0.34, 0.33, 0.3), vec3(0.46, 0.42, 0.36), smoothstep(-0.2, 0.9, strata) * 0.6 + 0.4 * n1);
    outcrop = mix(outcrop, mix(vec3(0.5, 0.5, 0.46), vec3(0.62, 0.52, 0.32), wake), smoothstep(0.6, 0.85, vnoise(xz / 1.3)) * 0.4);
    vec3 rock = mix(outcrop, basalt, smoothstep(0.1, 0.6, paint.y)) * (0.82 + 0.36 * n2);
    if (steep > 0.3) {
      // Partings between beds wander with the strata; joints run up each bed, offset from the bed below.
      float across = abs(n.x) > abs(n.z) ? xz.y : xz.x;
      float layer = h / 2.3 + n1 * 0.9 + n2 * 0.25;
      float wander = across + (vnoise(vec2(across * 0.7, h * 1.3)) - 0.5) * 1.4;
      float joint = abs(fract(wander / (3.2 + 2.6 * hash12(vec2(floor(layer), 3.0))) + hash12(vec2(floor(layer), 7.0))) - 0.5);
      float aa = 1.0 - smoothstep(0.15, 0.5, span.y / 2.3 + max(span.x, span.z) * 0.15);
      float lines = max(smoothstep(0.43, 0.5, abs(fract(layer) - 0.5)), smoothstep(0.475, 0.5, joint) * step(0.7, hash12(vec2(floor(layer), floor(wander / 4.0))))) * aa;
      // Grain and pitting underfoot, faded before it can shimmer.
      vec2 face = vec2(across, h);
      rock *= 1.0 + (vnoise(face * 3.1) * 0.6 + vnoise(face * 9.0) * 0.4 - 0.5) * 0.3 * (1.0 - smoothstep(0.1, 0.4, max(span.x, span.z) * 9.0));
      rock *= 1.0 - 0.45 * lines * steep;
      // Each bed weathers to its own shade and grain, so the face reads in horizontal courses from far off.
      float bed = hash12(vec2(floor(layer), 1.0));
      rock *= mix(1.0, 0.78 + 0.4 * bed, steep);
      rock = mix(rock, rock * vec3(1.08, 0.98, 0.86), step(0.7, bed) * steep * 0.6);
    }
    // Ledges and tops: lichen and moss, grey asleep, gold-green awake. Salt-white and bird-whitened streaks below the ledges.
    float ledge = smoothstep(0.62, 0.9, up) * smoothstep(1.2, 2.5, h);
    vec3 moss = mix(vec3(0.34, 0.36, 0.32), mix(vec3(0.24, 0.32, 0.1), vec3(0.5, 0.44, 0.18), n2), wake);
    rock = mix(rock, moss, ledge * 0.6 * smoothstep(0.35, 0.75, vnoise(xz / 0.9) * 0.6 + n2 * 0.4));
    float streak = smoothstep(0.66, 0.86, vnoise(vec2((abs(n.x) > abs(n.z) ? xz.y : xz.x) * 0.9, h * 0.07))) * steep * smoothstep(2.0, 6.0, h) * paint.y;
    rock = mix(rock, vec3(0.72, 0.7, 0.64), streak * 0.55);
    float kind = 0.0;
    vec2 nest = vec2(0.0);
    float nests = litter(xz, 0.9, 0.22 * ledge * paint.y, kind, nest);
    rock = mix(rock, mix(vec3(0.3, 0.24, 0.16), vec3(0.85, 0.83, 0.78), step(0.5, kind)), nests);
    // The wet band: dark and green where the swell washes, a crust of barnacles at its top.
    rock = mix(rock, rock * vec3(0.5, 0.6, 0.52), (1.0 - smoothstep(0.2, 1.4, h)));
    float barnacle = smoothstep(0.55, 0.75, vnoise(xz * 2.3 + h)) * (1.0 - smoothstep(0.0, 0.1, abs(h - 0.55 - 0.2 * n1)));
    rock = mix(rock, vec3(0.62, 0.6, 0.55), barnacle * 0.6);
    ground = mix(ground, rock, rockMask);
    roughness = mix(roughness, mix(0.75, 0.4, (1.0 - smoothstep(0.2, 1.0, h))), rockMask);
    // Rough knobbly relief, so smooth-shaded faces never read as folded card.
    float e = 0.35;
    vec3 q = p / 1.4;
    float k0 = vnoise(q.xz + q.y * 0.7);
    vec3 knob = vec3(vnoise(q.xz + vec2(e, 0.0) + q.y * 0.7) - k0, vnoise(q.xz + (q.y + e) * 0.7) - k0, vnoise(q.xz + vec2(0.0, e) + q.y * 0.7) - k0) / e;
    vec3 rbump = -knob * 0.18 * rockMask * (1.0 - smoothstep(0.1, 0.4, span.x / 1.4));
    g.bump += rbump - n * dot(rbump, n);
  }

  float laid = 0.0;
  // Dressed stone: pale slabs in courses, joints filled with drifted sand, risers in shadow, weed below the lap line.
  if (paint.x > 0.0) {
    vec2 course = xz / vec2(1.6, 0.9);
    course.x += floor(course.y) * 0.5;
    vec2 slab = floor(course);
    vec2 joint = abs(fract(course) - 0.5);
    float edge = max(joint.x, joint.y);
    float aa = 1.0 - smoothstep(0.1, 0.4, span.x / 1.6);
    float seam = smoothstep(0.44, 0.5, edge) * aa;
    float worn = smoothstep(0.36, 0.5, edge) * aa;
    vec3 stone = mix(vec3(0.68, 0.66, 0.6), vec3(0.84, 0.74, 0.58), wake) * (0.84 + 0.22 * hash12(slab)) * (0.92 + 0.12 * n2);
    stone *= 1.0 - 0.1 * worn;
    stone = mix(stone, dry * 0.92, seam);
    float stain = smoothstep(0.55, 0.8, vnoise(xz / 1.6 + slab * 0.3));
    stone = mix(stone, stone * vec3(0.82, 0.8, 0.72), stain * 0.6);
    stone *= mix(1.0, 0.62, steep);
    stone = mix(stone, vec3(0.14, 0.17, 0.1), (1.0 - smoothstep(-0.3, 0.5, h)) * 0.8);
    float buried = smoothstep(0.62, 0.85, vnoise(xz / 5.0) * 0.7 + n2 * 0.3) * (1.0 - steep) * smoothstep(0.0, 0.6, h);
    laid = paint.x * (1.0 - buried);
    ground = mix(ground, stone, laid);
    roughness = mix(roughness, mix(0.55, 0.25, wet), laid);
    // Slabs heave a little out of true, so raking light finds every one.
    dome += (vec2(hash12(slab + 1.0), hash12(slab + 2.0)) - 0.5) * 0.18 * laid * aa;
  }

  ground *= mix(vec3(1.0), vec3(1.08, 1.0, 0.9), max(dot(n, uSunDir), 0.0) * 0.6);

  // Sand underfoot: ripples, wind-scoured hollows, and a strandline of shells, pebbles and weed.
  float sandy = (1.0 - rockMask) * (1.0 - laid) * (1.0 - smoothstep(0.0, 0.3, cover));
  if (sandy > 0.0 && depth < 12.0) {
    float warp = vnoise(xz / 3.0) * 1.1 + n1 * 2.5;
    float patches = smoothstep(0.25, 0.65, vnoise(xz / 14.0 + 3.0));
    // Two ripple trains a little apart in heading, so crests fork and rejoin as they do on a real bar.
    float train = smoothstep(0.3, 0.7, vnoise(xz / 9.0 + 5.0));
    float tidal = mix(ripple(xz, WIND, 0.8, warp), ripple(xz, VEERED, 0.62, warp * 1.3), train) * under * (1.0 - smoothstep(5.0, 12.0, depth)) * (1.0 - seagrass);
    // Each crest runs a few metres along and dies out, rather than ruling the bed from end to end.
    tidal *= smoothstep(0.25, 0.7, vnoise(vec2(dot(xz, WIND) / 1.3, dot(xz, vec2(-WIND.y, WIND.x)) / 3.4)));
    // Dry sand: fine wind ripples in patches, their crests breaking and forking, smooth slip faces between them.
    float blownOn = smoothstep(lap + 0.35, lap + 0.9, h) * smoothstep(0.42, 0.68, vnoise(xz / 5.5 + 9.0)) * (0.55 + 0.45 * paint.z);
    float blown = ripple(xz, VEERED, 0.17, warp * 2.2) * blownOn * smoothstep(0.25, 0.6, vnoise(xz * 1.3 + 2.0));
    // A tilt of the normal: minus the slope of the little surface each of these adds.
    vec2 tilt = WIND * -(tidal * 0.05 * patches) - VEERED * blown * 0.02;
    // Grit lags in the lee of each crest, so the ripples still read when the sun is behind the eye.
    ground *= 1.0 + 0.025 * blown;
    // Soft swells a few metres across, slip faces and hollows between: never a plaster dome, never a ploughed field.
    float e = 1.2;
    float hum = vnoise(xz / 4.5);
    tilt -= vec2(vnoise((xz + vec2(e, 0.0)) / 4.5) - hum, vnoise((xz + vec2(0.0, e)) / 4.5) - hum) / e * 0.22 * above;
    ground *= 1.0 + (hum - 0.5) * 0.08 * above;
    // The wrack: a thin broken line of dried weed at the top of the tide, faded out before it could alias into a scratch.
    float wrackAt = lap + 0.85 + 0.25 * n1;
    float wrack = (1.0 - smoothstep(0.01, 0.045, abs(h - wrackAt + 0.04 * vnoise(xz * 2.0)))) * smoothstep(0.5, 0.72, vnoise(xz / 1.8 + 4.0) * 0.45 + vnoise(xz * 3.1) * 0.3 + vnoise(xz * 9.0) * 0.25) * (1.0 - smoothstep(0.03, 0.1, span.y));
    ground = mix(ground, mix(vec3(0.2, 0.19, 0.17), vec3(0.24, 0.19, 0.12), wake) * (0.75 + 0.5 * n2), wrack * 0.6 * (1.0 - under));
    // Birds have walked the damp sand below it.
    ground *= 1.0 - 0.35 * prints(xz) * smoothstep(lap + 0.05, lap + 0.3, h) * (1.0 - smoothstep(lap + 0.9, lap + 1.3, h));
    float kind = 0.0;
    vec2 grad = vec2(0.0);
    float hollow = litter(xz, 1.4, 0.16 * above, kind, grad);
    tilt += grad * 0.04;
    ground *= 1.0 - 0.12 * hollow;
    float strand = smoothstep(lap + 0.1, lap + 0.45, h) * (1.0 - smoothstep(lap + 0.9, lap + 1.6, h + 0.3 * n1));
    float bits = litter(xz + 17.0, 0.32, 0.05 + 0.4 * strand * smoothstep(0.35, 0.65, n2), kind, grad);
    vec3 shell = mix(vec3(0.9, 0.86, 0.78), vec3(0.9, 0.72, 0.64), step(0.8, kind));
    vec3 pebble = mix(vec3(0.3, 0.29, 0.28), vec3(0.52, 0.49, 0.45), hash12(vec2(kind * 97.0, 1.0)));
    vec3 weed = mix(vec3(0.13, 0.11, 0.07), vec3(0.2, 0.17, 0.08), wake);
    vec3 bit = kind < 0.45 ? shell : kind < 0.8 ? pebble : weed;
    ground = mix(ground, bit, bits * sandy * (1.0 - under));
    tilt -= grad * 0.05 * (1.0 - under);
    roughness = mix(roughness, kind < 0.45 ? 0.45 : 0.8, bits * sandy);
    dome += tilt * sandy;
  }
  vec3 bump = vec3(dome.x, 0.0, dome.y);
  g.bump += bump - n * dot(bump, n);

  g.albedo = ground;
  g.roughness = roughness;
  g.sand = sandy * (1.0 - under) * (1.0 - wet);
  return g;
}
`;
