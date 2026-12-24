import { CatmullRomCurve3, MathUtils, PerspectiveCamera, Vector3, WebGLRenderer } from 'three';
import { airFor, QUALITY, WEATHERS } from '../../src/render/hours';
import { type PassName, Pipeline } from '../../src/render/pipeline';
import { bayGround, bayPlans, gapAt, onBay, onQuay, LAMPS, STAGE, THINGS } from '../../src/sim/bay';
import { initTended, stepTended } from '../../src/sim/tend';
import { initPeople, stepPeople } from '../../src/sim/people';
import { pose, type VoyagerPose } from '../../src/voyager/pose';
import { MERIDIAN_AIR } from '../../src/worlds/meridian/hours';
import { MeridianStage } from '../../src/worlds/meridian/stage';

/**
 * World I in the game's renderer: ?q=high|medium&hour=dusk|overcast&weather=rain&lean=50&view=name. Without a view the
 * Voyager crosses the harbour under the glass and a chase camera follows it. `window.meridian` lets a script step the
 * clock, change the lean, frame a view and read GPU time per pass. H steps the hours, W the weathers, [ and ] the lean.
 * The people live their day along the bay. ?run=visit brings the Voyager in to the landing; ?run=end stands the ring up
 * and every lamp with it.
 */
const params = new URLSearchParams(location.search);
const quality = QUALITY[params.get('q') === 'medium' ? 'medium' : 'high'];
let hour = params.get('hour') ?? MERIDIAN_AIR.hour;
let weather = params.get('weather');
let lean = Number(params.get('lean') ?? 50);
const run = params.get('run');
const hours = [MERIDIAN_AIR.hour, ...Object.keys(MERIDIAN_AIR.hours ?? {})];
const weathers = [null, ...Object.keys(WEATHERS)];

const canvas = document.querySelector('canvas')!;
const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', reversedDepthBuffer: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.autoClear = false;
const pipeline = new Pipeline(renderer, quality);
const air = airFor(MERIDIAN_AIR, hour, weather);
const stage = await MeridianStage.load(pipeline.shared);
stage.setHour(air);
pipeline.setWorld(air, stage.scenery);
const camera = new PerspectiveCamera(52, innerWidth / innerHeight, 0.5, 120000);

/** The bay's foot line: an arc open to the sea, centre x 930, 1,150 north, radius 1,000. `v` is metres out to sea. */
function bay(x: number, v: number, y: number): Vector3 {
  const a = Math.asin((x - 930) / 1000);
  const r = 1000 - v;
  return new Vector3(930 + r * Math.sin(a), y, -(1150 - r * Math.cos(a)));
}

/** A place on the landing, `du` metres along the bay from the middle of its gap, `v` out, `y` over the stone. */
function land(du: number, v: number, y: number): Vector3 {
  const p = onBay(gapAt(STAGE) + du / (1 - v / 1000), v);
  return new Vector3(p.x, bayGround(p.x, p.z) + y, p.z);
}
const toward = (from: Vector3, to: Vector3) => to.clone().sub(from);
/** A place `u` metres along the bay from its middle, `v` out from its foot, `y` above the sea. */
function out(u: number, v: number, y: number): Vector3 {
  const p = onBay(u, v);
  return new Vector3(p.x, y, p.z);
}

/** Views to judge against the paintings: an eye, a direction, the horizontal field of view in degrees, and where the
 * Voyager stands in it, if it does. */
