import { AdditiveBlending, BackSide, Color, CylinderGeometry, DoubleSide, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh, PerspectiveCamera, PlaneGeometry, ShaderMaterial, Sphere, SphereGeometry, Vector2, Vector3, WebGLRenderer } from 'three';
import { type AirSettings, QUALITY } from '../../src/render/hours';
import { lampPoints, PATH, type Shared, SURFACE_VERT, stoneMaterial } from '../../src/render/matter';
import { AIR } from '../../src/render/optics';
import { type PassName, Pipeline, type Scenery } from '../../src/render/pipeline';
import { shellSea } from '../../src/voyager/light';
import { Voyager } from '../../src/voyager/model';
import { during, Life, type Moment, MOMENTS } from '../../src/voyager/life';
import { pose, type VoyagerPose } from '../../src/voyager/pose';
import { MERIDIAN_AIR } from '../../src/worlds/meridian/hours';
import { MeridianStage } from '../../src/worlds/meridian/stage';

/**
 * The Voyager judged where it lives: ?world=1 is World I as the game draws it, ?world=6 and ?world=3 are rough
 * stand-ins for the light of the Helios Forge (one white seam against black) and the Alabaster Zenith (dusk over cloud).
 * `window.voyager.shot` places it, poses it and stands the camera about it.
 */
const params = new URLSearchParams(location.search);
const world = params.get('world') ?? '1';
const renderer = new WebGLRenderer({ canvas: document.querySelector('canvas')!, antialias: false, powerPreference: 'high-performance', reversedDepthBuffer: true });
renderer.setPixelRatio(devicePixelRatio);
renderer.autoClear = false;
const pipeline = new Pipeline(renderer, QUALITY.high);
const { shared } = pipeline;
const camera = new PerspectiveCamera(50, innerWidth / innerHeight, 0.2, 120000);

const rand = (() => {
  let s = 4711;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
})();

const plain = (fragment: string, extra: object = {}): ShaderMaterial =>
  new ShaderMaterial({
    uniforms: { ...shared, uGrid: { value: 1 }, uInset: { value: 0 } },
    vertexShader: SURFACE_VERT,
    fragmentShader: `${AIR}${PATH}\nvoid main() { if (uReflect > 0.5 && vP.y < uPlane - 0.05) discard; vec3 n = normalize(vN); vec3 col = vec3(0.0); float alpha = 1.0;\n${fragment}\n gl_FragColor = vec4(airPath(col, vP), alpha); }`,
    ...extra,
  });

/** One white seam against black, over still black water. */
function forge(): { air: AirSettings; scenery: Scenery } {
  const group = new Group();
  const [R, y, z] = [600, 640, -1500];
  const sun = new Mesh(new SphereGeometry(R, 96, 64), plain('vec3 q = (vP - vec3(0.0, 640.0, -1500.0)) / 600.0; float s = 1.0 - smoothstep(0.03, 0.036, abs(q.x) * (0.8 + 0.5 * hash12(vec2(floor(q.y * 40.0), 1.0)))); col = vec3(0.006, 0.0065, 0.007) * (0.6 + noise2(q.xy * 40.0)) + step(0.0, q.z) * s * vec3(34.0, 35.0, 37.0);'));
  sun.position.set(0, y, z);
  const halo = new Mesh(new PlaneGeometry(R * 6, R * 6), plain('float r = length(vUv - 0.5) * 6.0; col = vec3(0.9, 0.95, 1.0) * (exp(-max(r - 1.0, 0.0) * 9.0) * 6.0 + exp(-max(r - 1.0, 0.0) * 1.6) * 0.16) * smoothstep(3.0, 2.0, r);'.replace('smoothstep(3.0, 2.0, r)', '(1.0 - smoothstep(2.0, 3.0, r))'), { transparent: true, blending: AdditiveBlending, depthWrite: false }));
  halo.position.set(0, y, z - 40);
  const bowl = new Mesh(new CylinderGeometry(3400, 2600, 620, 96, 1, true), stoneMaterial(shared, { albedo: [0.03, 0.03, 0.033] }));
  bowl.material.side = BackSide;
  bowl.position.set(0, 300, -400);
  const at: number[] = [];
  for (let i = 0; i < 3600; i++) {
    const a = rand() * Math.PI * 2;
    const h = Math.floor(rand() ** 1.5 * 12) * 48 + 12;
    const r = 2560 + (h / 620) * 780;
    at.push(Math.cos(a) * r, h, -400 + Math.sin(a) * r);
  }
  for (let i = 0; i < 260; i++) {
    const u = Math.acos(1 - 1.7 * rand());
    const v = rand() * Math.PI * 2;
    at.push(R * 1.004 * Math.sin(u) * Math.cos(v), y + R * 1.004 * Math.sin(u) * Math.sin(v), z + R * 1.004 * Math.cos(u));
  }
  group.add(sun, halo, bowl, lampPoints(shared, at, 6, new Color(5, 3.2, 1.6)), shellSea(shared));
  const quay = new Mesh(new CylinderGeometry(14, 14, 4, 6), stoneMaterial(shared, { albedo: [0.05, 0.05, 0.052], sheen: 0.4 }));
  quay.position.set(34, 0, -30);
  const lampPosts: number[] = [];
  for (let i = 0; i < 7; i++) lampPosts.push(22, 7, -10 - i * 22);
  group.add(quay, lampPoints(shared, lampPosts, 0.7, new Color(60, 50, 38)));
  const air: AirSettings = {
    ...MERIDIAN_AIR,
    name: 'seam',
    sun: { azimuth: -Math.PI / 2, elevation: 0.36, color: [1.5, 1.55, 1.65], size: 0.02, disc: 0, hidden: true },
    ambient: [0.05, 0.053, 0.06],
    ground: [0.008, 0.008, 0.009],
    haze: { extinction: [1.6e-4, 1.6e-4, 1.6e-4], height: 500, albedo: [0.7, 0.72, 0.75], g: 0.6 },
    sky: { file: 'sky/w1-overcast.jpg', sunU: 0, below: 2, gain: 1, grey: 1, tint: [0.11, 0.115, 0.125] },
    water: { ...MERIDIAN_AIR.water, ripple: 0.03, scatter: [0.0002, 0.0003, 0.0003] },
    weather: { falls: [], plumes: [] },
    grade: { exposure: 1.1, contrast: 0.4, saturation: 0.85, shadows: [1, 1, 1.02], highlights: [1, 1, 1], bloom: 0.08, vignette: 0.3 },
  };
  return { air, scenery: { group, shell: [group], bounds: new Sphere(new Vector3(0, 600, -1000), 3000), basin: [9000, 9000, 0, 60] } };
}

