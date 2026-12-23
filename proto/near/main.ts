// The near view of World I: the observing ledge at the foot of the cradle, built from the Meridian modules and lit by
// the water-sky-air pipeline. /cyberworlds/proto/near/?view=target  (window.near drives it from proto/near/shoot.mjs)
import {
  BoxGeometry,
  BufferGeometry,
  Color,
  DirectionalLight,
  type CompressedArrayTexture,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  Sphere,
  type Texture,
  Vector3,
  Vector4,
  WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { Pipeline, SKY_FRAG, SKY_VERT, type PassName } from '../air/pipeline';
import { solidMaterial } from '../air/surface';
import { QUALITY, WORLDS as AIRS, type AirSettings } from '../air/worlds';
import { glassMaterial, nearMaterial, paintWeeps, type WeepSource } from './material';
import { MERIDIAN } from './preset';

const params = new URLSearchParams(location.search);
const quality = QUALITY[params.get('q') === 'medium' ? 'medium' : 'high'];
const deg = Math.PI / 180;
// Low hard sun from the south-west; the north face of the cradle stands in its own shade.
const base = AIRS[1];
const air: AirSettings = {
  ...base,
  sun: { ...base.sun, azimuth: 128 * deg, elevation: 7 * deg },
  // An overcast north sky: warm grey, not blue.
  ambient: [0.42, 0.42, 0.42],
  ground: [0.1, 0.1, 0.095],
  deck: base.deck ? { ...base.deck, coverage: 0.78, albedo: [0.62, 0.62, 0.62] } : null,
  // Black mirror water: deep, calm, almost no fine chop.
  water: { ...base.water, absorb: [0.55, 0.32, 0.3], scatter: [0.0008, 0.0012, 0.0012], ripple: 0.22, wind: 0.6, swell: { amplitude: 0.04, length: 90, heading: 1.2 } },
  haze: { ...base.haze, extinction: [1.5e-4, 1.6e-4, 1.7e-4], height: 260 },
  grade: { ...base.grade, exposure: 0.62, saturation: 0.82, shadows: [1.0, 0.99, 0.97], highlights: [1.04, 1.0, 0.94] },
};

const canvas = document.querySelector('canvas')!;
const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.autoClear = false;
const pipeline = new Pipeline(renderer, quality);
const shared = pipeline.shared;

// ---------------------------------------------------------------- where things stand
// The wall is an arc of radius R about a centre on the sea side: s is metres along it, out is metres off its face.
const R = 1400;
const CENTRE = new Vector3(0, 0, -R);
/** Before 0 and past STRAIGHT metres the wall runs on straight into the haze. */
const STRAIGHT = 500;
const wallAt = (s: number, out = 0, y = 0) => {
  const c = Math.min(Math.max(s, 0), STRAIGHT);
  const t = c / R;
  const run = s - c;
  return new Vector3(R * Math.sin(t) - Math.sin(t) * out + Math.cos(t) * run, y, -R + R * Math.cos(t) - Math.cos(t) * out - Math.sin(t) * run);
};
/** Local x along the wall (toward smaller s), y up, z out of the face toward the sea. */
const frameAt = (s: number, out = 0, y = 0) => new Matrix4().makeRotationY(Math.min(Math.max(s, 0), STRAIGHT) / R + Math.PI).setPosition(wallAt(s, out, y));

const loader = new GLTFLoader();
const ktx = new KTX2Loader().setTranscoderPath('/cyberworlds/node_modules/three/examples/jsm/libs/basis/').detectSupport(renderer);
const model = async (name: string) => {
  const g = await loader.loadAsync(new URL(`../../public/models/meridian/${name}.glb`, import.meta.url).href);
  const nodes: Record<string, { geometry: BufferGeometry; extras: Record<string, any> }> = {};
  g.scene.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const geo = o.geometry as BufferGeometry;
    geo.setAttribute('aKind', geo.getAttribute('_kind'));
    geo.setAttribute('aEdge', geo.getAttribute('_edge'));
    geo.deleteAttribute('_kind');
    geo.deleteAttribute('_edge');
    nodes[o.name] = { geometry: geo, extras: o.userData ?? {} };
  });
  return nodes;
};
const tex = async (name: string) => {
  const t = (await ktx.loadAsync(new URL(`../surface/tex/${name}.ktx2`, import.meta.url).href)) as Texture;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  t.wrapS = t.wrapT = RepeatWrapping;
  t.needsUpdate = true;
  return t;
};

