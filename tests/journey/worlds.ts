import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { WORLDS } from '../../src/journey/worlds';
import type { WorldSave } from '../../src/sim/world/save';
import type { World } from '../../src/sim/world/step';
import type { WorldState } from '../../src/sim/world/types';
import { placed } from '../../src/worlds/archive/places';
import { archiveState, createArchive, restoreArchive } from '../../src/worlds/archive/play';
import { readLand } from '../../src/worlds/canopy/land';
import { garden, gardenState } from '../../src/worlds/canopy/play';
import { sanctuary, sanctuaryState } from '../../src/worlds/continuum/play';
import { createHelios, heliosState, restoreHelios } from '../../src/worlds/helios/play';
import { createMeridian, meridianState, restoreMeridian } from '../../src/worlds/meridian/world';
import { createMountain, mountainState, restoreMountain } from '../../src/worlds/mountain/live';
import { unpackRock } from '../../src/worlds/mountain/rock';
import { createZenith, restoreZenith, zenithState } from '../../src/worlds/zenith/live';
import { heliosFiles } from './helios-files';

const json = (file: string) => JSON.parse(readFileSync(`public/${file}`, 'utf8'));
const packed = (file: string): ArrayBuffer => {
  const b = gunzipSync(readFileSync(`public/${file}`));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};

/** One world to play, with the same files the browser gets. */
export interface Played {
  world: World<any>;
  begin(): WorldState<any>;
  restore(save: WorldSave): WorldState<any>;
}
const of = <W extends World<any>>(world: W, begin: (w: W) => WorldState<any>, restore: (w: W, save: WorldSave) => WorldState<any>): Played => ({ world, begin: () => begin(world), restore: (save) => restore(world, save) });

export const PLAYED: Record<string, () => Played> = {
  meridian: () => of(createMeridian(), meridianState, restoreMeridian),
  canopy: () => of(garden(readLand(json('canopy/land.json'), new Uint8Array(packed('canopy/land.bin.gz')) as never)), gardenState, gardenState),
  zenith: () => of(createZenith(), zenithState, restoreZenith),
  archive: () => {
    const info = json('archive/world.json');
    return of(createArchive({ info, bin: packed('archive/world.bin.gz'), kit: json('archive/kit.json'), places: placed(info.places, packed('archive/places.bin.gz')) }), archiveState, restoreArchive);
  },
  mountain: () => of(createMountain(unpackRock(json('mountain/mountain.json'), packed('mountain/rock.bin.gz'))), mountainState, restoreMountain),
  helios: () => of(createHelios(heliosFiles), heliosState, restoreHelios),
  continuum: () => of(sanctuary(WORLDS.map((w) => w.memory)), sanctuaryState, sanctuaryState),
};
