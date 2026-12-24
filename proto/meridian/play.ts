import '@fontsource/forum/latin-400.css';
import '@fontsource/jost/latin-400.css';
import { Matrix4, PerspectiveCamera, Euler, Vector3, WebGLRenderer } from 'three';
import { airFor, QUALITY } from '../../src/render/hours';
import { Pipeline } from '../../src/render/pipeline';
import { newShell, stepShell } from '../../src/sim/shell';
import { FEELS } from '../../src/sim/tunings';
import { bodyWorld, placeVoyager } from '../../src/sim/world/body';
import { WorldEye, type Eye } from '../../src/sim/world/eye';
import type { Vec3 } from '../../src/sim/world/space';
import { step, STEP } from '../../src/sim/world/step';
import { NO_HANDS, type Hands } from '../../src/sim/world/voyager';
import { bayPoint, RIBS, uOfX } from '../../src/worlds/meridian/bay';
import { Life } from '../../src/voyager/life';
import { fromShell } from '../../src/voyager/pose';
import { airAtLean, MERIDIAN_AIR } from '../../src/worlds/meridian/hours';
import { Feels, towardIt } from '../../src/worlds/meridian/feels';
import type { Standing } from '../../src/worlds/meridian/harbour';
import { picture } from '../../src/worlds/meridian/picture';
import { Pilot } from '../../src/worlds/meridian/pilot';
import { MeridianStage } from '../../src/worlds/meridian/stage';
import { MeridianThings } from '../../src/worlds/meridian/things';
import { Within } from '../../src/worlds/meridian/within';
import { createMeridian, meridianState, restoreMeridian, type MeridianState } from '../../src/worlds/meridian/world';
import { Sound } from './sound';

/**
 * World I played from the first second to the departure in the joined picture. ?q=medium for a slower machine;
 * ?from=harbour|lakes|crown wakes part way; ?pilot lets the scripted player show the way.
 * ?ride=7 sends it up that rib of the bay, swinging, and lets go in the curl.
 * `window.play` lets a script hold the clock and take frames.
 */
const params = new URLSearchParams(location.search);
const standing = (await (await fetch(`${import.meta.env.BASE_URL}harbour/harbour.json`)).json()) as { standing?: Standing[] };
const world = createMeridian(standing.standing);
/** Metres up a rib and round its curl at which the shown ride leaps. */
const LETS_GO = 300;
const FROM: Record<string, { act: string; beats: string[]; phase: string }> = {
  harbour: { act: 'foot', beats: ['shards', 'descendants', 'drive-broke'], phase: 'back to the landing' },
  shards: { act: 'shards', beats: ['shards'], phase: 'to the shoe' },
  lakes: { act: 'bays', beats: ['shards', 'descendants', 'drive-broke', 'wound'], phase: 'the still water' },
  crown: { act: 'crown', beats: ['shards', 'descendants', 'drive-broke', 'wound', 'bays', 'crown'], phase: 'into the house' },
};
/** ?dive runs off the quay, folds over the water and goes down; ?dive=40 spreads its petals again after so many seconds. */
const dives = params.has('dive');
const rib = params.has('ride') ? RIBS[Number(params.get('ride'))] : undefined;
const from = FROM[rib === undefined && !dives ? (params.get('from') ?? '') : 'harbour'];
const state: MeridianState = from ? restoreMeridian(world, { act: from.act, beats: from.beats, latches: [], journey: 0 }, 0) : meridianState(world);
let pilot: { name: string; hands(state: MeridianState, dt: number): Hands } | null = null;
if (params.has('pilot')) {
  const known = new Pilot(world);
  if (from) known.jump(from.phase);
  pilot = known;
}
if (rib !== undefined) {
  const start = bayPoint(rib, 150, 1.5);
  const foot = bayPoint(rib, 0, 1.5);
  placeVoyager(state.voyager, start, 'skim', Math.atan2(start.x - foot.x, start.z - foot.z));
  let gone = false;
  pilot = {
    name: 'a ride',
    hands(now) {
      const r = now.voyager.ride;
      const leap = !gone && !!r && r.s > LETS_GO;
      gone ||= leap;
      const swing = Math.sin(now.time * 2.3);
      return { ...NO_HANDS, throttle: 1, leap, steer: r ? Math.sign(swing) * Number(Math.abs(swing) > 0.3) : 0 };
    },
  };
}

