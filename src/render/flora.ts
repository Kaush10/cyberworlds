import { Color, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Vector3, type Material, type Object3D } from 'three';
import type { RealmDefinition, Scatter } from '../realms/types';
import { clamp, hash2, random } from '../sim/math';
import type { Model } from './assets';
import { AIR_GLSL, airUniforms } from './atmosphere';
import { Batch, type Entry } from './batch';
import type { Piece, RenderContext } from './contract';
import { LAND_GLSL } from './land-glsl';

const VEGETATION = /^(tree|shrub)/;
const TRUNK_SLOTS = new Set(['alabaster_dark', 'basalt', 'bronze', 'brass']);
/** An islet of this radius gets `perIslet` of each piece. Others get more or fewer by size. */
const TYPICAL_RADIUS = 80;

interface Placed {
  x: number;
  y: number;
  z: number;
  matrix: Matrix4;
}

/** Trees, shrubs, stones and ruins from the realm's flora model: one batched draw per material, culled plant by plant. */
export function createFlora(ctx: RenderContext, model: Model): Piece {
  const { realm } = ctx;
  const materials = new Map<string, Material>();
  const entries = new Map<Material, Entry[]>();
  const avoid = [...realm.structures.map((s) => s.at), ...realm.relays.flatMap((r) => [r.at, ...r.conduits])];

  realm.flora.scatter.forEach((scatter, kind) => {
    const node = model.scene.getObjectByName(scatter.node);
    if (!node) return;
    const placed = scatterOn(realm, scatter, kind, avoid, ctx.profile.density);
    if (placed.length === 0) return;
    node.updateWorldMatrix(true, true);
    const toNode = node.matrixWorld.clone().invert();
    const parts: Mesh[] = [];
    node.traverse((o: Object3D) => {
      if (o instanceof Mesh) parts.push(o);
    });
    for (const part of parts) {
      const local = toNode.clone().multiply(part.matrixWorld);
      const slot = (part.material as Material).name.split('.')[0] ?? '';
      const foliage = VEGETATION.test(scatter.node) && !TRUNK_SLOTS.has(slot);
      const shaded = part.geometry.hasAttribute('color');
      const key = `${foliage ? 'leaf' : 'solid'}:${slot}:${shaded}`;
      let material = materials.get(key);
      if (!material) {
        material = floraMaterial(ctx, part.material as MeshStandardMaterial, { foliage, sways: VEGETATION.test(scatter.node), shaded });
        materials.set(key, material);
        entries.set(material, []);
      }
      const list = entries.get(material)!;
      for (const p of placed) list.push({ geometry: part.geometry, matrix: new Matrix4().multiplyMatrices(p.matrix, local) });
    }
  });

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

/**
 * Seeded placement in groves: a few centres per islet where the ground suits the piece, then pieces
 * gathered around them, sunk into the slope and leaning as the ground and the wind say.
 */
function scatterOn(realm: RealmDefinition, scatter: Scatter, kind: number, avoid: readonly { x: number; z: number; scale: number }[], density: number): Placed[] {
  const placed: Placed[] = [];
  const { ground } = realm;
  const tree = scatter.node.startsWith('tree');
  const rooted = VEGETATION.test(scatter.node);
  const thinning = tree || scatter.node.startsWith('ruin') ? 1 : 0.45 + 0.55 * density;
  const slopeLimit = tree ? 0.36 : rooted ? 0.55 : 1.2;
  const suits = (x: number, z: number) => {
    const h = ground(x, z);
    if (h < scatter.low || h > scatter.high) return null;
    const sx = (ground(x + 0.6, z) - ground(x - 0.6, z)) / 1.2;
    const sz = (ground(x, z + 0.6) - ground(x, z - 0.6)) / 1.2;
    if (Math.hypot(sx, sz) > slopeLimit) return null;
    if (avoid.some((a) => Math.hypot(a.x - x, a.z - z) < 26 * a.scale + 6)) return null;
    return { h, sx, sz };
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

/** Foliage sways and glows when the sun is behind it. Stone darkens and greens where the sea reaches it. */
function floraMaterial(
  ctx: RenderContext,
  source: MeshStandardMaterial,
  { foliage, sways, shaded }: { foliage: boolean; sways: boolean; shaded: boolean },
): MeshStandardMaterial {
  const material = new MeshStandardMaterial({
    color: source.color ?? new Color(0.5, 0.5, 0.5),
    roughness: foliage ? 0.85 : Math.max(source.roughness ?? 0.7, 0.55),
    metalness: 0,
    vertexColors: shaded,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, airUniforms(ctx.shared), { uTime: ctx.shared.uTime, uAwaken: ctx.shared.uAwaken });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWorld;\nvarying float vLift;\n${LAND_GLSL}`)
      .replace(
        '#include <project_vertex>',
        /* glsl */ `
        vec4 world = batchingMatrix * vec4(transformed, 1.0);
        vec3 origin = batchingMatrix[3].xyz;
        vLift = world.y - origin.y;
        ${
          sways
            ? `float phase = hash12(origin.xz) * 6.2831;
        float bend = pow(max(vLift, 0.0) / 10.0, 2.0) * (0.14 * sin(uTime * 1.1 + phase) + 0.07 * sin(uTime * 2.3 + phase * 1.7) + 0.32 * gust(origin.xz));
        world.xz += vec2(WIND.x, WIND.y) * bend;`
            : ''
        }
        vWorld = world.xyz;
        vec4 mvPosition = viewMatrix * world;
        gl_Position = projectionMatrix * mvPosition;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWorld;\nvarying float vLift;\n${AIR_GLSL}\n${LAND_GLSL}`)
      .replace(
        '#include <color_fragment>',
        (shaded ? 'float ao = clamp(vColor.r, 0.0, 1.0);' : 'float ao = 1.0;') +
        (foliage
          ? /* glsl */ `
          float wake = smoothstep(0.0, 1.0, uAwaken);
          vec3 leaf = mix(vec3(0.16, 0.21, 0.15), vec3(0.17, 0.3, 0.07), wake);
          leaf = mix(leaf, mix(vec3(0.3, 0.3, 0.18), vec3(0.42, 0.36, 0.1), wake), smoothstep(0.55, 0.9, vnoise(vWorld.xz / 6.0 + vLift)) * 0.5);
          diffuseColor.rgb = leaf * mix(0.35, 1.0, ao) * (0.75 + 0.5 * smoothstep(0.0, 12.0, vLift));`
          : /* glsl */ `
          diffuseColor.rgb *= mix(0.3, 1.0, ao);
          float wet = smoothstep(0.6, -0.2, vWorld.y + 0.2 * vnoise(vWorld.xz * 1.3));
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.4, 0.5, 0.38), wet);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.6, 0.52), smoothstep(0.12, 0.0, abs(vWorld.y - 0.75)) * 0.35);`),
      )
      .replace(
        '#include <emissivemap_fragment>',
        foliage
          ? /* glsl */ `
          vec3 toEye = normalize(cameraPosition - vWorld);
          float behind = pow(max(dot(-toEye, uSunDir), 0.0), 4.0);
          totalEmissiveRadiance += diffuseColor.rgb * uSunColor * behind * 0.35;`
          : '',
      )
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb = throughAir(gl_FragColor.rgb, cameraPosition, vWorld);');
  };
  return material;
}
