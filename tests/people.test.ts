import { describe, expect, it } from 'vitest'
import {
  BODY, gap, GONE, initKeeper, initPeople, MEET_BREATH, NOTICE_HOLD, stepKeeper, stepPeople, type BeingPlan,
  type KeeperPlan, type PeopleInput, type PeopleState, type V3,
} from '../src/sim/people'

const DT = 1 / 120
const walker: BeingPlan = {
  id: 1, start: { x: 0, z: 0 }, heading: Math.PI, day: [
    { kind: 'walk', to: { x: -12, z: 0 } },
    { kind: 'wait', seconds: 3 },
    { kind: 'face', heading: 0.5 },
    { kind: 'walk', to: { x: 0, z: 1 } },
  ],
}
const sitter: BeingPlan = {
  id: 2, start: { x: 5, z: 3 }, heading: 0, seat: { x: 5, z: 3 },
  day: [{ kind: 'wait', seconds: 2 }, { kind: 'lie', seconds: 6 }, { kind: 'wait', seconds: 2 }],
}

function run(plans: BeingPlan[], seconds: number, input: (t: number) => Omit<PeopleInput, 'time'>, each?: (s: PeopleState, prev: PeopleState) => void) {
  let s = initPeople(plans)
  for (let i = 1; i <= seconds * 120; i++) {
    const prev = s
    s = stepPeople(s, plans, { time: i * DT, ...input(i * DT) }, DT)
    each?.(s, prev)
  }
  return s
}
const quiet = () => ({ voyager: null, glass: null, act: 'quiet' as const })
const angleTo = (b: { x: number; z: number }, p: V3) => Math.atan2(p.z - b.z, p.x - b.x)
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

describe('the gait', () => {
  it('never moves a foot that is on the ground', () => {
    let checked = 0
    run([walker, sitter], 150, quiet, (s, prev) => {
      s.beings.forEach((b, i) => {
        const a = prev.beings[i]!
        for (let k = 0; k < 6; k++) {
          if (a.lift[k]! === 0 && b.lift[k]! === 0) {
            expect(Math.hypot(b.feet[k]!.x - a.feet[k]!.x, b.feet[k]!.z - a.feet[k]!.z)).toBe(0)
            checked++
          }
        }
      })
    })
    expect(checked).toBeGreaterThan(100000)
  })

  it('keeps every planted foot within reach of its sliding stilt', () => {
    let worst = 0
    run([walker], 150, quiet, (s) => {
      const b = s.beings[0]!
      for (let k = 0; k < 6; k++) {
        const hp = BODY.hips[k]!
        const c = Math.cos(b.heading), sn = Math.sin(b.heading)
        const hx = b.x + hp.x * c - hp.z * sn, hz = b.z + hp.x * sn + hp.z * c
        if (b.lift[k]! === 0) worst = Math.max(worst, Math.hypot(b.feet[k]!.x - hx, b.feet[k]!.z - hz))
      }
    })
    expect(worst).toBeLessThan(0.6)
  })

  it('lifts one foot at a time while walking and comes to rest with all six down', () => {
    let most = 0
    let restedStill = false
    run([walker], 150, quiet, (st) => {
      const b = st.beings[0]!
      most = Math.max(most, b.lift.filter((l) => l > 0).length)
      if (b.task === 1 && st.time - b.taskSince > 2.9) restedStill = b.lift.every((l) => l === 0) && b.speed === 0
    })
    expect(most).toBeLessThanOrEqual(1)
    expect(restedStill).toBe(true)
  })

  it('walks at an unhurried pace and pauses long', () => {
    let fastest = 0, still = 0, moving = 0
    run([walker], 60, quiet, (s) => {
      const v = s.beings[0]!.speed
      fastest = Math.max(fastest, v)
      if (v === 0) still++
      else moving++
    })
    expect(fastest).toBeLessThanOrEqual(BODY.speed + 1e-9)
    expect(fastest).toBeGreaterThan(0.5)
    expect(still).toBeGreaterThan(moving * 0.25)
  })
})

