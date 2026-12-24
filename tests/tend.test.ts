import { describe, expect, it } from 'vitest'
import { bayPlans, LAMPS } from '../src/sim/bay'
import { initPeople, type BeingState } from '../src/sim/people'
import { initTended, stepTended, type Tended } from '../src/sim/tend'

const one = initPeople(bayPlans()).beings.find((b) => b.lamp > 0)!
const lamp = [{ x: 0, z: 0 }]
/** Walks past the lamp, 2 m to one side of it, from x = from to x = to. */
function pass(state: Tended, from: number, to: number, change: Partial<BeingState> = {}): Tended {
  const way = Math.sign(to - from)
  for (let x = from; (to - x) * way > 0; x += way * 0.02)
    state = stepTended(state, lamp, [{ ...one, act: 'walk', x, z: 2, heading: way > 0 ? 0 : Math.PI, ...change }], 1 / 60)
  return state
}

describe('the lamps on the quay', () => {
  it('one who walks by puts a lamp out, and on its way back lights it', () => {
    const out = pass(initTended(lamp), -15, 15)
    expect(out.lit[0]).toBe(0)
    expect(pass(out, 15, -15).lit[0]).toBe(1)
  })
  it('a small one, who carries no light, leaves it alone; so does one who only stands there', () => {
    expect(pass(initTended(lamp), -15, 15, { lamp: 0 }).lit[0]).toBe(1)
    expect(pass(initTended(lamp), -15, 15, { act: 'stand' }).lit[0]).toBe(1)
  })
  it('the flame sinks and rises, it does not jump', () => {
    let s = initTended(lamp), step = 0
    for (let x = -8; x < 8; x += 0.02) {
      const n = stepTended(s, lamp, [{ ...one, act: 'walk', x, z: 2, heading: 0 }], 1 / 60)
      step = Math.max(step, Math.abs(n.lit[0]! - s.lit[0]!))
      s = n
    }
    expect(step).toBeGreaterThan(0)
    expect(step).toBeLessThan(0.02)
  })
  it('those along the bay stand where the harbour has them', () => {
    expect(LAMPS.length).toBeGreaterThan(20)
    expect(new Set(LAMPS.map((l) => l.id)).size).toBe(LAMPS.length)
  })
})
