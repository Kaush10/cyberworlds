import { describe, expect, it } from 'vitest';
import { STEP } from '../src/sim/game';
import { newSkiff, stepSkiff, type Helm, type SkiffEvent, type Waters } from '../src/sim/skiff';
import { FEELS } from '../src/sim/tunings';
import { newHit } from '../src/sim/solids';
import { Autopilot, FILM_START } from '../proto/feel/autopilot';
import { flySkiff } from '../proto/feel/flyers';
import { eyeJolts, type Sample } from '../proto/feel/measure';
import { report } from '../proto/feel/metrics';
import { FeelRun, openWater } from '../proto/feel/run';
import { flyV1 } from '../proto/feel/v1';

const DEG = 180 / Math.PI;

/** Flies one feel by hand on some water for a while, calling `watch` after every step. */
function fly(feel: number, waters: Waters, seconds: number, hands: (t: number, s: ReturnType<typeof newSkiff>) => Partial<Helm>, setup?: (s: ReturnType<typeof newSkiff>) => void, watch?: (s: ReturnType<typeof newSkiff>, t: number, events: SkiffEvent[]) => void) {
  const { tuning } = FEELS[feel]!;
  const s = newSkiff(0, 0, 0);
  setup?.(s);
  const events: SkiffEvent[] = [];
  for (let i = 0; i * STEP < seconds; i++) {
    const t = i * STEP;
    const step: SkiffEvent[] = [];
    stepSkiff(s, { steer: 0, throttle: 0, leap: false, surge: false, ...hands(t, s) }, waters, tuning, STEP, (e) => step.push(e));
    events.push(...step);
    watch?.(s, t, step);
  }
  return { s, events };
}

const cruising = (feel: number) => (s: ReturnType<typeof newSkiff>) => {
  s.vz = -FEELS[feel]!.tuning.cruise;
};

/** Open water with one straight quay along x = 6, facing -x. */
const quay: Waters = {
  ...openWater,
  solid(x, _y, _z, out) {
    out.distance = 6 - x;
    out.nx = -1;
    out.ny = 0;
    out.nz = 0;
    return out;
  },
};

