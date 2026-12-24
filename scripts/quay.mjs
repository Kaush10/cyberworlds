// Reads the harbour as it was built (public/harbour: bay.glb, harbour.json) and writes down where its people can go:
// src/sim/quay.json. The ways worn into it come from the drawing (assets/blender/harbour/ways.json). Run it again whenever the harbour is built again; tests/bay.test.ts fails until it has been.
//
//   node scripts/quay.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/** The foot line of the bay: an arc about (x, z). A place is u metres along it from its middle, v metres out to sea. */
const ARC = { x: 930, z: -1150, radius: 1000 };
/** Metres between one reading and the next, along and out, and how far out to look. */
const STEP = 0.5;
const OUT = 80;
/** What stands between these heights over the quay is in the way of a body. */
const LOW = 0.35;
const HIGH = 6;
/** The ledges' foot, and how far out a door can stand: what is further out stands free on the quay. */
const WALL = 3.5;
const NEAR = 10;
const WAYS = new URL('../assets/blender/harbour/ways.json', import.meta.url);

const toPlace = (x, z) => [Math.atan2(x - ARC.x, z - ARC.z) * ARC.radius, ARC.radius - Math.hypot(x - ARC.x, z - ARC.z)];

/** How much room a leaning lamp takes on the ground, metres from its foot. */
const LAMP = 0.3;