const [ledgeLamp, post, craft, lamp, door, seat, bay, worldTex, trimTex, historyTex] = await Promise.all([
  model('ledge-lamp'),
  model('mooring-post'),
  model('long-craft'),
  model('rim-lamp'),
  model('oval-door'),
  model('seat'),
  model('cradle-bay'),
  tex('world-1'),
  tex('trim-stone'),
  tex('history'),
]);

// ---------------------------------------------------------------- placements
const bays = [-60, 0, 60, 120, 180, 240, 300].map((s) => frameAt(s));
const LAMP_Y = 20.5;
const lampsAt: { m: Matrix4; s: number; lit: boolean }[] = [];
for (let i = 0; i < 28; i++) {
  const s = -56 + i * 14;
  lampsAt.push({ m: frameAt(s, 0.02, LAMP_Y), s, lit: i < 5 });
}
const seatsAt: Matrix4[] = [];
for (let i = 0; i < 12; i++) {
  const s = -30 + i * 13 + Math.sin(i * 2.1) * 1.2;
  const m = frameAt(s, 10.5 + Math.sin(i * 1.7) * 1.4, 2.02).multiply(new Matrix4().makeRotationY(Math.PI - 0.9 + Math.sin(i * 3.3) * 0.08));
  seatsAt.push(m);
}
const SLOPE = 34.5 * deg;
const doorsAt = [-18, 66, 150].map((s) => frameAt(s, 2.65, 4.1).multiply(new Matrix4().makeRotationX(-SLOPE)));

// ---------------------------------------------------------------- the runs, from every fitting's weep sources
const sources: WeepSource[] = [];
const v = new Vector3();
const addWeeps = (extras: Record<string, any>, m: Matrix4, rust: number) => {
  for (const [x, y, width, strength] of (extras.weeps ?? []) as number[][]) {
    v.set(x!, y!, 0).applyMatrix4(m);
    sources.push({ x: v.x, y: v.y, width: width!, strength: strength!, rust });
  }
};
bays.forEach((m) => addWeeps(bay.bay!.extras, m, 0.8));
lampsAt.forEach(({ m }) => addWeeps(lamp.frame!.extras, m, 1));
doorsAt.forEach((m) => addWeeps(door.door!.extras, m, 0.7));
// Every lamp also weeps from its lowest dogs, and the conduit clips drip between them.
lampsAt.forEach(({ m }) => {
  for (const x of [-1.9, 1.9, -5, 5]) {
    v.set(x, Math.abs(x) > 3 ? -3.05 : -2.2, 0).applyMatrix4(m);
    sources.push({ x: v.x, y: v.y, width: 0.3, strength: 0.55, rust: 1 });
  }
});
const weepRect = new Vector4(-100, -4, 420, 64);
const weep = paintWeeps(sources, weepRect, [CENTRE.x, CENTRE.z, R]);

// ---------------------------------------------------------------- materials and meshes
const surface = nearMaterial(
  { world: worldTex as CompressedArrayTexture, trim: trimTex as CompressedArrayTexture, history: historyTex },
  MERIDIAN,
  shared,
  weep,
  quality.name !== 'high',
);
const lampCol = new Color(7.5, 3.9, 1.25);
const glass = glassMaterial(shared, lampCol, 0.55);
const smallGlass = glassMaterial(shared, lampCol.clone().multiplyScalar(0.7), 0.4);

