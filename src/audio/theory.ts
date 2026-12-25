/** The key a world sings in and the few chords it breathes between, as degrees of its mode. */
export interface Song {
  /** Hz of the tonic in its lowest useful octave. */
  tonic: number;
  /** Semitone offsets of its seven-note mode within one octave. */
  mode: readonly number[];
  /** Roots, each with a pure fifth over it in this mode. */
  chords: readonly number[];
}

/** Seeded PRNG (mulberry32). */
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function degreeHz({ tonic, mode }: Song, degree: number): number {
  const octave = Math.floor(degree / mode.length);
  return tonic * 2 ** (mode[degree - octave * mode.length]! / 12 + octave);
}

/** One chord spread wide, Hz, lowest first: root, octave, fifth, third and fifth again. Its root stays within a fourth of the tonic. */
export function voicing(song: Song, root: number): number[] {
  const low = root > 3 ? root - 7 : root;
  return [0, 7, 11, 16, 18].map((over) => degreeHz(song, low + over));
}