/** Dusk over a floor of cloud, among hanging things full of lit windows. The cloud lies over the renderer's sea. */
function zenith(): { air: AirSettings; scenery: Scenery } {
  const group = new Group();
  const cloud = new PlaneGeometry(16000, 16000, 320, 320).rotateX(-Math.PI / 2);
  const p = cloud.getAttribute('position');
  const lump = (x: number, z: number) => Math.abs(Math.sin(x * 0.011 + 1.7 * Math.sin(z * 0.006)) * Math.cos(z * 0.0125 + 1.3 * Math.sin(x * 0.0071)));
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [p.getX(i), p.getZ(i)];
    p.setY(i, 6 + 60 * Math.sqrt(lump(x, z)) + 26 * Math.sqrt(lump(x * 2.7 + 90, z * 2.9)) + 9 * lump(x * 7.1, z * 6.3));
  }
  cloud.computeVertexNormals();
  const floor = new Mesh(cloud, plain('float f = fbm2(vP.xz * 0.013); n = normalize(n + vec3(f - 0.5, 0.0, noise2(vP.zx * 0.02) - 0.5)); col = vec3(0.86) * (uAmb * (0.35 + 0.4 * n.y) + uSunCol * pow(max(dot(n, uSunDir) * 0.6 + 0.4, 0.0), 2.0) * 0.5) * (0.6 + 0.5 * f);'));
  const outline = Array.from({ length: 24 }, (_, i) => new Vector2(58 * Math.sin((i / 23) * Math.PI) ** 0.7 * (1 - (0.45 * i) / 23) + 0.2, -(i / 23) * 420));
  const pods = new InstancedMesh(
    new LatheGeometry(outline, 40),
    plain(
      'vec2 q = vec2(atan(vN.x, vN.z) * 26.0, vP.y / 3.4); vec2 c = floor(q * vec2(1.0, 1.0)); float w = step(0.42, hash12(c)) * step(0.22, fract(q.x)) * step(0.3, fract(q.y)); float strut = smoothstep(0.82, 0.9, abs(sin(vUv.x * 18.85 + sin(vP.y * 0.021) * 1.6))); vec3 e = uAmb * (0.5 + 0.5 * n.y) + uSunCol * max(dot(n, uSunDir), 0.0); col = mix(vec3(0.03) * e + w * vec3(3.4, 2.1, 0.95) * (0.3 + hash12(c + 4.0)), vec3(0.62, 0.57, 0.55) * e, strut);',
      { side: DoubleSide },
    ),
    9,
  );
  const m = new Matrix4();
  [[-190, 470, -420, 1], [40, 520, -760, 0.9], [270, 500, -520, 1.05], [420, 470, -980, 1], [-420, 520, -900, 1.1], [-620, 500, -380, 1.2], [160, 480, -1500, 1], [-160, 480, -1600, 1], [620, 480, -600, 1]].forEach(([x, y, z, s], i) => pods.setMatrixAt(i, m.makeScale(s!, s!, s!).setPosition(x!, y!, z!)));
  pods.frustumCulled = false;
  group.add(floor, pods);
  const air: AirSettings = {
    ...MERIDIAN_AIR,
    name: 'cloud',
    sun: { azimuth: -1.15, elevation: 0.09, color: [1.9, 1.25, 0.85], size: 0.0055, disc: 600 },
    ambient: [0.62, 0.66, 0.9],
    ground: [0.4, 0.42, 0.55],
    haze: { extinction: [1.5e-4, 1.5e-4, 1.6e-4], height: 260, albedo: [0.92, 0.84, 0.84], g: 0.55 },
    sky: { ...MERIDIAN_AIR.sky, gain: 1.5, tint: [1.05, 0.95, 0.98] },
    weather: { falls: [], plumes: [] },
  };
  return { air, scenery: { group, shell: [group], bounds: new Sphere(new Vector3(0, 300, -600), 1400), basin: [9000, 9000, 0, 60] } };
}

