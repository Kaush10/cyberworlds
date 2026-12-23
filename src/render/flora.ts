import { Color, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Vector3, type Material, type Object3D } from 'three';
import type { Paint } from '../realms/terrain';
import type { Planting, RealmDefinition, Scatter } from '../realms/types';
import { clamp, hash2, random } from '../sim/math';
import type { Model } from './assets';
import { AIR_GLSL, airUniforms } from './atmosphere';
import { Batch, type Entry } from './batch';
import type { Piece, RenderContext } from './contract';
import { LAND_GLSL } from './land-glsl';

const VEGETATION = /^(tree|shrub|marram)/;
const TRUNK_SLOTS = new Set(['alabaster_dark', 'basalt', 'bronze', 'brass']);
/** An islet of this radius gets `perIslet` of each piece. Others get more or fewer by size. */
const TYPICAL_RADIUS = 80;
/** Height of the tide line, where the strand gathers. */
const STRAND = 0.9;

/** How a part is shaded: leaves of a crown, blades of grass, bark, or anything else, stone and wood. */
type Kind = 'canopy' | 'grass' | 'bark' | 'solid';

interface Placed {
  x: number;
  y: number;
  z: number;
  matrix: Matrix4;
}

/**
 * Trees, shrubs, stones and ruins from the realm's flora model, the strand of driftwood, shells and marram round
 * every shore, and the pieces the realm sets by hand: one batched draw per material, culled plant by plant.
 */
export function createFlora(ctx: RenderContext, model: Model): Piece {
  const { realm } = ctx;
  const materials = new Map<string, Material>();
  const entries = new Map<Material, Entry[]>();
  const avoid = [...realm.structures.map((s) => s.at), ...realm.relays.flatMap((r) => [r.at, ...r.conduits])];
  const plantings = new Map<string, Placed[]>();
  const add = (node: string, placed: Placed[]) => plantings.set(node, [...(plantings.get(node) ?? []), ...placed]);

  realm.flora.scatter.forEach((scatter, kind) => add(scatter.node, scatterOn(realm, scatter, kind, avoid, ctx.profile.density)));
  for (const [node, placed] of strandOn(realm, ctx.profile.density)) add(node, placed);
  for (const planting of realm.flora.placed ?? []) add(planting.node, [setBy(realm, planting)]);

  for (const [name, placed] of plantings) {
    const node = model.scene.getObjectByName(name);
    if (!node || placed.length === 0) continue;
    node.updateWorldMatrix(true, true);
    const toNode = node.matrixWorld.clone().invert();
    const parts: Mesh[] = [];
    node.traverse((o: Object3D) => {
      if (o instanceof Mesh) parts.push(o);
    });
    for (const part of parts) {
      const local = toNode.clone().multiply(part.matrixWorld);
      const slot = (part.material as Material).name.split('.')[0] ?? '';
      const kind: Kind = name === 'marram' ? 'grass' : VEGETATION.test(name) ? (TRUNK_SLOTS.has(slot) ? 'bark' : 'canopy') : 'solid';
      const shaded = part.geometry.hasAttribute('color');
      const key = `${kind}:${slot}:${shaded}`;
      let material = materials.get(key);
      if (!material) {
        material = floraMaterial(ctx, part.material as MeshStandardMaterial, kind, shaded);
        materials.set(key, material);
        entries.set(material, []);
      }
      const list = entries.get(material)!;
      for (const p of placed) list.push({ geometry: part.geometry, matrix: new Matrix4().multiplyMatrices(p.matrix, local) });
    }
  }

  const batches = [...entries].map(([material, list]) => {
    const batch = new Batch(ctx, material, list);
    batch.castShadow = true;
    batch.receiveShadow = true;
    batch.userData.piece = 'land:flora';
    ctx.scene.add(batch);
    return batch;
  });

  return {
    update() {},
    dispose() {
      for (const batch of batches) {
        batch.removeFromParent();
        batch.dispose();
      }
      for (const material of materials.values()) material.dispose();
    },
  };
}

/** Slope of the ground at a point, by central differences. */
function slopeAt(ground: RealmDefinition['ground'], x: number, z: number): { h: number; sx: number; sz: number } {
  return { h: ground(x, z), sx: (ground(x + 0.6, z) - ground(x - 0.6, z)) / 1.2, sz: (ground(x, z + 0.6) - ground(x, z - 0.6)) / 1.2 };
}

