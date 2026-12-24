import type { Wind } from '../../sim/world/airs';
import { curved } from '../../sim/world/path';
import { add, clamp, norm, scale, sub, v3, type Vec3 } from '../../sim/world/space';
import type { Ear, Line, Part, Place, RunLine, Solid, WorldPlan } from '../../sim/world/types';
import { BEAT } from './beat';
import { BALL, boxesOf, half, type HeliosFiles, JAW, lathe, leg, piece, piecesOf, RADIUS } from './solids';

/**
 * World VI, Helios Forge, as data: what a body meets, read from the picture's own files; the lines it runs along, the
 * airs that carry it, and the two organs: the beat, kept on foot over the light, and the jaws. Nothing of how it looks.
 * North is -z, where the sun stands behind the ball. The quench water under the ball is y = 0.
 */

const deg = Math.PI / 180;
/** A place round the bowl as the design counts it: metres out, degrees clockwise from north, metres up. */
export const polar = (r: number, degrees: number, y: number): Vec3 => v3(r * Math.sin(degrees * deg), y, -r * Math.cos(degrees * deg));
/** Inner edge and height of each tread of the bowl (assets/blender/helios/plan.py). */
export const R_ = [1500, 1590, 1700, 1850, 1980, 2160, 2290, 2480, 2620, 2790, 3000] as const;
export const Z_ = [30, 78, 170, 232, 372, 440, 560, 610, 748, 800, 900] as const;

/** How far each half has been pulled from its place when the jaws are done, metres. */
export const OPEN = 850;
/** How far the housings give way as the halves come out to them. */
export const housing = (open: number): number => Math.max(JAW, 780 + open + 60) - JAW;
/** Metres a ram falls. */
export const RAM = 46;

/**
 * What slides, slides by turning a hair's breadth about a line far off, as the stepper turns any part: east for a turn
 * of -1 / SLIDE on `x`, up for a turn of 1 / SLIDE on `y`. Over the farthest anything here goes, it tilts less than a hand.
 */
const SLIDE = 1e7;
const SLIDES = {
  x: { pivot: { at: v3(0, -SLIDE, 0), axis: v3(0, 0, 1) }, angle: 0 },
  y: { pivot: { at: v3(-SLIDE, 0, 0), axis: v3(0, 0, 1) }, angle: 0 },
} as const;
/** The turn that slides a part of each kind so many metres east or up. */
export const slid = { x: (metres: number) => -metres / SLIDE, y: (metres: number) => metres / SLIDE };
/** How thick a housing's leg is. */
const LEG = 42;

/** Over a surface a line is laid this far out. */
const OVER = 2.2;
/** Over a train's rails, the roofs of its wagons, and a body over them. */
const ROOF = 7.5;

/** A point on the ball, in the west half's own space: degrees up from its middle, degrees round from north, metres out from its plates. */
const onBall = (lat: number, lon: number, off: number): Vec3 => {
  const [la, lo] = [lat * deg, lon * deg];
  return add(BALL, scale(v3(Math.cos(la) * Math.sin(lo), Math.sin(la), -Math.cos(la) * Math.cos(lo)), RADIUS + off));
};

/** A wind laid through places: where, how fast, how far round it reaches. */
const wind = (id: string, at: readonly (readonly [x: number, y: number, z: number, speed: number, reach: number])[]): Wind => {
  const line = curved(at.map(([x, y, z]) => v3(x, y, z)), 6);
  return {
    id,
    points: line.map((p, i) => {
      const k = Math.min(Math.floor(i / 6), at.length - 2), t = i / 6 - k, of = (j: 3 | 4) => at[k]![j] + (at[k + 1]![j] - at[k]![j]) * t;
      return { at: p, speed: of(3), reach: of(4) };
    }),
  };
};

