import '@fontsource/forum/latin-400.css';
import '@fontsource/jost/latin-400.css';
import { Euler, Matrix4, PerspectiveCamera, Vector3, WebGLRenderer } from 'three';
import { airFor, QUALITY } from '../../src/render/hours';
import { Pipeline } from '../../src/render/pipeline';
import { newShell, stepShell } from '../../src/sim/shell';
import { FEELS } from '../../src/sim/tunings';
import { bodyWorld } from '../../src/sim/world/body';
import { WorldEye } from '../../src/sim/world/eye';
import type { Vec3 } from '../../src/sim/world/space';
import { step, STEP } from '../../src/sim/world/step';
import { NO_HANDS, type Hands } from '../../src/sim/world/voyager';
import { fromShell } from '../../src/voyager/pose';
import { ARCHIVE_AIR } from '../../src/worlds/archive/hours';
import { Pilot } from '../../src/worlds/archive/pilot';
import { archiveState, createArchive } from '../../src/worlds/archive/play';
import { ArchiveStage, type Organs } from '../../src/worlds/archive/stage';
import { Steady } from '../../src/worlds/archive/steady';

/**
 * World IV played: in from the red sea, over the machine's back, and the city opens below. ?q=medium for a slower
 * machine; ?pilot lets the scripted player show the way. `window.play` lets a script hold the clock and take frames.
 */
const params = new URLSearchParams(location.search);
const canvas = document.querySelector('canvas')!;
const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', reversedDepthBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.autoClear = false;
// Nothing here throws a sun's shadow, so the passes that march it are kept at next to nothing.
const pipeline = new Pipeline(renderer, { ...QUALITY[params.get('q') === 'medium' ? 'medium' : 'high'], shaftSteps: 0, volume: 0.02, shadowMap: 16 });
const stage = await ArchiveStage.load(pipeline.shared, params.get('q') === 'medium');
const CALM = airFor(ARCHIVE_AIR, 'after', null);
pipeline.setWorld(airFor(ARCHIVE_AIR, 'storm', null), stage.scenery);

const world = createArchive(stage.files);
const state = archiveState(world);
const pilot = params.has('pilot') ? new Pilot(world) : undefined;
const camera = new PerspectiveCamera(58, 1, 0.3, 120000);
const feel = FEELS[1]!;
const body = bodyWorld(world.body);
step(world, state, NO_HANDS, STEP);
let eye = new WorldEye(state, feel.framing, feel.tuning.cruise, feel.tuning.run);
let steady = new Steady();
const shell = newShell();
const glance = { yaw: 0, pitch: 0 };
/** Sets the eye down where it would have come to rest: at the first frame, and when the rules lift the city under everyone. */
function settle() {
  eye = new WorldEye(state, feel.framing, feel.tuning.cruise, feel.tuning.run);
  for (let t = 0; t < 8; t += 1 / 30) eye.step(state, world.lines, body, glance, 1 / 30);
  steady = new Steady();
}
settle();

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  pipeline.setSize(innerWidth * renderer.getPixelRatio(), innerHeight * renderer.getPixelRatio());
  camera.aspect = innerWidth / innerHeight;
}
resize();
addEventListener('resize', resize);

// ---------- hands ----------

