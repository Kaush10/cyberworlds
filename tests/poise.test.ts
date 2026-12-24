import { describe, expect, it } from 'vitest'
import { initPeople, stepPeople, type BeingPlan, type BeingState } from '../src/sim/people'
import { PASS, settle, still, type Load } from '../src/sim/poise'

const DT = 1 / 120
const plan: BeingPlan = {
  id: 1, start: { x: 0, z: 0 }, heading: Math.PI, day: [
    { kind: 'walk', to: { x: -12, z: 0 } }, { kind: 'wait', seconds: 6 }, { kind: 'face', heading: 0.5 }, { kind: 'wait', seconds: 6 }, { kind: 'walk', to: { x: 0, z: 0 } }, { kind: 'wait', seconds: 6 },
  ],
}
const days = (seconds: number, each: (b: BeingState, was: BeingState, t: number) => void) => {
  let s = initPeople([plan])
  for (let i = 1; i <= seconds * 120; i++) {
    const was = s.beings[0]!
    s = stepPeople(s, [plan], { time: i * DT, voyager: null, glass: null, act: 'quiet' }, DT)
    each(s.beings[0]!, was, i * DT)
  }
}

describe('the weight of a body', () => {
  it('goes off a leg before the first foot leaves the ground', () => {
    let rest = 0, starts = 0
    days(150, (b, was, t) => {
      const up = b.lift.findIndex((l) => l > 0)
      if (up >= 0 && was.lift.every((l) => l === 0) && rest > 0.8) {
        starts++
        // Off a side leg the load has gone to the other side; off the one under the low end it has gone forward or back.
        const off = up === 0 ? Math.abs(b.poise.fore) : (up === 1 ? 1 : -1) * b.poise.side
        expect(off, `leg ${up} at ${t.toFixed(2)} s`).toBeGreaterThan(0.25)
      }
      rest = b.lift.every((l) => l === 0) ? rest + DT : 0
    })
    expect(starts).toBeGreaterThan(1)
  })

  it('goes a little past where it stops, comes back, and is still', () => {
    const quiet: Load = { off: [0, 0, 0], idle: 0, low: 1, swing: 0, turned: 0, leaned: 0, sped: 0, rate: 0, upright: 1, landed: 0, arrived: false, size: 1 }
    let p = settle(still(), { ...quiet, landed: 1, arrived: true, turned: -0.3 }, DT)
    let low = 0, high = 0
    for (let i = 0; i < 6 / DT; i++) {
      p = settle(p, quiet, DT)
      low = Math.min(low, p.dip)
      high = Math.max(high, p.dip)
    }
    expect(low).toBeLessThan(-0.02)
    expect(low).toBeGreaterThan(-0.12)
    expect(high).toBeGreaterThan(0.002)
    for (const v of [p.dip, p.nod, p.yaw, p.side, p.fore]) expect(Math.abs(v)).toBeLessThan(0.002)
  })

  it('stays small all day', () => {
    let nod = 0, yaw = 0, dip = 0
    days(120, (b) => { nod = Math.max(nod, Math.abs(b.poise.nod)); yaw = Math.max(yaw, Math.abs(b.poise.yaw)); dip = Math.max(dip, Math.abs(b.poise.dip)) })
    expect(nod).toBeLessThan(0.12)
    expect(yaw).toBeLessThan(0.12)
    expect(dip).toBeLessThan(0.15)
    expect(PASS).toBeLessThan(0.6)
  })
})
