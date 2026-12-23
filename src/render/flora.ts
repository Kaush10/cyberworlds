import { BufferAttribute, BufferGeometry, Color, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Vector3, type Material, type Object3D } from 'three';
import type { Paint } from '../realms/terrain';
import type { Planting, RealmDefinition, Scatter } from '../realms/types';
import { clamp, hash2, random } from '../sim/math';
import { named, type Model } from './assets';
import { AIR_GLSL, airUniforms } from './atmosphere';
import { Batch, type Entry } from './batch';
import { keepLevels, levelsOf } from './levels';
import type { Piece, RenderContext } from './contract';
import { LAND_GLSL } from './land-glsl';

const VEGETATION = /^(tree|shrub|marram|thrift)/;
const GRASSES = /^(marram|thrift)/;
const TRUNK_SLOTS = new Set(['alabaster_dark', 'basalt', 'bronze', 'brass']);
/** An islet of this radius gets `perIslet` of each piece. Others get more or fewer by size. */
const TYPICAL_RADIUS = 80;
/** Height of the tide line, where the strand gathers. */
const STRAND = 0.9;
/** Thrift grows in drifts on the dry sand between the strand and the grass. */
const THRIFT = 0.07;

/**
 * How a part is shaded: leaves of a crown, blades of grass, bark, the realm's basalt boulders, or anything else:
 * dressed stone, wood, metal and the finds, all in one draw, each part tinted by its own material's colour.
 */