describe.each(FEELS.map((f, i) => [f.tuning.name, i] as const))('the %s skiff', (_name, feel) => {
  const r = report(flySkiff(feel));

  it('answers the first touch of a turn within 100 ms, in heading and in lean', () => {
    expect(r.firstHeading).toBeLessThan(0.1);
    expect(r.firstLean).toBeLessThan(0.1);
  });

  it('makes a tap, a hold and a full lock three different turns', () => {
    expect(r.tap).toBeGreaterThan(4);
    expect(r.tap).toBeLessThan(20);
    expect(r.hold).toBeGreaterThan(r.tap * 3);
    expect(r.lock).toBeGreaterThan(r.hold * 3);
    // The full lock turns harder than a hold once the edge is in, not just for longer.
    expect(r.turnRate).toBeGreaterThan(FEELS[feel]!.tuning.turn * DEG * 1.2);
  });

  it('cruises between 10 and 16 m/s, and a surge reaches about 24 and gives it back', () => {
    expect(r.topSpeed).toBeGreaterThan(10);
    expect(r.topSpeed).toBeLessThan(16);
    let peak = 0;
    const after = fly(feel, openWater, 9, (t) => ({ throttle: 1, surge: t > 3 && t < 3.1 }), cruising(feel), (s, t) => {
      if (t > 3) peak = Math.max(peak, Math.hypot(s.vx, s.vz));
    });
    expect(peak).toBeGreaterThan(19);
    expect(peak).toBeLessThan(27);
    expect(Math.hypot(after.s.vx, after.s.vz)).toBeLessThan(FEELS[feel]!.tuning.cruise + 2.5);
  });

  it('coasts and settles: released at cruise it slows every step and stops within 60 m', () => {
    let last = Infinity;
    let rose = false;
    const { s } = fly(feel, openWater, 15, () => ({}), cruising(feel), (k) => {
      const v = Math.hypot(k.vx, k.vz);
      if (v > last + 1e-6) rose = true;
      last = v;
    });
    expect(rose).toBe(false);
    expect(Math.hypot(s.vx, s.vz)).toBeLessThan(0.5);
    expect(Math.hypot(s.x, s.z)).toBeGreaterThan(15);
    expect(Math.hypot(s.x, s.z)).toBeLessThan(60);
  });

  it('rewards strokes on the beat with more speed than a held key, and punishes rushing them', () => {
    const mean = (hands: (t: number, s: ReturnType<typeof newSkiff>) => Partial<Helm>) => {
      let sum = 0;
      let n = 0;
      fly(feel, openWater, 20, hands, cruising(feel), (s, t) => {
        if (t > 8) (sum += Math.hypot(s.vx, s.vz)), n++;
      });
      return sum / n;
    };
    const held = mean(() => ({ throttle: 1 }));
    const onBeat = mean((_t, s) => ({ throttle: s.stroke < 0.55 || s.stroke >= 0.74 ? 1 : 0 }));
    const rushed = mean((t) => ({ throttle: Math.floor(t * 8) % 2 }));
    expect(onBeat).toBeGreaterThan(held + 0.6);
    expect(rushed).toBeLessThan(onBeat - 1);
  });

  it('leaps at one press, glides as long as it is held without ever stalling, and lands keeping its speed', () => {
    let left = -1;
    let slowest = Infinity;
    let before = 0;
    let after = 0;
    let landed = -1;
    let hardest = 0;
    fly(feel, openWater, 12, (t) => ({ throttle: 1, leap: t > 2 && t < 6 }), cruising(feel), (s, t, events) => {
      if (left < 0 && s.air > 0) left = t;
      if (s.air > 0.3) slowest = Math.min(slowest, Math.hypot(s.vx, s.vz));
      if (s.air > 0) before = Math.hypot(s.vx, s.vz);
      if (events.some((e) => e.kind === 'splash')) {
        landed = t;
        hardest = Math.max(hardest, -s.vy);
        after = Math.hypot(s.vx, s.vz);
      }
    });
    expect(left - 2).toBeLessThan(0.1);
    // Held, the leap skims on low over the water; let go, it settles.
    expect(landed - left).toBeGreaterThan(1.5);
    expect(slowest).toBeGreaterThanOrEqual(FEELS[feel]!.tuning.glideFloor - 0.5);
    expect(after).toBeGreaterThan(before * 0.95);
  });

  it('opens a glide at one press from any height, and the last metres always settle', () => {
    let sinkAtWater = 0;
    fly(feel, openWater, 10, (t) => ({ leap: t > 0.4 }), (s) => {
      Object.assign(s, { y: 30, vy: 0, air: 0.5, vz: -12 });
    }, (s, _t, events) => {
      if (events.some((e) => e.kind === 'splash')) sinkAtWater = Math.max(sinkAtWater, -s.vy);
    });
    let dropped = 0;
    fly(feel, openWater, 4, () => ({}), (s) => Object.assign(s, { y: 12, vy: 0, air: 0.5, vz: -12 }), (s) => {
      if (s.y < 0.6 && s.air > 0) dropped = Math.max(dropped, -s.vy);
    });
    expect(dropped).toBeLessThan(6);
    expect(sinkAtWater).toBeLessThan(3);
  });

  it('glances off a quay in a soft slide, never a stop or a snap', () => {
    let worstStep = 0;
    let last = 0;
    let slowest = Infinity;
    let deepest = 0;
    const { s } = fly(feel, quay, 4, () => ({ throttle: 1, steer: 0 }), (k) => {
      // Cruising at 25 degrees into the quay.
      k.yaw = -0.44;
      k.vx = Math.sin(0.44) * FEELS[feel]!.tuning.cruise;
      k.vz = -Math.cos(0.44) * FEELS[feel]!.tuning.cruise;
      k.x = 0;
    }, (k, t) => {
      const v = Math.hypot(k.vx, k.vz);
      if (t > 0) worstStep = Math.max(worstStep, last - v);
      last = v;
      slowest = Math.min(slowest, v);
      deepest = Math.max(deepest, k.x - (6 - 0.8));
    });
    expect(slowest).toBeGreaterThan(FEELS[feel]!.tuning.cruise * 0.55);
    // A snap is a lot of speed lost in one step: at most a deceleration of 3 g here.
    expect(worstStep / STEP).toBeLessThan(30);
    expect(deepest).toBeLessThan(0.05);
    // It ends up running along the quay.
    expect(Math.abs(s.vx)).toBeLessThan(Math.abs(s.vz) * 0.3);
  });

  it('leans into a turn, and the pilot shifts weight and looks into it before the hull has turned far', () => {
    let lookFirst = -1;
    let turnedAtLook = 0;
    const { s } = fly(feel, openWater, 2, (t) => ({ throttle: 1, steer: t > 0.5 ? 1 : 0 }), cruising(feel), (k, t) => {
      if (lookFirst < 0 && k.pilot.look.value < -0.1) {
        lookFirst = t;
        turnedAtLook = Math.abs(k.yaw) * DEG;
      }
    });
    expect(s.roll.value).toBeLessThan(-0.1);
    expect(s.pilot.lean.value).toBeLessThan(-0.05);
    expect(lookFirst - 0.5).toBeLessThan(0.15);
    expect(turnedAtLook).toBeLessThan(10);
  });

  it('braces on landing', () => {
    let crouch = 0;
    fly(feel, openWater, 3, () => ({}), (s) => Object.assign(s, { y: 3, vy: -2, air: 0.5, vz: -12 }), (s) => (crouch = Math.max(crouch, s.pilot.crouch.value)));
    expect(crouch).toBeGreaterThan(0.25);
  });
});

