import { expect, it } from 'vitest'
import { Vector3 } from 'three'
import { tube } from '../src/worlds/meridian/people'

it('a shell is drawn from its outside', () => {
  const g = tube(12, (i) => -Math.cos((i / 12) * Math.PI), 10, () => 0), p = g.getAttribute('position'), n = g.getAttribute('normal'), index = g.index!
  const at = (i: number) => new Vector3().fromBufferAttribute(p, i)
  let faces = 0
  for (let t = 0; t < index.count; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => at(index.getX(t + k))) as [Vector3, Vector3, Vector3]
    const out = b.clone().sub(a).cross(c.clone().sub(a))
    if (out.length() < 1e-6) continue // the two ends close to a point
    faces++
    const middle = a.clone().add(b).add(c).divideScalar(3).setX(0)
    if (middle.length() > 0.1) expect(out.dot(middle)).toBeGreaterThan(0)
  }
  expect(faces).toBeGreaterThan(200)
  for (let i = 0; i < p.count; i++) if (at(i).setX(0).length() > 0.1) expect(new Vector3().fromBufferAttribute(n, i).dot(at(i).setX(0))).toBeGreaterThan(0)
})
