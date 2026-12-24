import { describe, expect, it } from 'vitest'
import {
  ARCH, BODY, gap, GONE, hang, home, initKeeper, initPeople, LEAN, MEET_BREATH, NOTICE_HOLD, SPREAD, stepKeeper, stepPeople, tucked,
  type BeingPlan, type BeingState, type KeeperPlan, type PeopleInput, type PeopleState, type V3,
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
  day: [{ kind: 'wait', seconds: 2 }, { kind: 'lie', seconds: 10 }, { kind: 'wait', seconds: 14 }],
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
const deg = (b: BeingState) => (b.tilt * 180) / Math.PI
/** where the tip of the lamp end is: x, z and height above the ground */
const tip = (b: BeingState) => {
  const d = (hang(b.tilt) + BODY.half * Math.cos(b.tilt)) * b.size
  return { x: b.x + d * Math.cos(b.heading), z: b.z + d * Math.sin(b.heading) }
}
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

describe('the gait', () => {
  it('never moves a foot that is on the ground', () => {
    let checked = 0
    run([walker, sitter], 150, quiet, (s, prev) => {
      s.beings.forEach((b, i) => {
        const a = prev.beings[i]!
        for (let k = 0; k < 3; k++) {
          if (a.lift[k]! === 0 && b.lift[k]! === 0) {
            expect(Math.hypot(b.feet[k]!.x - a.feet[k]!.x, b.feet[k]!.z - a.feet[k]!.z)).toBe(0)
            checked++
          }
        }
      })
    })
    expect(checked).toBeGreaterThan(50000)
  })

  it('keeps every planted foot within reach of its stilt', () => {
    let worst = 0
    run([walker], 150, quiet, (s) => {
      const b = s.beings[0]!
      for (let k = 0; k < 3; k++) {
        const h = home(k, b.x, b.z, b.heading, b.prop)
        if (b.lift[k]! === 0) worst = Math.max(worst, Math.hypot(b.feet[k]!.x - h.x, b.feet[k]!.z - h.z))
      }
    })
    expect(worst).toBeLessThan(0.75)
  })

  it('lifts one foot at a time while walking and comes to rest with all three down', () => {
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

  it('notices, stops, comes up tall and turned to the Voyager, then turns its back to it and sinks level, lamp low', () => {
    let noticedAt = -1, stoppedLooking = false, tallest = 0
    const s = run([walker], 70, approach, (st) => {
      const b = st.beings[0]!
      if (noticedAt < 0 && b.mood === 'noticed') noticedAt = st.time
      if (noticedAt > 0 && st.time > noticedAt + 2 && st.time < noticedAt + NOTICE_HOLD) {
        expect(b.speed).toBe(0)
        const v = approach(st.time).voyager
        stoppedLooking = b.look.x === v.x && b.look.z === v.z
        tallest = Math.max(tallest, deg(b))
        if (st.time > noticedAt + NOTICE_HOLD - 0.1) expect(Math.abs(wrap(angleTo(b, v) - b.heading))).toBeLessThan(1)
      }
    })
    expect(noticedAt).toBeGreaterThan(0)
    expect(stoppedLooking).toBe(true)
    const b = s.beings[0]!
    expect(b.mood).toBe('away')
    const v = approach(70).voyager
    expect(Math.abs(wrap(b.heading - Math.atan2(b.z - v.z, b.x - v.x)))).toBeLessThan(0.05)
    expect(b.glow).toBeLessThan(0.1)
    expect(tallest).toBeGreaterThan(75)
    expect(Math.abs(deg(b))).toBeLessThan(6)
    expect(b.base).toBeLessThan(0.35)
  })

  it('turned away it comes all the way down with its legs drawn up, and when it goes on it is on its legs before it moves', () => {
    const from = { x: 6, y: 0, z: 3 }, day = { ...walker, day: [{ kind: 'walk' as const, to: { x: 30, z: 0 } }] }
    let down = false, slid = 0, before: BeingState | null = null
    const s = run([day], 110, (t) => ({ ...quiet(), voyager: t > 5 && t < 60 ? from : null }), (st) => {
      const b = st.beings[0]!
      if (st.time > 55 && st.time < 60) down = tucked(b.base) === 1
      if (before && tucked(b.base) > 0) slid = Math.max(slid, Math.hypot(b.x - before.x, b.z - before.z), Math.abs(wrap(b.heading - before.heading)))
      before = b
    })
    expect(down).toBe(true)
    expect(slid).toBeLessThan(1e-6)
    expect(s.beings[0]!.x).toBeGreaterThan(12)
  })

  it('all notice in the same moment, however far each one is', () => {
    const far = { ...walker, id: 3, start: { x: 60, z: 0 }, day: [{ kind: 'wait' as const, seconds: 99 }] }
    const when = new Map<number, number>()
    run([walker, far], 30, approach, (st) => st.beings.forEach((b) => b.mood === 'noticed' && !when.has(b.id) && when.set(b.id, st.time)))
    expect(when.get(1)).toBeDefined()
    expect(when.get(3)).toBe(when.get(1))
  })

  it('every lamp goes low in the same moment, though they come up one after another', () => {
    const plans = [1, 2, 3, 4].map((id) => ({ ...walker, id, start: { x: id * 9, z: 0 }, day: [{ kind: 'wait' as const, seconds: 99 }] }))
    const up = new Map<number, number>(), low = new Map<number, number>()
    run(plans, 40, approach, (st) => st.beings.forEach((b) => {
      if (b.mood === 'noticed' && b.tilt > 0 && !up.has(b.id)) up.set(b.id, st.time)
      if (b.glow < 0.98 && !low.has(b.id)) low.set(b.id, st.time)
    }))
    expect(new Set(low.values()).size).toBe(1)
    const ups = [...up.values()]
    expect(ups.length).toBe(4)
    expect(new Set(ups).size).toBe(4)
    expect(Math.max(...ups) - Math.min(...ups)).toBeLessThan(SPREAD + 0.5)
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
    const late = (t: number) => (t < 16 ? quiet() : { voyager: { x: 5, y: 0.5, z: -30 }, glass: null, act: 'quiet' as const })
    const s = run([sitter], 19, late)
    expect(s.beings[0]!.lie).toBeGreaterThan(0.6)
  })
})

describe('what it does as it comes', () => {
  const two: BeingPlan[] = [0, 1].map((id) => ({ id, start: { x: id * 9, z: 0 }, heading: 0, day: [{ kind: 'wait', seconds: 999 }] }))
  it('tearing in, it sends them down at once without a look; come to rest beside them, it is a visitor after all', () => {
    let first = '', later = ''
    run(two, 30, (t) => ({ ...quiet(), voyager: { x: 4, y: 1, z: t < 2 ? 200 : 14 }, speed: t < 12 ? 40 : 0 }), (s) => {
      const b = s.beings[0]!
      if (b.mood !== 'free') first ||= b.mood
      if (s.time > 12) later ||= b.mood === 'noticed' ? s.time.toFixed(1) : ''
    })
    expect(first).toBe('away')
    expect(Number(later)).toBeGreaterThan(14)
    expect(Number(later)).toBeLessThan(15)
  })
  it('its call goes out from it as sound does: each stops and its lamp answers when it is reached, and goes on while it lasts', () => {
    const reached: number[] = [], low: number[] = []
    run(two, 14, (t) => ({ ...quiet(), voyager: { x: -60, y: 1, z: 0 }, call: t < 1 ? null : { at: { x: -60, y: 1, z: 0 }, since: 1, held: t < 8 } }), (s) => s.beings.forEach((b, i) => {
      if (b.mood === 'noticed') reached[i] ??= s.time
      if (s.time > 7 && s.time < 7.5) low[i] = Math.min(low[i] ?? 1, b.glow)
    }))
    expect(reached[0]).toBeCloseTo(1 + 60 / 340, 1)
    expect(reached[1]! - reached[0]!).toBeCloseTo(9 / 340, 1)
    for (const l of low) expect(l).toBeLessThan(0.4)
  })
  it('seen from far off they are brought on seldom, and still come to the same places', () => {
    const day = (eyes?: V3[]) => run([walker], 60, () => ({ ...quiet(), ...(eyes && { eyes }) }))
    const [each, seldom] = [day().beings[0]!, day([{ x: 900, y: 2, z: 0 }]).beings[0]!]
    expect(Math.hypot(each.x - seldom.x, each.z - seldom.z)).toBeLessThan(0.5)
    expect(seldom.task).toBe(each.task)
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
    const s = run([sitter], 44, quiet, (st) => {
      most = Math.max(most, st.beings[0]!.lie)
      if (st.time > 30) lowest = Math.min(lowest, 1 - st.beings[0]!.lie)
    })
    expect(most).toBe(1)
    expect(s.beings[0]!.lie).toBe(0)
    s.beings[0]!.feet.forEach((f, k) => expect(Math.hypot(f.x - start[k]!.x, f.z - start[k]!.z)).toBeLessThan(1e-9))
  })

  it('in the restart they go to their seats one by one and lie down', () => {
    const s = run([walker, { ...sitter, id: 0 }].map((p, i) => ({ ...p, id: i, seat: { x: 10 + i * 5, z: 2 } })), 120, () => ({ voyager: null, glass: null, act: 'restart' }))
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
    { id: 1, start: { x: x - 8, z: 2 }, heading: 0, day: [{ kind: 'meet' as const, at: { x: x - ARCH, z: 0 }, heading: 0, seconds: 30, with: 2 }, { kind: 'walk' as const, to: { x: x - 12, z: 3 } }] },
    { id: 2, start: { x: x + 9, z: -1 }, heading: Math.PI, day: [{ kind: 'meet' as const, at: { x: x + ARCH, z: 0 }, heading: Math.PI, seconds: 30, with: 1 }, { kind: 'walk' as const, to: { x: x + 12, z: -3 } }] },
  ]

  it('two come up, step in and lean until the tips touch, hold, and their lamps breathe as one', () => {
    let held = 0, ends = Infinity, overlap = Infinity, dimmest = 1, brightest = 0, steepest = 0
    run(pairAt(0), 110, quiet, (st) => {
      const [a, b] = st.beings
      overlap = Math.min(overlap, gap(a!, b!))
      if (a!.metAt >= 0 && b!.metAt >= 0) {
        held++
        const p = tip(a!), q = tip(b!)
        ends = Math.min(ends, Math.hypot(p.x - q.x, p.z - q.z))
        steepest = Math.max(steepest, st.time - Math.max(a!.metAt, b!.metAt) > 8 ? deg(a!) : 0)
        if (st.time - Math.max(a!.metAt, b!.metAt) > 1) {
          expect(Math.abs(a!.glow - b!.glow)).toBeLessThan(0.02)
          dimmest = Math.min(dimmest, a!.glow)
          brightest = Math.max(brightest, a!.glow)
        }
      }
    })
    expect(held / 120).toBeGreaterThan(29)
    expect(ends).toBeLessThan(0.02)
    expect(overlap).toBeGreaterThan(-0.02)
    expect(steepest).toBeCloseTo(58, 0)
    expect(dimmest).toBeLessThan(0.4)
    expect(brightest).toBeGreaterThan(0.9)
    expect(MEET_BREATH).toBeGreaterThan(4)
  })

  it('a pair that was greeting turns away and makes room, so that both can sink', () => {
    let overlap = Infinity
    const s = run(pairAt(0), 75, (t) => ({ ...quiet(), voyager: t > 45 ? { x: -4, y: 0, z: -16 } : null }), (st) => { overlap = Math.min(overlap, gap(st.beings[0]!, st.beings[1]!)) })
    s.beings.forEach((b) => {
      expect(b.mood).toBe('away')
      expect(Math.abs(deg(b))).toBeLessThan(8)
    })
    expect(overlap).toBeGreaterThan(-0.02)
  })

  it('of a pair that has turned away only one keeps its lamp lit, and the other goes down after it', () => {
    const down: number[] = [0, 0]
    let both = 0
    run(pairAt(0), 75, (t) => ({ ...quiet(), voyager: t > 45 ? { x: -4, y: 0, z: -16 } : null }), (st) => {
      st.beings.forEach((b, i) => { if (!down[i] && b.mood === 'away' && b.base < 0.05) down[i] = st.time })
      if (st.beings.every((b) => b.mood === 'away' && st.time - b.moodSince > 2)) both = Math.max(both, Math.min(...st.beings.map((b) => b.glow)))
    })
    expect(both).toBeLessThan(0.02)
    expect(Math.min(...down)).toBeGreaterThan(0)
    expect(Math.abs(down[0]! - down[1]!)).toBeGreaterThan(1)
  })

  it('goes down once and stays down while the Voyager drives past and away', () => {
    const plan: BeingPlan = { id: 1, start: { x: 0, z: 0 }, heading: 0, day: [{ kind: 'wait', seconds: 999 }] }
    let down = -1, up = -1
    // It stands 20 m off for 14 s, then goes by along the quay and off.
    run([plan], 50, (t) => ({ ...quiet(), voyager: { x: 17 * Math.max(0, t - 14) - 5, y: 0, z: -20 } }), (st) => {
      const b = st.beings[0]!
      if (down < 0 && b.base < 0.05 && b.tilt < 0.3) down = st.time
      if (down >= 0 && up < 0 && b.base > 0.1) up = st.time
    })
    expect(down).toBeGreaterThan(0)
    expect(down).toBeLessThan(32)
    expect(up === -1 || up > 42).toBe(true)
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

describe('the lean', () => {
  it('is 40 degrees with the lamp end low at rest, a little flatter walking, and 80 with it high toward something high', () => {
    let walking = 0
    const s = run([{ ...walker, day: [{ kind: 'walk', to: { x: -12, z: 0 } }, { kind: 'wait', seconds: 99 }] }], 45, quiet, (st) => {
      const b = st.beings[0]!
      if (b.act === 'walk' && st.time > 15) walking = deg(b)
    })
    expect(walking).toBeCloseTo(-34, 0)
    expect(deg(s.beings[0]!)).toBeCloseTo(-40, 0)
    const up = run([{ ...walker, day: [{ kind: 'wait', seconds: 99, look: { x: -20, y: 900, z: 0 } }] }], 12, quiet)
    expect(deg(up.beings[0]!)).toBeCloseTo(80, 0)
  })

  it('changes slowly, never snaps and settles without swinging past, whatever happens', () => {
    const events = (t: number) => ({ voyager: { x: -6, y: 0.5, z: t > 20 ? -14 : -200 }, glass: t > 50 && t < 60 ? { x: -300, y: 500, z: 90 } : null, act: 'quiet' as const, rise: t > 75 ? 1 : 0 })
    let fastest = 0, jerk = 0, over = 0
    const s = run([walker, { ...walker, id: 2, start: { x: 0, z: 8 }, size: 0.8 }], 90, events, (st, prev) => st.beings.forEach((b, i) => {
      const a = prev.beings[i]!
      fastest = Math.max(fastest, Math.abs(b.tiltV))
      jerk = Math.max(jerk, Math.abs(b.tiltV - a.tiltV) / DT)
      over = Math.max(over, deg(b))
    }))
    expect(fastest).toBeLessThan(1)
    expect(jerk).toBeLessThan(3)
    expect(over).toBeLessThan(81)
    s.beings.forEach((b) => expect(deg(b)).toBeCloseTo(80, 0))
  })

  it('takes two to five seconds to come up', () => {
    let from = -1, to = -1
    run([{ ...walker, day: [{ kind: 'wait', seconds: 99 }] }], 40, (t) => ({ ...quiet(), voyager: t > 10 ? { x: 0, y: 0, z: -14 } : null }), (st) => {
      const b = st.beings[0]!
      if (from < 0 && b.tilt > LEAN.rest.tilt + 0.02) from = st.time
      if (to < 0 && b.tilt > LEAN.attend.tilt - 0.2) to = st.time
    })
    expect(to - from).toBeGreaterThan(2)
    expect(to - from).toBeLessThan(5)
  })

  it('comes up with the ring at the end: every body from 40 to 80, each in its own time, a few seconds apart', () => {
    const plans: BeingPlan[] = [0, 1, 2, 3, 4, 5].map((id) => ({ ...walker, id, start: { x: id * 12, z: 0 }, day: [{ kind: 'wait', seconds: 5 + id }, { kind: 'walk', to: { x: id * 12, z: 9 } }] }))
    const ring = (t: number) => Math.min(1, Math.max(0, (t - 30) / 40))
    const past = new Map<number, number>()
    const s = run(plans, 85, (t) => ({ ...quiet(), rise: ring(t) }), (st) => st.beings.forEach((b) => {
      if (st.time > 30 && b.tilt > 0 && !past.has(b.id)) past.set(b.id, st.time)
      if (st.time > 42) expect(deg(b)).toBeCloseTo(40 + 40 * ring(st.time - 2), -1)
    }))
    s.beings.forEach((b) => expect(deg(b)).toBeCloseTo(80, 0))
    const times = [...past.values()]
    expect(new Set(times).size).toBe(6)
    expect(Math.max(...times) - Math.min(...times)).toBeLessThan(6)
  })
})

it('does not change the state it is given', () => {
  const s = initPeople([walker])
  const copy = JSON.stringify(s)
  stepPeople(s, [walker], { time: DT, voyager: null, glass: null, act: 'quiet' }, DT)
  expect(JSON.stringify(s)).toBe(copy)
})
