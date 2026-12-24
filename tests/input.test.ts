import { describe, expect, it } from 'vitest';
import { cruiseThrottle, curve, FloatingStick, radial, slew } from '../src/input/shape';

const STEER_EASE = { attack: 0.09, release: 0.055 };

/** Holds a digital target for `seconds` at a given frame rate and returns the final value. */
const hold = (from: number, target: number, seconds: number, hz: number) => {
  let v = from;
  for (let t = 0; t < seconds - 1e-9; t += 1 / hz) v = slew(v, target, 1 / hz, STEER_EASE);
  return v;
};

describe('eased digital steering', () => {
  it('reaches full lock in about 90 ms, whatever the refresh rate', () => {
    for (const hz of [30, 60, 144]) {
      expect(hold(0, 1, 0.045, hz)).toBeGreaterThan(0.3);
      expect(hold(0, 1, 0.045, hz)).toBeLessThan(0.75);
      expect(hold(0, 1, 0.1, hz)).toBe(1);
    }
  });

  it('turns a one-frame tap into a small carve rather than a full-lock twitch', () => {
    expect(slew(0, 1, 1 / 60, STEER_EASE)).toBeCloseTo(0.185, 2);
  });

  it('lets go faster than it bites', () => {
    expect(hold(1, 0, 0.055, 120)).toBe(0);
    expect(hold(0, 1, 0.055, 120)).toBeLessThan(0.7);
  });

  it('reverses instantly through zero instead of unwinding', () => {
    const v = slew(1, -1, 1 / 60, STEER_EASE);
    expect(v).toBeLessThan(0);
    expect(v).toBeCloseTo(-0.185, 2);
  });
});

describe('stick shaping', () => {
  const out = { x: 0, y: 0 };

  it('ignores drift inside the radial deadzone and starts from zero just outside it', () => {
    expect(radial(0.1, -0.1, 0.16, 0.5, out)).toEqual({ x: 0, y: 0 });
    radial(0.17, 0, 0.16, 0.5, out);
    expect(out.x).toBeGreaterThan(0);
    expect(out.x).toBeLessThan(0.01);
  });

  it('keeps the direction of a diagonal and never exceeds full deflection', () => {
    radial(1, 1, 0.16, 0.5, out);
    expect(Math.hypot(out.x, out.y)).toBeCloseTo(1, 6);
    expect(out.x).toBeCloseTo(out.y, 6);
  });

  it('is gentle near the centre for fine corrections but keeps both ends fixed', () => {
    expect(curve(0.3, 0.5)).toBeLessThan(0.3);
    expect(curve(1, 0.8)).toBe(1);
    expect(curve(-1, 0.8)).toBe(-1);
    expect(curve(0.5, 0)).toBe(0.5);
  });
});

describe('floating thumb stick', () => {
  it('reads nothing until the thumb moves past the deadzone, up is positive', () => {
    const stick = new FloatingStick(54);
    stick.start(100, 600);
    stick.move(103, 598);
    expect(stick.value).toEqual({ x: 0, y: 0 });
    stick.move(100, 546);
    expect(stick.value.y).toBeCloseTo(1, 6);
    expect(stick.value.x).toBeCloseTo(0, 6);
  });

  it('drags its centre along when the thumb runs past the rim, so reversing is quick', () => {
    const stick = new FloatingStick(54);
    stick.start(100, 600);
    stick.move(300, 600);
    expect(stick.origin.x).toBeCloseTo(246, 6);
    stick.move(246 - 54, 600);
    expect(stick.value.x).toBeCloseTo(-1, 6);
  });

  it('reads zero once lifted, and ignores stray moves after', () => {
    const stick = new FloatingStick(54);
    stick.start(0, 0);
    stick.move(40, 0);
    stick.end();
    stick.move(50, 0);
    expect(stick.value).toEqual({ x: 0, y: 0 });
  });

  it('cruises at rest, opens fully when pushed and brakes when pulled', () => {
    expect(cruiseThrottle(0)).toBeGreaterThan(0.5);
    expect(cruiseThrottle(1)).toBe(1);
    expect(cruiseThrottle(-1)).toBe(-1);
    expect(cruiseThrottle(-0.5)).toBeLessThan(0);
  });
});
