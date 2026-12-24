import { describe, expect, it } from 'vitest';
import { fromShell, morphWeights, PARTS, type ShellPose, SLIT_DEFAULT, slitAxis, slitDirection } from '../src/voyager/pose';

const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i]!, 0);

describe('Voyager pose', () => {
  it('shows each form exactly when it is the whole blend', () => {
    expect(morphWeights({ water: 1, flight: 0, rest: 0 })).toEqual([0, 0, 0, 0, 0]);
    expect(morphWeights({ water: 0, flight: 1, rest: 0 })).toEqual([1, 0, 0, 0, 0]);
    expect(morphWeights({ water: 0, flight: 0, rest: 1 })).toEqual([0, 1, 0, 0, 0]);
  });

  it('passes through the designed half-way form at the middle of an edge', () => {
    // with w = f = 1/2 the patch is W/4 + F/4 + C/2, and C was built as 2 Mid - (W + F)/2, which leaves Mid
    expect(morphWeights({ water: 1, flight: 1, rest: 0 })).toEqual([0.25, 0, 0.5, 0, 0]);
  });

  it('treats any mix as a mix: the weights of the base and the targets sum to one', () => {
    const [f2, r2, wf, fr, rw] = morphWeights({ water: 2, flight: 3, rest: 5 });
    const w = 0.2;
    expect(w * w + f2! + r2! + wf! + fr! + rw!).toBeCloseTo(1, 12);
  });

  it('faces the slit aft and upright by default, and keeps its axis on the sphere', () => {
    const d = slitDirection({ ...SLIT_DEFAULT, pitch: 0 });
    expect(d[2]).toBeCloseTo(1);
    for (const slit of [SLIT_DEFAULT, { ...SLIT_DEFAULT, yaw: 2.1, pitch: 0.7, roll: 0.9 }]) {
      expect(dot(slitDirection(slit), slitAxis(slit))).toBeCloseTo(0, 12);
      expect(Math.hypot(...slitAxis(slit))).toBeCloseTo(1, 12);
    }
  });

  it("takes the movement's pose as it comes, with the slit relative to the heading", () => {
    const still = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 };
    const shell: ShellPose & { mood: string } = {
      form: { water: 0.2, flight: 0.8, rest: 0 },
      offsets: Object.fromEntries(PARTS.map((p) => [p, { ...still, y: p === 'core' ? 0.3 : 0 }])) as ShellPose['offsets'],
      slit: { yaw: 0, pitch: 0, width: 0.6, glow: 0.7 },
      mood: 'calm',
    };
    const p = fromShell(shell, 0.5);
    expect(p.form).toEqual(shell.form);
    expect(p.offsets.core?.y).toBe(0.3);
    expect(p.history).toBe(0.5);
    expect(p.slit.light).toBe(0.7);
    // yaw 0 looks ahead, down -Z; a quarter turn looks to port, -X
    const ahead = slitDirection(p.slit);
    expect(ahead[2]).toBeCloseTo(-1);
    const port = slitDirection(fromShell({ ...shell, slit: { ...shell.slit, yaw: Math.PI / 2 } }).slit);
    expect(port[0]).toBeCloseTo(-1);
    // the movement's resting width is the model's resting slit
    expect(p.slit.width).toBeCloseTo(SLIT_DEFAULT.width);
    expect(p.slit.length).toBeCloseTo(SLIT_DEFAULT.length);
  });
});
