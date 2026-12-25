import type { Trail } from '../sim/world/resonance';
import { v3 } from '../sim/world/space';
import type { CloudLight } from './crossing/light';
import type { OpenRealm } from './realm';
import type { Sings } from './sound';

/** One of the seven, as the journey and its atlas know it before it is opened. */
export interface WorldOf extends Sings {
  id: string;
  numeral: string;
  name: string;
  line: string;
  memory: string;
  trail: Trail;
  /** Its two colours on the chart. */
  hues: readonly [string, string];
  /** The light of the cloud one comes to it through: its own first light. */
  light: CloudLight;
  fetch(): Promise<{ open: OpenRealm }>;
}

/**
 * The seven worlds, in the order the journey takes them. They sing one theme: the first on D with its fourth raised, so that
 * it never comes to rest, and the last on the same D with the fourth let down.
 */
export const WORLDS: readonly WorldOf[] = [
  {
    trail: {
      name: 'The tide clock', hint: 'Skim the outer shore to the right of the harbour.',
      inscription: 'We set the bells by the sun in the water. On still evenings the harbour rang twice.',
      stone: v3(2224, 8, 697), radius: 13,
      rings: [v3(2372, 6, 1210), v3(2320, 6, 1080), v3(2297, 7, 947), v3(2248, 6, 815)],
    },
    memory: 'The glass turned. The harbour sent its light beyond the sea.',
    id: 'glass-meridian', numeral: 'I', name: 'The Glass Meridian', line: 'Where they measured the sky by its reflection.', hues: ['#e9b777', '#4f8f95'],
    song: { tonic: 73.42, mode: [0, 2, 4, 6, 7, 9, 11], tempo: 63 }, air: { low: 0.4, wind: 0.3, fine: 0.05 },
    light: { sun: [2.1, 1.02, 0.4], high: [0.085, 0.082, 0.165], low: [0.5, 0.25, 0.19], shade: [0.042, 0.036, 0.075] },
    fetch: () => import('../worlds/meridian/realm'),
  },
  {
    fetch: () => import('../worlds/canopy/realm'),
    trail: {
      name: 'A seed for winter', hint: 'Follow the eastern bank of the mere.',
      inscription: 'Each winter we buried a little noon in the mud. In spring even the blind roots knew which way to grow.',
      stone: v3(263, 8, 282), radius: 10,
      rings: [v3(39, 5, 523), v3(99, 5, 471), v3(171, 5, 435), v3(222, 5, 372)],
    },
    memory: 'The garden opened. Noon fell all the way to the roots.',
    id: 'verdant-canopy', numeral: 'II', name: 'The Verdant Canopy', line: 'A forest that learned to hold a star.', hues: ['#a9c46c', '#2f5a46'],
    song: { tonic: 82.41, mode: [0, 2, 3, 5, 7, 9, 10], tempo: 58 }, air: { low: 0.1, wind: 0.25, fine: 0.45 },
    light: { sun: [1.7, 1.35, 0.62], high: [0.1, 0.17, 0.2], low: [0.42, 0.45, 0.27], shade: [0.04, 0.07, 0.06] },
  },
  {
    trail: {
      name: 'The bell without a rope', hint: 'Fly the right edge of the rising wind on arrival.',
      inscription: 'Our lowest bell hung below the cloud. When a town fell, the children heard it first.',
      stone: v3(652, 4080, 6340), radius: 56,
      rings: [v3(854, 3420, 8220), v3(836, 3495, 7780), v3(781, 3630, 7300), v3(707, 3870, 6760)],
    },
    memory: 'The town rose. Below the clouds, the ground was still there.',
    id: 'alabaster-zenith', numeral: 'III', name: 'The Alabaster Zenith', line: 'Cathedrals that forgot the ground.', hues: ['#f3e3c3', '#8fb2cf'],
    song: { tonic: 87.31, mode: [0, 2, 4, 5, 7, 9, 11], tempo: 60 }, air: { low: 0.15, wind: 0.6, fine: 0.05 },
    light: { sun: [2.3, 1.2, 0.58], high: [0.14, 0.13, 0.2], low: [0.62, 0.42, 0.34], shade: [0.08, 0.072, 0.11] },
    fetch: () => import('../worlds/zenith/realm'),
  },
  {
    trail: {
      name: 'The ferryman’s seal', hint: 'Turn east along the sheltered side of the wall.',
      inscription: 'No passenger paid twice. I pressed my seal into the wet rust beside each name.',
      stone: v3(654, 10, 1060), radius: 17,
      rings: [v3(143, 7, 1060), v3(248, 8, 1065), v3(362, 7, 1056), v3(510, 7, 1062)],
    },
    memory: 'The tide went out with every name the wall had kept.',
    id: 'rust-tide-archive', numeral: 'IV', name: 'The Rust-Tide Archive', line: 'Every name they had, behind one wall.', hues: ['#c9763f', '#4b4a52'],
    song: { tonic: 65.41, mode: [0, 2, 3, 5, 7, 8, 10], tempo: 54 }, air: { low: 0.8, wind: 0.4, fine: 0.7 },
    light: { sun: [0.2, 0.26, 0.36], high: [0.018, 0.028, 0.045], low: [0.075, 0.085, 0.11], shade: [0.018, 0.018, 0.024] },
    fetch: () => import('../worlds/archive/realm'),
  },
  {
    trail: {
      name: 'The salt measure', hint: 'Bear right from the first climb, out over the salt.',
      inscription: 'Every summer the falls cut a hand deeper into the cliff. We carved our children’s heights beside them.',
      stone: v3(-1445, 10, 1950), radius: 15,
      rings: [v3(-2030, 6, 1630), v3(-1882, 7, 1735), v3(-1720, 7, 1800), v3(-1560, 6, 1900)],
    },
    memory: 'The mountain rose on water borrowed from seven falls.',
    id: 'crystalline-conduit', numeral: 'V', name: 'The Crystalline Conduit', line: 'Salt so still that light gets lost in it.', hues: ['#d9b8e8', '#6d7fc4'],
    song: { tonic: 77.78, mode: [0, 2, 4, 5, 7, 9, 10], tempo: 64 }, air: { low: 0.6, wind: 0.2, fine: 0.35 },
    light: { sun: [0.78, 0.56, 0.66], high: [0.12, 0.14, 0.28], low: [0.42, 0.38, 0.52], shade: [0.07, 0.075, 0.13] },
    fetch: () => import('../worlds/mountain/realm'),
  },
  {
    trail: {
      name: 'The last shift', hint: 'Skim the water on the lit side of the hammer pier.',
      inscription: 'We knew each smith by the pause before the blow. When the sun was finished we heard them all breathe.',
      stone: v3(-369, 10, 669), radius: 14,
      rings: [v3(-855, 7, 1055), v3(-750, 6, 937), v3(-626, 8, 871), v3(-522, 7, 748)],
    },
    memory: 'The hammers fell silent. The iron globe split and let the sunlight through.',
    id: 'helios-forge', numeral: 'VI', name: 'The Helios Forge', line: 'The kiln where they fired suns.', hues: ['#f08a4b', '#3a2230'],
    song: { tonic: 61.74, mode: [0, 2, 3, 5, 7, 8, 11], tempo: 72 }, air: { low: 0.5, wind: 0.25, fine: 0 },
    light: { sun: [1.1, 0.4, 0.14], high: [0.02, 0.02, 0.024], low: [0.13, 0.075, 0.055], shade: [0.012, 0.01, 0.012] },
    fetch: () => import('../worlds/helios/realm'),
  },
  {
    trail: {
      name: 'An empty bowl', hint: 'Slip between the two spits to the right of the first lamp.',
      inscription: 'We left a bowl by the last fire. In the morning it held the whole sky.',
      stone: v3(1034, -9, -7035), radius: 10,
      rings: [v3(973, -11, -6570), v3(971, -11, -6670), v3(1014, -11, -6773), v3(1036, -11, -6905)],
    },
    memory: 'Six lights answered. We were the seventh.',
    fetch: () => import('../worlds/continuum/realm'),
    id: 'quiet-continuum', numeral: 'VII', name: 'The Quiet Continuum', line: 'Where all of the lamps were pointing.', hues: ['#cfe3f2', '#27335c'],
    song: { tonic: 73.42, mode: [0, 2, 4, 5, 7, 9, 11], tempo: 56 }, air: { low: 0.35, wind: 0.3, fine: 0.15 },
    light: { sun: [0.9, 0.42, 0.26], high: [0.014, 0.02, 0.055], low: [0.13, 0.085, 0.13], shade: [0.012, 0.014, 0.03] },
  },
];
