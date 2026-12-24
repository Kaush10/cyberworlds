import { PerspectiveCamera, type Scene, Vector3, WebGLRenderer } from 'three';
import { airFor, QUALITY } from '../../src/render/hours';
import { Pipeline } from '../../src/render/pipeline';
import { pose } from '../../src/voyager/pose';
import { House } from '../../src/worlds/meridian/crown';
import { Deep, UNDER } from '../../src/worlds/meridian/deep';
import { airAtLean, MERIDIAN_AIR } from '../../src/worlds/meridian/hours';
import { MeridianStage } from '../../src/worlds/meridian/stage';

/**
 * World I's places beyond the harbour, held still and framed as they were drawn: the curtain of the rise, the governor's
 * house, the deep. `window.places` frames a view, turns the ring, moves the clock and reads what a frame costs.
 */
const params = new URLSearchParams(location.search);
const canvas = document.querySelector('canvas')!;
const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', reversedDepthBuffer: true });
renderer.setPixelRatio(devicePixelRatio);
renderer.autoClear = false;
const pipeline = new Pipeline(renderer, QUALITY[params.get('q') === 'medium' ? 'medium' : 'high']);
const stage = await MeridianStage.load(pipeline.shared);
const [house, deep] = await Promise.all([House.load(pipeline.shared), Deep.load(pipeline.shared)]);
const air = airFor(MERIDIAN_AIR, MERIDIAN_AIR.hour, null);
stage.setHour(air);
pipeline.setWorld(air, stage.scenery);
let whole = false;
void pipeline.whole().then(() => (whole = true));
const camera = new PerspectiveCamera(60, innerWidth / innerHeight, 0.3, 120000);
renderer.setSize(innerWidth, innerHeight, false);
pipeline.setSize(innerWidth * renderer.getPixelRatio(), innerHeight * renderer.getPixelRatio());

type V = [number, number, number];
const at = { time: 40, lean: 50, curtain: undefined as number | undefined, voyager: [1212, 1.4, -322] as V, heading: 1.2, ear: 0 };
const REST = pose({ rest: 1 }, { slit: { pitch: -0.2, light: 0.7 } });

let litBy: Scene | undefined;
function light(scene: Scene) {
  pipeline.timers.begin('shell');
  stage.voyager.light(renderer, scene, scene === litBy ? 1 : 6);
  pipeline.timers.end();
  litBy = scene;
}

function draw(dt: number) {
  at.time += dt;
  const [x, y, z] = at.voyager;
  if (stage.update({ time: at.time, lean: at.lean, voyager: { x, y, z, heading: at.heading, pitch: 0, bank: 0, pose: REST }, ears: [], curtain: at.curtain })) {
    const now = airAtLean(at.lean);
    stage.setHour(now);
    pipeline.relight(now);
    pipeline.reshadow();
  }
  const tilt = (-at.lean * Math.PI) / 180;
  const inside = House.holds(camera.position, tilt);
  const under = camera.position.y < UNDER;
  (inside ? house.place.root : under ? deep.place.root : stage.scenery.group).add(stage.voyager.object);
  if (under) {
    deep.update({ time: at.time, lean: at.lean, eye: camera.position, voyager: { x, y, z, speed: 0 }, since: 60 });
    light(pipeline.sceneOf(deep.place));
    pipeline.renderPlace(deep.place, camera, at.time);
    return;
  }
  if (inside) {
    house.update({ time: at.time, tilt, ear: at.ear });
    light(pipeline.sceneOf(house.place));
    pipeline.renderPlace(house.place, camera, at.time);
    return;
  }
  light(pipeline.scene);
  pipeline.render(camera, at.time, dt, { x, z, heading: 0, onWater: false, halfLength: 2.5 });
}
const median = (a: number[]) => (a.length ? [...a].sort((p, q) => p - q)[a.length >> 1]! : 0);

declare global {
  interface Window {
    places: unknown;
  }
}
window.places = {
  get ready() {
    return whole && pipeline.ready;
  },
  set: (o: Partial<typeof at>) => Object.assign(at, o),
  /** An eye, the way it looks, and the horizontal field of view in degrees. */
  look(eye: V, dir: V, fov: number) {
    camera.position.set(...eye);
    camera.lookAt(new Vector3(...eye).add(new Vector3(...dir)));
    camera.fov = (2 * Math.atan(Math.tan((fov * Math.PI) / 360) / camera.aspect) * 180) / Math.PI;
    camera.updateProjectionMatrix();
  },
  step(seconds: number, dt = 1 / 30) {
    for (let t = 0; t < seconds - 1e-6; t += dt) draw(dt);
  },
  async profile(frames = 60) {
    const { timers } = pipeline;
    timers.enabled = true;
    timers.reset();
    for (let i = 0; i < frames + 10; i++) {
      if (i < frames) draw(1 / 60);
      await new Promise((r) => requestAnimationFrame(r));
      timers.poll();
    }
    timers.enabled = false;
    const ms = Object.fromEntries(Object.entries(timers.samples).map(([k, v]) => [k, +median(v).toFixed(2)]));
    renderer.info.autoReset = false;
    renderer.info.reset();
    draw(1 / 60);
    renderer.info.autoReset = true;
    return { total: +Object.values(ms).reduce((a, b) => a + b, 0).toFixed(2), ms, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
  },
};