/**
 * Seeded placement in groves: a few centres per islet where the ground suits the piece, then pieces
 * gathered around them, sunk into the slope and leaning as the ground and the wind say.
 */
function scatterOn(realm: RealmDefinition, scatter: Scatter, kind: number, avoid: readonly { x: number; z: number; scale: number }[], density: number): Placed[] {
  const placed: Placed[] = [];
  const { ground } = realm;
  const tree = scatter.node.startsWith('tree');
  const rooted = VEGETATION.test(scatter.node);
  const thinning = scatter.node.startsWith('ruin') ? 1 : density;
  const slopeLimit = tree ? 0.36 : rooted ? 0.55 : 1.2;
  const suits = (x: number, z: number) => {
    const at = slopeAt(ground, x, z);
    if (at.h < scatter.low || at.h > scatter.high) return null;
    if (Math.hypot(at.sx, at.sz) > slopeLimit) return null;
    if (avoid.some((a) => Math.hypot(a.x - x, a.z - z) < 26 * a.scale + 6)) return null;
    return at;
  };

  realm.islets.forEach((islet, index) => {
    const rand = random(Math.floor(hash2(index * 131 + 7, kind * 977 + 3) * 2 ** 31));
    const size = clamp(islet.radius / TYPICAL_RADIUS, 0.3, 2.2);
    const want = Math.round(scatter.perIslet * size * thinning);
    if (want === 0) return;
    const centres: { x: number; z: number }[] = [];
    const groves = Math.max(1, Math.round(size * (tree ? 1.6 : 2.4)));
    for (let tries = 0; tries < 60 && centres.length < groves; tries++) {
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand()) * islet.radius * 1.15;
      const x = islet.x + Math.cos(a) * d;
      const z = islet.z + Math.sin(a) * d;
      if (suits(x, z)) centres.push({ x, z });
    }
    if (centres.length === 0) return;
    const spread = (tree ? 9 : rooted ? 7 : 5) + islet.radius * 0.05;
    for (let tries = 0, made = 0; tries < want * 10 && made < want; tries++) {
      const c = centres[Math.floor(rand() * centres.length)]!;
      // Box-Muller: groves thin out from their centre.
      const r = Math.sqrt(-2 * Math.log(1 - rand())) * spread;
      const a = rand() * Math.PI * 2;
      const x = c.x + Math.cos(a) * r;
      const z = c.z + Math.sin(a) * r;
      const ground = suits(x, z);
      if (!ground) continue;
      const scale = scatter.scale[0] + (scatter.scale[1] - scatter.scale[0]) * rand() ** 1.5;
      if (placed.some((p) => Math.hypot(p.x - x, p.z - z) < scale * (tree ? 4.5 : 2.2))) continue;
      placed.push(pose(x, z, ground, scale, scatter.node, rand));
      made++;
    }
  });
  return placed;
}

/**
 * The strand: walking round every islet and every relay that stands on sand, driftwood lies along the tide line
 * with drifts of pebbles and shells, and marram grows in clumps on the sand above it.
 */
