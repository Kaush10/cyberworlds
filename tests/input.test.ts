import { describe, expect, it } from 'vitest';
import {
  classifyPress,
  cruiseThrottle,
  curve,
  DeviceTracker,
  drain,
  FloatingStick,
  LOOK,
  newLook,
  pinchZoom,
  radial,
  sceneOf,
  slew,
  STEER_EASE,
  stepLook,
} from '../src/input/shape';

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

describe('free look', () => {
  it('holds wherever the player left it while the craft is at rest', () => {
    const look = newLook();
    stepLook(look, 0.8, 0.2, true, 0, 1 / 60);
    for (let i = 0; i < 600; i++) stepLook(look, 0, 0, false, 0, 1 / 60);
    expect(look.yaw).toBeCloseTo(0.8, 6);
    expect(look.pitch).toBeCloseTo(0.2, 6);
  });

  it('waits about a second once moving, then eases back behind the craft', () => {
    const look = newLook();
    stepLook(look, 1, 0, true, 20, 1 / 60);
    for (let t = 0; t < LOOK.delay - 0.05; t += 1 / 60) stepLook(look, 0, 0, false, 20, 1 / 60);
    expect(look.yaw).toBeCloseTo(1, 6);
    for (let t = 0; t < 2; t += 1 / 60) stepLook(look, 0, 0, false, 20, 1 / 60);
    expect(Math.abs(look.yaw)).toBeLessThan(0.05);
  });

  it('never drifts under a held pointer, even while flying', () => {
    const look = newLook();
    stepLook(look, 0.5, 0, true, 30, 1 / 60);
    for (let i = 0; i < 300; i++) stepLook(look, 0, 0, true, 30, 1 / 60);
    expect(look.yaw).toBeCloseTo(0.5, 6);
  });

  it('recentres the same way at 30 and 144 Hz', () => {
    const run = (hz: number) => {
      const look = newLook();
      stepLook(look, 1, 0.4, true, 20, 1 / hz);
      for (let t = 0; t < 1.5 - 1e-9; t += 1 / hz) stepLook(look, 0, 0, false, 20, 1 / hz);
      return look.yaw;
    };
    expect(run(30)).toBeCloseTo(run(144), 1);
  });

  it('wraps yaw so the way home is always the short one, and clamps pitch', () => {
    const look = newLook();
    stepLook(look, 4, 5, true, 0, 1 / 60);
    expect(look.yaw).toBeCloseTo(4 - 2 * Math.PI, 6);
    expect(look.pitch).toBe(LOOK.pitchMax);
  });
});

describe('gestures', () => {
  it('tells a click from a drag and from a long press', () => {
    expect(classifyPress(2, 0.12, 5)).toBe('tap');
    expect(classifyPress(12, 0.12, 5)).toBe('drag');
    expect(classifyPress(2, 0.8, 5)).toBe('hold');
  });

  it('pinching apart moves the photo camera in by the ratio of the spread', () => {
    expect(pinchZoom(100, 200)).toBeCloseTo(-Math.log(2), 6);
    expect(pinchZoom(200, 100)).toBeGreaterThan(0);
    expect(pinchZoom(0, 100)).toBe(0);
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

describe('photo smoothing', () => {
  it('delivers a queued drag in full and at the same pace at any frame rate', () => {
    const deliver = (hz: number, seconds: number) => {
      let queued = 1;
      let given = 0;
      for (let i = 0; i < Math.round(seconds * hz); i++) {
        const step = drain(queued, 16, 1 / hz);
        queued -= step;
        given += step;
      }
      return given;
    };
    expect(deliver(30, 0.2)).toBeCloseTo(deliver(120, 0.2), 6);
    expect(deliver(60, 1)).toBeCloseTo(1, 5);
  });
});

describe('device in use', () => {
  it('switches at once on a deliberate act', () => {
    const d = new DeviceTracker('keyboard');
    d.hear('keyboard', true, 0);
    d.hear('touch', true, 0.1);
    expect(d.device).toBe('touch');
  });

  it('ignores a faint signal while the current device is still in use', () => {
    const d = new DeviceTracker('gamepad');
    d.hear('gamepad', false, 10);
    d.hear('keyboard', false, 10.4);
    expect(d.device).toBe('gamepad');
    d.hear('keyboard', false, 12);
    expect(d.device).toBe('keyboard');
  });
});

describe('scenes', () => {
  it('maps phase and panel to what the devices should mean', () => {
    expect(sceneOf('title', 'none')).toBe('title');
    expect(sceneOf('departing', 'none')).toBe('flight');
    expect(sceneOf('playing', 'photo')).toBe('photo');
    expect(sceneOf('playing', 'atlas')).toBe('panel');
    expect(sceneOf('epilogue', 'none')).toBe('epilogue');
  });
});