export const WORDS: Line[] = [
  { id: 'instructions', text: 'Instructions: find what keeps it dark. Record what was tried.' },
  { id: 'ball', text: 'A ball of iron round their sun. One slit of it lights the forge.' },
  { id: 'hammers', text: 'Eleven hammers, one beat. Feet, trains and steam all keep it.' },
  { id: 'kept', text: 'The beat is kept up here, on foot, over the light.' },
  { id: 'tally', text: 'A tile for every life given to the work. The next pegs are in.' },
  { id: 'skin', text: 'Four of them work up here. Only they have seen it.' },
  { id: 'listen', text: 'They have stopped to listen. The hammers are losing the beat.' },
  { id: 'silence', text: 'Nine hundred years of one beat. Then this.' },
  { id: 'cold', text: 'The kiln is going cold. Nothing more will be made here.' },
  { id: 'jaws', text: 'The steam that drove the hammers is free. The jaws take it.' },
  { id: 'day', text: 'Day, down through their smoke. Not one of them has seen it.' },
  { id: 'lip', text: 'They shade their eyes with two hands, and keep looking.' },
  { id: 'chose', text: 'Recorded: they chose to make. It cost them the sun.' },
];

export function buildHelios(files: HeliosFiles) {
  const { info } = files;
  const h = info.hammers;
  const along = v3(...h.along), right = v3(...h.right), foot = v3(...h.at);
  /** A place on the hammers' pier: metres along it toward the ball, metres to its lit side, metres up from its deck. */
  const pier = (s: number, r: number, up: number): Vec3 => add(add(add(foot, scale(along, s)), scale(right, r)), v3(0, up, 0));
  const anvils = Array.from({ length: h.n }, (_, i) => pier(i * h.step, 0, 0));

  const boxes = boxesOf(files);
  const pieces = piecesOf(files);
  const solids = (group: keyof typeof boxes): Solid[] => [...boxes[group], ...pieces[group]];
  const legs = (open: number) => info.struts.map((s) => leg(v3(s.a[0] + Math.sign(s.a[0]) * housing(open), s.a[1], s.a[2]), v3(...s.b), LEG));
  const rams: Part[] = info.parts
    .filter((p) => p.set === 'ram' && p.part === 'hammer_ram')
    .map((p, i) => ({ id: `ram-${i}`, ...SLIDES.y, solids: piece(files.kit, p.part, v3(...p.at), p.yaw, v3(...p.scale)) }));
  const parts: Part[] = [
    { id: 'bowl', solids: solids('bowl'), shapes: [lathe(info.rings.filter((r) => r.set === 'bowl'), 'tread'), lathe(info.rings.filter((r) => r.set === 'tally'), 'tally')] },
    { id: 'ballW', ...SLIDES.x, solids: solids('ballW'), shapes: [half(-1)] },
    { id: 'ballE', ...SLIDES.x, solids: solids('ballE'), shapes: [half(1)] },
    { id: 'armW', ...SLIDES.x, solids: solids('armW') },
    { id: 'armE', ...SLIDES.x, solids: solids('armE') },
    { id: 'gap', solids: solids('gap') },
    { id: 'beat', solids: solids('beat') },
    // A housing's legs lean from pins that go back with it: as they stand now, and as they stand once the halves are out.
    { id: 'legs', solids: [], shapes: legs(0) },
    { id: 'legs-out', solids: [], shapes: legs(OPEN) },
    ...rams,
  ];

  // Down the pier on its lit side, between the frames and the kerb, at one hammer to a beat.
  const lane = Array.from({ length: 92 }, (_, i) => pier(-110 + i * 10, 42, OVER));
  // Round the west half where it bulges, then up its skin past the riggers to its crown.
  const skinWay = [
    ...Array.from({ length: 9 }, (_, i) => [3, 250 - i * 5] as const),
    ...Array.from({ length: 17 }, (_, i) => [3 + (i + 1) * 4.1, 207 + Math.min(i, 12) * 0.5] as const),
  ];
  const skin = skinWay.map(([lat, lon]) => onBall(lat, lon, OVER + 1.5));
  /** Round three terraces over the trains' roofs, at their pace: two wagon lengths a beat. */
  const rails: RunLine[] = ([2, 5, 8] as const).flatMap((k) =>
    Array.from({ length: 6 }, (_, j) => {
      const { r, z } = info.trains.find((t) => Math.abs(t.r - R_[k]) < 40)!;
      const points = Array.from({ length: 41 }, (_, i) => polar(r, j * 60 - 2 + (i * 64) / 40, z + ROOF));
      return { id: `rail-${k}-${j}`, part: 'bowl', points, width: 8, pace: 38 / BEAT / 75, faces: points.map(() => v3(0, 1, 0)), sight: BALL };
    }),
  );
  const lines: RunLine[] = [
    { id: 'pier', part: 'bowl', points: lane, width: 8, pace: h.step / BEAT / 75, faces: lane.map(() => v3(0, 1, 0)), sight: BALL },
    {
      id: 'skin',
      part: 'ballW',
      points: skin,
      width: 8,
      up: skin.map((p) => norm(sub(p, BALL))),
      sway: skin.map((_, i) => 9 * clamp(Math.min(i, skin.length - 1 - i) / 4, 0, 1)),
      hub: skin.map(() => 0),
      sight: v3(0, 1500, -2200),
    },
    ...rails,
  ];

  const pierEnd = lane[lane.length - 1]!;
  const winds: Wind[] = [
    // In over the south-west lip, down the line the pier lies on, onto its deck.
    wind('draught', [
      [...xyz(pier(-1700, 42, 1000)), 46, 140],
      [...xyz(pier(-1350, 42, 885)), 52, 110],
      [...xyz(pier(-1000, 42, 700)), 56, 90],
      [...xyz(pier(-660, 42, 500)), 56, 70],
      [...xyz(pier(-400, 42, 280)), 50, 64],
      [...xyz(pier(-250, 42, 160)), 46, 56],
      [...xyz(pier(-150, 42, 70)), 40, 46],
      [...xyz(pier(-75, 42, 18)), 36, 34],
      [...xyz(pier(-20, 42, OVER + 1)), 32, 20],
    ]),
    // Off the end of the pier, under the ball and into the slot between its halves; up it on the light's own heat, south
    // between the teeth of its lips, back north at the height of the sun through the heart of the ball, and up to the walk
    // where the beat is kept. Too strong to glide in: the story carries what it takes.
    wind('seam', [
      [...xyz(add(pierEnd, scale(along, 20))), 40, 30],
      // Between two legs of the shuttles' trestle, under its beam.
      [...xyz(v3(-300, 28, 372)), 42, 22],
      [...xyz(v3(-225, 38, 330)), 44, 16],
      [...xyz(v3(-150, 70, 270)), 46, 30],
      [...xyz(v3(-60, 140, 200)), 48, 34],
      [...xyz(v3(0, 225, 160)), 50, 30],
      [...xyz(v3(0, 300, 300)), 54, 30],
      [...xyz(v3(0, 400, 425)), 58, 30],
      [...xyz(v3(0, 495, 515)), 56, 28],
      [...xyz(v3(0, 590, 440)), 58, 28],
      [...xyz(v3(0, 700, 385)), 60, 28],
      [...xyz(v3(0, 800, 300)), 60, 30],
      [...xyz(v3(0, 840, 190)), 60, 30],
      [...xyz(v3(0, 840, 0)), 58, 30],
      [...xyz(v3(0, 845, -150)), 50, 28],
      [...xyz(v3(0, 880, -245)), 40, 26],
      [...xyz(v3(0, 950, -236)), 26, 22],
      [...xyz(v3(0, 1000, -212)), 12, 16],
      [...xyz(v3(0, 1010, -226)), 5, 10],
    ]),
    // The steam each anvil throws up between the frames just after its blow: only then does it blow.
    ...anvils.map((at, i) => wind(`steam-${i}`, [[...xyz(add(at, add(scale(along, h.step / 2), v3(0, 22, 0)))), 26, 13], [...xyz(add(at, add(scale(along, h.step / 2), v3(0, 150, 0)))), 26, 15], [...xyz(add(at, add(scale(along, h.step / 2), v3(0, 260, 0)))), 18, 18]])),
    // Once the forge is still, the steam that drove the hammers runs free: out of the north of the slot, round the east
    // half, and down onto the step in front of the jaws' housing, where it goes in.
    wind('free', [
      [0, 975, -330, 26, 24],
      [0, 962, -470, 36, 30],
      [40, 955, -640, 44, 40],
      [300, 945, -780, 48, 50],
      [700, 935, -720, 48, 50],
      [960, 985, -480, 42, 46],
      [1085, 1040, -330, 32, 40],
      [1152, 1034, -235, 16, 26],
      [1158, 1022, -165, 5, 16],
    ]),
    // Once it is day, the warm air is drawn off the jaws' step, round the north of the east half and up into the slot,
    // where the sun's light is.
    wind('warm', [
      [1690, 1040, -120, 30, 40],
      [1500, 1080, -600, 44, 70],
      [1150, 1140, -830, 48, 80],
      [700, 1220, -770, 48, 80],
      [300, 1300, -620, 40, 80],
      [0, 1360, -500, 24, 90],
    ]),
    // Once the sun is out, its heat lifts all that is over the water where the ball was, and the bowl round it.
    wind('sun', [[0, 30, 0, 16, 1500], [0, 700, 0, 20, 1600], [0, 1400, 0, 16, 1600], [0, 1900, 0, 8, 1400]]),
  ];

  const ears: Ear[] = [
    { id: 'beat', part: 'beat', at: v3(0, 1013, -292), job: 'beat', hold: 80, latchSeconds: 7, tone: 65 },
    { id: 'jaws', part: 'armE', at: v3(JAW + 46, 1032, -40), job: 'jaws', hold: 160, latchSeconds: 6, tone: 49 },
  ];

  const places: Place[] = [
    { id: 'pier', at: pier(350, 0, 60), half: v3(560, 120, 560) },
    { id: 'walk', at: v3(0, 1012, -260), half: v3(75, 30, 60) },
    { id: 'tally', at: polar(2140, 216, 385), half: v3(140, 30, 140) },
    { id: 'crown', at: v3(0, 1400, 0), half: v3(420, 120, 420) },
    { id: 'lip', at: polar(3015, 351, 920), half: v3(260, 80, 260) },
  ];

  const plan = {
    id: 'helios',
    parts,
    links: ['ballW', 'ballE', 'armW', 'armE', 'gap', 'beat', ...rams.map((r) => r.id)].map((b) => ({ a: 'bowl', b, metres: 0 })),
    lines,
    ears,
    places,
    seats: [],
    words: WORDS,
    start: { at: pier(-2900, 42, 1250), yaw: Math.atan2(-along.x, -along.z), mode: 'air', pace: 0 },
    winds,
    bound: { at: v3(0, 0, 0), radius: 4600 },
    airless: Infinity,
    sun: v3(0, Math.sin(22 * deg), -Math.cos(22 * deg)),
  } satisfies WorldPlan;
  return {
    ...plan,
    info,
    /** Where the Voyager's plates open over the south-west lip, on the line of the pier, carried in to there along it. */
    wings: pier(-1700, 42, 1010),
    anvils,
    along,
    right,
    pier,
    /** The north lip, where those who come up to the light stand. */
    lip: polar(3014, 351, 905),
  };
}
export type HeliosPlan = ReturnType<typeof buildHelios>;

const xyz = (p: Vec3) => [p.x, p.y, p.z] as const;