interface View {
  eye: Vector3;
  look: Vector3;
  fov: number;
  craft?: Placed;
}
interface Placed {
  at: Vector3;
  heading: number;
  pitch?: number;
  bank?: number;
  pose: VoyagerPose;
}
/** East, north and up as the drawings have them; and a heading they give clockwise from north. */
const at = (x: number, north: number, up: number) => new Vector3(x, up, -north);
const DEG = Math.PI / 180;
const east = (degrees: number) => -degrees * DEG;
const WATER = pose({ water: 1 });
const FLIGHT = pose({ flight: 1 });
const REST = pose({ rest: 1 }, { slit: { pitch: -0.42, light: 0.6 } });
const VIEWS: Record<string, View> = {
  harbour: { eye: bay(1230, 230, 2.2), look: new Vector3(-1, 0.22, 0.12), fov: 72, craft: { at: bay(1230, 230, 1.45).add(new Vector3(-24, 0, 7.5)), heading: 1.15, pose: WATER } },
  ledge: { eye: bay(1312, 40, 5.4), look: new Vector3(-1, 0.2, -0.02), fov: 80, craft: { at: bay(1300, 38, 3.75), heading: 1.9, pose: REST } },
  wide: { eye: bay(1330, 620, 60), look: new Vector3(-0.86, 0.1, 0.5), fov: 70, craft: { at: bay(1330, 620, 57.6).add(new Vector3(-17.5, 0, 6.6)), heading: 1.1, bank: -0.3, pose: FLIGHT } },
  arrive: { eye: new Vector3(900, 9, -900), look: new Vector3(-0.35, 0.3, 0.94), fov: 84 },
  'far-ne': { eye: new Vector3(3600, 40, -4200), look: new Vector3(-0.65, 0.1, 0.72), fov: 60 },
  'far-s': { eye: new Vector3(-600, 50, 3800), look: new Vector3(0.2, 0.16, -1), fov: 64 },
  sunset: { eye: new Vector3(2506, 60, 1649), look: new Vector3(-0.765, 0.125, -0.632), fov: 70 },
  up: { eye: bay(1150, 20, 4), look: new Vector3(-0.15, 1, 0.25), fov: 90 },
  // The people: a pair greeting on the landing 5 m off, those on the landing 20 m off, some on the quay 60 m off.
  near5: { eye: land(17.6, 50.8, 1.7), look: toward(land(17.6, 50.8, 1.7), land(14.4, 46, 2.6)), fov: 82 },
  feet: { eye: land(12.6, 55.2, 1.1), look: toward(land(12.6, 55.2, 1.1), land(9, 57.6, 1.15)), fov: 60 },
  keeper: { eye: land(79, 14.2, 2), look: toward(land(79, 14.2, 2), land(87, 11.4, 2.5)), fov: 62 },
  near20: { eye: land(37, 44, 2.6), look: toward(land(37, 44, 2.6), land(16, 49.5, 3.6)), fov: 62 },
  near60: { eye: land(24, 108, 3.4), look: toward(land(24, 108, 3.4), land(12, 48, 7)), fov: 54 },
  visit: { eye: land(37, 41, 4.4), look: toward(land(37, 41, 4.4), land(8, 54, 6.2)), fov: 74 },
  voyager: { eye: land(-3, 95, 3.6), look: toward(land(-3, 95, 3.6), land(9, 48, 6.6)), fov: 58 },
  end: { eye: land(37, 43, 3.2), look: toward(land(37, 43, 3.2), land(10, 51, 9.5)), fov: 84 },
  // The last picture: the ring up, and everyone along the quay with it, from 300 m out.
  line: { eye: out(330, 300, 5), look: toward(out(330, 300, 5), out(70, 10, 78)), fov: 78 },
  river: { eye: bay(1290, 40, 6), look: new Vector3(-1, 0.55, 0.05), fov: 84 },
  water: { eye: bay(1000, 120, 1.6), look: new Vector3(-0.9, -0.08, 0.3), fov: 70, craft: { at: bay(984, 113, 1.45), heading: 0.9, pose: WATER } },
  shards: { eye: at(1004, 782, 3), look: at(1, 0.02, -0.2).negate(), fov: 74, craft: { at: at(962, 779, 1.45), heading: east(276), pitch: 0.05, bank: -0.07, pose: WATER } },
  'shards-in': { eye: at(909, 968, 4.2), look: at(-0.12, -1, 0.13), fov: 70 },
  'shards-sw': { eye: at(1000, 830, 3), look: at(-1, -0.55, 0.2), fov: 78 },
  'shards-over': { eye: at(1080, 1000, 46), look: at(-1, -0.55, -0.08), fov: 66 },
  'shards-down': { eye: at(985, 790, 7), look: at(-0.5, -0.25, -1), fov: 74, craft: { at: at(978, 786, 1.45), heading: east(276), pose: WATER } },
  // The lens's own places, each beside its locked picture (scene_*.py: east, north, up).
  lakes: { eye: at(352, 447, 390), look: at(1, 0.14, -0.24), fov: 82, craft: { at: at(377, 449, 383.6), heading: east(80), pose: REST } },
  stair: { eye: at(330, 425, 408), look: at(1, 0.16, -0.4), fov: 84, craft: { at: at(377, 449, 383.6), heading: east(80), pose: REST } },
  'lakes-low': { eye: at(345, 441.5, 384.4), look: at(1, 0.22, 0.06), fov: 84, craft: { at: at(377, 449, 383.6), heading: east(80), pose: REST } },
  'lakes-steps': { eye: at(300, 330, 372), look: at(1, 0.55, -0.12), fov: 80 },
  'lakes-over': { eye: at(250, 470, 455), look: at(1, 0.02, -0.34), fov: 78 },
  'lakes-back': { eye: at(985, 400, 440), look: at(-1, 0.3, -0.2), fov: 78 },
};
/** In the street of glass: `along` x, `up` the plane from its middle, `off` toward the sky. */
const UP = new Vector3(0, Math.cos(50 * DEG), -Math.sin(50 * DEG));
const OFF = new Vector3(0, Math.sin(50 * DEG), Math.cos(50 * DEG));
const street = (x: number, up: number, off: number) => new Vector3(x, 0, 0).addScaledVector(UP, 546 + up).addScaledVector(OFF, off);
const ahead = (x: number, up: number, off: number) => new Vector3(x, 0, 0).addScaledVector(UP, up).addScaledVector(OFF, off);
const BAY_VIEWS: Record<string, View> = {
  bays: { eye: street(1100, 5, 7), look: at(-1, 0.28, -0.52), fov: 86, craft: { at: street(1085, 0, -1), heading: east(270), pitch: 2 * DEG, bank: 14 * DEG, pose: FLIGHT } },
  mirror: { eye: street(999, -3, 1), look: ahead(-0.42, 1, 0.02), fov: 66, craft: { at: street(990, 10, -1), heading: east(270), pitch: 2 * DEG, bank: -8 * DEG, pose: FLIGHT } },
  'bays-street': { eye: street(1102, -3, 2.5), look: at(-1, 0.1, -0.03), fov: 86, craft: { at: street(1085, 0, -1), heading: east(270), pose: FLIGHT } },
  'bays-back': { eye: street(925, 4, -3), look: at(1, 0.1, -0.1), fov: 80 },
};
Object.assign(VIEWS, BAY_VIEWS);
let view = params.get('view');