const near = new Group();
const stats: Record<string, { tris: number; count: number }> = {};
let seedN = 1;
function instanced(name: string, geometry: BufferGeometry, material: Material, mats: Matrix4[], feat?: number[], lit?: boolean[]) {
  const mesh = new InstancedMesh(geometry, material, mats.length);
  const seeds = new Float32Array(mats.length);
  const feats = new Float32Array(mats.length * 4);
  mats.forEach((m, i) => {
    mesh.setMatrixAt(i, m);
    seeds[i] = (seedN++ * 0.6180339) % 1 * 97;
    if (feat) feats.set(feat, i * 4);
  });
  geometry.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 1));
  geometry.setAttribute('aFeat', new InstancedBufferAttribute(feats, 4));
  if (lit) geometry.setAttribute('aLit', new InstancedBufferAttribute(new Float32Array(lit.map((l) => (l ? 1 : 0))), 1));
  mesh.frustumCulled = false;
  near.add(mesh);
  stats[name] = { tris: (geometry.index!.count / 3) * mats.length, count: mats.length };
  return mesh;
}

const nearLamps = lampsAt.filter((l) => l.s < 150);
const farLamps = lampsAt.filter((l) => l.s >= 150);
instanced('cradle-bay', bay.bay!.geometry, surface, bays, bay.bay!.extras.feat);
instanced('rim-lamp', lamp.frame!.geometry, surface, nearLamps.map((l) => l.m), lamp.frame!.extras.feat);
instanced('rim-lamp glass', lamp.glass!.geometry, glass, nearLamps.map((l) => l.m), undefined, nearLamps.map((l) => l.lit));
instanced('rim-lamp far', lamp['frame-far']!.geometry, surface, farLamps.map((l) => l.m), lamp['frame-far']!.extras.feat);
instanced('rim-lamp far glass', lamp['glass-far']!.geometry, glass, farLamps.map((l) => l.m), undefined, farLamps.map((l) => l.lit));
instanced('seat', seat.seat!.geometry, surface, seatsAt, [0, 0, 0, 0]);
instanced('oval-door', door.door!.geometry, surface, doorsAt, door.door!.extras.feat);
instanced('oval-door glass', door.glass!.geometry, smallGlass, doorsAt, undefined, [true, true, false]);

// The harbour's small things: lamps along the foot of the face, posts on the ledge nose, craft moored off it.
const ledgeLampsAt: Matrix4[] = [];
for (let i = 0; i < 26; i++) ledgeLampsAt.push(frameAt(-44 + i * 7.3, 5.6 + Math.sin(i * 1.3) * 0.3, 2.12));
const postsAt: Matrix4[] = [];
for (let i = 0; i < 10; i++) postsAt.push(frameAt(-40 + i * 19 + Math.sin(i) * 2, 22.6, 1.93).multiply(new Matrix4().makeRotationY(i * 1.1)));
const craftAt = [
  frameAt(-6, 26.8, -0.3).multiply(new Matrix4().makeRotationY(0.08)),
  frameAt(52, 26.5, -0.3).multiply(new Matrix4().makeRotationY(-0.05)),
  frameAt(118, 27.4, -0.3).multiply(new Matrix4().makeRotationY(0.12)),
];
instanced('ledge-lamp', ledgeLamp.lamp!.geometry, surface, ledgeLampsAt, ledgeLamp.lamp!.extras.feat);
instanced('ledge-lamp glass', ledgeLamp.glass!.geometry, smallGlass, ledgeLampsAt, undefined, ledgeLampsAt.map((_, i) => i % 5 !== 3));
instanced('mooring-post', post.post!.geometry, surface, postsAt, post.post!.extras.feat);
instanced('long-craft', craft.craft!.geometry, surface, craftAt, [0, 0, 0, 0]);

