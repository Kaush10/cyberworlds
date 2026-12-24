import { readFileSync } from 'node:fs';
import type { HeliosFiles } from '../../src/worlds/helios/solids';

/** The world as the browser gets it: the same files. */
const text = (name: string) => JSON.parse(readFileSync(`public/helios/${name}`, 'utf8'));
const bin = readFileSync('public/helios/world.bin');
export const heliosFiles: HeliosFiles = {
  info: text('world.json'),
  bin: bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength) as ArrayBuffer,
  kit: text('solids.json'),
};