/** The Voyager's run across the harbour, under the glass: out of the west shallows, along the quays, past the landing. */
const route = new CatmullRomCurve3([bay(420, 260, 0), bay(600, 150, 0), bay(800, 95, 0), bay(1000, 80, 0), bay(1180, 90, 0), bay(1330, 130, 0), bay(1500, 260, 0)], false, 'centripetal');
const runLength = route.getLength();
const craft = { s: 0, speed: 26, heading: 0, bank: 0, pos: new Vector3() };
const chase = { pos: new Vector3(), look: new Vector3(), started: false };

/** The first rib by the landing, which the film climbs: its place on the arc and the height of its head (bay.py). */
const RIB = { x: 1248.3, head: 204 };
const RIB_FACE: [number, number][] = [[0, 0], [0.05, -0.045], [0.12, -0.1], [0.22, -0.145], [0.35, -0.17], [0.48, -0.16], [0.6, -0.115], [0.72, -0.045], [0.84, 0.065], [0.93, 0.165], [1, 0.26]];
/** A point `off` metres in front of the rib's face, y metres up and `beside` metres east. */
function onRib(y: number, off: number, beside = 0): Vector3 {
  const t = y / RIB.head;
  const i = Math.max(1, RIB_FACE.findIndex(([at]) => at >= t));
  const [a, b] = [RIB_FACE[i - 1]!, RIB_FACE[i]!];
  const v = a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0]);
  return bay(RIB.x + beside, v * RIB.head + 7 * Math.max(0, 1 - t / 0.08) ** 2 + off, y);
}