const held = new Set<string>();
const help = document.getElementById('keys')!;
let helpUntil = 25;
addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
  if (e.code === 'KeyH') helpUntil = helpUntil > state.time ? 0 : Infinity;
  held.add(e.code);
});
addEventListener('keyup', (e) => held.delete(e.code));
addEventListener('blur', () => held.clear());
canvas.addEventListener('pointerdown', (e) => {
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

/** What the shell may look up at: the lamp, and the machine's crest. */
const sights = [{ x: 1167, y: 850, z: 622 }, { x: 0, y: 605, z: 0 }];
let debt = 0;
let aim: Vec3 = eye.aim;
function advance(seconds: number) {
  debt += seconds;
  while (debt >= STEP) {
    debt -= STEP;
    const hands = pilot ? pilot.hands(state, STEP) : readHands();
    aim = hands.aim ?? eye.aim;
    const { risen } = state.scene;
    step(world, state, { ...hands, aim }, STEP);
    if (state.scene.risen !== risen) settle();
    eye.step(state, world.lines, body, glance, STEP);
    steady.step(eye.view, state.voyager, !!state.shot, STEP);
    glance.yaw = glance.pitch = 0;
    stepShell(shell, state.voyager.body, hands.steer, sights, 0, STEP);
  }
}

const words = document.getElementById('words')!;
const shown = { words: 0, help: 0 };
function fade(o: HTMLElement, which: keyof typeof shown, on: boolean, dt: number) {
  shown[which] = Math.min(1, Math.max(0, shown[which] + (on ? dt : -dt) / 0.7));
  o.style.opacity = shown[which].toFixed(2);
}
/** The signal's true speed through iron and brick, slowed so an eye can follow it over the wall. */
const RINGS = 1400;
const organs = (): Organs => {
  const { pump, wheel, gaze, rings } = state.scene;
  return {
    pump, wheel, gaze,
    blade: state.angles.get('blade') ?? 0,
    held: Math.min(1, (state.ears.get('breaker')?.held ?? 0) / 8),
    rings: rings.map((r) => ({ ...r.at, y: r.at.y - state.scene.risen, reach: (state.time - r.born) * RINGS, gain: state.time < r.born ? 0 : r.gain * Math.exp((r.born - state.time) / 1.4) })),
  };
};
const basis = new Matrix4();
const turn = new Euler();
function draw(dt: number) {
  const { voyager: v, scene } = state;
  const { at, lie } = v;
  const back = new Vector3(-lie.fwd.x, -lie.fwd.y, -lie.fwd.z).normalize();
  const right = new Vector3(lie.up.x, lie.up.y, lie.up.z).cross(back).normalize();
  turn.setFromRotationMatrix(basis.makeBasis(right, new Vector3().crossVectors(back, right), back), 'YXZ');
  const see = eye.view;
  // The picture keeps its water at zero and lifts the city; the rules lift it once. Both are read from the flood of the storm.
  camera.position.set(see.position.x, see.position.y - scene.risen + stage.lift, see.position.z);
  stage.update({ time: scene.clock, after: scene.after, organs: organs(), voyager: { x: at.x, y: at.y - scene.risen, z: at.z, heading: turn.y, pitch: turn.x, bank: turn.z, pose: fromShell(shell.pose) } }, camera);
  camera.position.y = see.position.y - scene.risen + stage.lift;
  camera.up.set(see.up.x, see.up.y, see.up.z);
  camera.lookAt(see.look.x, see.look.y - scene.risen + stage.lift, see.look.z);
  camera.fov = see.fov;
  camera.updateProjectionMatrix();
  pipeline.turn(CALM.sky, stage.city, 1 - 0.7 * stage.city);
  stage.voyager.light(renderer, pipeline.scene);
  pipeline.render(camera, scene.clock, dt, { x: at.x, z: at.z, heading: Math.atan2(lie.fwd.z, lie.fwd.x), onWater: v.body.touching === 'water', halfLength: 2.5 });
  // The words come and go by the world's clock, so a film shows them as a player sees them.
  const line = state.words?.line.text;
  if (line && line !== words.textContent && shown.words < 0.02) words.textContent = line;
  fade(words, 'words', !!line && line === words.textContent, dt);
  fade(help, 'help', helpUntil > state.time && !pilot, dt);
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

function read() {
  const v = state.voyager;
  const { x, y, z } = v.at;
  return { t: +state.time.toFixed(2), act: state.story.act, phase: pilot?.name ?? '', mode: v.mode, line: v.run?.line ?? '', at: [x, y, z].map(Math.round), speed: Math.round(Math.hypot(v.vel.x, v.vel.y, v.vel.z)), words: state.words?.line.text ?? '', after: +state.scene.after.toFixed(2) };
}
const api = {
  get ready() {
    return pipeline.ready;
  },
  read,
  /** Moves the world on by `seconds` without drawing. */
  skip: advance,
  profile: (frames?: number): unknown => pipeline.profile(() => api.frame(1 / 60), frames),
  /** Moves the world on by `seconds` and draws one frame. */
  frame(seconds: number) {
    advance(seconds);
    draw(Math.min(Math.max(seconds, 1 / 60), 0.1));
    return read();
  },
};
declare global {
  interface Window {
    play: any;
  }
}
window.play = api;