/** The bay's foot line: `v` metres out to sea from it. */
function bay(x: number, v: number, y: number): Vector3 {
  const a = Math.asin((x - 930) / 1000);
  const r = 1000 - v;
  return new Vector3(930 + r * Math.sin(a), y, -(1150 - r * Math.cos(a)));
}

/** Where it can stand: the place of its core, and its heading. */
const PLACES: Record<string, Record<string, { at: Vector3; heading: number }>> = {
  1: {
    quay: { at: bay(1300, 38, 3.8), heading: 1.35 },
    quayEast: { at: bay(1322, 42, 3.8), heading: 1.62 },
    water: { at: bay(1206, 233, 1.5), heading: 1.42 },
    near: { at: bay(1130, 60, 1.5), heading: 1.25 },
    air: { at: bay(1290, 420, 46), heading: 1.05 },
    dusk: { at: bay(1300, 38, 3.8), heading: 2.3 },
  },
  6: { water: { at: new Vector3(0, 1.5, 0), heading: 0 }, air: { at: new Vector3(0, 40, 0), heading: 0 } },
  3: { water: { at: new Vector3(0, 190, 0), heading: 0 }, air: { at: new Vector3(0, 190, 0), heading: 0 } },
};

let stage: MeridianStage | null = null;
let voyager: Voyager;
if (world === '1') {
  stage = await MeridianStage.load(shared);
  voyager = stage.voyager;
  stage.setHour(MERIDIAN_AIR);
  pipeline.setWorld(MERIDIAN_AIR, stage.scenery);
} else {
  const { air, scenery } = world === '6' ? forge() : zenith();
  voyager = await Voyager.load(shared as Shared);
  scenery.group.add(voyager.object);
  pipeline.setWorld(air, scenery);
}
let whole = false;
void pipeline.whole().then(() => (whole = true));

const FORMS: Record<string, VoyagerPose> = {
  water: pose({ water: 1 }),
  flight: pose({ flight: 1 }),
  rest: pose({ rest: 1 }),
};

export interface Shot {
  place: string;
  pose?: string | VoyagerPose;
  /** Seconds into the pose, where it is one of the moments of life.ts, and the way to what it is about. */
  t?: number;
  toward?: { yaw: number; pitch: number };
  /** The camera about it, in its own heading: metres to starboard, up from its core and behind. */
  eye: [number, number, number];
  /** What the camera looks at, in the same frame. */
  look?: [number, number, number];
  /** Field of view across the frame, degrees. */
  fov?: number;
  turn?: number;
  bank?: number;
  pitch?: number;
  /** Metres from the place, in its own heading: starboard, up, behind. */
  shift?: [number, number, number];
}
/** A scene of the film: what it does from its usual pose, and when. Everything eases by `to` over the scene. */
export interface Scene extends Shot {
  seconds: number;
  moment: Moment;
  from: number;
  until: number;
  /** Where the camera has got to by the end. */
  to: [number, number, number];
  /** Metres it leaps when the moment ends, and how far on. */
  leap?: [number, number];
}
/** The pass that lets it see its world, timed among the pipeline's. */
const OWN = 'voyager' as PassName;
let life = new Life();