/** A film, second by second: the eye, what it looks at, and the Voyager it follows. */
interface Key {
  t: number;
  eye: Vector3;
  look: Vector3;
  craft: Vector3;
}
/** Low over the water, past the quay, and up the first rib. */
const CLIMB: Key[] = [
  { t: 0, eye: bay(1440, 220, 2), look: bay(1150, 140, 48), craft: bay(1420, 209, 1.45) },
  { t: 3, eye: bay(1374, 140, 1.9), look: bay(1100, 100, 46), craft: bay(1352, 130, 1.45) },
  { t: 5.5, eye: bay(1316, 86, 2.8), look: bay(1090, 50, 42), craft: bay(1299, 80, 1.45) },
  { t: 7.5, eye: bay(1277, 68, 5.5), look: bay(1190, 10, 24), craft: bay(1260, 56, 4) },
  { t: 9, eye: bay(1259, 31, 11), look: bay(1241, 6, 18), craft: bay(RIB.x, 18, 13) },
  { t: 11, eye: onRib(38, 10, 6), look: onRib(57, 2, -5), craft: onRib(48, 2) },
  { t: 13, eye: onRib(97, 10, 11), look: onRib(108, 3, -12), craft: onRib(102, 2) },
  { t: 15.2, eye: onRib(163, 10, 15), look: onRib(137, 5, -26), craft: onRib(152, 2) },
];
/** Up under the dark glass, over the torn edge and down onto the highest lake, then west along it to rest. */
const OVER: Key[] = [
  { t: 0, eye: at(1105, 835, 262), look: at(960, 640, 420), craft: at(1080, 800, 270) },
  { t: 3, eye: at(1030, 722, 322), look: at(880, 560, 440), craft: at(1010, 690, 330) },
  { t: 6, eye: at(945, 606, 388), look: at(790, 490, 440), craft: at(925, 575, 395) },
  { t: 8, eye: at(868, 548, 418), look: at(740, 470, 420), craft: at(850, 525, 420) },
  { t: 9.2, eye: at(822, 514, 431), look: at(690, 455, 390), craft: at(800, 496, 424) },
  { t: 10.5, eye: at(777, 481, 414), look: at(655, 447, 376), craft: at(745, 468, 401) },
  { t: 12, eye: at(713, 455, 392), look: at(600, 446, 376), craft: at(690, 449, 383.6) },
  { t: 13.4, eye: at(650, 449, 393), look: at(540, 447, 379), craft: at(628, 448, 386.5) },
  { t: 14.1, eye: at(624, 445, 402), look: at(510, 447, 383), craft: at(600, 448, 395) },
  { t: 15.2, eye: at(580, 446, 395), look: at(460, 448, 382), craft: at(560, 447, 384) },
  { t: 17, eye: at(500, 449, 387), look: at(390, 449, 384), craft: at(482, 446.5, 383) },
  { t: 18.6, eye: at(448, 449, 388), look: at(350, 449, 383), craft: at(430, 446.5, 383) },
  { t: 20.4, eye: at(436, 455, 399), look: at(340, 436, 373), craft: at(414, 446.5, 383) },
];
let FILM = CLIMB;
/** A smooth path through keys that stand at their own times. */
function along(key: 'eye' | 'look' | 'craft', t: number): Vector3 {
  const i = Math.min(Math.max(FILM.findIndex((k) => k.t > t), 1), FILM.length - 1) - 1;
  const at = (k: number) => FILM[Math.min(Math.max(k, 0), FILM.length - 1)]!;
  const slope = (k: number) => at(k + 1)[key].clone().sub(at(k - 1)[key]).divideScalar(at(k + 1).t - at(k - 1).t);
  const [a, b] = [at(i), at(i + 1)];
  const span = b.t - a.t;
  const u = Math.min(Math.max((t - a.t) / span, 0), 1);
  const [m0, m1] = [slope(i).multiplyScalar(span), slope(i + 1).multiplyScalar(span)];
  return a[key].clone().multiplyScalar(2 * u ** 3 - 3 * u * u + 1).addScaledVector(m0, u ** 3 - 2 * u * u + u).addScaledVector(b[key], 3 * u * u - 2 * u ** 3).addScaledVector(m1, u ** 3 - u * u);
}
let film: number | null = null;

