import { add, scale, v3, type Vec3 } from '../../sim/world/space';
import type { Ear, Line, Part, Place, Solid, WorldPlan } from '../../sim/world/types';
import { boxesOf, half, type HeliosFiles, JAW, lathe, leg, piece, piecesOf } from './solids';

/**
 * World VI, Helios Forge, as data: what a body meets, read from the picture's own files, and
 * the two organs: the beat, kept on foot over the light, and the jaws. Nothing of how it looks.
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

export const WORDS: Line[] = [
  { id: 'instructions', text: 'Something keeps the sun dark. Find it.' },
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

  const ears: Ear[] = [
    { id: 'beat', part: 'beat', at: v3(0, 1013, -292), job: 'beat', reach: 650, latchSeconds: 3, tone: 65 },
    // Heard from the north rim, straight out of the seam: the whole ball is before whoever opens it.
    { id: 'jaws', part: 'bowl', at: polar(3014, 0, 929), job: 'jaws', reach: 420, latchSeconds: 4, tone: 49 },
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
    ears,
    places,
    words: WORDS,
    // The kilns draw, silent or not.
    thermals: [
      { at: v3(250, 300, -1300), radius: 200, high: 1400, rises: 22 },
      { at: v3(-900, 300, -900), radius: 240, high: 1400, rises: 24 },
      { at: v3(800, 300, -600), radius: 220, high: 1400, rises: 24 },
    ],
    start: { at: v3(620, 1270, -2900), yaw: Math.PI + 0.23, mode: 'air', pace: 60 },
    bound: { at: v3(0, 0, 0), radius: 4600 },
    sun: v3(0, Math.sin(22 * deg), -Math.cos(22 * deg)),
  } satisfies WorldPlan;
  return {
    ...plan,
    info,
    anvils,
    along,
    right,
    pier,
    /** The north lip, where those who come up to the light stand. */
    lip: polar(3014, 351, 905),
  };
}
export type HeliosPlan = ReturnType<typeof buildHelios>;