export async function readQuay(folder) {
  const { lamps } = JSON.parse(await readFile(`${folder}/harbour.json`, 'utf8'));
  const ways = JSON.parse(await readFile(WAYS, 'utf8'));
  const bytes = await readFile(`${folder}/bay.glb`);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  gltf.scene.updateMatrixWorld(true);

  // Every triangle that could matter, as three corners in (u, v, height), and whether it is paving.
  const tris = [];
  let from = Infinity;
  let to = -Infinity;
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const paving = o.material.name === 'paving';
    const p = o.geometry.getAttribute('position');
    const index = o.geometry.index;
    const at = (i) => {
      const w = o.localToWorld(o.position.clone().set(p.getX(i), p.getY(i), p.getZ(i)));
      return [...toPlace(w.x, w.z), w.y];
    };
    const points = Array.from({ length: p.count }, (_, i) => at(i));
    for (let t = 0; t < (index?.count ?? p.count); t += 3) {
      const abc = [0, 1, 2].map((k) => points[index ? index.getX(t + k) : t + k]);
      if (Math.max(...abc.map((c) => c[1])) < -2 || Math.min(...abc.map((c) => c[1])) > OUT || Math.min(...abc.map((c) => c[2])) > 9 || Math.max(...abc.map((c) => c[2])) < 1.8) continue;
      tris.push({ paving, abc });
      if (paving) for (const c of abc) [from, to] = [Math.min(from, c[0]), Math.max(to, c[0])];
    }
  });

  const cols = Math.floor((to - from) / STEP);
  const rows = Math.floor((OUT + 2) / STEP);
  const floor = new Float32Array(cols * rows).fill(-1);
  const blocked = new Uint8Array(cols * rows);
  const u = (i) => from + (i + 0.5) * STEP;
  const v = (j) => -2 + (j + 0.5) * STEP;
  /** Calls `each` with the height of a triangle over every reading it covers. */
  const over = ([a, b, c], each) => {
    const det = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
    const span = (k) => [Math.min(a[k], b[k], c[k]), Math.max(a[k], b[k], c[k])];
    const [u0, u1] = span(0);
    const [v0, v1] = span(1);
    for (let i = Math.max(0, Math.ceil((u0 - from) / STEP - 0.5)); i < cols && u(i) <= u1; i++)
      for (let j = Math.max(0, Math.ceil((v0 + 2) / STEP - 0.5)); j < rows && v(j) <= v1; j++) {
        const p = ((b[1] - c[1]) * (u(i) - c[0]) + (c[0] - b[0]) * (v(j) - c[1])) / det;
        const q = ((c[1] - a[1]) * (u(i) - c[0]) + (a[0] - c[0]) * (v(j) - c[1])) / det;
        if (p >= -1e-6 && q >= -1e-6 && p + q <= 1 + 1e-6) each(j * cols + i, p * a[2] + q * b[2] + (1 - p - q) * c[2]);
      }
  };
  for (const { paving, abc } of tris) if (paving) over(abc, (n, y) => { if (y < 3) floor[n] = Math.max(floor[n], y); });
  const ground = floor.reduce((a, y) => (y > 0 ? Math.min(a, y) : a), Infinity);
  // Things in the way: anything over the paving at a body's height, seen from above or, for steep faces, along their edges.
  for (const { paving, abc } of tris) {
    if (paving) continue;
    const hit = (n, y) => { if (y > ground + LOW && y < ground + HIGH) blocked[n] = 1; };
    over(abc, hit);
    for (let k = 0; k < 3; k++) {
      const [a, b] = [abc[k], abc[(k + 1) % 3]];
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / (STEP / 2)) + 1;
      if (n > 4000) continue;
      for (let s = 0; s <= n; s++) {
        const c = a.map((x, i) => x + ((b[i] - x) * s) / n);
        const [i, j] = [Math.floor((c[0] - from) / STEP), Math.floor((c[1] + 2) / STEP)];
        if (i >= 0 && i < cols && j >= 0 && j < rows) hit(j * cols + i, c[2]);
      }
    }
  }

  // The stone's edge: the last paving out from the wall. The doors: what stands forward of the ledges' foot, WALL metres out.
  const edge = [];
  const front = [];
  for (let i = 0; i < cols; i++) {
    let last = 0;
    let door = 0;
    for (let j = 0; j < rows; j++) {
      if (floor[j * cols + i] > 0) last = j;
      if (v(j) < NEAR && blocked[j * cols + i]) door = v(j) + STEP / 2;
    }
    edge.push([u(i), v(last) + STEP / 2]);
    front.push(door);
  }
  const doors = [];
  front.forEach((d, i) => {
    if (d <= WALL) return;
    const prev = doors.at(-1);
    if (prev && u(i) - prev[1] < STEP * 1.5) Object.assign(prev, [prev[0], u(i) + STEP / 2, Math.max(prev[2], d)]);
    else doors.push([u(i) - STEP / 2, u(i) + STEP / 2, d]);
  });

  // Things standing free on it: seats, bollards. Each patch of blocked readings becomes round posts along its length.
  const things = [];
  const seen = new Uint8Array(blocked);
  for (let n = 0; n < seen.length; n++) {
    if (!seen[n] || v(Math.floor(n / cols)) < NEAR || floor[n] <= 0) continue;
    const patch = [];
    const next = [n];
    seen[n] = 0;
    while (next.length) {
      const m = next.pop();
      const [i, j] = [m % cols, Math.floor(m / cols)];
      patch.push([u(i), v(j)]);
      for (let di = -1; di <= 1; di++)
        for (let dj = -1; dj <= 1; dj++) {
          const k = (j + dj) * cols + i + di;
          if (i + di < 0 || i + di >= cols || !seen[k] || v(j + dj) < NEAR || floor[k] <= 0) continue;
          seen[k] = 0;
          next.push(k);
        }
    }
    const lo = [0, 1].map((k) => Math.min(...patch.map((p) => p[k])) - STEP / 2);
    const hi = [0, 1].map((k) => Math.max(...patch.map((p) => p[k])) + STEP / 2);
    const long = hi[0] - lo[0] > hi[1] - lo[1] ? 0 : 1;
    const r = (hi[1 - long] - lo[1 - long]) / 2;
    const run = hi[long] - lo[long] - 2 * r;
    const many = Math.max(1, Math.ceil(run / r) + 1);
    for (let k = 0; k < many; k++) {
      const at = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2];
      if (many > 1) at[long] = lo[long] + r + (run * k) / (many - 1);
      things.push([...at, r]);
    }
  }

  // The lamps that stand on the quay itself; the ledges' are out of anyone's way.
  const low = lamps.flatMap(([, y], i) => (y < ground + 1 ? [i] : []));
  for (const i of low) things.push([...toPlace(lamps[i][0], lamps[i][2]), LAMP]);

  const slabs = [];
  floor.forEach((y, n) => y > ground + 0.05 && slabs.push([u(n % cols), v(Math.floor(n / cols)), y]));
  const least = (k) => slabs.reduce((m, s) => Math.min(m, s[k]), Infinity);
  const round = (x) => +x.toFixed(2);
  return {
    height: round(ground),
    slabs: { u: round(least(0)), v: round(least(1)), height: round(slabs.reduce((t, s) => t + s[2], 0) / slabs.length) },
    edge: corners(edge, 0.6).map((p) => p.map(round)),
    doors: doors.map((d) => d.map(round)),
    things: things.map((t) => t.map(round)),
    // The last of the things are lamps: which ones, in the harbour's own list.
    lamps: low,
    ways: ways.map((way) => way.map((p) => p.map(round))),
  };
}

/** The fewest corners of a line that pass within `off` of every point of it. */
function corners(line, off) {
  const [a, b] = [line[0], line.at(-1)];
  let far = 0;
  let at = 0;
  line.forEach((p, i) => {
    const d = Math.abs(p[1] - (a[1] + ((b[1] - a[1]) * (p[0] - a[0])) / (b[0] - a[0])));
    if (d > far) [far, at] = [d, i];
  });
  return far <= off ? [a, b] : [...corners(line.slice(0, at + 1), off).slice(0, -1), ...corners(line.slice(at), off)];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const quay = await readQuay(process.argv[2] ?? 'public/harbour');
  await writeFile('src/sim/quay.json', JSON.stringify(quay) + '\n');
  console.log(`src/sim/quay.json: ${quay.edge.length} corners, ${quay.doors.length} doors, ${quay.things.length} posts for what stands on it, ${quay.ways.length} worn ways`);
}
