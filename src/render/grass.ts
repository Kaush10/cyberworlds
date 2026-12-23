import {
  BufferAttribute,
  DoubleSide,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
  MeshStandardMaterial,
  type Camera,
} from 'three';
import type { Paint } from '../realms/terrain';
import { hash2 } from '../sim/math';
import { AIR_GLSL, airUniforms } from './atmosphere';
import type { Piece, RenderContext } from './contract';
import { LAND_GLSL } from './land-glsl';

const CELL = 16;
const GRID = 8;
const BLADES = 5;
const FLOATS = 8;
/** Grass never grows below this height, the lowest the meadow edge in LAND_GLSL can reach. */
const LOWEST = 1.1;
const BUDGET_MS = 1.2;
const descending = (a: number, b: number) => b - a;

interface Cell {
  /** Index of the block of instance slots it fills, or -1 when it holds no grass. */
  block: number;
  seen: number;
}

/**
 * Wind-combed tufts near the camera. One instanced draw from a pool of slots: each 16 m cell of land gets a
 * block of slots, filled once from a coarse sample of the ground and freed when the camera leaves. The shader
 * decides the final cover with the same meadow mask that paints the ground, so tufts shrink into ground of
 * their own colour at the edges and in the distance.
 */
export function createGrass(ctx: RenderContext): Piece {
  const { density } = ctx.profile;
  const reach = 45 + 30 * density;
  const perCell = Math.round(CELL * CELL * 3.4 * density);
  const blocks = Math.ceil((Math.PI * (reach + CELL) ** 2) / (CELL * CELL));
  const data = new Float32Array(blocks * perCell * FLOATS);
  const buffer = new InstancedInterleavedBuffer(data, FLOATS, 1);
  const geometry = tuftGeometry();
  geometry.setAttribute('aTuft', new InterleavedBufferAttribute(buffer, 4, 0));
  geometry.setAttribute('aGround', new InterleavedBufferAttribute(buffer, 4, 4));
  geometry.instanceCount = 0;

  const hide = { value: 0 };
  const material = grassMaterial(ctx, reach, hide);
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  // The water's mirror sees the opaque layer too. Grass is not worth drawing twice, so only the first camera of a frame gets it.
  let first: Camera | null = null;
  mesh.onBeforeRender = (_r, _s, camera) => {
    first ??= camera;
    hide.value = camera === first ? 0 : 1;
  };
  ctx.scene.add(mesh);

  const cells = new Map<number, Cell>();
  const free: number[] = Array.from({ length: blocks }, (_, i) => blocks - 1 - i);
  const sampler = cellSampler(ctx);
  const span = Math.ceil((reach + CELL) / CELL);
  const missing = { key: new Float64Array((2 * span + 1) ** 2), d: new Float64Array((2 * span + 1) ** 2), count: 0 };
  let frame = 0;
  let top = -1;
  const release = (cell: Cell, key: number) => {
    if (cell.seen === frame) return;
    if (cell.block >= 0) {
      data.fill(0, cell.block * perCell * FLOATS, (cell.block + 1) * perCell * FLOATS);
      buffer.addUpdateRange(cell.block * perCell * FLOATS, perCell * FLOATS);
      buffer.needsUpdate = true;
      free.push(cell.block);
    }
    cells.delete(key);
  };
  const highest = (cell: Cell) => {
    top = Math.max(top, cell.block);
  };

  return {
    update() {
      first = null;
      frame++;
      const eye = ctx.camera.position;
      const cx = Math.floor(eye.x / CELL);
      const cz = Math.floor(eye.z / CELL);
      missing.count = 0;
      for (let j = -span; j <= span; j++) {
        for (let i = -span; i <= span; i++) {
          const x = (cx + i) * CELL;
          const z = (cz + j) * CELL;
          const dx = Math.max(x - eye.x, 0, eye.x - x - CELL);
          const dz = Math.max(z - eye.z, 0, eye.z - z - CELL);
          const d = Math.hypot(dx, dz, Math.max(eye.y - 40, 0));
          if (d > reach) continue;
          const key = (cx + i + 32768) * 65536 + (cz + j + 32768);
          const cell = cells.get(key);
          if (cell) cell.seen = frame;
          else {
            missing.key[missing.count] = key;
            missing.d[missing.count++] = d;
          }
        }
      }
      cells.forEach(release);
      const start = performance.now();
      while (missing.count > 0 && performance.now() - start < BUDGET_MS) {
        let nearest = 0;
        for (let m = 1; m < missing.count; m++) if (missing.d[m]! < missing.d[nearest]!) nearest = m;
        const key = missing.key[nearest]!;
        missing.key[nearest] = missing.key[--missing.count]!;
        missing.d[nearest] = missing.d[missing.count]!;
        const x = (Math.floor(key / 65536) - 32768) * CELL;
        const z = ((key % 65536) - 32768) * CELL;
        const index = free.length > 0 ? free[free.length - 1]! : -1;
        if (index >= 0 && sampler.fill(x, z, data, index * perCell, perCell)) {
          free.pop();
          buffer.addUpdateRange(index * perCell * FLOATS, perCell * FLOATS);
          buffer.needsUpdate = true;
          cells.set(key, { block: index, seen: frame });
        } else cells.set(key, { block: -1, seen: frame });
      }
      // Lowest free slots are reused first, so the drawn range stays short.
      free.sort(descending);
      top = -1;
      cells.forEach(highest);
      geometry.instanceCount = (top + 1) * perCell;
      mesh.visible = top >= 0;
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}

/**
 * Fills one block with tufts for a cell from a GRID x GRID sample of the ground, or returns false
 * when nothing could grow there. Height, slope and paint are interpolated, the rest is left to the shader.
 */
function cellSampler(ctx: RenderContext) {
  const { ground, paint } = ctx.realm;
  const n = GRID + 1;
  const heights = new Float32Array((n + 2) * (n + 2));
  const paints = new Float32Array(n * n * 3);
  const step = CELL / GRID;
  const out: Paint = { stone: 0, rock: 0, dune: 0 };
  return {
    fill(x0: number, z0: number, data: Float32Array, offset: number, count: number): boolean {
      let highest = -Infinity;
      for (let j = -1; j <= n; j++) {
        for (let i = -1; i <= n; i++) {
          const h = ground(x0 + i * step, z0 + j * step);
          heights[(j + 1) * (n + 2) + i + 1] = h;
          highest = Math.max(highest, h);
        }
      }
      if (highest < LOWEST) return false;
      for (let j = 0; j < n; j++) {
        for (let i = 0; i < n; i++) {
          paint(x0 + i * step, z0 + j * step, out);
          paints[(j * n + i) * 3] = out.stone;
          paints[(j * n + i) * 3 + 1] = out.rock;
          paints[(j * n + i) * 3 + 2] = out.dune;
        }
      }
      const at = (i: number, j: number) => heights[(j + 1) * (n + 2) + i + 1]!;
      const side = Math.ceil(Math.sqrt(count));
      let made = 0;
      for (let k = 0; k < side * side && made < count; k++) {
        // Stratified jitter: one tuft per small square, at a hashed spot inside it.
        const gx = ((k % side) + hash2(x0 * 7 + k, z0)) / side;
        const gz = (Math.floor(k / side) + hash2(x0, z0 * 7 + k)) / side;
        const fx = gx * GRID;
        const fz = gz * GRID;
        const i = Math.min(Math.floor(fx), GRID - 1);
        const j = Math.min(Math.floor(fz), GRID - 1);
        const u = fx - i;
        const v = fz - j;
        const h = (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
        if (h < LOWEST) continue;
        const sx = ((at(i + 1, j) - at(i - 1, j)) * (1 - u) + (at(i + 2, j) - at(i, j)) * u) / (2 * step);
        const sz = ((at(i, j + 1) - at(i, j - 1)) * (1 - v) + (at(i, j + 2) - at(i, j)) * v) / (2 * step);
        const up = 1 / Math.hypot(sx, 1, sz);
        const p = (c: number) => {
          const q = (a: number, b: number) => paints[(b * n + a) * 3 + c]!;
          return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v;
        };
        const stone = p(0);
        const rock = p(1);
        const dune = p(2);
        // meadowBase in LAND_GLSL is exactly zero here, so these slots would only be wasted.
        if (up < 0.8 || Math.max(stone, rock, dune * 0.5) >= 0.6) continue;
        const o = (offset + made++) * FLOATS;
        data[o] = x0 + gx * CELL;
        data[o + 1] = h - 0.04;
        data[o + 2] = z0 + gz * CELL;
        data[o + 3] = hash2(k, x0 * 31 + z0);
        data[o + 4] = up;
        data[o + 5] = stone;
        data[o + 6] = rock;
        data[o + 7] = dune;
      }
      if (made === 0) return false;
      data.fill(0, (offset + made) * FLOATS, (offset + count) * FLOATS);
      return true;
    },
  };
}

/**
 * One tuft: BLADES blades of three segments and a tip, plus a small flower quad.
 * `blade` holds the side (-1..1), the height along the blade (0..1), the blade index, and 1 for flower corners.
 */
function tuftGeometry(): InstancedBufferGeometry {
  const blade: number[] = [];
  const index: number[] = [];
  const levels = [0, 0.35, 0.7];
  for (let b = 0; b < BLADES; b++) {
    const base = blade.length / 4;
    for (const t of levels) blade.push(-1, t, b, 0, 1, t, b, 0);
    blade.push(0, 1, b, 0);
    for (let l = 0; l < levels.length - 1; l++) {
      const a = base + l * 2;
      index.push(a, a + 1, a + 3, a, a + 3, a + 2);
    }
    const top = base + (levels.length - 1) * 2;
    index.push(top, top + 1, top + 2);
  }
  // The flower is a small hexagon, so it reads round without discarding fragments.
  const flower = blade.length / 4;
  blade.push(0, 0, 0, 1);
  for (let k = 0; k < 6; k++) {
    blade.push(Math.cos((k * Math.PI) / 3), Math.sin((k * Math.PI) / 3), 0, 1);
    index.push(flower, flower + 1 + k, flower + 1 + ((k + 1) % 6));
  }
  const geometry = new InstancedBufferGeometry();
  const corners = new Float32Array(blade);
  geometry.setAttribute('blade', new BufferAttribute(corners, 4));
  // The renderer sizes the draw by position and shades smooth only with a normal. The shader builds both.
  geometry.setAttribute('position', new BufferAttribute(new Float32Array((corners.length / 4) * 3), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array((corners.length / 4) * 3), 3));
  geometry.setIndex(index);
  return geometry;
}

function grassMaterial(ctx: RenderContext, reach: number, hide: { value: number }): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ roughness: 0.8, metalness: 0, side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, airUniforms(ctx.shared), {
      uTime: ctx.shared.uTime,
      uAwaken: ctx.shared.uAwaken,
      uCraftPos: ctx.shared.uCraftPos,
      uReach: { value: reach },
      uHide: hide,
    });
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 blade;
        attribute vec4 aTuft;
        attribute vec4 aGround;
        uniform vec3 uCraftPos;
        uniform float uReach;
        uniform float uHide;
        varying vec3 vWorld;
        varying float vT;
        varying float vFlower;
        ${LAND_GLSL}`,
      )
      .replace('#include <beginnormal_vertex>', TUFT_VERTEX)
      .replace('#include <begin_vertex>', '')
      .replace('#include <project_vertex>', '#include <project_vertex>\nif (uHide > 0.5 || size < 0.03) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWorld;\nvarying float vT;\nvarying float vFlower;\n${AIR_GLSL}\n${LAND_GLSL}`)
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
        float wake = smoothstep(0.0, 1.0, uAwaken);
        vec3 meadowTone = meadowColor(vWorld, wake);
        vec3 tip = mix(meadowTone * 1.3, mix(vec3(0.4, 0.39, 0.27), vec3(0.58, 0.48, 0.2), wake), 0.18);
        diffuseColor.rgb = mix(meadowTone * 0.72, tip, smoothstep(0.0, 1.0, vT));
        float pick = hash12(floor(vWorld.xz * 2.0));
        vec3 petal = pick > 0.55 ? vec3(0.92, 0.88, 0.76) : pick > 0.25 ? vec3(0.88, 0.5, 0.62) : vec3(0.88, 0.62, 0.24);
        diffuseColor.rgb = mix(diffuseColor.rgb, petal * mix(0.7, 1.0, wake), vFlower);`,
      )
      .replace('#include <normal_fragment_maps>', '// Both faces of a blade take the same soft normal.\nnormal = normalize(vNormal);')
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `
        vec3 toEye = normalize(cameraPosition - vWorld);
        float behind = pow(max(dot(-toEye, uSunDir), 0.0), 3.0);
        totalEmissiveRadiance += diffuseColor.rgb * uSunColor * (behind * 0.5 + 0.06) * vT * (1.0 - vFlower);`,
      )
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb = throughAir(gl_FragColor.rgb, cameraPosition, vWorld);');
  };
  return material;
}

/** Builds one blade vertex in world space. The mesh sits at the origin, so object space is world space. */
const TUFT_VERTEX = /* glsl */ `
  vec3 root = aTuft.xyz;
  float seed = aTuft.w;
  vec3 paint = aGround.yzw;
  float far = distance(root, cameraPosition);
  // Beyond the near field every other tuft steps out and the rest grow a little to cover for it.
  float thin = smoothstep(uReach * 0.3, uReach * 0.75, far);
  float kept = step(seed, 1.0 - 0.5 * thin);
  float size = kept * (1.0 + 0.3 * thin) * (1.0 - smoothstep(uReach * 0.5, uReach, far));
  float cover = 0.0;
  if (size > 0.0) cover = tufted(meadow(root, meadowBase(aGround.x, paint)), root.xz);
  // Out toward the sand the meadow breaks into tussocks that keep their height, not a lawn that shrinks.
  size *= smoothstep(0.02, 0.3, cover);
  float wake = smoothstep(0.0, 1.0, uAwaken);

  vec3 transformed = root;
  vec3 objectNormal = vec3(0.0, 1.0, 0.0);
  vFlower = 0.0;
  vT = 0.0;
  if (size >= 0.03) {
    float b = blade.z;
    float r1 = hash12(vec2(seed * 91.7, b * 3.1));
    float r2 = hash12(vec2(b * 5.3, seed * 47.3));
    float angle = r1 * 6.2831;
    vec3 out1 = vec3(cos(angle), 0.0, sin(angle));
    vec3 base = root + out1 * (0.05 + 0.22 * r2);
    float height = (0.28 + 0.4 * r2) * (0.6 + 0.4 * vnoise(root.xz / 7.0) + 0.45 * tussock(root.xz)) * (0.9 + 0.25 * wake) * size;

    // Wind combs every blade the same way, gusts roll through, and the skiff's downwash parts them.
    float g = gust(root.xz);
    vec2 lean = WIND * (0.25 + 0.65 * g) + out1.xz * 0.25 + 0.06 * vec2(sin(uTime * 2.1 + seed * 30.0), cos(uTime * 1.7 + seed * 20.0));
    vec3 away = root - uCraftPos;
    float wash = (1.0 - smoothstep(1.5, 9.0, length(away.xz))) * (1.0 - smoothstep(2.0, 14.0, uCraftPos.y - root.y));
    lean += normalize(away.xz + 1e-4) * wash * 1.6;

    float t = blade.y;
    vec3 facing = vec3(-out1.z, 0.0, out1.x);
    if (blade.w > 0.5) {
      float blooms = step(hash12(vec2(seed * 13.0, 7.0)), 0.035 + 0.1 * smoothstep(0.55, 0.8, vnoise(root.xz / 9.0))) * smoothstep(0.15, 0.6, cover);
      float open = mix(0.25, 1.0, wake) * blooms * size;
      vec3 head = base + vec3(lean.x, 1.0 - 0.3 * dot(lean, lean), lean.y) * height * 1.1;
      vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
      vec3 above = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
      transformed = head + (right * blade.x + above * blade.y) * 0.07 * open;
      vFlower = 1.0;
      t = 1.0;
      size *= blooms;
    } else {
      float bend = t * t;
      transformed = base + vec3(lean.x * bend, t * (1.0 - 0.35 * dot(lean, lean) * t), lean.y * bend) * height;
      transformed += facing * blade.x * 0.055 * (1.0 - t * t) * (0.7 + 0.6 * r1) * min(size * 1.6, 1.0);
    }
    vT = t;
    // Lit mostly like open ground, tilted a little toward the blade, so a meadow shades as one soft surface.
    objectNormal = normalize(mix(normalize(vec3(lean.x, 0.6, lean.y) + facing * blade.x * 0.4), vec3(0.0, 1.0, 0.0), 0.55));
  }
  vWorld = transformed;
`;
