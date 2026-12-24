import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { bayGround, bayPlans, gapAt, onBay, onQuay, STAGE } from '../src/sim/bay'
import { BODY, gap, hang, initPeople, stepPeople, type BeingState, type PeopleInput, type PeopleState } from '../src/sim/people'

const DT = 1 / 120
const plans = bayPlans()
const posts = (JSON.parse(readFileSync('public/meridian/mass.json', 'utf8')) as { lamps: number[][] }).lamps.filter((l) => l[1]! < 6).map((l) => ({ x: l[0]!, z: l[2]! }))
const deg = (b: BeingState) => (b.tilt * 180) / Math.PI
const tip = (b: BeingState) => {
  const d = (hang(b.tilt) + BODY.half * Math.cos(b.tilt)) * b.size
  return { x: b.x + d * Math.cos(b.heading), z: b.z + d * Math.sin(b.heading) }
}
function run(seconds: number, input: (t: number) => Partial<PeopleInput>, each?: (s: PeopleState) => void, who = plans) {
  let s = initPeople(who)
  for (let i = 1; i <= seconds * 120; i++) {
    s = stepPeople(s, who, { time: i * DT, voyager: null, glass: null, act: 'quiet', ground: onQuay, posts, ...input(i * DT) }, DT)
    each?.(s)
  }
  return s
}

describe('along the bay', () => {
  it('there are thirty-one, never more than twelve within 100 m of anyone, a few alone and the rest in twos and threes', () => {
    expect(plans.length).toBe(31)
    let most = 0, overlap = Infinity
    run(60, () => ({}), (st) => {
      if (Math.round(st.time * 120) % 120) return
      for (let u = -520; u <= 480; u += 10) for (const v of [12, 60]) {
        const p = onBay(u, v)
        most = Math.max(most, st.beings.filter((b) => Math.hypot(b.x - p.x, b.z - p.z) < 100).length)
      }
      st.beings.forEach((b, i) => {
        expect(bayGround(tip(b).x, tip(b).z)).toBeGreaterThan(2)
        st.beings.slice(i + 1).forEach((o) => { overlap = Math.min(overlap, gap(b, o)) })
      })
    })
    expect(most).toBeLessThanOrEqual(12)
    expect(overlap).toBeGreaterThan(-0.02)
    const near = plans.map((p) => plans.filter((o) => o !== p && Math.hypot(o.start.x - p.start.x, o.start.z - p.start.z) < 35).length)
    expect(near.filter((n) => n === 0).length).toBeGreaterThanOrEqual(3)
    expect(near.filter((n) => n === 1 || n === 2).length).toBeGreaterThan(15)
  })
  it('left alone they go on living: those who greet part and come back, nobody waits for good, no foot leaves the quay', () => {
    // One of each kind of day, and the five on the landing.
    const landing = onBay(gapAt(STAGE) + 15, 50), who = plans.filter((p) => p.id < 5 || p.id === 5 || p.id === 11 || Math.hypot(p.start.x - landing.x, p.start.z - landing.z) < 30)
    expect(who.length).toBe(12)
    const kind = (b: BeingState) => plans[b.id]!.day[b.task]!.kind
    const held = new Map<number, number>(), met = new Map<number, number>()
    let longest = 0, before = initPeople(who)
    run(230, () => ({}), (st) => {
      st.beings.forEach((b, i) => { if (b.metAt >= 0 && before.beings[i]!.metAt < 0) met.set(b.id, (met.get(b.id) ?? 0) + 1) })
      before = st
      if (Math.round(st.time * 120) % 60) return
      for (const b of st.beings) {
        for (const p of posts) if (Math.hypot(p.x - b.x, p.z - b.z) < 4) expect(gap(b, { ...p, heading: 0, size: 0.15, tilt: Math.PI / 2 })).toBeGreaterThan(-0.02)
        for (const f of b.feet) expect(bayGround(f.x, f.z)).toBeGreaterThan(2)
        held.set(b.id, kind(b) === 'walk' && b.gait !== 'turn' && b.speed < 0.01 ? (held.get(b.id) ?? 0) + 0.5 : 0)
        longest = Math.max(longest, held.get(b.id)!)
      }
    }, who)
    expect(longest).toBeLessThan(30)
    for (const p of who) if (p.day.some((t) => t.kind === 'meet')) expect(met.get(p.id)).toBeGreaterThanOrEqual(2)
  }, 30000)
  it('at the end every one of them is up, whatever it was doing', () => {
    const s = run(75, (t) => ({ rise: Math.min(1, Math.max(0, (t - 40) / 8)) }))
    s.beings.forEach((b) => expect(deg(b)).toBeCloseTo(80, 0))
  })
})
