import { expect, it } from 'vitest'
import { lampGlassShape, lampShellShape } from '../src/render/lamp'

it('the shell of a lamp holds its glass, and stands open below it', () => {
  const at = (g: ReturnType<typeof lampShellShape>) => { const p = g.getAttribute('position'); return Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i), p.getZ(i)] as const) }
  const [glass, shell] = [at(lampGlassShape()), at(lampShellShape())]
  const span = (l: typeof glass, k: 0 | 1) => [Math.min(...l.map((p) => p[k])), Math.max(...l.map((p) => p[k]))]
  expect(span(shell, 0)[0]!).toBeLessThan(span(glass, 0)[0]!)
  expect(span(shell, 0)[1]!).toBeGreaterThan(2 * span(glass, 0)[1]!)
  expect(span(shell, 1)[1]!).toBeGreaterThan(span(glass, 1)[1]!)
  expect(shell.filter(([x, y]) => Math.abs(x) < 0.8 && y < -0.5).length).toBe(0)
})
