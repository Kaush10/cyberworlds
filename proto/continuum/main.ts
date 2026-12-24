import { Vector3 } from 'three';
import { atHour } from '../../src/render/hours';
import { pose } from '../../src/voyager/pose';
import { ending } from '../../src/worlds/continuum/ending';
import { CONTINUUM_AIR, type SkyName } from '../../src/worlds/continuum/hours';
import { ContinuumStage, type SceneName, type StageState } from '../../src/worlds/continuum/stage';
import { marks } from '../../src/worlds/continuum/weir';
import { type View, Viewer } from '../shared/viewer';
import { type Leg, Run } from './run';

/**
 * World VII in the game's renderer: ?q=high|medium&view=before. Without a view the Voyager flies its run and the camera
 * follows; with ?run=0 the ending plays from its first moment to its last, with ?run=20 from its twentieth second. See proto/shared/viewer.ts for the keys.
 */
const viewer = new Viewer(document.querySelector('canvas')!);
const { pipeline } = viewer;
const stage = await ContinuumStage.load(pipeline.shared, viewer.renderer, pipeline.quality.name === 'high');

const deg = Math.PI / 180;
/** From the design's axes (x east, y north, z up) to the engine's. */
const at = (x: number, y: number, z: number) => new Vector3(x, z, -y);
/** A place on the lip: metres along it, metres in toward the basin, and up. */
const line = marks(8000, 1);
const onLip = (u: number, inward: number, up: number) => {
  const m = line.find((q) => q.u >= u)!;
  return { p: at(m.at.x + m.inward.x * inward, m.at.y + m.inward.y * inward, up), way: Math.atan2(m.along.y, m.along.x) / deg };
};
/** The pictures' own eyes: place, bearing and tilt in degrees, field of view, the hour, and which water it looks over. */
const EYES = {
  before: { eye: at(-1420, 7960, 10.6), yaw: -31, pitch: 13, fov: 90, hour: 'before', level: -16, scene: 'ending' },
  first: { eye: at(-1420, 7960, 10.6), yaw: -31, pitch: 13, fov: 90, hour: 'before', level: -16, scene: 'ending' },
  after: { eye: at(-1420, 7960, 10.6), yaw: -31, pitch: 13, fov: 90, hour: 'after', level: -16, scene: 'ending' },
  crossing: { eye: at(-1500, 8250, 54.2), yaw: -31, pitch: 9, fov: 93, hour: 'morning', level: 0, scene: 'crossing' },
  arrive: { eye: at(6000, 21000, 620), yaw: -63, pitch: 14, fov: 98, hour: 'eve', level: 0, scene: 'ending' },
  rafts: { eye: at(2040, 4480, -11), yaw: -41, pitch: 10, fov: 92, hour: 'starlit', level: -16, scene: 'rafts' },
  lip: { eye: onLip(640, 12.5, 3.6).p, yaw: onLip(640, 0, 0).way - 13, pitch: 14, fov: 100, hour: 'morning', level: 0, scene: 'crossing' },
  plan: { eye: at(-794, 7450, 18.2), yaw: -31, pitch: 2.5, fov: 80, hour: 'before', level: -16, scene: 'plan' },
  cost: { eye: at(9500, 15500, 3), yaw: -48, pitch: 13, fov: 84, hour: 'night', level: 0, scene: 'cost' },
} as const satisfies Record<string, { eye: Vector3; yaw: number; pitch: number; fov: number; hour: SkyName; level: number; scene: SceneName }>;
type EyeName = keyof typeof EYES;

const look = (yaw: number, pitch: number) => new Vector3(Math.cos(yaw * deg) * Math.cos(pitch * deg), Math.sin(pitch * deg), -Math.sin(yaw * deg) * Math.cos(pitch * deg));
const views = Object.fromEntries(Object.entries(EYES).map(([name, e]) => [name, { eye: e.eye, at: e.eye.clone().addScaledVector(look(e.yaw, e.pitch), 100), fov: e.fov } satisfies View]));

/** Past the towns on the sea, over the lip between those who walk it, along the basin, under the arc's own foot, and home over the land. */
const LEGS: readonly Leg[] = ([
  [-1900, 8480, 34, 70], [-1250, 8345, 7, 62], [-720, 8225, 5.5, 56], [-330, 8075, 6, 52], [40, 7790, -9, 75], [700, 6950, -12, 130], [1300, 6000, -12, 150],
  [1800, 4980, -11.5, 120], [2050, 4130, -8, 80], [2235, 3760, 26, 80], [2470, 3380, 70, 110], [3050, 3350, 200, 160], [3000, 4900, 420, 220], [1200, 6300, 440, 220], [-600, 7300, 330, 190],
  [-1900, 7300, 260, 150], [-2500, 8000, 120, 110],
] as const).map(([x, y, z, v]) => [at(x, y, z), v]);
const run = new Run(LEGS);
/** The sea and the basin have each their own towns; between them there is room to change one for the other unseen. */
const inBasin = (x: number) => x > -400;