describe('toward the Voyager', () => {
  const approach = (t: number) => ({ voyager: { x: -6, y: 0.5, z: -120 + Math.min(t, 27) * 4 }, glass: null, act: 'quiet' as const })

  it('notices, stops and looks, lamp low, then turns its back to the Voyager', () => {
    let noticedAt = -1, stoppedLooking = false
    const s = run([walker], 70, approach, (st) => {
      const b = st.beings[0]!
      if (noticedAt < 0 && b.mood === 'noticed') noticedAt = st.time
      if (noticedAt > 0 && st.time > noticedAt + 2 && st.time < noticedAt + NOTICE_HOLD) {
        expect(b.speed).toBe(0)
        const v = approach(st.time).voyager
        stoppedLooking = b.look.x === v.x && b.look.z === v.z
      }
    })
    expect(noticedAt).toBeGreaterThan(0)
    expect(stoppedLooking).toBe(true)
    const b = s.beings[0]!
    expect(b.mood).toBe('away')
    const v = approach(70).voyager
    expect(Math.abs(wrap(b.heading - Math.atan2(b.z - v.z, b.x - v.x)))).toBeLessThan(0.05)
    expect(b.glow).toBeLessThan(0.1)
    expect(b.tall).toBeLessThan(-0.7)
  })

  it('all notice in the same moment, however far each one is', () => {
    const far = { ...walker, id: 3, start: { x: 60, z: 0 }, day: [{ kind: 'wait' as const, seconds: 99 }] }
    const when = new Map<number, number>()
    run([walker, far], 30, approach, (st) => st.beings.forEach((b) => b.mood === 'noticed' && !when.has(b.id) && when.set(b.id, st.time)))
    expect(when.get(1)).toBeDefined()
    expect(when.get(3)).toBe(when.get(1))
  })

  it('the one who stays keeps its place when the Voyager comes, only its lamp goes low', () => {
    const lone: BeingPlan = { id: 4, start: { x: 0, z: 0 }, heading: Math.PI, stays: true, day: [{ kind: 'wait', seconds: 999, look: { x: 0, y: 600, z: 400 } }] }
    const s = run([lone], 40, approach)
    const b = s.beings[0]!
    expect(b.heading).toBe(Math.PI)
    expect(b.glow).toBeLessThan(0.1)
    expect(b.look.y).toBe(600)
  })

  it('does not get up from its seat for a stranger', () => {
    const late = (t: number) => (t < 12 ? quiet() : { voyager: { x: 5, y: 0.5, z: -30 }, glass: null, act: 'quiet' as const })
    const s = run([sitter], 15, late)
    expect(s.beings[0]!.lie).toBeGreaterThan(0.6)
  })
})

describe('after the glass falls', () => {
  const fall = (t: number) => ({
    voyager: { x: -40, y: 2, z: -20 - Math.max(0, t - 20) * 30 },
    glass: t > 5 && t < 17 ? { x: -300, y: 690 - 4.9 * (t - 5) ** 2, z: 200 } : null,
    act: (t > 5 ? 'fell' : 'quiet') as 'fell' | 'quiet',
  })

  it('watches it fall, then follows the Voyager until it leaves the foot, then turns away', () => {
    let sawGlass = false, sawVoyager = false
    const s = run([walker], 40, fall, (st) => {
      const b = st.beings[0]!
      const input = fall(st.time)
      if (input.glass) {
        expect(b.look).toEqual(input.glass)
        sawGlass = true
      } else if (st.time > 17 && Math.hypot(input.voyager.x - b.x, input.voyager.z - b.z) < GONE - 5) {
        expect(b.look).toEqual(input.voyager)
        sawVoyager = true
      }
    })
    expect(sawGlass && sawVoyager).toBe(true)
    expect(s.beings[0]!.mood).toBe('away')
  })

  it('turns the body when the falling glass is behind it', () => {
    const s = run([{ ...walker, day: [{ kind: 'wait', seconds: 99 }] }], 16, fall)
    const b = s.beings[0]!
    expect(Math.abs(wrap(angleTo(b, fall(16).glass!) - b.heading))).toBeLessThan(1.2)
  })
})