type Kind = 'canopy' | 'grass' | 'bark' | 'stone' | 'solid';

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
  const kinds = new Map<Material, Kind>();
  const avoid = [...realm.structures.map((s) => s.at), ...realm.relays.flatMap((r) => [r.at, ...r.conduits])];
  const plantings = new Map<string, Placed[]>();
  const add = (node: string, placed: Placed[]) => plantings.set(node, [...(plantings.get(node) ?? []), ...placed]);

  realm.flora.scatter.forEach((scatter, kind) => add(scatter.node, scatterOn(realm, scatter, kind, avoid, ctx.profile.density)));
  for (const [node, placed] of strandOn(realm, ctx.profile.density)) add(node, placed);
  for (const planting of realm.flora.placed ?? []) add(planting.node, [setBy(realm, planting)]);
  for (const [node, placed] of findsOn(realm, avoid)) add(node, placed);

  for (const [name, placed] of plantings) {
    if (placed.length === 0) continue;
    const node = named(model.scene, name);
    node.updateWorldMatrix(true, true);
    const toNode = node.matrixWorld.clone().invert();
    const parts: Mesh[] = [];
    node.traverse((o: Object3D) => {
      if (o instanceof Mesh) parts.push(o);
    });
    for (const part of parts) {
      const local = toNode.clone().multiply(part.matrixWorld);
      const source = part.material as MeshStandardMaterial;
      const slot = source.name.split('.')[0] ?? '';
      const kind: Kind = GRASSES.test(name) ? 'grass' : VEGETATION.test(name) ? (TRUNK_SLOTS.has(slot) ? 'bark' : 'canopy') : name.startsWith('rock') ? 'stone' : 'solid';
      const key = kind === 'solid' || kind === 'grass' ? kind : `${kind}:${slot}`;
      let material = materials.get(key);
      if (!material) {
        material = floraMaterial(ctx, source, kind);
        materials.set(key, material);
        entries.set(material, []);
        kinds.set(material, kind);
      }
      const geometry = kind === 'solid' ? tinted(part.geometry, source) : part.geometry;
      const list = entries.get(material)!;
      for (const p of placed) list.push({ geometry, matrix: new Matrix4().multiplyMatrices(p.matrix, local) });
    }
  }

  const batches = [...entries].map(([material, list]) => {
    const batch = new Batch(ctx, material, list);
    batch.castShadow = true;
    // A crown's scalloped tiers would shadow themselves facet by facet. The occlusion baked into each tier shades it instead.
    batch.receiveShadow = kinds.get(material) !== 'canopy';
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
 * with drifts of pebbles and shells, and marram and sea-thrift grow in clumps on the sand above it.
 */
function strandOn(realm: RealmDefinition, density: number): Map<string, Placed[]> {
  const { ground, paint } = realm;
  const out = new Map<string, Placed[]>([
    ['driftwood', []],
    ['strand', []],
    ['marram', []],
    ['thrift', []],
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
    // Thrift draws from its own stream, so how much of it grows never moves the driftwood, litter and marram.
    const bloom = random(Math.floor(hash2(index * 71 + 5, 377) * 2 ** 31));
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
      if (bloom() < THRIFT * density) {
        const back = r - 2 - bloom() * 7;
        const cx = shore.x + ux * back;
        const cz = shore.z + uz * back;
        const cushions = 1 + Math.floor(bloom() * 3);
        for (let t = 0; t < cushions; t++) {
          const x = cx + (bloom() - 0.5) * 3.2;
          const z = cz + (bloom() - 0.5) * 3.2;
          const at = slopeAt(ground, x, z);
          if (at.h < 1.2 || at.h > 6 || Math.hypot(at.sx, at.sz) > 0.5 || Math.hypot(x - shore.x, z - shore.z) < shore.keep || !bare(x, z)) continue;
          out.get('thrift')!.push(pose(x, z, at, 0.8 + bloom() * 0.7, 'thrift', bloom));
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

/**
 * One find to an islet, taken from the realm's list in turn: each stands where a skiff passing close would see it,
 * at its own distance in from the tide line, on ground flat enough to hold it and clear of the monuments.
 * The bell stands at the water's edge, the gear tooth and the shrine in the sand above it, the lens a little further up.
 */
function findsOn(realm: RealmDefinition, avoid: readonly { x: number; z: number; scale: number }[]): Map<string, Placed[]> {
  const out = new Map<string, Placed[]>();
  const finds = realm.flora.finds ?? [];
  if (finds.length === 0) return out;
  const { ground } = realm;
  const inland: Record<string, readonly [number, number]> = { find_bell: [0.5, 2], find_gear: [2, 5], find_lens: [4, 9], find_shrine: [3, 6] };
  realm.islets.forEach((islet, index) => {
    const node = finds[index % finds.length]!;
    const [near, far] = inland[node] ?? [3, 8];
    const rand = random(Math.floor(hash2(index * 53 + 11, 4049) * 2 ** 31));
    for (let tries = 0; tries < 40; tries++) {
      const a = rand() * Math.PI * 2;
      const ux = Math.cos(a);
      const uz = Math.sin(a);
      const r = tideLine(ground, islet.x, islet.z, ux, uz, 0, islet.radius * 1.9 + 40);
      if (r === null) continue;
      const back = Math.min(r * 0.8, near + (far - near) * rand());
      const x = islet.x + ux * (r - back);
      const z = islet.z + uz * (r - back);
      const at = slopeAt(ground, x, z);
      if (at.h < STRAND + 0.2 || Math.hypot(at.sx, at.sz) > 0.3) continue;
      if (avoid.some((s) => Math.hypot(s.x - x, s.z - z) < 26 * s.scale + 6)) continue;
      // Faces the water: the shrine's niche, and the bell's arm reaching out over the strand.
      const yaw = node === 'find_bell' ? Math.atan2(-uz, ux) : Math.atan2(ux, uz) + (rand() - 0.5) * 0.6;
      out.set(node, [...(out.get(node) ?? []), setBy(realm, { node, x, z, yaw, scale: 0.9 + rand() * 0.3 })]);
      return;
    }
  });
  return out;
}

/**
 * The same geometry with its material's colour, roughness and metal carried per vertex, so every solid slot shares
 * one material and one draw. `w` holds roughness, plus 2 for metal, or -1 for a part that glows.
 */
const tints = new WeakMap<BufferGeometry, BufferGeometry>();
function tinted(geometry: BufferGeometry, source: MeshStandardMaterial): BufferGeometry {
  let out = tints.get(geometry);
  if (out) return out;
  out = new BufferGeometry();
  out.setIndex(geometry.index);
  for (const [name, attribute] of Object.entries(geometry.attributes)) out.setAttribute(name, attribute);
  const count = geometry.getAttribute('position').count;
  const tint = new Float32Array(count * 4);
  const glows = source.emissive.getHex() !== 0 && source.emissiveIntensity > 0;
  const w = glows ? -1 : source.roughness + (source.metalness > 0.5 ? 2 : 0);
  for (let i = 0; i < count * 4; i += 4) {
    tint[i] = source.color.r;
    tint[i + 1] = source.color.g;
    tint[i + 2] = source.color.b;
    tint[i + 3] = w;
  }
  out.setAttribute('tint', new BufferAttribute(tint, 4));
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  out.boundingSphere = geometry.boundingSphere;
  keepLevels(out, levelsOf(geometry));
  tints.set(geometry, out);
  return out;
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

/** Each kind's own varyings and attributes, declared in both stages. */
const DECLARE: Record<Kind, string> = {
  canopy: 'varying float vTree;\nvarying float vFringe;',
  grass: 'varying float vFringe;\nuniform vec3 uCraftPos;',
  bark: '',
  stone: '',
  solid: 'varying vec4 vTint;',
};

/**
 * Vertex work: asleep, a plant draws itself in, boughs folded toward the trunk and the crown lower; awake it opens
 * and sways. Three rates of wind move a tree: the whole crown leans in the gusts, each pad rocks on its bough at its
 * own pace, and the leaf points at a pad's rim flutter fastest. Grass leans downwind and away from a skiff passing low.
 */
const FLORA_VERTEX = (kind: Kind) => /* glsl */ `
  vec4 world = batchingMatrix * vec4(transformed, 1.0);
  vec3 origin = batchingMatrix[3].xyz;
  vLift = world.y - origin.y;
  float sleep = 1.0 - smoothstep(0.0, 1.0, uAwaken);
  float live = 0.4 + 0.6 * (1.0 - sleep);
  float phase = hash12(origin.xz) * 6.2831;
  ${
    kind === 'grass'
      ? /* glsl */ `
  float lean = max(vLift, 0.0) * (0.25 + 0.3 * sleep + 0.35 * gust(origin.xz) + 0.08 * sin(uTime * 2.6 + phase));
  vec2 away = origin.xz - uCraftPos.xz;
  float wash = (1.0 - smoothstep(1.5, 11.0, length(away))) * (1.0 - smoothstep(2.0, 14.0, uCraftPos.y - origin.y));
  float parted = max(vLift, 0.0) * wash * (1.3 + 0.25 * sin(uTime * 9.0 + phase));
  world.xz += WIND * lean + normalize(away + 1e-4) * parted;
  world.y -= (lean * lean + parted * parted) * 0.35;
  vFringe = color.a;`
      : kind === 'canopy' || kind === 'bark'
        ? /* glsl */ `
  float fold = sleep * smoothstep(1.5, 9.0, vLift);
  world.xz = mix(world.xz, origin.xz, fold * 0.17);
  world.y -= fold * vLift * 0.08;
  float g = gust(origin.xz);
  float bend = pow(max(vLift, 0.0) / 10.0, 2.0) * (0.14 * sin(uTime * 1.1 + phase) + 0.07 * sin(uTime * 2.3 + phase * 1.7) + 0.32 * g) * live;
  world.xz += WIND * bend;${
    kind === 'canopy'
      ? /* glsl */ `
  float pad = vnoise(world.xz * 0.55 + world.y * 0.4) * 6.2831;
  float bob = sin(uTime * 1.7 + pad + phase) * (0.04 + 0.1 * g) * smoothstep(0.3, 4.0, vLift) * live;
  world.y += bob * 0.5;
  world.xz += WIND * bob;
  vFringe = color.a;
  float flutter = sin(uTime * 7.0 + dot(world.xz, vec2(2.9, 2.1)) + world.y * 3.7) * vFringe * (0.025 + 0.06 * g) * live;
  world.y += flutter;
  world.xz += vec2(-WIND.y, WIND.x) * flutter * 0.6;
  vTree = hash12(origin.xz + 17.0);`
      : ''
  }`
        : kind === 'solid'
          ? 'vTint = tint;'
          : ''
  }
  vWorld = world.xyz;
  vec4 mvPosition = viewMatrix * world;
  gl_Position = projectionMatrix * mvPosition;`;

/**
 * Colour per kind, from the baked occlusion in red, convexity in green and a tone per clump in blue. Asleep, leaves
 * and blades are silvered and pale; awake they take their colour. `wet` darkens and glosses what the tide reaches.
 */
const FLORA_COLOUR: Record<Kind, string> = {
  canopy: /* glsl */ `
  float wake = smoothstep(0.0, 1.0, uAwaken);
  vec3 up = inverseTransformDirection(vNormal, viewMatrix);
  // Every tree its own green: deep blue-green, olive, fresh yellow-green, a few touched with gold.
  vec3 lively = mix(vec3(0.1, 0.19, 0.13), vec3(0.2, 0.27, 0.1), smoothstep(0.1, 0.55, vTree));
  lively = mix(lively, vec3(0.31, 0.29, 0.12), smoothstep(0.72, 1.0, vTree));
  vec3 asleep = mix(vec3(0.33, 0.38, 0.36), vec3(0.46, 0.47, 0.42), 0.5 * vTree + 0.5 * tone);
  vec3 leaf = mix(asleep, lively * (0.84 + 0.32 * tone), wake);
  // Leaf clusters dapple each pad, settling to their mean before they could shimmer.
  vec3 q = vWorld * 2.6;
  float near = 1.0 - smoothstep(0.2, 0.7, length(fwidth(q)));
  float cluster = mix(0.5, vnoise(q.xz + q.y * 0.8) * 0.65 + vnoise(q.xz * 2.3 - q.y * 1.7) * 0.35, near);
  leaf *= 0.76 + 0.48 * cluster;
  // Young leaves at the points are lighter and warmer.
  leaf = mix(leaf, leaf * vec3(1.32, 1.26, 0.82), vFringe * 0.55);
  // The heart of a crown and the underside of every pad are cool and quiet.
  float under = 1.0 - smoothstep(-0.7, 0.15, up.y);
  diffuseColor.rgb = leaf * mix(0.22, 1.0, pow(ao, 1.3)) * mix(vec3(1.0), vec3(0.42, 0.66, 0.92), clamp((1.0 - ao) * 0.7 + under * 0.8, 0.0, 1.0));`,
  grass: /* glsl */ `
  float wake = smoothstep(0.0, 1.0, uAwaken);
  vec3 blade = mix(mix(vec3(0.5, 0.5, 0.44), vec3(0.62, 0.6, 0.5), tone), mix(vec3(0.36, 0.42, 0.16), vec3(0.62, 0.56, 0.26), tone), wake);
  blade *= mix(0.45, 1.0, ao) * (0.7 + 0.45 * smoothstep(0.0, 0.9, vLift));
  // Thrift heads: pink, here and there one bleached pale, silvered asleep.
  vec3 head = mix(vec3(0.86, 0.44, 0.58), vec3(0.92, 0.84, 0.82), step(0.8, tone));
  head = mix(vec3(0.62, 0.58, 0.6), head, wake) * mix(0.6, 1.0, ao);
  diffuseColor.rgb = mix(blade, head, vFringe);`,
  bark: /* glsl */ `
  float wake = smoothstep(0.0, 1.0, uAwaken);
  // Dark bark in long fissures, silvered with lichen while the realm sleeps.
  float fissure = vnoise(vec2((vWorld.x + vWorld.z) * 5.0, vWorld.y * 0.7)) * 0.6 + vnoise(vec2((vWorld.x - vWorld.z) * 11.0, vWorld.y * 1.6)) * 0.4;
  vec3 bark = mix(vec3(0.24, 0.24, 0.23), vec3(0.15, 0.115, 0.085), wake) * (0.55 + 0.7 * fissure);
  bark = mix(bark, vec3(0.42, 0.44, 0.4), smoothstep(0.62, 0.8, vnoise(vWorld.xz * 3.0 + vWorld.y)) * (1.0 - wake) * 0.6);
  diffuseColor.rgb = bark * mix(0.35, 1.0, ao);`,
  stone: /* glsl */ `
  float wake = smoothstep(0.0, 1.0, uAwaken);
  vec3 up = inverseTransformDirection(normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))), viewMatrix);
  vec3 q = vWorld;
  float near = 1.0 - smoothstep(0.2, 0.8, length(fwidth(q * 5.0)));
  float grain = mix(0.5, vnoise(q.xz * 5.0 + q.y * 3.0) * 0.6 + vnoise(q.xz * 13.0 - q.y * 9.0) * 0.4, near);
  // Basalt, each block its own shade, cooler while the realm sleeps; hollows dark, worn arrises pale.
  vec3 rock = mix(vec3(0.07, 0.07, 0.075), vec3(0.13, 0.118, 0.105), tone) * (0.8 + 0.4 * grain);
  rock *= mix(vec3(0.94, 0.98, 1.05), vec3(1.0), wake);
  rock *= mix(0.7, 1.0, smoothstep(0.3, 0.5, edge));
  rock = mix(rock, vec3(0.34, 0.32, 0.3), smoothstep(0.56, 0.85, edge) * 0.45);
  // Faces open to the sky weather paler, and above the spray carry lichen: grey-green crust and, awake, orange.
  float tide = 0.95 + 0.3 * vnoise(q.xz * 0.6);
  float sky = smoothstep(0.2, 0.9, up.y);
  rock = mix(rock, rock * 1.3 + vec3(0.015, 0.013, 0.01), sky * 0.5);
  float patches = smoothstep(0.5, 0.66, vnoise(q.xz * 1.6 + q.y * 1.1) * 0.65 + vnoise(q.xz * 5.0 + q.y * 4.0) * 0.35);
  float lichen = patches * smoothstep(0.05, 0.6, up.y) * smoothstep(tide + 0.4, tide + 1.2, q.y);
  vec3 crust = mix(vec3(0.42, 0.44, 0.38), mix(vec3(0.46, 0.45, 0.4), vec3(0.62, 0.38, 0.12), wake), step(0.62, vnoise(q.xz * 0.9 + 3.0)));
  rock = mix(rock, crust * (0.85 + 0.3 * grain), lichen * 0.85);
  // A salt-white tide mark crusted with barnacles; below it wet and dark, with weed at the foot.
  float mark = (1.0 - smoothstep(0.0, 0.3, abs(q.y - tide))) * smoothstep(0.42, 0.72, vnoise(q.xz * 3.0 + q.y * 2.0));
  rock = mix(rock, vec3(0.56, 0.55, 0.51), mark * 0.6);
  wet = 1.0 - smoothstep(tide - 0.35, tide + 0.05, q.y);
  rock = mix(rock, rock * vec3(0.45, 0.5, 0.48), wet);
  float weed = (1.0 - smoothstep(tide - 1.0, tide - 0.3, q.y)) * smoothstep(0.38, 0.6, vnoise(q.xz * 2.0 + q.y));
  rock = mix(rock, mix(vec3(0.05, 0.07, 0.045), vec3(0.08, 0.12, 0.04), wake), weed * 0.8);
  diffuseColor.rgb = rock * mix(0.35, 1.0, ao);`,
  solid: /* glsl */ `
  float wake = smoothstep(0.0, 1.0, uAwaken);
  vec3 up = inverseTransformDirection(vNormal, viewMatrix);
  vec3 base = vTint.rgb;
  float metallic = step(1.5, vTint.w);
  // Bronze and brass sleep under verdigris in their hollows and come up bright on the worn edges.
  float patina = metallic * clamp((1.0 - ao) * 1.8 + vnoise(vWorld.xz * 2.2 + vWorld.y * 1.7) * 0.8 - 0.4, 0.0, 1.0) * mix(1.0, 0.7, wake);
  base = mix(base * mix(1.0, 1.5, smoothstep(0.6, 0.85, edge) * metallic), vec3(0.22, 0.4, 0.34), patina);
  diffuseColor.rgb = base * mix(0.3, 1.0, ao);
  // Moss on whatever faces the sky above the tide.
  float moss = smoothstep(0.55, 0.9, up.y) * smoothstep(1.3, 2.0, vWorld.y) * smoothstep(0.5, 0.7, vnoise(vWorld.xz * 2.2) * 0.7 + vnoise(vWorld.xz * 7.0) * 0.3);
  vec3 mossy = mix(vec3(0.3, 0.33, 0.28), mix(vec3(0.17, 0.26, 0.07), vec3(0.32, 0.34, 0.11), tone), wake);
  diffuseColor.rgb = mix(diffuseColor.rgb, mossy * mix(0.5, 1.0, ao), moss * 0.75 * (1.0 - 0.6 * metallic));
  wet = 1.0 - smoothstep(-0.2, 0.6, vWorld.y + 0.2 * vnoise(vWorld.xz * 1.3));
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.4, 0.5, 0.38), wet);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.6, 0.52), (1.0 - smoothstep(0.0, 0.12, abs(vWorld.y - 0.75))) * 0.35);
  metal = metallic * 0.6 * (1.0 - patina);`,
};

/** Surface roughness per kind, after the colour has decided what is wet. */
const FLORA_ROUGHNESS: Record<Kind, string> = {
  canopy: 'float roughnessFactor = 0.8;',
  grass: 'float roughnessFactor = 0.8;',
  bark: 'float roughnessFactor = 0.9;',
  stone: 'float roughnessFactor = mix(0.78, 0.2, wet);',
  solid: 'float roughnessFactor = mix(vTint.w < 0.0 ? 0.6 : vTint.w - 2.0 * step(1.5, vTint.w), 0.25, wet);',
};

/**
 * Leaves let light through: the sun behind a crown glows warm in its thin leaf points and grazing edges and only a
 * little through the thick of a pad, with a soft sky-lit rim besides. A find's wick is lit once the realm wakes.
 */
const FLORA_LIGHT: Partial<Record<Kind, string>> = {
  canopy: /* glsl */ `
  vec3 toEye = normalize(cameraPosition - vWorld);
  float facing = clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0);
  float behind = pow(max(dot(-toEye, uSunDir), 0.0), 2.5);
  float thin = clamp(vFringe * 0.8 + pow(1.0 - facing, 2.0) * 0.6 + 0.12, 0.0, 1.0);
  totalEmissiveRadiance += diffuseColor.rgb * vec3(1.25, 1.3, 0.55) * uSunColor * behind * thin * (0.35 + 0.65 * smoothstep(0.0, 1.0, uAwaken)) * mix(0.4, 1.0, ao);
  totalEmissiveRadiance += diffuseColor.rgb * (uSunColor * 0.1 + 0.06) * pow(1.0 - facing, 3.0) * ao;`,
  grass: /* glsl */ `
  vec3 toEye = normalize(cameraPosition - vWorld);
  float behind = pow(max(dot(-toEye, uSunDir), 0.0), 3.0);
  totalEmissiveRadiance += diffuseColor.rgb * uSunColor * behind * (0.2 + 0.45 * smoothstep(0.0, 1.0, uAwaken)) * (1.0 - 0.6 * vFringe);`,
  solid: /* glsl */ `
  if (vTint.w < 0.0) {
    float lit = smoothstep(0.2, 0.45, uAwaken) * (0.85 + 0.15 * sin(uTime * 13.0 + vWorld.x) * sin(uTime * 7.3 + vWorld.z));
    diffuseColor.rgb *= 0.25;
    totalEmissiveRadiance += vec3(1.0, 0.6, 0.26) * 7.0 * lit;
  }`,
};

function floraMaterial(ctx: RenderContext, source: MeshStandardMaterial, kind: Kind): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ color: new Color(1, 1, 1), roughness: 1, metalness: 0, vertexColors: true });
  material.name = `flora:${kind}:${source.name}`;
  // Basalt is welded smooth so it can take distance levels; its facets come back here, from the screen.
  material.flatShading = kind === 'stone';
  // Every kind shares this function's source, which is what three.js keys compiled programs on by default.
  material.customProgramCacheKey = () => `flora:${kind}`;
  // Multisampling reads varyings just past a triangle's edge, where baked colour can dip below zero; it is clamped before
  // any pow() sees it, or those pixels turn to NaN and bloom into sparks.
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, airUniforms(ctx.shared), { uTime: ctx.shared.uTime, uAwaken: ctx.shared.uAwaken, uCraftPos: ctx.shared.uCraftPos });
    const declare = `varying vec3 vWorld;\nvarying float vLift;\n${DECLARE[kind]}`;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${declare}\n${kind === 'solid' ? 'attribute vec4 tint;' : ''}\n${LAND_GLSL}`)
      .replace('#include <project_vertex>', FLORA_VERTEX(kind));
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${declare}\n${AIR_GLSL}\n${LAND_GLSL}`)
      .replace(
        '#include <color_fragment>',
        `vec3 baked = clamp(vColor.rgb, 0.0, 1.0);\nfloat ao = baked.r;\nfloat edge = baked.g;\nfloat tone = baked.b;\nfloat wet = 0.0;\nfloat metal = 0.0;\n${FLORA_COLOUR[kind]}`,
      )
      .replace('#include <roughnessmap_fragment>', FLORA_ROUGHNESS[kind])
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metal;')
      .replace('#include <emissivemap_fragment>', FLORA_LIGHT[kind] ?? '')
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb = throughAir(gl_FragColor.rgb, cameraPosition, vWorld);');
  };
  return material;
}