function strandOn(realm: RealmDefinition, density: number): Map<string, Placed[]> {
  const { ground, paint } = realm;
  const out = new Map<string, Placed[]>([
    ['driftwood', []],
    ['strand', []],
    ['marram', []],
  ]);
  const hint: Paint = { stone: 0, rock: 0, dune: 0 };
  const bare = (x: number, z: number) => {
    paint(x, z, hint);
    return hint.stone < 0.2 && hint.rock < 0.3;
  };
  const shores = [
    ...realm.islets.map((i) => ({ x: i.x, z: i.z, radius: i.radius, keep: 0 })),
    ...realm.relays.filter((r) => ground(r.at.x, r.at.z) > 0.5).map((r) => ({ x: r.at.x, z: r.at.z, radius: 30, keep: 15 })),
  ];
  shores.forEach((shore, index) => {
    const rand = random(Math.floor(hash2(index * 71 + 5, 913) * 2 ** 31));
    const steps = Math.round(clamp(shore.radius * 1.3, 24, 160));
    for (let s = 0; s < steps; s++) {
      const a = ((s + rand()) / steps) * Math.PI * 2;
      const ux = Math.cos(a);
      const uz = Math.sin(a);
      const r = tideLine(ground, shore.x, shore.z, ux, uz, shore.keep, shore.radius * 1.9 + 40);
      if (r === null) continue;
      const along = Math.atan2(ux, -uz);
      const roll = rand();
      const tx = shore.x + ux * (r + 0.6 - rand() * 1.4);
      const tz = shore.z + uz * (r + 0.6 - rand() * 1.4);
      if (bare(tx, tz)) {
        if (roll < 0.07) out.get('driftwood')!.push(lying(ground, tx, tz, along + (rand() - 0.5) * 0.9, 0.6 + rand() * 0.7));
        else if (roll < 0.07 + 0.3 * density) out.get('strand')!.push(lying(ground, tx, tz, rand() * 6.28, 0.7 + rand() * 0.8));
      }
      // Marram binds the sand a few metres above the tide line, in clumps.
      if (rand() < 0.35 * density) {
        const back = r - 3 - rand() * 9;
        const cx = shore.x + ux * back;
        const cz = shore.z + uz * back;
        const tufts = 2 + Math.floor(rand() * 5);
        for (let t = 0; t < tufts; t++) {
          const x = cx + (rand() - 0.5) * 2.4;
          const z = cz + (rand() - 0.5) * 2.4;
          const at = slopeAt(ground, x, z);
          if (at.h < 1.1 || at.h > 4.5 || Math.hypot(at.sx, at.sz) > 0.45 || Math.hypot(x - shore.x, z - shore.z) < shore.keep || !bare(x, z)) continue;
          out.get('marram')!.push(pose(x, z, at, 0.7 + rand() * 0.8, 'marram', rand));
        }
      }
    }
  });
  return out;
}

/** Distance out from (x, z) along (ux, uz) where the ground first falls through the tide line, or null if it never does. */
function tideLine(ground: RealmDefinition['ground'], x: number, z: number, ux: number, uz: number, from: number, to: number): number | null {
  let inside = from;
  if (ground(x + ux * inside, z + uz * inside) < STRAND) return null;
  for (let r = from + 4; r <= to; r += 4) {
    if (ground(x + ux * r, z + uz * r) >= STRAND) {
      inside = r;
      continue;
    }
    let outside = r;
    for (let k = 0; k < 6; k++) {
      const mid = (inside + outside) / 2;
      if (ground(x + ux * mid, z + uz * mid) >= STRAND) inside = mid;
      else outside = mid;
    }
    return inside;
  }
  return null;
}

/** Something washed up: lying flat in the slope, a little sunk, turned to `yaw`. */
function lying(ground: RealmDefinition['ground'], x: number, z: number, yaw: number, scale: number): Placed {
  const at = slopeAt(ground, x, z);
  const tilt = new Quaternion().setFromUnitVectors(UP, new Vector3(-at.sx, 1, -at.sz).normalize());
  const spin = new Quaternion().setFromAxisAngle(UP, yaw);
  const matrix = new Matrix4().compose(new Vector3(x, at.h - 0.06 * scale, z), tilt.multiply(spin), new Vector3(scale, scale, scale));
  return { x, y: at.h, z, matrix };
}

/** A piece the realm sets by hand: upright, but for a slight lean of its own. */
function setBy(realm: RealmDefinition, p: Planting): Placed {
  const h = realm.ground(p.x, p.z);
  const lean = new Vector3((hash2(p.x * 13, p.z) - 0.5) * 0.08, 1, (hash2(p.z * 7, p.x) - 0.5) * 0.08).normalize();
  const tilt = new Quaternion().setFromUnitVectors(UP, lean);
  const spin = new Quaternion().setFromAxisAngle(UP, p.yaw);
  const matrix = new Matrix4().compose(new Vector3(p.x, h - (p.sink ?? 0), p.z), tilt.multiply(spin), new Vector3(p.scale, p.scale, p.scale));
  return { x: p.x, y: h, z: p.z, matrix };
}

const UP = new Vector3(0, 1, 0);
const WIND = new Vector3(0.8, 0, 0.6);

