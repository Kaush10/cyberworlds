/** Where every part of the near kit stands and what it is, for the picture and the rules alike. */

export interface KitInfo {
  matter: string[];
  parts: {
    name: string;
    verts: number;
    tris: number;
    min: [number, number, number];
    step: [number, number, number];
    uvMin: [number, number];
    uvStep: [number, number];
    /** What a body meets: middle and size of each box, in the part's own metres. */
    solids?: number[][];
  }[];
}

/** One part where it stands. */
export interface Placed {
  part: string;
  at: [number, number, number];
  turn: [number, number, number, number];
  size: [number, number, number];
  /** Its place in the light atlas, and texels to a face; none for what moves. */
  tile: [number, number];
  texels: number;
  hour: 'both' | 'before' | 'after';
}

/** Bytes of one part's place, as export.py packs it. */
const PLACE = 32;

export function placed(names: readonly string[], bin: ArrayBuffer): Placed[] {
  const v = new DataView(bin);
  return Array.from({ length: bin.byteLength / PLACE }, (_, i) => {
    const o = i * PLACE;
    const three = <T>(f: (k: number) => T): [T, T, T] => [f(0), f(1), f(2)];
    const n = v.getUint8(o + 27);
    return {
      part: names[v.getUint8(o + 26)]!,
      at: three((k) => v.getFloat32(o + k * 4, true)),
      turn: [...three((k) => v.getInt16(o + 12 + k * 2, true) / 32767), v.getInt16(o + 18, true) / 32767],
      size: three((k) => v.getUint16(o + 20 + k * 2, true) / 8192),
      tile: [v.getUint16(o + 28, true), v.getUint16(o + 30, true)],
      texels: n > 249 ? 0 : n,
      hour: n === 251 ? 'before' : n === 252 ? 'after' : 'both',
    };
  });
}