if (dives) {
  const [a, b] = [bayPoint(uOfX(700), 14, 7), bayPoint(uOfX(700), 74, 7)];
  placeVoyager(state.voyager, a, 'skim', Math.atan2(a.x - b.x, a.z - b.z));
  const presses = [1.2, 3, ...(Number(params.get('dive')) ? [Number(params.get('dive'))] : [])];
  let t = 0;
  pilot = {
    name: 'a dive',
    hands(_now, dt) {
      t += dt;
      return { ...NO_HANDS, throttle: t < 1.7 ? 1 : 0, leap: presses.some((p) => t >= p && t < p + 0.1) };
    },
  };
}

const canvas = document.querySelector('canvas')!;
const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', reversedDepthBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const pipeline = new Pipeline(renderer, QUALITY[params.get('q') === 'medium' ? 'medium' : 'high']);
const stage = await MeridianStage.load(pipeline.shared);
const things = new MeridianThings(stage, pipeline.shared, world.plan);
const air = airFor(MERIDIAN_AIR, MERIDIAN_AIR.hour, null);
stage.setHour(air);
pipeline.setWorld(air, stage.scenery);
/** The governor's house and the deep come after the first view. */
let within: Within | undefined;
let view: Eye;
void Within.load(stage, pipeline.shared).then((w) => (within = w));

const camera = new PerspectiveCamera(58, 1, 0.5, 120000);
const feel = FEELS[1]!;
const body = bodyWorld(world.body);
const eye = new WorldEye(state, feel.framing, feel.tuning.cruise, feel.tuning.run);
view = eye.view;
const shell = newShell();
const life = new Life();
const feels = new Feels(world);
/** What the shell may look up at: the crown, and the lit lamps' end of the rim. */
const sights = [{ x: 0, y: 1285, z: -1532 }, { x: 1404, y: 48, z: 37 }];
const sound = new Sound();

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  pipeline.setSize(innerWidth * renderer.getPixelRatio(), innerHeight * renderer.getPixelRatio());
  camera.aspect = innerWidth / innerHeight;
}
resize();
addEventListener('resize', resize);

// ---------- hands ----------

const held = new Set<string>();
const glance = { yaw: 0, pitch: 0 };
const help = document.getElementById('keys')!;
let helpUntil = 25;
addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
  if (e.code === 'KeyH') helpUntil = helpUntil > state.time ? 0 : Infinity;
  held.add(e.code);
  sound.wake();
});
addEventListener('keyup', (e) => held.delete(e.code));
addEventListener('blur', () => held.clear());
canvas.addEventListener('pointerdown', (e) => {
  sound.wake();
  // The first press takes the mouse; after that its button speaks.
  if (e.pointerType === 'mouse' && document.pointerLockElement !== canvas) void Promise.resolve(canvas.requestPointerLock()).catch(() => undefined);
  else held.add('Pointer');
});
addEventListener('pointerup', () => held.delete('Pointer'));
addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== canvas) return;
  glance.yaw -= e.movementX * 0.0024;
  glance.pitch -= e.movementY * 0.0024;
});
const on = (...codes: string[]) => (codes.some((c) => held.has(c)) ? 1 : 0);
const readHands = (): Hands => ({
  steer: on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'),
  throttle: on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown'),
  leap: !!on('Space'),
  signal: !!on('ShiftLeft', 'ShiftRight', 'KeyE', 'Pointer'),
  aim: eye.aim,
});

// ---------- the clock ----------

const tones = new Map(world.plan.ears.map((e) => [e.id, e.tone ?? 660]));
const toneOf = (id: string) => tones.get(id) ?? 660;
let debt = 0;
let aim: Vec3 = eye.aim;
function advance(seconds: number) {
  debt += seconds;
  while (debt >= STEP) {
    debt -= STEP;
    const hands = pilot ? pilot.hands(state, STEP) : readHands();
    aim = hands.aim ?? eye.aim;
    step(world, state, hands.aim ? hands : { ...NO_HANDS, ...hands, aim }, STEP);
    eye.step(state, world.lines, body, glance, STEP);
    view = within?.look(state, eye.view, glance, STEP) ?? eye.view;
    glance.yaw = glance.pitch = 0;
    stepShell(shell, state.voyager.body, hands.steer, state.heed ? [{ ...state.heed.at, urgent: true }] : sights, 0, STEP);
    feels.step(state, hands, shell.pose.mood, STEP);
    sound.hear(state, toneOf);
  }
}