/** The Voyager in the film: on the rib it stands on the face, its back to the sea. */
function filmed(t: number): Placed {
  const at = along('craft', t);
  const v = along('craft', t + 0.05).sub(along('craft', t - 0.05));
  if (FILM === OVER) {
    const w = MathUtils.smoothstep(t, 15, 16.2);
    return { at, heading: Math.atan2(-v.x, -v.z), pitch: Math.atan2(v.y, Math.hypot(v.x, v.z)) * (1 - w), bank: 0.2 * (1 - w) * Math.sin(t * 0.8), pose: pose({ water: w, flight: 1 - w }) };
  }
  const land = bay(RIB.x, 0, 0).sub(bay(RIB.x, 10, 0)).normalize();
  const climb = MathUtils.smoothstep(t, 7.6, 10.2);
  const dir = new Vector3(v.x, 0, v.z).normalize().lerp(land, climb);
  const flat = dir.normalize().dot(new Vector3(v.x, 0, v.z));
  const w = 1 - MathUtils.smoothstep(t, 6.2, 7.6);
  return { at, heading: Math.atan2(-dir.x, -dir.z), pitch: Math.atan2(v.y, flat) * (1 - w), bank: 0.22 * w * Math.sin(t * 0.9), pose: pose({ water: w, flight: 1 - w }) };
}

function frameView(name: string) {
  const v = VIEWS[name]!;
  const aspect = innerWidth / innerHeight;
  camera.fov = (2 * Math.atan(Math.tan((v.fov * Math.PI) / 360) / aspect) * 180) / Math.PI;
  camera.position.copy(v.eye);
  camera.lookAt(v.eye.clone().add(v.look));
  camera.updateProjectionMatrix();
}

/** In from the west over the sea, slowing to a stop off the landing's edge. */
const visit = new CatmullRomCurve3([[-150, 210], [-90, 140], [-38, 92], [1, 78]].map(([du, v]) => land(du!, v!, 0)), false, 'centripetal');
const VISIT = 11;

function fly(t: number, dt: number) {
  const coming = run === 'visit' ? 1 - (1 - Math.min(1, Math.max(0, (t - DAY) / VISIT))) ** 2.2 : 0;
  craft.s = run === 'visit' ? coming : (craft.s + (craft.speed * dt) / runLength) % 1;
  const p = (run === 'visit' ? visit : route).getPointAt(craft.s);
  const tangent = (run === 'visit' ? visit : route).getTangentAt(craft.s);
  const heading = Math.atan2(-tangent.x, -tangent.z);
  let turn = heading - craft.heading;
  turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  craft.heading = heading;
  craft.bank += ((-turn / Math.max(dt, 1e-3)) * 0.4 - craft.bank) * Math.min(1, dt * 3);
  craft.pos.set(p.x, 1.45 + Math.sin(t * 1.6) * 0.04, p.z);
  const fwd = new Vector3(-Math.sin(heading), 0, -Math.cos(heading));
  const wantPos = craft.pos.clone().addScaledVector(fwd, -13).setY(4.2);
  const wantLook = craft.pos.clone().addScaledVector(fwd, 40).add(new Vector3(0, 9, 0));
  if (!chase.started) {
    chase.pos.copy(wantPos);
    chase.look.copy(wantLook);
    chase.started = true;
  }
  chase.pos.lerp(wantPos, 1 - Math.exp(-dt * 4));
  chase.look.lerp(wantLook, 1 - Math.exp(-dt * 6));
  if (!view) {
    camera.fov = 58;
    camera.updateProjectionMatrix();
    camera.position.copy(chase.pos);
    camera.lookAt(chase.look);
  }
}

