import { glassMeridian } from './glass-meridian';
import type { RealmEntry, RealmId } from './types';

/** The seven realms in the order the Meridian joins them. */
export const REALMS: readonly RealmEntry[] = [
  { id: 'glass-meridian', numeral: 'I', name: 'The Glass Meridian', line: 'Where they measured the sky by its reflection.', hues: ['#e9b777', '#4f8f95'], world: glassMeridian },
  { id: 'verdant-dyson-canopy', numeral: 'II', name: 'Verdant Dyson Canopy', line: 'A forest that learned to hold a star.', hues: ['#a9c46c', '#2f5a46'], world: null },
  { id: 'alabaster-zenith', numeral: 'III', name: 'Alabaster Zenith', line: 'Cathedrals that forgot the ground.', hues: ['#f3e3c3', '#8fb2cf'], world: null },
  { id: 'rust-tide-archive', numeral: 'IV', name: 'The Rust-Tide Archive', line: 'Every name they had, behind one wall.', hues: ['#c9763f', '#4b4a52'], world: null },
  { id: 'crystalline-conduit', numeral: 'V', name: 'Crystalline Conduit', line: 'Salt so still that light gets lost in it.', hues: ['#d9b8e8', '#6d7fc4'], world: null },
  { id: 'helios-forge', numeral: 'VI', name: 'Helios Forge', line: 'The kiln where they fired suns.', hues: ['#f08a4b', '#3a2230'], world: null },
  { id: 'quiet-continuum', numeral: 'VII', name: 'The Quiet Continuum', line: 'Where all of the lamps were pointing.', hues: ['#cfe3f2', '#27335c'], world: null },
];

export const realmEntry = (id: RealmId): RealmEntry => REALMS.find((r) => r.id === id)!;
