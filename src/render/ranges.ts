import { BufferAttribute, BufferGeometry } from 'three';

/** One range of hills round the middle of a world. */
export interface Range {
  /** How far off its foot runs, and how high its highest peak may stand, metres. */
  far: number;
  high: number;
  seed: number;
  /** How much of its height stays standing in its passes; under 0 the plain or the water runs through them. */
  pass: number;
}

/** Hills that stand round a world on every side, one range showing through the passes of another, their spurs run down to the level. */
export function ranges(all: readonly Range[]): BufferGeometry {
  const at: number[] = [], index: number[] = [];
  const wave = (a: number, k: number, s: number) => Math.sin(k * a + s);
  /** Sharp along the top: one less the size of a slow wave. */
  const crest = (a: number, k: number, s: number) => 1 - Math.abs(wave(a, k, s));
  const around = 640;
  const rows = [[0, -40], [0.05, 0.03], [0.16, 0.16], [0.30, 0.36], [0.46, 0.60], [0.62, 0.83], [0.78, 1], [1, 0.72]] as const;
  for (const { far, high, seed: s, pass } of all) {
    const first = at.length / 3, wide = far / 4700;
    for (let i = 0; i < around; i++) {
      const a = (2 * Math.PI * i) / around;
      const mass = Math.max(pass, 0.44 + 0.34 * wave(a, 5, s) + 0.26 * wave(a, 9, 2.2 * s));
      const peak = high * mass * (0.52 + 0.34 * crest(a, 11, s) + 0.2 * crest(a, 27, 2 * s) + 0.09 * crest(a, 71, s));
      const spur = 0.6 * crest(a, 23, 1.7 * s) + 0.4 * crest(a, 57, s);
      const foot = far + 330 * wave(a, 7, s) + 170 * wave(a, 17, 2 * s) - 330 * spur * mass;
      rows.forEach(([out, up], k) => {
        // Halfway up, the ground stands forward on the spurs and falls back in the gullies between them.
        const r = foot + (out * (900 + 700 * mass) + (k > 1 && k < 6 ? 210 * (0.5 - crest(a, 41, s + k * 0.35)) * mass : 0)) * Math.max(1, wide * 0.6);
        const y = k ? up * peak + (k < 6 ? 0.1 * peak * (spur - 0.5) : 0) : up;
        at.push(r * Math.cos(a), y, r * Math.sin(a));
        if (!k) return;
        const j = first + i * rows.length + k, next = first + ((i + 1) % around) * rows.length + k;
        index.push(j - 1, next - 1, j, j, next - 1, next);
      });
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  g.setIndex(index);
  g.computeVertexNormals();
  g.setAttribute('uv', new BufferAttribute(new Float32Array((at.length / 3) * 2), 2));
  return g;
}