function resize() {
  const w = innerWidth * renderer.getPixelRatio();
  const h = innerHeight * renderer.getPixelRatio();
  renderer.setSize(innerWidth, innerHeight, false);
  pipeline.setSize(w, h);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  if (view) frameView(view);
}
resize();
addEventListener('resize', resize);

function retime(h: string, w: string | null) {
  hour = h;
  weather = w;
  const a = airFor(MERIDIAN_AIR, hour, weather);
  stage.setHour(a);
  pipeline.setWorld(a, stage.scenery);
}
addEventListener('keydown', (e) => {
  const next = <T,>(list: T[], at: T) => list[(list.indexOf(at) + 1) % list.length]!;
  if (e.key === 'h' || e.key === 'H') retime(next(hours, hour), weather);
  if (e.key === 'w' || e.key === 'W') retime(hour, next(weathers, weather));
  if (e.key === '[') lean = Math.min(50, lean + 2);
  if (e.key === ']') lean = Math.max(10, lean - 2);
});

/** How long the people have been at their day when the clock of a run starts. */
const DAY = 17;
let time = Number(params.get('t') ?? 0);
const plans = bayPlans();
let people = initPeople(plans);
let tended = initTended(LAMPS);
let steps = 0;

/** Brings the people on to `t` in steps of a 120th. They rise with the ring: 0 at 50 degrees, 1 at 10. */
function live(t: number) {
  while (steps < Math.round(t * 120)) {
    const voyager = run === 'end' || (run === 'visit' && steps < DAY * 120) ? null : craft.pos;
    people = stepPeople(people, plans, { time: ++steps / 120, voyager, glass: null, act: 'quiet', rise: Math.max(0, (50 - lean) / 40), ground: onQuay, posts: THINGS }, 1 / 120);
    tended = stepTended(tended, LAMPS, people.beings, 1 / 120);
  }
}
let auto = !params.has('script');

function frame(dt: number) {
  time += dt;
  if (run === 'end') {
    const e = Math.min(1, Math.max(0, (time - DAY - 1.2) / 7.3));
    lean = 50 - 40 * e * e * (3 - 2 * e);
  }
  fly(time, dt);
  live(time);
  stage.people.update(people, camera);
  let placed: Placed = (view && VIEWS[view]!.craft) || { at: craft.pos, heading: craft.heading, bank: craft.bank, pose: WATER };
  if (film !== null) {
    film += dt;
    placed = filmed(film);
    camera.fov = 56;
    camera.updateProjectionMatrix();
    camera.position.copy(along('eye', film));
    camera.lookAt(along('look', film));
  }
  const { at, heading } = placed;
  const v = { x: at.x, y: at.y, z: at.z, heading, pitch: placed.pitch ?? 0, bank: placed.bank ?? 0, pose: placed.pose };
  if (stage.update({ time, lean, voyager: v, ears: [], lamps: LAMPS.map((l, i) => ({ id: l.id, lit: tended.lit[i]! })) })) pipeline.reshadow();
  stage.voyager.light(renderer, pipeline.scene);
  pipeline.render(camera, time, dt, { x: at.x, z: at.z, heading: Math.atan2(-Math.cos(heading), -Math.sin(heading)), onWater: at.y < 1.6, halfLength: 2.5 });
}

let last = performance.now();
function loop(now: number) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  if (auto) frame(dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

const median = (a: number[]) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]! : 0);

declare global {
  interface Window {
    meridian: unknown;
  }
}

