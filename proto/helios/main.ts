import { Vector3 } from 'three';
import { atHour } from '../../src/render/hours';
import { pose } from '../../src/voyager/pose';
import { FORGE_LIGHT, HELIOS_AIR } from '../../src/worlds/helios/hours';
import { BEAT } from '../../src/worlds/helios/matter';
import { HeliosStage, type StageState } from '../../src/worlds/helios/stage';
import { type View, Viewer } from '../shared/viewer';

/**
 * World VI in the game's renderer: ?q=high|medium&view=seam&hour=eclipse|first-light|sun|daylight. Without a view the
 * Voyager flies its run and the camera follows. H steps the ending; see proto/shared/viewer.ts for the other keys.
 */
const viewer = new Viewer(document.querySelector('canvas')!);
const { pipeline } = viewer;
const stage = await HeliosStage.load(pipeline.shared);

/** From the design's axes (x east, y north, z up) to the engine's. */
const at = (x: number, y: number, z: number) => new Vector3(x, z, -y);
const polar = (r: number, degrees: number, z: number) => at(r * Math.sin((degrees * Math.PI) / 180), r * Math.cos((degrees * Math.PI) / 180), z);
const skin = (up: number, round: number, off: number) => {
  const la = (69 * Math.PI) / 180 + up / 600;
  const lo = (207 * Math.PI) / 180 + round / 215;
  const r = 600.8 + off;
  return at(r * Math.cos(la) * Math.sin(lo), r * Math.cos(la) * Math.cos(lo), 820 + r * Math.sin(la));
};

/** The locked pictures' own eyes. */
const VIEWS: Record<string, View> = {
  seam: { eye: at(0, -1575, 61), at: at(0, 0, 545), fov: 84 },
  arrive: { eye: polar(3056, 190.7, 922), at: at(-20, 0, 690), fov: 78 },
  beat: { eye: at(1.5, 231.5, 1010), at: at(1, 292, 1012.2), fov: 36 },
  hammers: { eye: at(-980, -1041, 19.5), at: at(-391, -254, 330), fov: 84 },
  skin: { eye: skin(-9, 3, 4.6), at: skin(60, 13, 9), fov: 74 },
  tally: { eye: polar(2143.6, 214.06, 374.9), at: polar(2145.2, 214.75, 375.9), fov: 70 },
  rest: { eye: polar(2750.5, 167.93, 750.9), at: polar(2762, 167.97, 750), fov: 66 },
  'first-light': { eye: at(-2350, -1000, 800), at: at(0, -1180, 420), fov: 82 },
  sun: { eye: at(0, -1575, 58.2), at: at(0, 0, 545), fov: 84 },
  daylight: { eye: polar(3037, 351, 917.5), at: at(130, 0, 345), fov: 84 },
};
/** The ending's steps, and how far the halves stand from their places at each. */
const HOURS: Record<string, number> = { eclipse: 0, 'first-light': 200, sun: 850, daylight: 850 };

/** The Voyager's bearing, as its designer drew each feeling. */
const FORMS = {
  flight: pose({ flight: 1 }),
  speed: pose({ water: 0.45, flight: 0.55 }, {
    offsets: { core: { z: -0.25, y: 0.05 }, portPetal: { yaw: -0.42, roll: 0.12, z: 0.5, y: 0.15 }, starboardPetal: { yaw: 0.42, roll: -0.12, z: 0.5, y: 0.1 }, upperKeel: { z: 0.35, pitch: 0.05 }, lowerKeel: { z: 0.55, pitch: 0.05 } },
    slit: { pitch: -0.1, width: 0.06, length: 0.26 },
  }),
  curious: pose({ water: 0.8, flight: 0.2 }, {
    offsets: { core: { y: 0.12, z: -0.05 }, portPetal: { roll: -0.1, x: -0.05 }, starboardPetal: { roll: 0.06 } },
    slit: { yaw: 0.42, pitch: -0.32, width: 0.08, length: 0.24, light: 1.25 },
  }),
  grieving: pose({ water: 0.55, rest: 0.45 }, {
    offsets: { core: { y: -0.12 }, portPetal: { roll: -0.18, x: -0.18, y: -0.05 }, starboardPetal: { roll: 0.22, x: 0.22, y: -0.08 }, upperKeel: { y: -0.02 } },
    slit: { pitch: -0.6, width: 0.05, length: 0.14, light: 0.5 },
  }),
  awe: pose({ water: 0.5, flight: 0.5 }, {
    offsets: { core: { y: 1.55, z: 0.2 }, portPetal: { roll: -0.35, x: -0.3, y: -0.25 }, starboardPetal: { roll: 0.35, x: 0.3, y: -0.25 }, upperKeel: { y: -0.35 }, lowerKeel: { y: -0.55 } },
    slit: { pitch: 0.55, width: 0.07, length: 0.2, light: 1.3 },
  }),
} as const;

