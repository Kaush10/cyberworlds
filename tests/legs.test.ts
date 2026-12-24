import type { BufferGeometry } from 'three'
import { describe, expect, it } from 'vitest'
import { foot, root, shaft } from '../src/worlds/meridian/legs'

/** Six times the volume its faces enclose: above 0 only when they look outward. */
function volume(g: BufferGeometry): number {
  const p = g.getAttribute('position'), index = g.getIndex()!
  let v = 0
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => index.getX(i + k)).map((j) => [p.getX(j), p.getY(j), p.getZ(j)]) as [number[], number[], number[]]
    v += a[0]! * (b[1]! * c[2]! - b[2]! * c[1]!) + a[1]! * (b[2]! * c[0]! - b[0]! * c[2]!) + a[2]! * (b[0]! * c[1]! - b[1]! * c[0]!)
  }
  return v
}

describe('the shapes of a leg', () => {
  it('all face outward', () => {
    for (const make of [foot, root, shaft]) expect(volume(make())).toBeGreaterThan(0)
  })

  it('a foot stands flat on the ground, on two prongs with a cleft between them', () => {
    const p = foot().getAttribute('position')
    const low = Array.from({ length: p.count }, (_, i) => [p.getY(i), p.getZ(i)] as const).filter(([y]) => y < 0.02)
    expect(Math.min(...low.map(([y]) => y))).toBe(0)
    expect(low.some(([, z]) => z > 0.05) && low.some(([, z]) => z < -0.05)).toBe(true)
    expect(low.every(([, z]) => Math.abs(z) > 0.01)).toBe(true)
  })
})