describe('lying down and rising', () => {
  it('lies down into its seat, rests, and stands again with its feet where they were', () => {
    let lowest = 1, most = 0
    const start = initPeople([sitter]).beings[0]!.feet
    const s = run([sitter], 26, quiet, (st) => {
      most = Math.max(most, st.beings[0]!.lie)
      if (st.time > 20) lowest = Math.min(lowest, 1 - st.beings[0]!.lie)
    })
    expect(most).toBe(1)
    expect(s.beings[0]!.lie).toBe(0)
    s.beings[0]!.feet.forEach((f, k) => expect(Math.hypot(f.x - start[k]!.x, f.z - start[k]!.z)).toBeLessThan(1e-9))
  })

  it('in the restart they go to their seats one by one and lie down', () => {
    const s = run([walker, { ...sitter, id: 0 }].map((p, i) => ({ ...p, id: i, seat: { x: 10 + i * 4, z: 2 } })), 120, () => ({ voyager: null, glass: null, act: 'restart' }))
    s.beings.forEach((b) => expect(b.act).toBe('lying'))
  })
})

describe('the keeper', () => {
  const plan: KeeperPlan = { lamps: [0, 14, 28, 42], at: (s) => ({ x: s, y: 5 + s * 0.3, z: 10 }) }

  it('polishes each lit lamp in turn, rides between them, and holds still while the Voyager passes', () => {
    let k = initKeeper(plan)
    const seen = new Set<string>()
    let heldStill = true
    for (let i = 1; i < 120 * 120; i++) {
      const t = i * DT
      const v = t > 60 && t < 70 ? { x: k.s, y: 5 + k.s * 0.3 - 5, z: 8 } : null
      const before = k.s
      k = stepKeeper(k, plan, { time: t, voyager: v, tap: false }, DT)
      seen.add(`${k.act}:${k.lamp}`)
      if (t > 61 && t < 70) heldStill &&= k.act === 'hold' && Math.abs(k.s - before) < 1e-3
    }
    expect(heldStill).toBe(true)
    expect(seen.has('polish:2')).toBe(true)
    expect(seen.has('ride:3')).toBe(true)
  })

  it('blinks its lamp once for a tap, and only once for taps close together', () => {
    let k = initKeeper(plan)
    const dips: number[] = []
    let was = 1
    for (let i = 1; i < 120 * 6; i++) {
      const t = i * DT
      const tap = i === 120 || i === 180
      k = stepKeeper(k, plan, { time: t, voyager: { x: 0, y: 0, z: 0 }, tap }, DT)
      if (k.light < 0.5 && was >= 0.5) dips.push(t)
      was = k.light
    }
    expect(dips.length).toBe(1)
    expect(k.light).toBe(1)
  })
})