// The rim beyond the bays: the same face rising and leaning out over the sea as the ring climbs away.
function rimSweep() {
  const pos: number[] = [];
  const idx: number[] = [];
  const S = 96;
  const H = 18;
  const top = (s: number) => 58 + 340 * Math.pow(Math.min(1, Math.max(0, (s + 90) / 3090)), 1.6) + Math.max(0, -90 - s) * 0.12;
  const out = (h: number) => 1.7 + 10 * Math.pow(Math.max(0, h - 40) / 420, 2);
  for (let i = 0; i <= S; i++) {
    const s = -3000 + (6000 * i) / S;
    for (let j = 0; j <= H; j++) {
      const foot = s > 330 || s < -90 ? -3 : 40;
      const h = foot + (top(s) - foot) * (j / H);
      const p = wallAt(s, out(h), h);
      pos.push(p.x, p.y, p.z);
    }
    // the rim's top runs back 120 m
    const tp = wallAt(s, out(top(s)) - 120, top(s) + 2);
    pos.push(tp.x, tp.y, tp.z);
  }
  const row = H + 2;
  for (let i = 0; i < S; i++)
    for (let j = 0; j < row - 1; j++) {
      const a = i * row + j;
      idx.push(a, a + 1, a + row, a + 1, a + row + 1, a + row);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const n = pos.length / 3;
  g.setAttribute('uv', new Float32BufferAttribute(new Float32Array(n * 2).fill(0.5), 2));
  g.setAttribute('aKind', new Float32BufferAttribute(new Float32Array(n), 1));
  g.setAttribute('aEdge', new Float32BufferAttribute(new Float32Array(n * 2), 2));
  return g;
}
const rim = instanced('rim sweep', rimSweep(), surface, [new Matrix4()], [0, 0, 0, 0]);

// Lamp light on the wall around the lit ones, mirrored with everything else.
for (const l of lampsAt.filter((x) => x.lit)) {
  const p = new Vector3(0, -0.2, 2.2).applyMatrix4(l.m);
  const light = new PointLight(new Color(1.0, 0.62, 0.3), 60, 34, 2);
  light.position.copy(p);
  near.add(light);
}

const bed = new Mesh(new PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), solidMaterial(shared, [0.05, 0.052, 0.05], { bed: true }));
bed.position.y = -14;
bed.frustumCulled = false;

const root = new Group();
root.add(near, bed);
const casters = new Group();
root.add(casters);
pipeline.setWorld(air, { group: root, casters, bounds: new Sphere(new Vector3(100, 60, -60), 500), route: [[0, -40]], update: () => {} });

// Image light: the sky the ledge can see. The wall and the ring shut out the south, so it gets the north sky and
// the dim bounce off the wall; the sun disc itself stays out of it.
{
  const s = new Scene();
  const sky = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ uniforms: { ...shared, uPx: { value: 0.002 } }, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, depthTest: false, depthWrite: false }));
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  const wall = new Mesh(new BoxGeometry(6000, 3000, 10), new MeshBasicMaterial({ color: new Color(0.2, 0.19, 0.17) }));
  wall.position.set(0, 1500, 28);
  const disc = shared.uSunDisc!.value;
  shared.uSunDisc!.value = 0;
  s.add(sky, wall);
  const pm = new PMREMGenerator(renderer);
  pipeline.scene.environment = pm.fromScene(s, 0.03, 0.1, 10000).texture;
  pipeline.scene.environmentIntensity = 1.35;
  shared.uSunDisc!.value = disc;
}