const words = document.getElementById('words')!;
const shown = { words: 0, help: 0 };
function fade(o: HTMLElement, which: keyof typeof shown, on: boolean, dt: number) {
  shown[which] = Math.min(1, Math.max(0, shown[which] + (on ? dt : -dt) / 0.7));
  o.style.opacity = shown[which].toFixed(2);
}
const basis = new Matrix4();
const turn = new Euler();
let litBy = pipeline.scene;
function draw(dt: number) {
  const p = picture(world, state);
  const { at, lie } = p.voyager;
  const back = new Vector3(-lie.fwd.x, -lie.fwd.y, -lie.fwd.z).normalize();
  const right = new Vector3(lie.up.x, lie.up.y, lie.up.z).cross(back).normalize();
  turn.setFromRotationMatrix(basis.makeBasis(right, new Vector3().crossVectors(back, right), back), 'YXZ');
  // An organ that asks for a held call breathes, slowly, and brighter than one that was only touched.
  const breath = 0.5 - 0.5 * Math.cos(p.time * 1.9);
  const ears = p.ears.filter((e) => e.lit > 0.02 || e.hearing || e.latched || e.asks > 0).map((e) => ({ at: [e.at.x, e.at.y, e.at.z] as const, ring: false, lit: Math.max(e.lit, e.hearing ? 1.6 : 0, e.latched ? 1 : 0, e.asks * (0.35 + 2 * breath)) }));
  const held = fromShell(shell.pose);
  const pose = life.step(held, feels.moment, dt, feels.about && towardIt(state, feels.about));
  const lean = (-p.tilt * 180) / Math.PI;
  const leaned = stage.update({ time: p.time, lean, voyager: { ...at, heading: turn.y, pitch: turn.x, bank: turn.z, pose }, ears, curtain: p.curtain });
  // The evening comes in as the glass comes off it.
  if (leaned) {
    const now = airAtLean(lean);
    stage.setHour(now);
    pipeline.relight(now);
  }
  if (things.update(p, aim, dt) || leaned) pipeline.reshadow();
  pipeline.setSwell(p.swell);
  const v = view;
  camera.position.set(v.position.x, v.position.y, v.position.z);
  camera.up.set(v.up.x, v.up.y, v.up.z);
  camera.lookAt(v.look.x, v.look.y, v.look.z);
  camera.fov = v.fov;
  camera.updateProjectionMatrix();
  const place = within?.around(camera, state, p, aim);
  // The shell takes its light from what is drawn round it, all of it anew when it passes from one place to another.
  const scene = place ? pipeline.sceneOf(place) : pipeline.scene;
  pipeline.timers.begin('shell');
  stage.voyager.light(renderer, scene, scene === litBy ? 1 : 6);
  pipeline.timers.end();
  litBy = scene;
  if (place) pipeline.renderPlace(place, camera, p.time);
  else pipeline.render(camera, p.time, dt, { x: at.x, z: at.z, heading: Math.atan2(lie.fwd.z, lie.fwd.x), onWater: p.voyager.touching === 'water', halfLength: 2.5 });
  // The words come and go by the world's clock, so a film shows them as a player sees them.
  if (p.words && p.words !== words.textContent && shown.words < 0.02) words.textContent = p.words;
  fade(words, 'words', !!p.words && p.words === words.textContent, dt);
  fade(help, 'help', helpUntil > state.time && !pilot, dt);
  sound.score(state);
}

const auto = !params.has('script');
let last = performance.now();
function loop(now: number) {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  if (auto && pipeline.ready) {
    advance(dt);
    draw(dt);
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

declare global {
  interface Window {
    play: any;
  }
}
function read() {
  const v = state.voyager;
  const { x, y, z } = v.at;
  return { t: +state.time.toFixed(2), act: state.story.act, phase: pilot?.name ?? '', mode: v.mode, line: v.run?.line ?? '', at: [x, y, z].map(Math.round), speed: Math.round(Math.hypot(v.vel.x, v.vel.y, v.vel.z)), words: state.words?.line.text ?? '', lean: +((-state.scene.tilt * 180) / Math.PI).toFixed(1) };
}
window.play = {
  get ready() {
    return pipeline.ready && !!within;
  },
  read,
  /** Moves the world on by `seconds` without drawing. */
  skip: advance,
  /** Goes to a second of the play, undrawn but for the last half, so wakes and springs are as they would be. */
  view(second: string) {
    if (state.time < Number(second) - 0.5) advance(Number(second) - 0.5 - state.time);
    while (state.time < Number(second)) window.play.frame(1 / 30);
  },
  step(seconds: number) {
    for (let t = 0; t < seconds - 1e-6; t += 1 / 60) window.play.frame(1 / 60);
  },
  profile: (frames?: number) => pipeline.profile(() => window.play.frame(1 / 60), frames),
  /** Moves the world on by `seconds` and draws one frame. */
  frame(seconds: number) {
    advance(seconds);
    draw(Math.min(Math.max(seconds, 1 / 60), 0.1));
    return read();
  },
};