describe('together', () => {
  const pairAt = (x: number) => [
    { id: 1, start: { x: x - 8, z: 2 }, heading: 0, day: [{ kind: 'meet' as const, at: { x: x - 2, z: 0 }, heading: 0, seconds: 30, with: 2 }, { kind: 'walk' as const, to: { x: x - 12, z: 3 } }] },
    { id: 2, start: { x: x + 9, z: -1 }, heading: Math.PI, day: [{ kind: 'meet' as const, at: { x: x + 2, z: 0 }, heading: Math.PI, seconds: 30, with: 1 }, { kind: 'walk' as const, to: { x: x + 12, z: -3 } }] },
  ]

  it('two meet end to end until the ends touch, hold, and their lamps breathe as one', () => {
    let held = 0, ends = Infinity, dimmest = 1, brightest = 0
    run(pairAt(0), 70, quiet, (st) => {
      const [a, b] = st.beings
      if (a!.metAt >= 0 && b!.metAt >= 0) {
        held++
        // a's front end and b's front end, 2 m ahead of each
        ends = Math.min(ends, Math.hypot(a!.x + 2 * Math.cos(a!.heading) - b!.x - 2 * Math.cos(b!.heading), a!.z + 2 * Math.sin(a!.heading) - b!.z - 2 * Math.sin(b!.heading)))
        if (st.time - Math.max(a!.metAt, b!.metAt) > 1) {
          expect(Math.abs(a!.glow - b!.glow)).toBeLessThan(0.02)
          dimmest = Math.min(dimmest, a!.glow)
          brightest = Math.max(brightest, a!.glow)
        }
      }
    })
    expect(held / 120).toBeGreaterThan(29)
    expect(ends).toBeLessThan(0.02)
    expect(dimmest).toBeLessThan(0.4)
    expect(brightest).toBeGreaterThan(0.9)
    expect(MEET_BREATH).toBeGreaterThan(4)
  })

  it('a small one keeps behind a large one', () => {
    const big: BeingPlan = { id: 1, start: { x: 0, z: 0 }, heading: 0, size: 1.1, day: [{ kind: 'walk', to: { x: 20, z: 4 } }, { kind: 'wait', seconds: 6 }, { kind: 'walk', to: { x: 0, z: 0 } }, { kind: 'wait', seconds: 6 }] }
    const small: BeingPlan = { id: 2, start: { x: -6, z: 0 }, heading: 0, size: 0.75, day: [{ kind: 'follow', id: 1, gap: 5.5, seconds: 999 }] }
    let worst = 0
    run([big, small], 80, quiet, (st) => {
      if (st.time > 20) worst = Math.max(worst, Math.hypot(st.beings[0]!.x - st.beings[1]!.x, st.beings[0]!.z - st.beings[1]!.z))
    })
    expect(worst).toBeLessThan(12)
  })

  const lane = (id: number, x0: number, z0: number, x1: number, z1: number): BeingPlan => ({
    id, start: { x: x0, z: z0 }, heading: Math.atan2(z1 - z0, x1 - x0), day: [{ kind: 'walk', to: { x: x1, z: z1 } }, { kind: 'wait', seconds: 999 }],
  })
  const lying: BeingPlan = { id: 9, start: { x: 0, z: 1.2 }, heading: 0, seat: { x: 0, z: 1.2 }, day: [{ kind: 'lie', seconds: 999 }] }
  const closest = (plans: BeingPlan[], seconds: number) => {
    let worst = Infinity
    const s = run(plans, seconds, quiet, (st) => {
      const bs = st.beings
      for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) worst = Math.min(worst, gap(bs[i]!, bs[j]!))
    })
    return { worst, arrived: s.beings.filter((b) => b.task === 1).length }
  }

  it('they never pass through each other: two head on, two across, one past another lying down, all arrive', () => {
    for (const plans of [
      [lane(1, -10, 0, 10, 0), lane(2, 10, 0.3, -10, 0.3)],
      [lane(1, -10, 0, 10, 0), lane(2, 0, -10, 0.5, 10)],
      [lane(1, -10, 0, 10, 0), lying],
    ]) {
      const { worst, arrived } = closest(plans, 150)
      expect(worst).toBeGreaterThan(-0.01)
      expect(arrived).toBe(plans.filter((p) => p.id !== 9).length)
    }
  })

  it('and three meeting in one place never overlap, even while they untangle', () => {
    expect(closest([lane(1, -10, 0, 10, 0), lane(2, 10, 0.3, -10, 0.3), lane(3, 0, -10, 0.5, 10)], 200).worst).toBeGreaterThan(-0.01)
  })
})

it('does not change the state it is given', () => {
  const s = initPeople([walker])
  const copy = JSON.stringify(s)
  stepPeople(s, [walker], { time: DT, voyager: null, glass: null, act: 'quiet' }, DT)
  expect(JSON.stringify(s)).toBe(copy)
})
