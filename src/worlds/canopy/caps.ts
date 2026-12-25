import { BufferGeometry, DoubleSide, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial } from 'three';
import type { Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import { hash2 } from '../../sim/math';
import type { Vec3 } from '../../sim/world/space';
import { groundAt, type Land } from './land';
import { GARDEN, type GardenUniforms } from './light';
import { lesserRadius, trunkAxis, trunkRadius } from './solids';

const TAU = Math.PI * 2;
/** Rings of them on the banks, and out to where, metres from the seeds. */
const FAIRY = 190, OUT = 800;

/** One cap: where it grows, how wide it is, which way is out from what it grows on, and whether it is a shelf on bark. */
export interface Cap { at: [x: number, y: number, z: number, size: number]; grows: [turn: number, shelf: number] }

/** Fungi of the wood: rings of them on the banks, close to the water, and shelves that wind up the trunks round the seeds. */
export function sow(land: Land, seeds: readonly Vec3[]): Cap[] {
  const near = (x: number, z: number) => Math.min(...seeds.map((s) => Math.hypot(x - s.x, z - s.z)));
  const caps: Cap[] = [];
  for (let i = 0; i < FAIRY * 14 && caps.length < FAIRY * 7; i++) {
    const seed = seeds[i % seeds.length]!, a = TAU * hash2(i, 1), away = OUT * hash2(i, 2) ** 0.8;
    const cx = seed.x + away * Math.cos(a), cz = seed.z + away * Math.sin(a), high = groundAt(land, cx, cz);
    if (high < 0.2 || high > 7 || Math.hypot(cx, cz) < 300) continue;
    for (let k = 0; k < 11; k++) {
      const own = hash2(i, 10 + k), b = TAU * hash2(i, 30 + k), out = 1.2 + 5.5 * hash2(i, 50 + k);
      const x = cx + out * Math.cos(b), z = cz + out * Math.sin(b), size = 0.3 + 1.1 * own ** 3, y = groundAt(land, x, z);
      if (y > 0.2) caps.push({ at: [x, y + size * 0.9, z, size], grows: [b, 0] });
    }
  }
  // Up a trunk they wind in one or two stairs, larger low down.
  const climb = (i: number, width: number, high: number, many: number, on: (y: number, a: number) => readonly [number, number, number]) => {
    const stairs = 1 + Math.floor(2.4 * hash2(i, 3)), steps = many + Math.floor(12 * hash2(i, 4)), way = hash2(i, 5) < 0.5 ? 1 : -1;
    for (let s = 0; s < stairs; s++) for (let k = 0; k < steps; k++) {
      const u = (k + 0.7 * hash2(i * 31 + s, 60 + k)) / steps, y = 5 + high * u ** 1.3, a = TAU * (hash2(i, 6 + s) + way * 0.42 * u);
      const [x, z, out] = on(y, a), size = width * (0.5 + 0.8 * hash2(i * 31 + s, 90 + k)) * (1.15 - 0.6 * u);
      caps.push({ at: [x + Math.cos(a) * (out - 0.2 * size), y, z + Math.sin(a) * (out - 0.2 * size), size], grows: [a, 1] });
    }
  };
  land.info.lesser.forEach((t, i) => {
    const away = near(...t.at), tall = t.top + 10;
    if (away < OUT) climb(i, 3.4, 130, away < 560 ? 26 : 8, (y, a) => [t.at[0], t.at[1], t.radius * lesserRadius(y / tall, a + (t.seed % 7))]);
  });
  land.info.great.forEach((t, i) => {
    if (near(...t.at) > OUT * 1.4) return;
    for (let k = 0; k < 4; k++) climb(1000 + i * 4 + k, 5, 220, 12, (y, a) => [...trunkAxis(t, y), trunkRadius(t, y, a)]);
  });
  return caps;
}

/** A cap a metre across the half on a stem: a dome, its gills, and the stem, `aGill` 1 where the light comes from. */
function cap(): BufferGeometry {
  const at: number[] = [], gill: number[] = [], index: number[] = [], around = 8;
  const rings = [[0.02, 0.52, 0], [0.62, 0.4, 0.1], [1, 0, 0.55], [0.22, 0.13, 1], [0.15, -1, 0.1]] as const;
  for (const [r, y, g] of rings) for (let i = 0; i <= around; i++) {
    at.push(r * Math.cos((i / around) * TAU), y, r * Math.sin((i / around) * TAU));
    gill.push(g);
  }
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < around; i++) {
    const j = k * (around + 1) + i;
    if (k) index.push(j, j + 1, j + around + 1);
    index.push(j + 1, j + around + 2, j + around + 1);
  }
  const g = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(at, 3)).setAttribute('aGill', new Float32BufferAttribute(gill, 1)).setIndex(index);
  g.computeVertexNormals();
  return g;
}