/** The second the ending is played from, if it is played. */
const played = viewer.param('run');
let shown: EyeName = 'before';
let flying = false;
/** The ending's clock stands at these seconds in its three locked pictures; a film lets it run. */
const MOMENTS: Partial<Record<EyeName, number>> = { before: 4, first: 15, after: 50 };
let since = 0;
const hourOf = (name: EyeName, clock: number) => (MOMENTS[name] === undefined ? { from: EYES[name].hour, to: EYES[name].hour, mix: 0 } : ending(clock).hour);
const enter = (name: string) => {
  if (!(name in EYES)) return;
  flying = false;
  shown = name as EyeName;
  since = 0;
  pipeline.setWorld(atHour(CONTINUUM_AIR, EYES[shown].hour), stage.scenery);
  stage.enter(EYES[shown].scene);
  stage.prepare(hourOf(shown, MOMENTS[shown] ?? 0));
};
enter('before');
// The flight begins in the morning, whatever was looked at before it.
stage.prepare({ from: 'morning', to: 'morning', mix: 0 });

const REST = { rest: 1 };
const FLIES = pose({ water: 0.3, flight: 0.7 });
const perch = { x: -1400.9, y: 6.36, z: -7947.13 };
/** Where the Voyager is in the other pictures: metres ahead of the eye, to its right and above it; its way, tilt and bank. */
const PLACED: Partial<Record<EyeName, readonly [number, number, number, number, number, number, 'flight' | 'water' | 'rest']>> = {
  crossing: [46, -19, -4.5, -91, 0.06, -0.3, 'flight'],
  arrive: [24, -5, -1.5, -145, 0.05, 0.22, 'flight'],
  rafts: [21, -4.2, -4, -121, 0, 0, 'water'],
  plan: [44, -7, -4.84, 89, 0, 0, 'rest'],
  cost: [17, -3.5, -2, -113, 0, 0, 'water'],
};
const placed = (name: EyeName, time: number): StageState['voyager'] | null => {
  if (name === 'lip') {
    const { p, way } = onLip(665, 4.6, 1.05);
    return { x: p.x, y: p.y + 0.05 * Math.sin(time * 1.1), z: p.z, heading: (way - 90) * deg, pitch: 0, bank: 0.1, pose: pose({ water: 1 }) };
  }
  const p = PLACED[name];
  if (!p) return null;
  const { eye, yaw } = EYES[name];
  const [ahead, right, up, way, pitch, bank, form] = p;
  const [c, s] = [Math.cos(yaw * deg), Math.sin(yaw * deg)];
  const bob = form === 'flight' ? 0.25 * Math.sin(time * 0.7) : form === 'rest' ? 0 : 0.05 * Math.sin(time * 1.1);
  return { x: eye.x + ahead * c + right * s, y: eye.y + up + bob, z: eye.z - ahead * s + right * c, heading: way * deg, pitch: pitch + 0.02 * Math.sin(time * 0.6), bank: bank + 0.03 * Math.sin(time * 0.5), pose: pose({ [form]: 1 }) };
};

viewer.show({
  views,
  entered: enter,
  ready: () => stage.ready,
  chase: (camera, time) => run.chase(camera, time),
  update(time, dt, view) {
    if (view === null) {
      const v = run.at(time);
      if (!flying) pipeline.setWorld(atHour(CONTINUUM_AIR, 'morning'), stage.scenery);
      flying = true;
      const [x, z] = [viewer.camera.position.x, viewer.camera.position.z];
      const low = viewer.camera.position.y < 250;
      stage.enter(low && x > 300 && z > -7300 ? 'rafts' : 'crossing');
      stage.update({ time, hour: { from: 'morning', to: 'morning', mix: 0 }, six: [0, 0, 0, 0, 0, 0], since: -1, low: 0, camera: viewer.camera, waterline: inBasin(x) ? -16 : 0, voyager: { ...v, pose: FLIES } });
      stage.voyager.light(viewer.renderer, pipeline.scene);
      return { x: v.x, z: v.z, heading: 0, onWater: false, halfLength: 2.5 };
    }
    const e = EYES[shown];
    // A free place is seen at the hour of the last view, not of the flight before it.
    if (flying) pipeline.setWorld(atHour(CONTINUUM_AIR, e.hour), stage.scenery);
    flying = false;
    since += dt;
    const start = MOMENTS[shown];
    const now = start === undefined ? null : ending(played === null ? start + Math.min(since, 0.5) : Number(played) + since);
    const open = now?.open ?? 0;
    const voyager: StageState['voyager'] = placed(shown, time) ?? { ...perch, heading: (129 - 225 * open) * deg, pitch: 0, bank: 0, pose: pose(open > 0 ? { rest: 1 - open, water: open } : REST) };
    stage.update({ time, hour: now?.hour ?? { from: e.hour, to: e.hour, mix: 0 }, six: now?.six ?? [0, 0, 0, 0, 0, 0], since: now?.since ?? -1, low: now?.low ?? 0, camera: viewer.camera, waterline: e.level, voyager });
    stage.voyager.light(viewer.renderer, pipeline.scene);
    return { x: voyager.x, z: voyager.z, heading: 0, onWater: false, halfLength: 2.5 };
  },
});
