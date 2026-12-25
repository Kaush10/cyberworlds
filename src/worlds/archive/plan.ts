import { add, norm, v3 } from '../../sim/world/space';
import type { Ear, Line, Part, Solid, WorldPlan } from '../../sim/world/types';
import { type Barge, barges } from './barges';
import { solidsOf, wallLine, type ArchiveFiles } from './solids';
import type { WorldInfo } from './world';

/**
 * World IV, the Rust-Tide Archive, as data: what a body meets, read from the picture's own
 * file. Nothing of how it looks. North is -z: out to the red sea. The flood in the streets is y = 0.
 */

/** Everything stands on one part, so the whole city can rise when its flood falls: it turns about a line this far away. */
export const CITY = 'city';
const AXIS = 1e7;
/** Metres the flood falls when the pumps run, and the turn that lifts the city by as much. */
export const FLOOD = 26;
export const RISEN = FLOOD / AXIS;
/** What floats: it stays with the water when the city stands clear of it. */
const FLOODED = 'flood';
/** The six ribs, along the wall. */
export const RIBS = [-490, -292, -94, 104, 302, 500];
/** The middle of the canal that runs from the machine's feet to the Cut, and how far the Cut goes. */
export const CANAL = { x: 0, from: 1090, to: 3640, half: 11 } as const;

/** The part that is the red sea's face: level, and as high as the swell under whoever is out there. */
export const RED = 'red-sea';
/** Reaches from far out to inside the machine's back and the wall, so nobody finds an edge. */
function redFace(): Solid[] {
  const slab = (from: number, to: number, z: number): Solid => ({ at: v3((from + to) / 2, -20, (z - 3400) / 2), size: v3(Math.abs(to - from), 40, z + 3400), is: 'sea' });
  const out = [slab(-880, 880, -170)];
  for (let x = 880; x < 3900; x += 604) for (const side of [-1, 1]) out.push(slab(side * x, side * (x + 604), wallLine(x + 604) - 110));
  return out;
}

/** The breaker, on the crest between the third rib and the fourth: where its foot stands, how long its blade is, how high it hinges. */
export const BREAKER = { at: v3(30, 618, 30), tall: 40, hinge: 9 } as const;
/** The first pump's wheel at the wall's foot, and how far about it the living go dark when it drinks. */
export const PUMP = { at: v3(1104, 15, 445), radius: 21, draws: 520 } as const;
/** The wheels of the four pumps as they stop a body: each a slab as wide as the wheel, square to its axle, however far it has turned. */
const WHEELS: Solid[] = Array.from({ length: 4 }, (_, k) => ({ at: add(PUMP.at, v3(114 * k, 0, 0)), size: v3(38, 38, 5), rot: v3(0, Math.atan2(-0.5524, -0.8336), 0), is: 'wheel' }));

export interface ArchivePlan extends WorldPlan {
  info: WorldInfo;
  fleet: Barge[];
}

const WORDS: Line[] = [
  { id: 'wall', text: 'A wall seven kilometres long, and a machine lying in the hole in it.' },
  { id: 'cells', text: 'Every light on the wall is one life, kept.' },
  { id: 'pump', text: 'The pump turns. The living go dim. The dead stay lit.' },
  { id: 'lamp', text: 'It looked at me. Then back at the wall.' },
  { id: 'after', text: 'Nine hundred years it watched the wall. Now it watches the sea.' },
  { id: 'names', text: 'The names the wall kept have gone out over the water.' },
  { id: 'cross', text: 'The lamp watches the sea now. Its light goes all the way out.' },
  { id: 'chose', text: 'Recorded: they chose to remember. It cost them the present.' },
];

export function buildArchive(files: ArchiveFiles): ArchivePlan {
  const { info } = files;
  const solids = solidsOf(files);
  const fleet = barges(info.boats);
  const parts: Part[] = [
    { id: CITY, pivot: { at: v3(0, 0, -AXIS), axis: v3(-1, 0, 0) }, angle: 0, solids: solids.city.concat(WHEELS) },
    { id: FLOODED, solids: [] },
    { id: 'feet', parent: CITY, solids: solids.feet },
    { id: 'arm', parent: CITY, solids: solids.arm },
    { id: 'arm-after', parent: CITY, solids: solids.armAfter },
    {
      id: 'breaker',
      parent: CITY,
      solids: [
        { at: add(BREAKER.at, v3(0, 2, 0)), size: v3(26, 7, 16), is: 'breaker' },
        ...[-1, 1].map((k) => ({ at: add(BREAKER.at, v3(k * 5.6, 25, 0)), size: v3(5.5, 44, 7.5), is: 'breaker' })),
      ],
    },
    { id: 'blade', parent: CITY, pivot: { at: add(BREAKER.at, v3(0, BREAKER.hinge, 0)), axis: v3(1, 0, 0) }, angle: 0, solids: [{ at: add(BREAKER.at, v3(0, BREAKER.hinge + BREAKER.tall / 2, 0)), size: v3(5, BREAKER.tall, 2.2), is: 'blade' }] },
    { id: RED, parent: CITY, solids: redFace() },
    ...fleet.map((b, i) => ({ id: `barge-${i}`, parent: CITY, solids: [{ at: v3(0, 2.4, 0), size: v3(b.length, 5, (8.2 * b.length) / 26), is: 'barge' }] })),
  ];
  const ears: Ear[] = [
    { id: 'pump', part: CITY, at: add(PUMP.at, v3(-9, -6, -14)), job: 'pump', latchSeconds: 6, tone: 196 },
    { id: 'lamp', part: 'arm', at: v3(1140, 868, 632), job: 'lamp', latchSeconds: 2, reach: 1500, tone: 98 },
    { id: 'breaker', part: 'breaker', at: add(BREAKER.at, v3(0, 7.2, -10)), job: 'breaker', latchSeconds: 8, tone: 131 },
  ];
  return {
    id: 'archive',
    info,
    fleet,
    parts,
    ears,
    places: [],
    words: WORDS,
    // What the pumps give off, all the way up the inside of the wall.
    thermals: [{ at: v3(1000, 0, 560), radius: 62, high: 880, rises: 19, ear: 'pump' }],
    start: { at: v3(-215, 672, -880), yaw: Math.PI, mode: 'air', pace: 60 },
    bound: { at: v3(0, 0, 1250), radius: 3300 },
    sun: norm(v3(-0.6, 0.62, -0.5)),
  };
}
