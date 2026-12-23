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
import type { Surfaces } from './surfaces';

const IDENTITY = new Matrix4();

/** Ground that stays this far under the still waterline throws no shadow anyone could see... */
const SHADOWLESS_DEPTH = 3;
/** ...and ground this deep never shows in the water's mirror, troughs included. */
const UNREFLECTED_DEPTH = 1.5;

/** Starts triangulating a realm's landscape in a worker, so loading stays responsive while it runs. Answers with its tiles. */
export async function buildLand(realmId: string): Promise<Entry[]> {
  const worker = new LandWorker();
  const tiles = await new Promise<LandTiles>((resolve, reject) => {
    worker.onmessage = ({ data }: MessageEvent<LandTiles>) => resolve(data);
    worker.onerror = (event) => reject(new Error(`The landscape could not be built: ${event.message}`));
    worker.postMessage(realmId);
  }).finally(() => worker.terminate());
  return tileEntries(tiles);
}

/** The seabed, islets and mainland, and what grows on them. */
export function createLand(ctx: RenderContext, _surfaces: Surfaces, flora: Model, tiles: readonly Entry[]): Piece {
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
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= 1.0 + cw.caustic;')
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb = throughAir(gl_FragColor.rgb, cameraPosition, vWorld);');
  };
  return material;
}