type Perch = StageState['voyager'];
/** Where the Voyager is in each locked picture: its place, then yaw, pitch and roll. */
const perch = (p: Vector3, form: keyof typeof FORMS, heading: number, pitch = 0, bank = 0): Perch => ({ x: p.x, y: p.y, z: p.z, heading, pitch, bank, pose: FORMS[form] });
const { hammers } = stage.info;
const pier = (along: number, right: number, up: number) => new Vector3(...hammers.at).addScaledVector(new Vector3(...hammers.along), along).addScaledVector(new Vector3(...hammers.right), right).add(new Vector3(0, up, 0));
/** A place on the lip of the bowl, metres round from a bearing and metres above the last tread. */
const lip = (bearing: number, m: number, r: number, up: number) => polar(r, bearing + ((m / 3000) * 180) / Math.PI, 900 + up);
const deg = Math.PI / 180;
const GREAT = perch(at(-5.2, -1531, 56.6), 'speed', 0.12, 0.05, -0.12);
const PERCHES: Record<string, Perch> = {
  seam: GREAT,
  sun: GREAT,
  arrive: perch(lip(191, -10.5, 3027, 14), 'flight', -191 * deg + Math.PI + 0.1, -0.08, 0.2),
  beat: perch(at(8.2, 268, 1007.6), 'curious', 0.15, 0.05, -0.05),
  hammers: perch(pier(-29, 33, 6.8), 'speed', hammers.yaw - Math.PI / 2 + 0.1, 0.03, -0.16),
  skin: perch(skin(13, -4, 2.4), 'awe', -12 * deg, 0.3),
  tally: perch(polar(2141.8, 214 + 14.5 / 2150 / deg, 373.8), 'grieving', -(214 * deg + 12 / 2150) - Math.PI / 2 + 0.1),
  rest: perch(polar(2754.5, 168 + 14.5 / 2760 / deg, 751.4), 'curious', -168 * deg + 0.6, 0.1, 0.1),
  daylight: perch(lip(351, 9.5, 3013, 6.6), 'awe', -351 * deg + Math.PI - 0.1, 0.1, 0.1),
};

let hour = viewer.param('hour') ?? HELIOS_AIR.hour;
function setHour(name: string) {
  hour = name;
  const air = atHour(HELIOS_AIR, name);
  stage.setHour(air, FORGE_LIGHT[name]!);
  pipeline.setWorld(air, stage.scenery);
}
setHour(hour);

viewer.show({
  views: VIEWS,
  entered(view) {
    const own = view in HOURS ? view : HELIOS_AIR.hour;
    if (own !== hour) setHour(own);
  },
  key(k) {
    const names = Object.keys(HOURS);
    if (k === 'h') setHour(names[(names.indexOf(hour) + 1) % names.length]!);
  },
  update(time, _dt, view) {
    const voyager = PERCHES[view ?? 'seam'] ?? GREAT;
    const work = hour === 'eclipse' ? 1 : 0;
    // When the hammers stop, everything stops where it was: half way over.
    if (stage.update({ time, open: HOURS[hour]!, work, beat: work ? time / BEAT : 400.62, camera: viewer.camera, voyager })) pipeline.reshadow();
    pipeline.adapt = stage.adapt;
    return { x: voyager.x, z: voyager.z, heading: -voyager.heading - Math.PI / 2, onWater: false, halfLength: 2.5 };
  },
});
