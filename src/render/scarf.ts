import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  Quaternion,
  Vector3,
  type Object3D,
} from 'three';
import { clamp, noise2 } from '../sim/math';
import { AIR_GLSL, airUniforms } from './atmosphere';
import type { RenderContext, RenderFrame } from './contract';

/** A thin part of the craft, as a box in its own node's frame. */
export interface Panel {
  node: Object3D;
  box: Box3;
}

export interface Scarf {
  update(frame: RenderFrame, dt: number): void;
  dispose(): void;
}

const LENGTH = 2.6;
const WIDTH = 0.15;
const STEP = 1 / 120;
const MAX_STEPS = 12;
/** Silk is light: the cloth feels a fraction of gravity, so it floats instead of hanging straight down. */
const GRAVITY = 9.81 * 0.12;
const DAMPING = 0.992;
/** Drag along the relative wind and against motion through the cloth's face, each linear plus quadratic in wind speed. */
const DRAG = { along: 0.25, alongFast: 0.022, face: 0.5, faceFast: 0.035 };
const BREEZE = new Vector3(0.6, 0.9, 0.8);
/** Even at rest the cloth feels a little way on, so it lifts aft instead of hanging over the side. */
const GLIDE = 3.8;
const SMOOTHING = 3;

/** Hull-space solids the cloth must not pass through. */
const BODY = [
  { x: 0, y: 0.42, z: 0.55, r: 0.37 },
  { x: 0, y: 0.89, z: 0.64, r: 0.15 },
] as const;
/** The deck as a height field over the hull's plan, built from the hull mesh. */
const DECK = { cells: 0.08, ceiling: 0.9, floor: -0.45, clearance: 0.035 };
/** Clearance kept from wing and vane panels. */
const SKIN = 0.035;
/** Share of sliding speed a contact takes away each step. */
const FRICTION = 0.12;

/** The pilgrim's long scarf: two columns of cloth particles on a fixed step, drawn as a smooth lit ribbon. */
/** Highest hull surface in each cell of a grid over the hull's plan, in the hull root's frame. */
function deckHeights(root: Object3D, deck: Object3D | undefined) {
  const bounds = new Box3();
  const meshes: Mesh[] = [];
  deck?.traverse((node) => {
    if (node instanceof Mesh) meshes.push(node);
  });
  root.updateMatrixWorld(true);
  const toRoot = new Matrix4().copy(root.matrixWorld).invert();
  const relative = new Matrix4();
  const v = new Vector3();
  for (const mesh of meshes) bounds.union(new Box3().setFromBufferAttribute(mesh.geometry.attributes.position as BufferAttribute).applyMatrix4(relative.multiplyMatrices(toRoot, mesh.matrixWorld)));
  const nx = Math.max(1, Math.ceil((bounds.max.x - bounds.min.x) / DECK.cells));
  const nz = Math.max(1, Math.ceil((bounds.max.z - bounds.min.z) / DECK.cells));
  const raw = new Float32Array(nx * nz).fill(-Infinity);
  for (const mesh of meshes) {
    relative.multiplyMatrices(toRoot, mesh.matrixWorld);
    const attribute = mesh.geometry.attributes.position as BufferAttribute;
    for (let k = 0; k < attribute.count; k++) {
      v.fromBufferAttribute(attribute, k).applyMatrix4(relative);
      if (v.y > DECK.ceiling) continue;
      const i = Math.min(nx - 1, Math.floor((v.x - bounds.min.x) / DECK.cells));
      const j = Math.min(nz - 1, Math.floor((v.z - bounds.min.z) / DECK.cells));
      raw[j * nx + i] = Math.max(raw[j * nx + i]!, v.y);
    }
  }
  // Grow each cell to its neighbours so the coarse grid never leaves a gap between vertices.
  const top = new Float32Array(nx * nz).fill(-Infinity);
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          const a = i + di;
          const b = j + dj;
          if (a >= 0 && a < nx && b >= 0 && b < nz) top[j * nx + i] = Math.max(top[j * nx + i]!, raw[b * nx + a]!);
        }
      }
    }
  }
  return {
    at(x: number, z: number): number {
      const i = Math.floor((x - bounds.min.x) / DECK.cells);
      const j = Math.floor((z - bounds.min.z) / DECK.cells);
      return i < 0 || j < 0 || i >= nx || j >= nz ? -Infinity : top[j * nx + i]!;
    },
  };
}