/** The painter: sand, wet sand, seagrass, coral rock, meadow, heather, basalt strata, dressed stone, far ridges. */
const GROUND_GLSL = /* glsl */ `
struct Ground {
  vec3 albedo;
  float roughness;
  vec3 bump;
  float caustic;
};

/** Slope of an asymmetric ripple across its crests, faded out before it can alias. */
float ripple(vec2 xz, vec2 dir, float wavelength, float warp) {
  float phase = dot(xz, dir) / wavelength + warp;
  float fade = 1.0 - smoothstep(0.2, 0.5, fwidth(phase));
  float f = fract(phase);
  return (f < 0.7 ? 1.0 / 0.7 : -1.0 / 0.3) * smoothstep(0.0, 0.08, f) * smoothstep(1.0, 0.92, f) * fade;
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

/** Sunlight focused by the swell into a bright moving net. Averages out to a soft glow where it would alias. */
float caustics(vec2 xz) {
  vec2 p = xz / 1.15;
  float blur = smoothstep(0.08, 0.3, fwidth(p.x));
  if (blur >= 1.0) return 0.12;
  float a = cellEdge(p + vec2(uTime * 0.11, 0.0), uTime * 0.9);
  float b = cellEdge(p * 1.31 + vec2(5.2, uTime * -0.09), uTime * 0.7 + 2.0);
  float net = smoothstep(0.12, 0.0, a) * 0.6 + smoothstep(0.1, 0.0, b) * 0.4;
  return mix(net, 0.12, blur);
}

Ground paintGround(vec3 p, vec3 n, vec3 paint) {
  Ground g = Ground(vec3(0.0), 1.0, vec3(0.0), 0.0);
  float wake = smoothstep(0.0, 1.0, uAwaken);
  vec2 xz = p.xz;
  float h = p.y;
  float up = n.y;
  float n1 = vnoise(xz / 9.0);
  float broad = vnoise(xz / 60.0);
  float far = smoothstep(1350.0, 1600.0, length(xz));
  float steep = 1.0 - smoothstep(0.5, 0.78, up);
  float strataPhase = h * 0.9 + n1 * 1.2 + broad * 4.0;
  float strata = mix(sin(strataPhase * 2.4), 0.0, smoothstep(0.3, 1.0, fwidth(strataPhase)));
  vec3 dry = mix(vec3(0.70, 0.66, 0.57), vec3(0.80, 0.66, 0.46), wake) * (0.88 + 0.2 * n1);
  dry *= mix(vec3(1.0), vec3(1.04, 0.98, 0.9), broad);

  // The far mainland is painted broadly: dark wooded slopes, grey cliffs, pale coves.
  vec3 distant = vec3(0.0);
  if (far > 0.0) {
    vec3 wood = mix(vec3(0.07, 0.09, 0.07), vec3(0.08, 0.12, 0.06), wake) * (0.75 + 0.5 * broad);
    wood = mix(wood, vec3(0.2, 0.2, 0.15), smoothstep(0.6, 0.9, vnoise(xz / 140.0)) * 0.7);
    vec3 cliff = mix(vec3(0.16, 0.15, 0.14), vec3(0.3, 0.27, 0.23), smoothstep(-0.3, 0.8, strata)) * (0.8 + 0.3 * n1);
    distant = mix(wood, cliff, max(steep, paint.y * 0.7));
    distant = mix(distant, dry, smoothstep(4.0, 0.5, h) * (1.0 - steep));
  }
  g.albedo = distant;
  g.roughness = 0.9;
  if (far > 0.999) return g;
  float n2 = vnoise(xz / 2.3);

  // Sand: pale gold and dry above the lap line, darker and glossy where the water reaches.
  float lap = 0.3 + 0.2 * sin(uTime * 0.55 + dot(xz, WIND) * 0.035) + 0.18 * n1;
  float wet = 1.0 - smoothstep(lap - 0.05, lap + 0.55, h);
  vec3 ground = mix(dry, dry * vec3(0.52, 0.54, 0.56), wet);
  float roughness = mix(0.92, 0.3, wet);
  if (h > 0.6 && h < 1.6) {
    float wrack = smoothstep(0.1, 0.0, abs(h - 1.0 - 0.25 * n1)) * smoothstep(0.45, 0.7, vnoise(xz / 3.1));
    ground = mix(ground, vec3(0.2, 0.16, 0.11), wrack * 0.65);
  }

  // Seabed: bright sand, seagrass meadows at middle depths, coral-tinted rock on the reefs, caustics.
  float depth = max(-h, 0.0);
  float under = smoothstep(-0.1, -0.7, h);
  float seagrass = 0.0;
  if (under > 0.0) {
    vec3 bed = mix(vec3(0.64, 0.61, 0.50), vec3(0.74, 0.66, 0.50), wake) * (0.86 + 0.2 * n1 + 0.08 * n2);
    seagrass = smoothstep(0.55, 0.64, fbm3(xz / 26.0 + 9.0)) * smoothstep(1.5, 3.5, depth) * (1.0 - smoothstep(13.0, 20.0, depth)) * (1.0 - paint.y);
    float streak = 0.7 + 0.3 * sin(dot(xz, vec2(-WIND.y, WIND.x)) * 4.0 + n2 * 7.0);
    bed = mix(bed, mix(vec3(0.07, 0.11, 0.06), vec3(0.08, 0.16, 0.06), wake) * streak, seagrass);
    if (paint.y > 0.0) {
      vec3 coral = mix(vec3(0.34, 0.24, 0.2), vec3(0.56, 0.31, 0.25), n2 * wake + 0.3 * n1);
      coral = mix(coral, vec3(0.28, 0.31, 0.25), smoothstep(0.45, 0.8, vnoise(xz / 1.7)));
      bed = mix(bed, coral, paint.y * smoothstep(-0.3, -1.5, h));
    }
    ground = mix(ground, bed, under);
    roughness = mix(roughness, 0.85, under);
    if (depth > 0.15 && far < 1.0) g.caustic = caustics(xz) * 2.2 * smoothstep(0.15, 1.2, depth) * exp(-depth / 7.0) * (1.0 - far);
  }

  // Meadow: grass and bracken on the heights. Deep in a meadow the ground is the shaded floor between blades.
  float cover = 0.0;
  if (h > 1.1 && up > 0.79) {
    cover = meadow(p, meadowBase(up, paint));
    if (cover > 0.0) {
      vec3 grass = meadowColor(p, wake) * mix(1.0, 0.72, smoothstep(0.4, 1.0, cover));
      vec3 soil = mix(dry, vec3(0.36, 0.3, 0.21), 0.6);
      ground = mix(ground, mix(soil, grass, smoothstep(0.05, 0.6, cover)), smoothstep(0.0, 0.2, cover));
      roughness = mix(roughness, 0.95, smoothstep(0.0, 0.2, cover));
    }
  }

  // Rock: basalt in strata, worn pale on top, darker and greener where the sea wets it.
  float rockMask = clamp(max(paint.y, steep * (1.0 - paint.x)) * smoothstep(-0.8, 0.2, h), 0.0, 1.0);
  if (rockMask > 0.0) {
    vec3 rock = mix(vec3(0.045, 0.046, 0.05), vec3(0.1, 0.092, 0.085), smoothstep(-0.2, 0.9, strata) * 0.7 + 0.3 * n1);
    rock *= 0.8 + 0.4 * n2;
    if (steep > 0.3) {
      // Columnar jointing: the basalt cooled into tall prisms, and their edges catch less light.
      float column = smoothstep(0.0, 0.12, cellEdge(xz / 1.3, 0.0));
      rock *= mix(0.55, 1.0, mix(1.0, column, steep * (1.0 - smoothstep(0.2, 0.6, fwidth(xz.x / 1.3)))));
    }
    rock = mix(rock, mix(vec3(0.22, 0.23, 0.19), vec3(0.3, 0.29, 0.22), n2), smoothstep(0.72, 0.95, up) * 0.65);
    rock = mix(rock, rock * vec3(0.55, 0.66, 0.56), smoothstep(1.4, 0.2, h));
    ground = mix(ground, rock, rockMask);
    roughness = mix(roughness, 0.72, rockMask);
  }

  // Dressed stone: pale blocks in courses, half buried in drifted sand, algae below the lap line.
  if (paint.x > 0.0) {
    vec2 course = xz / vec2(1.6, 0.8);
    course.x += floor(course.y) * 0.5;
    vec2 joint = abs(fract(course) - 0.5);
    float seam = smoothstep(0.46, 0.5, max(joint.x, joint.y)) * (1.0 - smoothstep(0.1, 0.4, fwidth(course.x)));
    vec3 stone = vec3(0.6, 0.56, 0.48) * (0.82 + 0.26 * hash12(floor(course))) * (1.0 - 0.45 * seam);
    stone *= mix(1.0, 0.7, steep);
    stone = mix(stone, vec3(0.14, 0.17, 0.1), smoothstep(0.5, -0.3, h) * 0.8);
    float buried = smoothstep(0.5, 0.75, vnoise(xz / 5.0) * 0.7 + n2 * 0.3) * (1.0 - steep) * smoothstep(0.0, 0.6, h);
    ground = mix(ground, stone, paint.x * (1.0 - buried));
    roughness = mix(roughness, 0.6, paint.x);
  }

  ground = mix(ground, distant, far);
  ground *= mix(vec3(1.0), vec3(1.08, 1.0, 0.9), max(dot(n, uSunDir), 0.0) * 0.6);

  // Ripples: tidal ones under the water, finer wind ones on dry sand, none on grass, rock or stone.
  float sandy = (1.0 - rockMask) * (1.0 - paint.x) * (1.0 - smoothstep(0.0, 0.3, cover)) * (1.0 - far);
  if (sandy > 0.0 && depth < 12.0) {
    float warp = vnoise(xz / 3.0) * 1.8 + n1 * 2.5;
    float patches = smoothstep(0.25, 0.65, vnoise(xz / 14.0 + 3.0));
    // Two ripple trains a little apart in heading, so crests fork and rejoin as they do on a real bar.
    vec2 turned = normalize(WIND + vec2(-WIND.y, WIND.x) * (vnoise(xz / 23.0) - 0.5) * 0.9);
    float train = smoothstep(0.3, 0.7, vnoise(xz / 9.0 + 5.0));
    float tidal = mix(ripple(xz, WIND, 0.8, warp), ripple(xz, turned, 0.62, warp * 1.3), train) * under * (1.0 - smoothstep(5.0, 12.0, depth)) * (1.0 - seagrass);
    float blown = ripple(xz, WIND, 0.34, warp) * smoothstep(lap + 0.3, lap + 0.8, h) * (0.35 + 0.65 * paint.z);
    vec3 bump = vec3(WIND.x, 0.0, WIND.y) * -(tidal * 0.05 + blown * 0.02) * sandy * patches;
    g.bump = bump - n * dot(bump, n);
  }

  g.albedo = ground;
  g.roughness = roughness;
  return g;
}
`;
