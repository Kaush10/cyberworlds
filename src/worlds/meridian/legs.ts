// The shapes of a leg: a shaft of horn, thin above the foot and thick at the root; the foot is its own end, split into
// two blunt prongs, one worn shorter; and the root, where the shaft slides in under three lapped folds of the shell's own skin. The shaft's girth and
// bow are worked out in the vertex shader from the true distance to the foot (people-matter.ts, HORN), so a leg that
// draws in slides into its root and is never squeezed.

import { BufferAttribute, BufferGeometry, Matrix4, Vector3 } from 'three'

/** Rows of points, each row a ring closed on itself, to a surface. */
function loft(rows: Vector3[][]): { at: number[]; index: number[] } {
  const k = rows[0]!.length, at = rows.flatMap((r) => r.flatMap((p) => p.toArray())), index: number[] = []
  for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j < k; j++) {
    const a = i * k + j, b = i * k + ((j + 1) % k)
    index.push(a, a + k, b, b, a + k, b + k)
  }
  return { at, index }
}
function solid(parts: { at: number[]; index: number[] }[]): BufferGeometry {
  const at: number[] = [], index: number[] = []
  for (const p of parts) {
    index.push(...p.index.map((i) => i + at.length / 3))
    at.push(...p.at)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3))
  g.setAttribute('uv', new BufferAttribute(new Float32Array((at.length / 3) * 2), 2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
const ring = (k: number, at: (a: number) => Vector3) => Array.from({ length: k }, (_, j) => at((j / k) * Math.PI * 2))

/** Unit round, one long, y from the foot up: the shader gives it its girth and its bow. */
export const shaft = () => solid([loft(Array.from({ length: 19 }, (_, i) => ring(14, (a) => new Vector3(Math.cos(a), i / 18, Math.sin(a)))))])

/** Where the shaft gives way to its two prongs, metres above the ground. */
export const CLEFT = 0.3

/** The end of the shaft, split: two prongs a hand apart where they stand, one behind the other and worn shorter and blunter. */
export function foot(): BufferGeometry {
  // up from the ground: how high, how far apart the prongs stand there, how thick
  const prong = [[0, 1, 0.012], [0, 1, 0.044], [0.018, 0.99, 0.057], [0.055, 0.93, 0.055], [0.12, 0.72, 0.046], [0.2, 0.42, 0.041], [0.28, 0.2, 0.038], [0.37, 0.06, 0.03], [0.4, 0.04, 0.004]]
  return solid([1, -1].map((side) => loft(prong.map(([y, apart, r], i) => ring(12, (a) => {
    const out = apart! * (side > 0 ? 0.082 : 0.07), fwd = apart! * (side > 0 ? 0.075 : -0.03), w = r! * (side > 0 ? 1 : 0.86)
    // flat on the inner side, and rubbed out of round
    const c = Math.cos(a) * (Math.cos(a) * side < 0 ? 0.72 : 1), rub = 1 + 0.1 * Math.sin(3 * a + side + i * 0.5)
    return new Vector3(fwd - Math.sin(a) * w * rub * 1.15, y!, side * out + c * w * rub)
  })))))
}

/** Round the shaft where it goes in, y up along it, 0 where the shell is met: the shell's skin drawn out down the leg in
 * lapped folds, tight on the horn at its lip, wide where it leaves the body, and its upper rim buried there. */
export function root(): BufferGeometry {
  const rows = [
    [0.06, -0.33], [0.103, -0.352], [0.117, -0.33], [0.114, -0.27], [0.126, -0.278], [0.14, -0.25], [0.138, -0.185], [0.153, -0.194],
    [0.166, -0.16], [0.167, -0.1], [0.18, -0.106], [0.195, -0.07], [0.21, -0.01], [0.228, 0.06], [0.225, 0.12], [0.16, 0.18], [0.07, 0.2], [0.004, 0.205],
  ]
  return solid([loft(rows.map(([r, y], i) => ring(20, (a) => {
    const w = r! * (1 + 0.06 * Math.sin(2 * a + i * 0.7) + 0.035 * Math.sin(5 * a + i * 1.3))
    return new Vector3(Math.cos(a) * w, y! + 0.02 * Math.sin(3 * a + i * 0.5) + 1.3 * Math.max(0, w - 0.13) ** 1.5, Math.sin(a) * w) // the shell curves away from it
  })))])
}

const x = new Vector3(), y = new Vector3(), z = new Vector3()
/** A leg's frame, from `from` to `to`, its bow turned toward `out`: x the way it bows, y along it. Scaled by `size` across and
 * by `long` along; `slant` tips what lies across it, so much up for each metre out. */
export function limb(m: Matrix4, from: Vector3, to: Vector3, out: Vector3, size: number, long: number, at = from, slant = 0): Matrix4 {
  y.copy(to).sub(from).normalize()
  x.copy(out).addScaledVector(y, -out.dot(y)).normalize()
  z.crossVectors(x, y)
  return m.makeBasis(x.addScaledVector(y, slant).multiplyScalar(size), y.multiplyScalar(long), z.multiplyScalar(size)).setPosition(at)
}