function pose(x: number, z: number, ground: { h: number; sx: number; sz: number }, scale: number, node: string, rand: () => number): Placed {
  const normal = new Vector3(-ground.sx, 1, -ground.sz).normalize();
  const rooted = VEGETATION.test(node);
  // Plants stand nearly upright and lean a little downwind. Stones settle into the slope and tip at random.
  const lean = rooted
    ? UP.clone().lerp(normal, 0.15).addScaledVector(WIND, 0.05 + rand() * 0.06).normalize()
    : normal.clone().lerp(new Vector3(rand() - 0.5, 1.4, rand() - 0.5).normalize(), node.startsWith('ruin') ? 0.8 : 0.4).normalize();
  const tilt = new Quaternion().setFromUnitVectors(UP, lean);
  const spin = new Quaternion().setFromAxisAngle(UP, rand() * Math.PI * 2);
  const sink = rooted ? 0.25 * scale : (0.8 + rand() * 1.6) * scale;
  const matrix = new Matrix4().compose(new Vector3(x, ground.h - sink, z), tilt.multiply(spin), new Vector3(scale, scale * (0.85 + rand() * 0.3), scale));
  return { x, y: ground.h, z, matrix };
}

/** Vertex work: asleep, a plant draws itself in, boughs folded toward the trunk and the crown lower; awake it opens and sways. */
const FLORA_VERTEX = (kind: Kind) => /* glsl */ `
  vec4 world = batchingMatrix * vec4(transformed, 1.0);
  vec3 origin = batchingMatrix[3].xyz;
  vLift = world.y - origin.y;
  ${
    kind === 'solid'
      ? ''
      : /* glsl */ `
  float sleep = 1.0 - smoothstep(0.0, 1.0, uAwaken);
  float phase = hash12(origin.xz) * 6.2831;
  ${
    kind === 'grass'
      ? `float lean = max(vLift, 0.0) * (0.25 + 0.3 * sleep + 0.35 * gust(origin.xz) + 0.08 * sin(uTime * 2.6 + phase));
  world.xz += vec2(WIND.x, WIND.y) * lean;
  world.y -= lean * lean * 0.35;`
      : `float fold = sleep * smoothstep(1.5, 9.0, vLift);
  world.xz = mix(world.xz, origin.xz, fold * 0.17);
  world.y -= fold * vLift * 0.08;
  float bend = pow(max(vLift, 0.0) / 10.0, 2.0) * (0.14 * sin(uTime * 1.1 + phase) + 0.07 * sin(uTime * 2.3 + phase * 1.7) + 0.32 * gust(origin.xz)) * (0.4 + 0.6 * (1.0 - sleep));
  world.xz += vec2(WIND.x, WIND.y) * bend;`
  }`
  }
  vWorld = world.xyz;
  vec4 mvPosition = viewMatrix * world;
  gl_Position = projectionMatrix * mvPosition;`;

/**
 * Colour per kind. Shaded models carry baked occlusion in red, convexity in green and a tone per clump in blue.
 * Asleep, leaves and blades are silvered and pale; awake they take their colour.
 */
const FLORA_COLOUR: Record<Kind, string> = {
  canopy: /* glsl */ `
  float wake = smoothstep(0.0, 1.0, uAwaken);
  vec3 asleep = mix(vec3(0.38, 0.42, 0.4), vec3(0.5, 0.52, 0.47), tone);
  vec3 lively = mix(vec3(0.1, 0.2, 0.08), vec3(0.24, 0.29, 0.1), tone);
  vec3 leaf = mix(asleep, lively, wake);
  // Leaf clusters break each clump into lit tufts and dark gaps.
  float cluster = vnoise(vWorld.xz * 2.3 + vWorld.y * 1.9) * 0.6 + vnoise(vWorld.xz * 6.1 - vWorld.y * 4.3) * 0.4;
  leaf *= 0.7 + 0.55 * cluster;
  leaf = mix(leaf, leaf * vec3(1.25, 1.2, 0.95), smoothstep(0.5, 0.8, edge) * 0.6);
  // The heart of a crown is quiet: occluded, cooler and dark.
  diffuseColor.rgb = leaf * mix(0.22, 1.0, pow(ao, 1.4));
  leafy = cluster;`,
  grass: /* glsl */ `
  float wake = smoothstep(0.0, 1.0, uAwaken);
  vec3 blade = mix(mix(vec3(0.5, 0.5, 0.44), vec3(0.62, 0.6, 0.5), tone), mix(vec3(0.36, 0.42, 0.16), vec3(0.62, 0.56, 0.26), tone), wake);
  diffuseColor.rgb = blade * mix(0.45, 1.0, ao) * (0.7 + 0.45 * smoothstep(0.0, 0.9, vLift));
  leafy = 1.0;`,
  bark: /* glsl */ `
  float wake = smoothstep(0.0, 1.0, uAwaken);
  // Dark bark in long fissures, silvered with lichen while the realm sleeps.
  float fissure = vnoise(vec2((vWorld.x + vWorld.z) * 5.0, vWorld.y * 0.7)) * 0.6 + vnoise(vec2((vWorld.x - vWorld.z) * 11.0, vWorld.y * 1.6)) * 0.4;
  vec3 bark = mix(vec3(0.24, 0.24, 0.23), vec3(0.15, 0.115, 0.085), wake) * (0.55 + 0.7 * fissure);
  bark = mix(bark, vec3(0.42, 0.44, 0.4), smoothstep(0.62, 0.8, vnoise(vWorld.xz * 3.0 + vWorld.y)) * (1.0 - wake) * 0.6);
  diffuseColor.rgb = bark * mix(0.35, 1.0, ao);`,
  solid: /* glsl */ `
  diffuseColor.rgb *= mix(0.3, 1.0, ao);
  float wet = smoothstep(0.6, -0.2, vWorld.y + 0.2 * vnoise(vWorld.xz * 1.3));
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.4, 0.5, 0.38), wet);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.6, 0.52), smoothstep(0.12, 0.0, abs(vWorld.y - 0.75)) * 0.35);`,
};