/**
 * The wood's own light. Asleep, each cap keeps a trace of it; as a seed wakes, its light runs out over the banks and up
 * the trunks and every cap it comes to flares and goes on shining, breathing slowly. At noon they turn to gold.
 */
export function caps(shared: Shared, garden: GardenUniforms, land: Land, seeds: readonly Vec3[]): { mesh: Mesh; noon: (share: number) => void } {
  const all = sow(land, seeds), one = cap(), uNoon = { value: 0 };
  const g = new InstancedBufferGeometry();
  for (const [name, a] of Object.entries(one.attributes)) g.setAttribute(name, a);
  g.setIndex(one.index);
  g.setAttribute('aAt', new InstancedBufferAttribute(new Float32Array(all.flatMap((c) => c.at)), 4));
  g.setAttribute('aGrows', new InstancedBufferAttribute(new Float32Array(all.flatMap((c) => c.grows)), 2));
  g.instanceCount = all.length;
  const mesh = new Mesh(g, new ShaderMaterial({
    uniforms: { ...shared, ...garden, uNoon }, side: DoubleSide,
    vertexShader: /* glsl */ `
      ${AIR}
      ${GARDEN}
      uniform float uReflect, uPlane, uPxPerRad, uNoon;
      attribute vec4 aAt;
      attribute vec2 aGrows;
      attribute float aGill;
      varying vec3 vP, vN;
      varying vec4 vLight;
      void main() {
        float own = fract(float(gl_InstanceID) * 0.618), d = distance(cameraPosition, aAt.xyz);
        // One too fine to be drawn steadily is drawn wider and dimmer.
        float grown = max(1.0, 1.7 * d / (aAt.w * uPxPerRad));
        vec3 p = position;
        // A shelf has no stem and leans out from the bark it grows on.
        if (aGrows.y > 0.5) { p.y = max(p.y, 0.0) * 0.75; p.x *= 1.15; p.y -= 0.16 * p.x; }
        else p.x += 0.22 * p.y * (own - 0.5);
        p *= aAt.w * min(grown, 6.0);
        vN = normal;
        float c = cos(aGrows.x), s = sin(aGrows.x);
        p.xz = mat2(c, s, -s, c) * p.xz;
        vN.xz = mat2(c, s, -s, c) * vN.xz;
        vec4 w = modelMatrix * vec4(aAt.xyz + p, 1.0);
        vP = w.xyz;
        if (uReflect > 0.5) vP.y = 2.0 * uPlane - vP.y;
        vec2 woken = waking(aAt.xyz);
        float shines = 0.26 + 1.55 * woken.y * (0.8 + 0.2 * sin(uTime * 0.9 + own * 40.0)) + 3.0 * woken.x;
        vec3 tint = mix(vec3(0.06, 0.92, 0.66), vec3(0.10, 0.50, 1.0), smoothstep(0.62, 0.95, own));
        vLight = vec4(mix(tint * shines, vec3(1.0, 0.66, 0.20) * 0.8, uNoon) / (grown * grown), aGill);
        gl_Position = projectionMatrix * viewMatrix * w;
        if (grown > 6.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${AIR}
      ${GARDEN}
      varying vec3 vP, vN;
      varying vec4 vLight;
      void main() {
        vec3 n = normalize(gl_FrontFacing ? vN : -vN);
        vec3 lit = starOn(vP, n, starSeen(vP)) + skyIn(vP) + airOn(vP, n) + uAmb * 0.5;
        // Light gathers in the gills and at the rim, and a little comes through the cap.
        vec3 c = mix(vec3(0.20, 0.17, 0.13), vec3(0.34, 0.33, 0.28), vLight.a) * lit + vLight.rgb * (0.10 + 1.25 * vLight.a * vLight.a);
        gl_FragColor = vec4(hazeTo(c, cameraPosition, vP), 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  return { mesh, noon: (share) => void (uNoon.value = share) };
}
