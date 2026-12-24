import { BufferAttribute, BufferGeometry } from 'three';

/** A shape with four triangles for each one it had, bent where it was cornered. Every corner knows the two it came from. */
export interface Rounded {
  geometry: BufferGeometry;
  from: Uint32Array;
}

/**
 * One step of Loop's subdivision. The file holds bone in few lines; up close its bends show corners, and this rounds them
 * without a byte more to fetch. Positions are the stored shares of a box, four numbers a corner.
 */
export function rounded(shape: BufferGeometry): Rounded {
  const at = shape.getAttribute('position').array, index = shape.getIndex()!.array;
  const n = at.length / 4, tris = index.length / 3;
  const edges = new Map<number, number>();
  // For each edge its two ends and the corners over against it; -1 where there is only one triangle, -2 past two.
  const ends = new Uint32Array(index.length * 2), over = new Int32Array(index.length * 2).fill(-1), of = new Uint32Array(index.length);
  let count = 0;
  for (let i = 0; i < index.length; i++) {
    const t = i - (i % 3), a = index[i]!, b = index[t + ((i + 1) % 3)]!, c = index[t + ((i + 2) % 3)]!;
    const key = Math.min(a, b) * n + Math.max(a, b);
    let e = edges.get(key);
    if (e === undefined) {
      edges.set(key, (e = count++));
      ends.set([a, b], e * 2);
    }
    if (over[e * 2] === -1) over[e * 2] = c;
    else over[e * 2 + 1] = over[e * 2 + 1] === -1 ? c : -2;
    of[i] = e;
  }
  const sum = new Float64Array(n * 3), near = new Uint16Array(n), open = new Uint8Array(n);
  for (let e = 0; e < count; e++) {
    const a = ends[e * 2]!, b = ends[e * 2 + 1]!;
    if (over[e * 2 + 1]! < 0) open[a] = open[b] = 1;
    near[a]!++;
    near[b]!++;
    for (let k = 0; k < 3; k++) {
      sum[a * 3 + k]! += at[b * 4 + k]!;
      sum[b * 3 + k]! += at[a * 4 + k]!;
    }
  }
  const total = n + count, out = new Uint16Array(total * 4), from = new Uint32Array(total * 2);
  for (let i = 0; i < n; i++) {
    from[i * 2] = from[i * 2 + 1] = i;
    const w = open[i] || near[i]! < 3 ? 0 : near[i] === 3 ? 3 / 16 : 3 / (8 * near[i]!);
    for (let k = 0; k < 3; k++) out[i * 4 + k] = Math.round((1 - near[i]! * w) * at[i * 4 + k]! + w * sum[i * 3 + k]!);
  }
  for (let e = 0; e < count; e++) {
    const a = ends[e * 2]!, b = ends[e * 2 + 1]!, c = over[e * 2]!, d = over[e * 2 + 1]!, v = n + e;
    from.set([a, b], v * 2);
    for (let k = 0; k < 3; k++) out[v * 4 + k] = Math.round(d < 0 ? (at[a * 4 + k]! + at[b * 4 + k]!) / 2 : 0.375 * (at[a * 4 + k]! + at[b * 4 + k]!) + 0.125 * (at[c * 4 + k]! + at[d * 4 + k]!));
  }
  const into = new Uint32Array(index.length * 4);
  for (let t = 0; t < tris; t++) {
    const [a, b, c] = [index[t * 3]!, index[t * 3 + 1]!, index[t * 3 + 2]!], [ab, bc, ca] = [n + of[t * 3]!, n + of[t * 3 + 1]!, n + of[t * 3 + 2]!];
    into.set([a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca], t * 12);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(out, 4, true));
  g.setIndex(new BufferAttribute(into, 1));
  return { geometry: g, from };
}

/** What each corner carried, four bytes, halfway between the two it came from. */
export function between(all: ArrayLike<number>, from: Uint32Array): Uint8Array {
  const out = new Uint8Array(from.length * 2);
  for (let i = 0; i < from.length / 2; i++) for (let k = 0; k < 4; k++) out[i * 4 + k] = (all[from[i * 2]! * 4 + k]! + all[from[i * 2 + 1]! * 4 + k]! + 1) >> 1;
  return out;
}
