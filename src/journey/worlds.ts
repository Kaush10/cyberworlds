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
  /** Its two colours on the chart. */
  hues: readonly [string, string];
  /** The light of the cloud one comes to it through: its own first light. */
  light: CloudLight;
  /** About where in its sky the lights of the worlds already woken stand, degrees north of east: where it is looked at from, and left. The last world has its own. */
  lights?: number;
  fetch(): Promise<{ open: OpenRealm }>;
}

/** The seven worlds, in the order the journey takes them. The first and the last sing on the same D: one never comes to rest, and one does. */
export const WORLDS: readonly WorldOf[] = [
  {
    memory: 'The glass turned. The harbour sent its light beyond the sea.',
    id: 'glass-meridian', numeral: 'I', name: 'The Glass Meridian', line: 'Where they measured the sky by its reflection.', hues: ['#e9b777', '#4f8f95'],
    song: { tonic: 73.42, mode: [0, 2, 4, 6, 7, 9, 11], chords: [0, 1, 5, 4] }, air: { low: 0.4, wind: 0.3, fine: 0.05 },
    light: { sun: [2.1, 1.02, 0.4], high: [0.085, 0.082, 0.165], low: [0.5, 0.25, 0.19], shade: [0.042, 0.036, 0.075] },
    lights: 135, fetch: () => import('../worlds/meridian/realm'),
  },
  {
    lights: 118, fetch: () => import('../worlds/canopy/realm'),
    memory: 'The garden opened. Noon fell all the way to the roots.',
    id: 'verdant-canopy', numeral: 'II', name: 'The Verdant Canopy', line: 'A forest that learned to hold a star.', hues: ['#a9c46c', '#2f5a46'],
    song: { tonic: 82.41, mode: [0, 2, 3, 5, 7, 9, 10], chords: [0, 3, 6, 2] }, air: { low: 0.1, wind: 0.25, fine: 0.45 },
    light: { sun: [1.7, 1.35, 0.62], high: [0.1, 0.17, 0.2], low: [0.42, 0.45, 0.27], shade: [0.04, 0.07, 0.06] },
  },
  {
    memory: 'The town rose. Below the clouds, the ground was still there.',
    id: 'alabaster-zenith', numeral: 'III', name: 'The Alabaster Zenith', line: 'Cathedrals that forgot the ground.', hues: ['#f3e3c3', '#8fb2cf'],
    song: { tonic: 87.31, mode: [0, 2, 4, 5, 7, 9, 11], chords: [0, 3, 5, 4] }, air: { low: 0.15, wind: 0.6, fine: 0.05 },
    light: { sun: [2.3, 1.2, 0.58], high: [0.14, 0.13, 0.2], low: [0.62, 0.42, 0.34], shade: [0.08, 0.072, 0.11] },
    lights: 82, fetch: () => import('../worlds/zenith/realm'),
  },
  {
    memory: 'The tide went out with every name the wall had kept.',
    id: 'rust-tide-archive', numeral: 'IV', name: 'The Rust-Tide Archive', line: 'Every name they had, behind one wall.', hues: ['#c9763f', '#4b4a52'],
    song: { tonic: 65.41, mode: [0, 2, 3, 5, 7, 8, 10], chords: [0, 5, 3, 6] }, air: { low: 0.8, wind: 0.4, fine: 0.7 },
    light: { sun: [0.2, 0.26, 0.36], high: [0.018, 0.028, 0.045], low: [0.075, 0.085, 0.11], shade: [0.018, 0.018, 0.024] },
    lights: -90, fetch: () => import('../worlds/archive/realm'),
  },
  {
    memory: 'The mountain rose on water borrowed from seven falls.',
    id: 'crystalline-conduit', numeral: 'V', name: 'The Crystalline Conduit', line: 'Salt so still that light gets lost in it.', hues: ['#d9b8e8', '#6d7fc4'],
    song: { tonic: 77.78, mode: [0, 2, 4, 5, 7, 9, 10], chords: [0, 3, 6, 5] }, air: { low: 0.6, wind: 0.2, fine: 0.35 },
    light: { sun: [0.78, 0.56, 0.66], high: [0.12, 0.14, 0.28], low: [0.42, 0.38, 0.52], shade: [0.07, 0.075, 0.13] },
    lights: 97, fetch: () => import('../worlds/mountain/realm'),
  },
  {
    memory: 'The hammers fell silent. The iron globe split and let the sunlight through.',
    id: 'helios-forge', numeral: 'VI', name: 'The Helios Forge', line: 'The kiln where they fired suns.', hues: ['#f08a4b', '#3a2230'],
    song: { tonic: 61.74, mode: [0, 2, 3, 5, 7, 8, 11], chords: [0, 5, 3] }, air: { low: 0.5, wind: 0.25, fine: 0 },
    light: { sun: [1.1, 0.4, 0.14], high: [0.02, 0.02, 0.024], low: [0.13, 0.075, 0.055], shade: [0.012, 0.01, 0.012] },
    lights: -79, fetch: () => import('../worlds/helios/realm'),
  },
  {
    memory: 'Six lights answered. We were the seventh.',
    fetch: () => import('../worlds/continuum/realm'),
    id: 'quiet-continuum', numeral: 'VII', name: 'The Quiet Continuum', line: 'Where all of the lamps were pointing.', hues: ['#cfe3f2', '#27335c'],
    song: { tonic: 73.42, mode: [0, 2, 4, 5, 7, 9, 11], chords: [0, 5, 3, 4] }, air: { low: 0.35, wind: 0.3, fine: 0.15 },
    light: { sun: [0.9, 0.42, 0.26], high: [0.014, 0.02, 0.055], low: [0.13, 0.085, 0.13], shade: [0.012, 0.014, 0.03] },
  },
];