window.meridian = {
  get ready() {
    return pipeline.ready;
  },
  views: Object.keys(VIEWS),
  retime,
  /** Frames a named view, or null for the chase camera. */
  view(name: string | null) {
    view = name;
    if (name) frameView(name);
  },
  /** Puts the eye anywhere: a place, what it looks at, and the horizontal field of view. */
  place(eye: [number, number, number], at: [number, number, number], fov: number) {
    const e = new Vector3(...eye);
    VIEWS.placed = { eye: e, look: new Vector3(...at).sub(e), fov };
    view = 'placed';
    frameView(view);
  },
  /** Moves the eye sideways by so many metres. */
  slide(metres: number) {
    camera.updateMatrixWorld();
    camera.position.add(new Vector3().setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(metres));
  },
  /** Starts a film t seconds in, up the rib or over the torn edge; null goes back to the chase camera. */
  film(t: number | null, over = false) {
    FILM = over ? OVER : CLIMB;
    view = null;
    film = t;
  },
  lean(degrees: number) {
    lean = degrees;
  },
  /** Advances the world clock by `seconds` in steps of `dt`, rendering each step. */
  step(seconds: number, dt = 1 / 60) {
    for (let t = 0; t < seconds - 1e-6; t += dt) frame(dt);
  },
  /** Lets the people's day run to `seconds` without drawing it. */
  day(seconds = DAY) {
    for (; time < seconds; time += 1 / 60) {
      fly(time, 1 / 60);
      live(time);
    }
  },
  people: () => people.beings.map((b) => ({ id: b.id, x: b.x, z: b.z, tilt: Math.round(b.tilt * 57.3), mood: b.mood, away: Math.hypot(b.x - camera.position.x, b.z - camera.position.z) })),
  /** GPU time of whole frames, taken in turn with and without the people so that a slow moment falls on both. Whatever else
   * uses the card only ever adds to it, so the quick frames are the true ones: the fifth from the quickest of each. */
  async peopleCost(pairs = 60) {
    const quick = (a: number[]) => [...a].sort((x, y) => x - y)[Math.min(4, a.length - 1)]!;
    const took: Record<'with' | 'without', number[]> = { with: [], without: [] };
    for (let i = 0; i < pairs * 2; i++) {
      const on = i % 2 === 0;
      stage.people.show(on);
      pipeline.timers.enabled = true;
      pipeline.timers.reset();
      frame(0);
      for (let k = 0; k < 30 && Object.values(pipeline.timers.samples).filter((s) => s.length).length < 6; k++) {
        await new Promise((r) => requestAnimationFrame(r));
        pipeline.timers.poll();
      }
      took[on ? 'with' : 'without'].push(Object.values(pipeline.timers.samples).reduce((a, s) => a + (s[0] ?? 0), 0));
    }
    stage.people.show(true);
    pipeline.timers.enabled = false;
    const t0 = performance.now();
    for (let i = 0; i < 600; i++) {
      live((time += 1 / 60));
      stage.people.update(people, camera);
    }
    return { with: quick(took.with), without: quick(took.without), difference: quick(took.with) - quick(took.without), median: median(took.with.map((w, i) => w - took.without[i]!)), script: (performance.now() - t0) / 600 };
  },
  read() {
    return { time, x: craft.pos.x, z: craft.pos.z, lean, triangles: renderer.info.render.triangles, calls: renderer.info.render.calls };
  },
  /** Renders `frames` frames back to back and returns the median GPU time of each pass in ms. */
  async profile(frames = 60) {
    pipeline.timers.enabled = true;
    pipeline.timers.reset();
    for (let i = 0; i < frames; i++) {
      frame(1 / 60);
      await new Promise((r) => requestAnimationFrame(r));
    }
    for (let i = 0; i < 10; i++) {
      await new Promise((r) => requestAnimationFrame(r));
      pipeline.timers.poll();
    }
    pipeline.timers.enabled = false;
    const out: Partial<Record<PassName | 'total', number>> = {};
    let total = 0;
    for (const [k, v] of Object.entries(pipeline.timers.samples)) {
      const m = median(v);
      out[k as PassName] = +m.toFixed(3);
      total += m;
    }
    out.total = +total.toFixed(3);
    renderer.info.autoReset = false;
    renderer.info.reset();
    frame(1 / 60);
    renderer.info.autoReset = true;
    return { available: pipeline.timers.available, ms: out, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
  },
  play(on: boolean) {
    auto = on;
  },
};
