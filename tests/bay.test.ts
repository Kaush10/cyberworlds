import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
// @ts-expect-error a plain script, without types
import { readQuay } from '../scripts/quay.mjs'
import { bayGround, bayPlans, gapAt, offWay, onBay, onQuay, STAGE, THINGS } from '../src/sim/bay'
import quay from '../src/sim/quay.json'
import { BODY, gap, hang, initPeople, stepPeople, type BeingState, type PeopleInput, type PeopleState } from '../src/sim/people'

const DT = 1 / 120
const plans = bayPlans()
const posts = THINGS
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
  it('the ground they know is the harbour as it was built (if not: node scripts/quay.mjs)', async () => {
    expect(await readQuay('public/harbour')).toEqual(JSON.parse(readFileSync('src/sim/quay.json', 'utf8')))
  })
  it('each starts on the quay, clear of the wall, the lamps and the seats', () => {
    for (const p of plans) {
      expect(onQuay(p.start.x, p.start.z), `${p.id}`).toBe(true)
      for (const o of posts) expect(gap({ ...p.start, heading: p.heading, size: p.size ?? 1, tilt: 0 }, { ...o, heading: 0, size: o.r / BODY.wide, tilt: Math.PI / 2 }), `${p.id}`).toBeGreaterThan(0.1)
    }
  })
  it('every way they mean to take is over stone, and clear of all that stands on it', () => {
    for (const p of plans) for (const [i, t] of p.day.entries()) {
      const last = p.day[i - 1]
      let from = last?.kind === 'walk' ? last.to : last?.kind === 'meet' ? last.at : null
      if (t.kind !== 'walk' && t.kind !== 'meet') continue
      for (const q of [...(t.by ?? []), ...(t.kind === 'walk' ? [t.to] : [])]) {
        expect(onQuay(q.x, q.z), `${p.id} at ${q.x}, ${q.z}`).toBe(true)
        for (const o of posts) expect(Math.hypot(o.x - q.x, o.z - q.z) - o.r, `${p.id} at ${q.x}, ${q.z}`).toBeGreaterThan(0.95)
        if (from && quay.ways.length) expect(Math.hypot(q.x - from.x, q.z - from.z), `${p.id}`).toBeLessThan(26)
        from = q
      }
    }
  })
  it('those who greet have room to stand and turn: nothing on the quay within a body\'s breadth of them', () => {
    for (const p of plans) for (const t of p.day) if (t.kind === 'meet') for (const back of [0, 1.6]) {
      const at = { x: t.at.x - back * Math.cos(t.heading), z: t.at.z - back * Math.sin(t.heading), heading: t.heading, size: p.size ?? 1, tilt: 0 }
      for (const o of posts) expect(gap(at, { ...o, heading: 0, size: o.r / BODY.wide, tilt: Math.PI / 2 }), `${p.id}`).toBeGreaterThan(0.1)
    }
  })
  it.runIf(quay.ways.length)('most of the time they walk in the ways worn into the stone', () => {
    let walked = 0, trod = 0
    run(150, () => ({}), (st) => {
      if (Math.round(st.time * 120) % 120) return
      for (const b of st.beings) if (b.act === 'walk') (walked++, trod += offWay(b.x, b.z) < 0.5 ? 1 : 0)
    })
    expect(walked).toBeGreaterThan(500)
    expect(trod / walked).toBeGreaterThan(0.6)
  }, 30000)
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
    run(310, () => ({}), (st) => {
      st.beings.forEach((b, i) => { if (b.metAt >= 0 && before.beings[i]!.metAt < 0) met.set(b.id, (met.get(b.id) ?? 0) + 1) })
      before = st
      if (Math.round(st.time * 120) % 60) return
      for (const b of st.beings) {
        for (const p of posts) if (Math.hypot(p.x - b.x, p.z - b.z) < 5) expect(gap(b, { ...p, heading: 0, size: p.r / BODY.wide, tilt: Math.PI / 2 })).toBeGreaterThan(-0.02)
        for (const f of b.feet) expect(bayGround(f.x, f.z)).toBeGreaterThan(2)
        held.set(b.id, kind(b) === 'walk' && b.gait !== 'turn' && b.speed < 0.01 ? (held.get(b.id) ?? 0) + 0.5 : 0)
        longest = Math.max(longest, held.get(b.id)!)
      }
    }, who)
    expect(longest).toBeLessThan(30)
    for (const p of who) if (p.day.some((t) => t.kind === 'meet')) expect(met.get(p.id)).toBeGreaterThanOrEqual(2)
  }, 30000)
  it('nobody turns on the spot for good', () => {
    const since = new Map<number, number>()
    let longest = 0
    run(230, () => ({}), (st) => {
      if (Math.round(st.time * 120) % 60) return
      for (const b of st.beings) {
        since.set(b.id, b.gait === 'turn' ? (since.get(b.id) ?? 0) + 0.5 : 0)
        longest = Math.max(longest, since.get(b.id)!)
      }
    })
    expect(longest).toBeLessThan(30)
  })
  it('at the end every one of them is up, whatever it was doing', () => {
    const s = run(75, (t) => ({ rise: Math.min(1, Math.max(0, (t - 40) / 8)) }))
    s.beings.forEach((b) => expect(deg(b)).toBeCloseTo(80, 0))
  })
})