/**
 * Leaves and blades let light through: a glow when the sun is behind them and a soft lit rim. Crowns also fray at
 * their silhouette into leafy coverage, so they never read as solid lumps.
 */
const FLORA_LIGHT = /* glsl */ `
  vec3 toEye = normalize(cameraPosition - vWorld);
  float facing = clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);
  float behind = pow(max(dot(-toEye, uSunDir), 0.0), 3.0);
  float awake = smoothstep(0.0, 1.0, uAwaken);
  totalEmissiveRadiance += diffuseColor.rgb * uSunColor * behind * (0.2 + 0.45 * awake) * (0.4 + 0.6 * (1.0 - facing));
  float rim = pow(1.0 - facing, 3.0);
  totalEmissiveRadiance += diffuseColor.rgb * (uSunColor * 0.12 + 0.08) * rim * ao;`;

function floraMaterial(ctx: RenderContext, source: MeshStandardMaterial, kind: Kind, shaded: boolean): MeshStandardMaterial {
  const living = kind === 'canopy' || kind === 'grass';
  const material = new MeshStandardMaterial({
    color: source.color ?? new Color(0.5, 0.5, 0.5),
    roughness: living ? 0.85 : kind === 'bark' ? 0.9 : Math.max(source.roughness ?? 0.7, 0.55),
    metalness: 0,
    vertexColors: shaded,
    alphaToCoverage: kind === 'canopy',
  });
  // Every kind shares this function's source, which is what three.js keys compiled programs on by default.
  material.customProgramCacheKey = () => `flora:${kind}`;
  // Multisampling reads varyings just past a triangle's edge, where baked colour can dip below zero; it is clamped before
  // any pow() sees it, or those pixels turn to NaN and bloom into sparks.
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, airUniforms(ctx.shared), { uTime: ctx.shared.uTime, uAwaken: ctx.shared.uAwaken });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWorld;\nvarying float vLift;\n${LAND_GLSL}`)
      .replace('#include <project_vertex>', FLORA_VERTEX(kind));
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWorld;\nvarying float vLift;\n${AIR_GLSL}\n${LAND_GLSL}`)
      .replace(
        '#include <color_fragment>',
        `${shaded ? 'vec3 baked = clamp(vColor.rgb, 0.0, 1.0);\nfloat ao = baked.r;\nfloat edge = baked.g;\nfloat tone = baked.b;' : 'float ao = 1.0;\nfloat edge = 0.5;\nfloat tone = 0.5;'}\nfloat leafy = 0.0;\n${FLORA_COLOUR[kind]}`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        living
          ? `${FLORA_LIGHT}${kind === 'canopy' ? '\ndiffuseColor.a = smoothstep(0.05, 0.3, facing + (leafy - 0.5) * 0.45);' : ''}`
          : '',
      )
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb = throughAir(gl_FragColor.rgb, cameraPosition, vWorld);');
  };
  return material;
}