export function createScarf(ctx: RenderContext, anchor: Object3D, hull: Object3D, deck: Object3D | undefined, panels: readonly Panel[]): Scarf {
  const heights = deckHeights(hull, deck);
  const rows = ctx.profile.name === 'low' ? 13 : 18;
  const iterations = ctx.profile.name === 'low' ? 4 : 6;
  const segment = LENGTH / (rows - 1);
  const count = rows * 2;
  const pos = new Float32Array(count * 3);
  const old = new Float32Array(count * 3);
  const faceNormals = new Float32Array(rows * 3);

  // Distance constraints: [a, b, rest, stiffness], particle index = row * 2 + column.
  const links: number[] = [];
  const link = (a: number, b: number, rest: number, stiffness: number) => links.push(a, b, rest, stiffness);
  for (let r = 0; r < rows; r++) {
    link(r * 2, r * 2 + 1, WIDTH, 1);
    if (r === 0) continue;
    link((r - 1) * 2, r * 2, segment, 1);
    link((r - 1) * 2 + 1, r * 2 + 1, segment, 1);
    const diagonal = Math.hypot(segment, WIDTH);
    link((r - 1) * 2, r * 2 + 1, diagonal, 0.6);
    link((r - 1) * 2 + 1, r * 2, diagonal, 0.6);
    if (r > 1) {
      link((r - 2) * 2, r * 2, segment * 2, 0.18);
      link((r - 2) * 2 + 1, r * 2 + 1, segment * 2, 0.18);
    }
  }
  const constraints = new Float32Array(links);

  const drawn = (rows - 1) * SMOOTHING + 1;
  const vertices = new Float32Array(drawn * 2 * 3);
  const normals = new Float32Array(drawn * 2 * 3);
  const ribbon = new Float32Array(drawn * 2 * 2);
  const index: number[] = [];
  for (let k = 0; k < drawn; k++) {
    ribbon.set([0, k / (drawn - 1), 1, k / (drawn - 1)], k * 4);
    if (k < drawn - 1) index.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
  }
  const geometry = new BufferGeometry();
  const position = new BufferAttribute(vertices, 3).setUsage(DynamicDrawUsage);
  const normalAttribute = new BufferAttribute(normals, 3).setUsage(DynamicDrawUsage);
  geometry.setAttribute('position', position);
  geometry.setAttribute('normal', normalAttribute);
  geometry.setAttribute('ribbon', new BufferAttribute(ribbon, 2));
  geometry.setIndex(index);

  const material = new MeshPhysicalMaterial({
    color: new Color(0xc44a1c),
    roughness: 0.85,
    metalness: 0,
    specularIntensity: 0.25,
    sheen: 0.25,
    sheenColor: new Color(0xff8a55),
    sheenRoughness: 0.6,
    side: DoubleSide,
    shadowSide: DoubleSide,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, airUniforms(ctx.shared), { uLength: { value: LENGTH } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 ribbon;\nvarying vec2 vRibbon;\nvarying vec3 vWorld;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRibbon = ribbon;\nvWorld = transformed;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vRibbon;\nvarying vec3 vWorld;\nuniform float uLength;\n${AIR_GLSL}`)
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        float across = abs(vRibbon.x * 2.0 - 1.0);
        float along = vRibbon.y * uLength;
        // A thin gold hem, and small embroidered diamonds spaced down the middle.
        float hem = smoothstep(0.8, 0.86, across);
        float cell = fract(along / 0.34) - 0.5;
        float diamond = abs(across) * 0.075 / ${WIDTH.toFixed(3)} * 2.0 + abs(cell) * 0.34;
        float glyph = (1.0 - smoothstep(0.004, 0.011, abs(diamond - 0.05))) * step(0.12, vRibbon.y) * (1.0 - hem);
        float cwGold = max(hem, glyph * 0.85);
        float weave = 0.93 + 0.07 * sin(along * 420.0) * sin(vRibbon.x * 90.0);
        diffuseColor.rgb = mix(diffuseColor.rgb * weave * mix(1.0, 0.82, vRibbon.y), vec3(0.95, 0.66, 0.28), cwGold);`,
      )
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = cwGold;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.32, cwGold);')
      .replace(
        '#include <lights_fragment_begin>',
        /* glsl */ `#include <lights_fragment_begin>
        #if NUM_SUN_LIGHTS > 0
          // Thin silk glows with sun that falls on its far side.
          float through = max(dot(-geometryNormal, directLight.direction), 0.0);
          reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb * vec3(1.0, 0.55, 0.3) * through * 0.5 * (1.0 - cwGold);
        #endif`,
      )
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb = throughAir(gl_FragColor.rgb, cameraPosition, vWorld);');
  };
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  ctx.scene.add(mesh);

  const pin = new Vector3();
  const pinBefore = new Vector3();
  const right = new Vector3();
  const rightBefore = new Vector3();
  const pinAt = new Vector3();
  const rightAt = new Vector3();
  const lag = new Vector3();
  const pinStepped = new Vector3();
  const rightStepped = new Vector3();
  const drift = new Vector3();
  const aft = new Vector3();
  const quat = new Quaternion();
  const toHull = new Matrix4();
  const toPanel = panels.map(() => new Matrix4());
  const p = new Vector3();
  const normal = new Vector3();
  /** How far the hull moves in one step. */
  const carried = new Vector3();
  let primed = false;
  let debt = 0;

  const lay = () => {
    aft.set(0, 0.08, 1).normalize().transformDirection(hull.matrixWorld);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < 2; c++) {
        const i = (r * 2 + c) * 3;
        const side = (c - 0.5) * WIDTH;
        pos[i] = pin.x + right.x * side + aft.x * segment * r;
        pos[i + 1] = pin.y + right.y * side + aft.y * segment * r;
        pos[i + 2] = pin.z + right.z * side + aft.z * segment * r;
      }
    }
    old.set(pos);
    debt = 0;
  };

  const readAnchor = () => {
    anchor.getWorldPosition(pin);
    right.set(1, 0, 0).applyQuaternion(anchor.getWorldQuaternion(quat));
  };

  const updateFaceNormals = () => {
    for (let r = 0; r < rows; r++) {
      const a = Math.max(r - 1, 0) * 6;
      const b = Math.min(r + 1, rows - 1) * 6;
      const ax = pos[b]! + pos[b + 3]! - pos[a]! - pos[a + 3]!;
      const ay = pos[b + 1]! + pos[b + 4]! - pos[a + 1]! - pos[a + 4]!;
      const az = pos[b + 2]! + pos[b + 5]! - pos[a + 2]! - pos[a + 5]!;
      const i = r * 6;
      const cx = pos[i + 3]! - pos[i]!;
      const cy = pos[i + 4]! - pos[i + 1]!;
      const cz = pos[i + 5]! - pos[i + 2]!;
      let nx = ay * cz - az * cy;
      let ny = az * cx - ax * cz;
      let nz = ax * cy - ay * cx;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;
      faceNormals[r * 3] = nx;
      faceNormals[r * 3 + 1] = ny;
      faceNormals[r * 3 + 2] = nz;
    }
  };

  const integrate = (time: number, glideX: number, glideZ: number) => {
    const gust = 1 + 0.55 * noise2(time * 0.31, 3.7) - 0.2;
    const wx = BREEZE.x * gust + glideX;
    const wy = BREEZE.y * gust;
    const wz = BREEZE.z * gust + glideZ;
    const h2 = STEP * STEP;
    for (let r = 1; r < rows; r++) {
      const nx = faceNormals[r * 3]!;
      const ny = faceNormals[r * 3 + 1]!;
      const nz = faceNormals[r * 3 + 2]!;
      const reach = r / (rows - 1);
      for (let c = 0; c < 2; c++) {
        const i = (r * 2 + c) * 3;
        const vx = (pos[i]! - old[i]!) / STEP;
        const vy = (pos[i + 1]! - old[i + 1]!) / STEP;
        const vz = (pos[i + 2]! - old[i + 2]!) / STEP;
        const rx = wx - vx;
        const ry = wy - vy;
        const rz = wz - vz;
        const rel = Math.min(Math.hypot(rx, ry, rz), 50);
        const along = DRAG.along + DRAG.alongFast * rel;
        const face = (rx * nx + ry * ny + rz * nz) * (DRAG.face + DRAG.faceFast * rel);
        // A travelling ripple, quicker and stronger as the air rushes past, is what makes the cloth stream.
        const ripple = Math.sin(r * 0.9 - time * (4 + rel * 0.3) + c * 0.35) * (0.22 * rel + 0.006 * rel * rel) * reach ** 0.8;
        const ax = rx * along + nx * (face + ripple);
        const ay = ry * along + ny * (face + ripple) - GRAVITY;
        const az = rz * along + nz * (face + ripple);
        const px = pos[i]!;
        const py = pos[i + 1]!;
        const pz = pos[i + 2]!;
        pos[i] = px + (px - old[i]!) * DAMPING + ax * h2;
        pos[i + 1] = py + (py - old[i + 1]!) * DAMPING + ay * h2;
        pos[i + 2] = pz + (pz - old[i + 2]!) * DAMPING + az * h2;
        old[i] = px;
        old[i + 1] = py;
        old[i + 2] = pz;
      }
    }
  };

  const solve = () => {
    for (let n = 0; n < iterations; n++) {
      for (let k = 0; k < constraints.length; k += 4) {
        const a = constraints[k]! * 3;
        const b = constraints[k + 1]! * 3;
        const wa = a < 6 ? 0 : 1;
        const wb = b < 6 ? 0 : 1;
        if (wa + wb === 0) continue;
        const dx = pos[b]! - pos[a]!;
        const dy = pos[b + 1]! - pos[a + 1]!;
        const dz = pos[b + 2]! - pos[a + 2]!;
        const len = Math.hypot(dx, dy, dz) || 1e-6;
        const push = ((len - constraints[k + 2]!) / len) * constraints[k + 3]! / (wa + wb);
        pos[a] = pos[a]! + dx * push * wa;
        pos[a + 1] = pos[a + 1]! + dy * push * wa;
        pos[a + 2] = pos[a + 2]! + dz * push * wa;
        pos[b] = pos[b]! - dx * push * wb;
        pos[b + 1] = pos[b + 1]! - dy * push * wb;
        pos[b + 2] = pos[b + 2]! - dz * push * wb;
      }
    }
  };

  /** Reads particle i, where the hull now stands, into the frame of a solid. */
  const local = (i: number, inverse: Matrix4) => p.set(pos[i]! + lag.x, pos[i + 1]! + lag.y, pos[i + 2]! + lag.z).applyMatrix4(inverse);

  /**
   * Puts particle i at the solid-frame point `p`, and keeps only the velocity that leaves the surface along `normal`,
   * so a contact never flings the cloth.
   */
  const settle = (i: number, frame: Matrix4) => {
    p.applyMatrix4(frame).sub(lag);
    normal.transformDirection(frame);
    // Velocity relative to the hull, which carries the surface along.
    let vx = pos[i]! - old[i]! - carried.x;
    let vy = pos[i + 1]! - old[i + 1]! - carried.y;
    let vz = pos[i + 2]! - old[i + 2]! - carried.z;
    const into = Math.min(vx * normal.x + vy * normal.y + vz * normal.z, 0);
    vx = (vx - normal.x * into) * (1 - FRICTION);
    vy = (vy - normal.y * into) * (1 - FRICTION);
    vz = (vz - normal.z * into) * (1 - FRICTION);
    pos[i] = p.x;
    pos[i + 1] = p.y;
    pos[i + 2] = p.z;
    old[i] = p.x - vx - carried.x;
    old[i + 1] = p.y - vy - carried.y;
    old[i + 2] = p.z - vz - carried.z;
  };

  /** Keeps the cloth out of the pilgrim, the deck, the wings and the vanes. */
  const collide = () => {
    for (let i = 6; i < count * 3; i += 3) {
      for (const sphere of BODY) {
        local(i, toHull);
        normal.set(p.x - sphere.x, p.y - sphere.y, p.z - sphere.z);
        const d = normal.length();
        if (d >= sphere.r || d < 1e-5) continue;
        normal.divideScalar(d);
        p.set(sphere.x, sphere.y, sphere.z).addScaledVector(normal, sphere.r);
        settle(i, hull.matrixWorld);
      }
      local(i, toHull);
      const top = heights.at(p.x, p.z) + DECK.clearance;
      if (p.y < top && p.y > DECK.floor) {
        p.y = top;
        normal.set(0, 1, 0);
        settle(i, hull.matrixWorld);
      }
      for (let k = 0; k < panels.length; k++) {
        const { node, box } = panels[k]!;
        local(i, toPanel[k]!);
        const below = p.y - box.min.y + SKIN;
        const above = box.max.y + SKIN - p.y;
        const inside = Math.min(p.x - box.min.x + SKIN, box.max.x + SKIN - p.x, p.z - box.min.z + SKIN, box.max.z + SKIN - p.z);
        if (below <= 0 || above <= 0 || inside <= 0) continue;
        // Panels are thin, so leave through the nearer broad face.
        const up = above < below;
        p.y = up ? box.max.y + SKIN : box.min.y - SKIN;
        normal.set(0, up ? 1 : -1, 0);
        settle(i, node.matrixWorld);
      }
    }
  };

  /** A particle coordinate, extended in a straight line past both ends so the spline reaches them. */
  const sample = (r: number, c: number, axis: number): number => {
    if (r < 0) return 2 * pos[c * 3 + axis]! - pos[(2 + c) * 3 + axis]!;
    if (r >= rows) return 2 * pos[((rows - 1) * 2 + c) * 3 + axis]! - pos[((rows - 2) * 2 + c) * 3 + axis]!;
    return pos[(r * 2 + c) * 3 + axis]!;
  };

  const draw = () => {
    for (let c = 0; c < 2; c++) {
      for (let k = 0; k < drawn; k++) {
        const seg = Math.min(Math.floor(k / SMOOTHING), rows - 2);
        const t = k / SMOOTHING - seg;
        const t2 = t * t;
        const out = (k * 2 + c) * 3;
        for (let axis = 0; axis < 3; axis++) {
          const p0 = sample(seg - 1, c, axis);
          const p1 = sample(seg, c, axis);
          const p2 = sample(seg + 1, c, axis);
          const p3 = sample(seg + 2, c, axis);
          const spline = 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (3 * p1 - p0 - 3 * p2 + p3) * t2 * t);
          // Between fixed steps the whole cloth rides along with the nape.
          vertices[out + axis] = spline + (axis === 0 ? drift.x : axis === 1 ? drift.y : drift.z);
        }
      }
    }
    // Gathered at the nape, slightly narrowed at the tail.
    for (let k = 0; k < drawn; k++) {
      const s = k / (drawn - 1);
      const width = clamp(0.45 + s * 7, 0, 1) * (1 - 0.35 * clamp((s - 0.8) / 0.2, 0, 1));
      const l = k * 6;
      for (let axis = 0; axis < 3; axis++) {
        const mid = (vertices[l + axis]! + vertices[l + 3 + axis]!) / 2;
        const half = (vertices[l + 3 + axis]! - vertices[l + axis]!) / 2;
        vertices[l + axis] = mid - half * width;
        vertices[l + 3 + axis] = mid + half * width;
      }
    }
    for (let k = 0; k < drawn; k++) {
      const a = Math.max(k - 1, 0) * 6;
      const b = Math.min(k + 1, drawn - 1) * 6;
      const l = k * 6;
      const ax = vertices[b]! + vertices[b + 3]! - vertices[a]! - vertices[a + 3]!;
      const ay = vertices[b + 1]! + vertices[b + 4]! - vertices[a + 1]! - vertices[a + 4]!;
      const az = vertices[b + 2]! + vertices[b + 5]! - vertices[a + 2]! - vertices[a + 5]!;
      const cx = vertices[l + 3]! - vertices[l]!;
      const cy = vertices[l + 4]! - vertices[l + 1]!;
      const cz = vertices[l + 5]! - vertices[l + 2]!;
      const nx = ay * cz - az * cy;
      const ny = az * cx - ax * cz;
      const nz = ax * cy - ay * cx;
      const len = Math.hypot(nx, ny, nz) || 1;
      for (let c = 0; c < 2; c++) {
        normals[l + c * 3] = nx / len;
        normals[l + c * 3 + 1] = ny / len;
        normals[l + c * 3 + 2] = nz / len;
      }
    }
    position.needsUpdate = true;
    normalAttribute.needsUpdate = true;
  };

  return {
    update({ time, craft }, dt) {
      // Each frame continues from where the cloth was last pinned, not from where the nape was last drawn.
      pinBefore.copy(pinStepped);
      rightBefore.copy(rightStepped);
      readAnchor();
      if (!primed || pin.distanceTo(pinBefore) > 6 + 90 * dt) {
        primed = true;
        pinBefore.copy(pin);
        rightBefore.copy(right);
        lay();
        pinStepped.copy(pin);
        rightStepped.copy(right);
      }
      toHull.copy(hull.matrixWorld).invert();
      for (let k = 0; k < panels.length; k++) toPanel[k]!.copy(panels[k]!.node.matrixWorld).invert();
      debt += dt;
      const steps = Math.min(Math.floor(debt / STEP), MAX_STEPS);
      debt = steps === MAX_STEPS ? 0 : debt - steps * STEP;
      carried.subVectors(pin, pinBefore).divideScalar(Math.max(steps, 1));
      for (let s = 1; s <= steps; s++) {
        const f = s / steps;
        pinAt.lerpVectors(pinBefore, pin, f);
        rightAt.lerpVectors(rightBefore, right, f).normalize();
        lag.subVectors(pin, pinAt);
        for (let c = 0; c < 2; c++) {
          const side = (c - 0.5) * WIDTH;
          pos[c * 3] = pinAt.x + rightAt.x * side;
          pos[c * 3 + 1] = pinAt.y + rightAt.y * side;
          pos[c * 3 + 2] = pinAt.z + rightAt.z * side;
        }
        updateFaceNormals();
        integrate(time - (steps - s) * STEP, Math.sin(craft.yaw) * GLIDE, Math.cos(craft.yaw) * GLIDE);
        solve();
        collide();
      }
      if (steps > 0) {
        pinStepped.copy(pin);
        rightStepped.copy(right);
      }
      drift.subVectors(pin, pinStepped);
      draw();
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