describe('the camera', () => {
  it('keeps up with a held turn where version one trailed it, and frames the boat at about a fifth of the height', () => {
    const v1 = report(flyV1);
    expect(v1.cameraLead).toBeLessThan(-20);
    for (let feel = 0; feel < 3; feel++) {
      const r = report(flySkiff(feel));
      expect(r.cameraLead).toBeGreaterThan(-5);
      expect(r.firstCamera).toBeLessThan(v1.firstCamera);
      expect(r.size).toBeGreaterThan(0.2);
      expect(r.size).toBeLessThan(0.32);
      expect(r.horizonTilted).toBeLessThan(0.05);
    }
  });

  it('flies the filmed course without clipping stone or water, without a jerk, and holds the boat in frame', () => {
    const hit = newHit();
    for (let feel = 0; feel < 3; feel++) {
      const run = new FeelRun(feel);
      run.reset(FILM_START);
      const c = FEELS[feel]!.tuning.cruise;
      run.skiff.vx = -Math.sin(FILM_START.yaw) * c;
      run.skiff.vz = -Math.cos(FILM_START.yaw) * c;
      const pilot = new Autopilot();
      const samples: Sample[] = [];
      let closest = Infinity;
      let lowest = Infinity;
      let rings = 0;
      for (let i = 0; i < 20 * 60; i++) {
        const events = run.advance(1 / 60, pilot.read(run));
        rings += events.filter((e) => e.kind === 'ring').length;
        const v = run.sample().view;
        closest = Math.min(closest, run.waters.solid(v.position.x, v.position.y, v.position.z, hit).distance);
        lowest = Math.min(lowest, v.position.y);
        samples.push({ t: i / 60, px: v.position.x, py: v.position.y, pz: v.position.z, lx: v.look.x, ly: v.look.y, lz: v.look.z, camYaw: Math.atan2(-(v.look.x - v.position.x), -(v.look.z - v.position.z)) } as Sample);
      }
      const jolts = eyeJolts(samples);
      expect(closest, FEELS[feel]!.tuning.name).toBeGreaterThan(0.3);
      expect(lowest).toBeGreaterThan(0.5);
      expect(jolts.jerk).toBeLessThan(1000);
      expect(jolts.gazeAccel).toBeLessThan(12);
      expect(rings).toBeGreaterThan(0);
    }
  });
});

describe('the measure', () => {
  it('reads version one as the owner felt it: fast, slow to show a turn, a camera that trails', () => {
    const v1 = report(flyV1);
    expect(v1.topSpeed).toBeGreaterThan(30);
    expect(v1.firstHeading).toBeGreaterThan(0.1);
    expect(v1.coastDistance).toBeGreaterThan(100);
  });
});