// ---------------------------------------------------------------- the module sheet: every module once, turned, by daylight
const sheet = new Group();
sheet.visible = false;
root.add(sheet);
const sun = new DirectionalLight(new Color(1.0, 0.86, 0.68), 3.2);
sun.visible = false;
root.add(sun, sun.target);
async function buildSheet() {
  const extra = await Promise.all(['slat-shoe', 'pinion-house', 'hull-frame', 'tool-row', 'walkway'].map(model));
  const [shoe, pinion, hull, tools, walk] = extra as typeof extra;
  const items: [string, BufferGeometry, Material, number][] = [
    ['rim-lamp', lamp.frame!.geometry, surface, 7],
    ['', lamp.glass!.geometry, glass, 0],
    ['oval-door', door.door!.geometry, surface, 5],
    ['', door.glass!.geometry, smallGlass, 0],
    ['seat', seat.seat!.geometry, surface, 8],
    ['cradle-bay', bay.bay!.geometry, surface, 66],
    ['slat-shoe', shoe!.shoe!.geometry, surface, 9],
    ['', shoe!.earglass!.geometry, smallGlass, 0],
    ['slat-end', shoe!['slat-end']!.geometry, surface, 16],
    ['pinion-house', pinion!.house!.geometry, surface, 52],
    ['', pinion!.eye!.geometry, glass, 0],
    ['hull-frame', hull!.hull!.geometry, surface, 21],
    ['tool-row', tools!.tools!.geometry, surface, 6],
    ['walkway', walk!.walk!.geometry, surface, 33],
    ['ledge-lamp', ledgeLamp.lamp!.geometry, surface, 3],
    ['', ledgeLamp.glass!.geometry, smallGlass, 0],
    ['mooring-post', post.post!.geometry, surface, 3],
    ['long-craft', craft.craft!.geometry, surface, 11],
  ];
  let x = 0;
  const out: { name: string; x: number; width: number; mesh: InstancedMesh[] }[] = [];
  for (const [name, geo, mat, width] of items) {
    if (!geo.getAttribute('aSeed')) {
      geo.setAttribute('aSeed', new InstancedBufferAttribute(new Float32Array([3.7]), 1));
      geo.setAttribute('aFeat', new InstancedBufferAttribute(new Float32Array(4), 4));
    }
    if (!geo.getAttribute('aLit')) geo.setAttribute('aLit', new InstancedBufferAttribute(new Float32Array(geo.getAttribute('aSeed').count).fill(1), 1));
    const mesh = new InstancedMesh(geo, mat, 1);
    mesh.frustumCulled = false;
    sheet.add(mesh);
    if (name) out.push({ name, x: x + width / 2, width, mesh: [mesh] });
    else out[out.length - 1]!.mesh.push(mesh);
    if (name) x += width + 4;
  }
  return out;
}
const sheetItems = await buildSheet();
const SHEET_AT = new Vector3(-2600, 3, -900);

// ---------------------------------------------------------------- camera and views
const camera = new PerspectiveCamera(50, innerWidth / innerHeight, 0.3, 40000);
const VIEWS: Record<string, { pos: Vector3; look: Vector3; fov: number }> = {
  target: { pos: wallAt(-62, 36, 5.5), look: wallAt(70, 4, 12), fov: 50 },
  ledge: { pos: wallAt(-8, 16, 3.6), look: wallAt(40, 3, 6), fov: 60 },
  lamp: { pos: wallAt(-30, 9, 19), look: wallAt(-42, 0, 20), fov: 45 },
  high: { pos: wallAt(400, 2600, 1400), look: wallAt(400, 0, 0), fov: 60 },
  seat: { pos: wallAt(-2, 18, 6.5), look: wallAt(8, 9, 2.5), fov: 50 },
};
function setView(pos: Vector3, look: Vector3, fov: number) {
  camera.position.copy(pos);
  camera.lookAt(look);
  camera.fov = fov;
  camera.updateProjectionMatrix();
}
const first = VIEWS[params.get('view') ?? 'target'] ?? VIEWS.target!;
setView(first.pos, first.look, first.fov);