/** Draws a scene t seconds in. Call it in order, dt apart. */
function play(s: Scene, t: number, dt: number): void {
  const w = t / s.seconds;
  const eye = s.eye.map((v, i) => v + (s.to[i]! - v) * w * w * (3 - 2 * w)) as Shot['eye'];
  const air = s.leap && t > s.until ? Math.min((t - s.until) / 2.6, 1) : 0;
  const spread = Math.min(air * 5, 1) * (1 - Math.max(air * 5 - 4, 0));
  const usual = pose({ water: s.pose === 'rest' ? 0 : 1 - spread, flight: spread, rest: s.pose === 'rest' ? 1 : 0 });
  const [up, on] = s.leap ?? [0, 0];
  const shift: Shot['eye'] = [0, up * 4 * air * (1 - air) + 0.04 * Math.sin(t * 1.9), -on * air];
  const look = (s.look ?? [0, 0, 0]).map((v, i) => v + shift[i]! * 0.75) as Shot['eye'];
  draw({ ...s, eye, look, shift, pitch: air > 0 ? 0.3 * (1 - 2 * air) * spread : 0, pose: life.step(usual, t >= s.from && t < s.until ? s.moment : null, dt, s.toward) }, dt);
}
let time = 0;
const up = new Vector3(0, 1, 0);

function draw(s: Shot, dt = 1 / 60): void {
  time += dt;
  const { at: from, heading } = PLACES[world]![s.place]!;
  const local = (v: readonly number[]) => new Vector3(...(v as [number, number, number])).applyAxisAngle(up, heading);
  const at = from.clone().add(local(s.shift ?? [0, 0, 0]));
  const p = typeof s.pose === 'object' ? s.pose : (FORMS[s.pose ?? 'water'] ?? during(s.pose as Moment, s.t ?? 1, s.toward));
  const own = { x: at.x, y: at.y, z: at.z, heading: heading + (s.turn ?? 0), pitch: s.pitch ?? 0, bank: s.bank ?? 0, pose: p };
  if (stage) {
    if (stage.update({ time, lean: 50, voyager: own, ears: [] })) pipeline.reshadow();
  } else {
    voyager.object.position.copy(at);
    voyager.object.rotation.set(own.pitch, own.heading, own.bank, 'YXZ');
    voyager.apply(p);
  }
  camera.position.copy(from).add(local(s.eye));
  camera.lookAt(from.clone().add(local(s.look ?? [0, 0, 0])));
  camera.aspect = innerWidth / innerHeight;
  camera.fov = (2 * Math.atan(Math.tan(((s.fov ?? 60) * Math.PI) / 360) / camera.aspect) * 180) / Math.PI;
  camera.updateProjectionMatrix();
  pipeline.timers.begin(OWN);
  voyager.light(renderer, pipeline.scene);
  pipeline.timers.end();
  pipeline.render(camera, time, dt, { x: at.x, z: at.z, heading: Math.atan2(-Math.cos(own.heading), -Math.sin(own.heading)), onWater: at.y < 1.8, halfLength: 2.4 });
}

renderer.setSize(innerWidth, innerHeight, false);
pipeline.setSize(innerWidth * devicePixelRatio, innerHeight * devicePixelRatio);

const median = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] ?? 0;

const api = {
  moments: MOMENTS,
  get ready() {
    return whole && pipeline.ready;
  },
  /** Draws a still until its light, its wake and the water have settled. */
  shot(s: Shot, frames = 14) {
    for (let i = 0; i < frames; i++) draw(s);
  },
  /**
   * What it costs, GPU ms: each pass with it less the same pass without it, and the pass that lets it see its world.
   * Many short blocks turn about, so that a card that speeds up or slows down does so for both.
   */
  async profile(s: Shot, blocks = 12, frames = 24) {
    const { timers } = pipeline;
    const seen: Record<string, number[]>[] = [{}, {}];
    timers.enabled = true;
    for (let b = 0; b < blocks * 2; b++) {
      voyager.near.visible = b % 2 === 0;
      timers.reset();
      timers.samples[OWN] = [];
      for (let i = 0; i < frames + 6; i++) {
        if (i < frames) draw(s);
        await new Promise((r) => requestAnimationFrame(r));
        timers.poll();
      }
      for (const [pass, ms] of Object.entries(timers.samples)) (seen[b % 2]![pass] ??= []).push(median(ms));
    }
    timers.enabled = false;
    voyager.near.visible = true;
    const cost = Object.entries(seen[0]!).map(([pass, ms]) => [pass, median(ms) - (pass === OWN ? 0 : median(seen[1]![pass]!))] as const);
    return Object.fromEntries([...cost, ['all', cost.reduce((sum, [, ms]) => sum + ms, 0)] as const].map(([k, ms]) => [k, +ms.toFixed(3)]));
  },
  begin(s: Scene) {
    life = new Life();
    for (let i = 0; i < 14; i++) play(s, 0, 1 / 60);
  },
  play,
};
declare global {
  interface Window {
    voyager: typeof api;
  }
}
window.voyager = api;
api.shot({ place: 'water', eye: [0, 3, 14] });
