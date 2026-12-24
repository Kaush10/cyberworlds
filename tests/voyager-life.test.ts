import { describe, expect, it } from 'vitest';
import { between, during, Life, momentOf, MOMENTS } from '../src/voyager/life';
import { PARTS, pose, type VoyagerPose } from '../src/voyager/pose';

const calm = pose({ water: 1 });
const DT = 1 / 60;
const run = (life: Life, moment: Parameters<Life['step']>[1], seconds: number): VoyagerPose => {
  let p = calm;
  for (let i = 0; i < Math.round(seconds / DT); i++) p = life.step(calm, moment, DT);
  return p;
};
/** How far one pose holds the body from another, summed over the forms, the parts and the lean. */
const apart = (a: VoyagerPose, b: VoyagerPose): number => {
  const d = between(a, b, 1);
  const from = between(a, b, 0);
  const sum = (x: object, y: object) => Object.values(x).reduce((s: number, v: number, i) => s + Math.abs(v - Object.values(y)[i]), 0);
  return sum(d.form, from.form) + sum(d.lean!, from.lean!) + PARTS.reduce((s, p) => s + sum(d.offsets[p]!, from.offsets[p]!), 0);
};

describe('Voyager life', () => {
  it('holds a posture for each moment that no other moment shares', () => {
    const held = MOMENTS.map((m) => during(m, 1.2, { yaw: 1.1, pitch: 0 }));
    for (let i = 0; i < held.length; i++) for (let j = 0; j < i; j++) expect(apart(held[i]!, held[j]!), `${MOMENTS[i]} and ${MOMENTS[j]}`).toBeGreaterThan(0.6);
  });

  it('leaves the pose the movement gives alone when nothing moves it', () => {
    expect(new Life().step(calm, null, DT)).toBe(calm);
  });

  it('takes a moment up and lets it go again without a jump', () => {
    for (const moment of MOMENTS) {
      const life = new Life();
      let was = life.step(calm, null, DT);
      for (let i = 0; i < 360; i++) {
        const now = life.step(calm, i < 120 ? moment : null, DT);
        expect(apart(was, now), `${moment} at frame ${i}`).toBeLessThan(0.75);
        was = now;
      }
      expect(apart(was, calm), moment).toBeLessThan(0.01);
    }
  });

  it('shows a brace even though the dip that calls for it lasts four frames', () => {
    const life = new Life();
    run(life, 'brace', 0.06);
    const crouched = run(life, null, 0.1);
    expect(crouched.lean!.y).toBeLessThan(-0.2);
    expect(apart(run(life, null, 3), calm)).toBeLessThan(0.01);
  });

  it('answers what the movement and the world report, and what threatens it first', () => {
    expect(momentOf({ mood: 'afraid', dip: 0 })).toBe('afraid');
    expect(momentOf({ mood: 'grieving', dip: 0 })).toBe('mourn');
    expect(momentOf({ mood: 'resting', dip: 0 })).toBe('breathe');
    expect(momentOf({ mood: 'curious', dip: 0.05 })).toBe('brace');
    expect(momentOf({ mood: 'calm', dip: 0, warmth: 1 })).toBe('heat');
    expect(momentOf({ mood: 'calm', dip: 0, warmth: -1 })).toBe('cold');
    expect(momentOf({ mood: 'swift', dip: 0 })).toBeNull();
  });
});