function resize() {
  const w = innerWidth * renderer.getPixelRatio();
  const h = innerHeight * renderer.getPixelRatio();
  renderer.setSize(innerWidth, innerHeight, false);
  canvas.style.width = `${innerWidth}px`;
  canvas.style.height = `${innerHeight}px`;
  pipeline.setSize(w, h);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
resize();
addEventListener('resize', resize);

let time = 40;
const frame = (dt: number) => {
  time += dt;
  pipeline.render(camera, time, dt, { x: camera.position.x, z: camera.position.z, heading: 0, onWater: false, halfLength: 1.9 });
};
let auto = !params.has('script');
let last = performance.now();
const loop = (now: number) => {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  if (auto) frame(dt);
  requestAnimationFrame(loop);
};
requestAnimationFrame(loop);

const median = (a: number[]) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]! : 0);
declare global {
  interface Window {
    near: unknown;
  }
}
window.near = {
  ready: true,
  stats,
  views: Object.keys(VIEWS),
  view(name: string) {
    const v = VIEWS[name]!;
    setView(v.pos, v.look, v.fov);
  },
  /** A camera at s along the wall, out metres off its face, y up, looking along yaw (0 = along the wall) and pitch. */
  place(s: number, out: number, y: number, yaw: number, pitch: number, fov = 55) {
    const pos = wallAt(s, out, y);
    const t = Math.min(Math.max(s, 0), STRAIGHT) / R;
    const along = new Vector3(Math.cos(t), 0, -Math.sin(t));
    const off = new Vector3(-Math.sin(t), 0, -Math.cos(t));
    const dir = along.multiplyScalar(Math.cos(yaw)).add(off.multiplyScalar(Math.sin(yaw))).normalize();
    dir.y = Math.tan(pitch);
    setView(pos, pos.clone().add(dir), fov);
  },
  step(seconds: number, dt = 1 / 60) {
    for (let t = 0; t < seconds - 1e-6; t += dt) frame(dt);
  },
  /** Hides the near scene: the empty world the budget is measured against. */
  /** Shows module i alone at the sheet place, turned by yaw, lit by a low south-west sun. */
  sheet(i: number, yaw: number) {
    const it = sheetItems[i]!;
    near.visible = false;
    rim.visible = false;
    sheet.visible = true;
    sun.visible = true;
    sheet.children.forEach((c) => (c.visible = false));
    const m = new Matrix4().makeRotationY(yaw).setPosition(SHEET_AT);
    for (const mesh of it.mesh) {
      mesh.visible = true;
      mesh.setMatrixAt(0, m);
      mesh.instanceMatrix.needsUpdate = true;
    }
    const d = Math.max(4, it.width * 1.25);
    sun.position.copy(SHEET_AT).add(new Vector3(-0.55, 0.45, 0.7).multiplyScalar(100));
    sun.target.position.copy(SHEET_AT);
    setView(SHEET_AT.clone().add(new Vector3(0.25 * d, 0.32 * d + 1, -0.95 * d)), SHEET_AT.clone().add(new Vector3(0, it.width * 0.18, 0)), 40);
    return it.name;
  },
  sheetCount: sheetItems.length,
  empty(on: boolean) {
    near.visible = !on;
    rim.visible = !on;
  },
  read() {
    return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, camera: camera.position.toArray() };
  },
  async profile(frames = 60) {
    renderer.info.autoReset = false;
    pipeline.timers.enabled = true;
    pipeline.timers.reset();
    let calls = 0;
    let tris = 0;
    for (let i = 0; i < frames; i++) {
      renderer.info.reset();
      frame(1 / 60);
      calls = renderer.info.render.calls;
      tris = renderer.info.render.triangles;
      await new Promise((r) => requestAnimationFrame(r));
    }
    for (let i = 0; i < 10; i++) {
      await new Promise((r) => requestAnimationFrame(r));
      pipeline.timers.poll();
    }
    pipeline.timers.enabled = false;
    renderer.info.autoReset = true;
    const out: Partial<Record<PassName | 'total', number>> = {};
    let total = 0;
    for (const [k, v] of Object.entries(pipeline.timers.samples)) {
      const m = median(v);
      out[k as PassName] = +m.toFixed(3);
      total += m;
    }
    out.total = +total.toFixed(3);
    return { available: pipeline.timers.available, ms: out, calls, triangles: tris };
  },
};
