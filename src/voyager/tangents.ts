/**
 * Two tangents at every vertex, for a surface that is a weighted sum of shapes.
 *
 * The normal of such a mix is not the mix of the shapes' normals: between two forms that turn a plate far over, that
 * can point the wrong way entirely. The tangents do mix exactly as the places do, and their cross product is the normal
 * of whatever the mix comes to.
 *
 * `shapes[0]` holds the places of the first shape and the rest are displacements from it, all xyz. Each tangent is the
 * slope of a shape over the first one's tangent plane, fitted to the vertex's neighbours. Vertices at one place, split
 * by a seam in the uvs, share their neighbours and so their tangents.
 */
export function surfaceTangents(normal: Float32Array, faces: ArrayLike<number>, shapes: Float32Array[], across: Float32Array[], along: Float32Array[]): void {
  const places = shapes[0]!;
  const count = places.length / 3;
  const first = new Map<string, number>();
  const same = new Uint32Array(count);
  for (let i = 0; i < count; i++) {
    const key = `${places[i * 3]} ${places[i * 3 + 1]} ${places[i * 3 + 2]}`;
    if (!first.has(key)) first.set(key, i);
    same[i] = first.get(key)!;
  }
  const ring: Set<number>[] = Array.from({ length: count }, () => new Set());
  for (let f = 0; f < faces.length; f += 3) {
    for (let k = 0; k < 3; k++) {
      const a = same[faces[f + k]!]!;
      const b = same[faces[f + ((k + 1) % 3)]!]!;
      if (a === b) continue;
      ring[a]!.add(b);
      ring[b]!.add(a);
    }
  }
  for (let i = 0; i < count; i++) {
    const o = i * 3;
    const from = same[i]! * 3;
    if (from !== o) {
      for (const out of [...across, ...along]) out.copyWithin(o, from, from + 3);
      continue;
    }
    const [nx, ny, nz] = [normal[o]!, normal[o + 1]!, normal[o + 2]!];
    // any a square to the normal, and b = n x a
    let a = Math.abs(ny) < 0.9 ? [nz, 0, -nx] : [0, -nz, ny];
    const size = Math.hypot(...a);
    a = a.map((x) => x / size);
    const b = [ny * a[2]! - nz * a[1]!, nz * a[0]! - nx * a[2]!, nx * a[1]! - ny * a[0]!];
    let [xx, xy, yy] = [0, 0, 0];
    const near = [...ring[i]!].map((j) => {
      const e = [0, 1, 2].map((k) => places[j * 3 + k]! - places[o + k]!);
      const x = e[0]! * a[0]! + e[1]! * a[1]! + e[2]! * a[2]!;
      const y = e[0]! * b[0]! + e[1]! * b[1]! + e[2]! * b[2]!;
      const w = 1 / (e[0]! ** 2 + e[1]! ** 2 + e[2]! ** 2);
      xx += w * x * x;
      xy += w * x * y;
      yy += w * y * y;
      return { j: j * 3, x, y, w };
    });
    const det = xx * yy - xy * xy;
    if (det < 1e-6) {
      across[0]!.set(a, o);
      along[0]!.set(b, o);
      continue;
    }
    for (const { j, x, y, w } of near) {
      const p = (w * (yy * x - xy * y)) / det;
      const q = (w * (xx * y - xy * x)) / det;
      shapes.forEach((shape, s) => {
        for (let k = 0; k < 3; k++) {
          const d = shape[j + k]! - shape[o + k]!;
          across[s]![o + k]! += p * d;
          along[s]![o + k]! += q * d;
        }
      });
    }
  }
}
