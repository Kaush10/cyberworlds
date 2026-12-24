import { describe, expect, it } from 'vitest';
import { Frame } from '../../src/sim/world/frame';
import { apply, cross, DEG, dot, eulerOf, norm, qEuler, qMul, qRot, sub, v3, type Quat, type Vec3 } from '../../src/sim/world/space';
import type { Solid, WorldPlan } from '../../src/sim/world/types';
import { buildMeridian, LEAN_AFTER, LEAN_NOW } from '../../src/worlds/meridian/plan';
import { LAKES } from '../../src/worlds/meridian/panes';
import { onRing, ringOf } from '../../src/worlds/meridian/ring';

interface OBB {
  c: Vec3;
  axes: Vec3[];
  half: number[];
  what: string;
}

function worldBoxes(plan: WorldPlan, angles: Map<string, number>, keep: (part: string, s: Solid) => boolean): OBB[] {
  const frame = new Frame(plan);
  const poses = frame.poses(angles, new Map());
  const out: OBB[] = [];
  for (const part of plan.parts)
    for (const s of part.solids) {
      if (!keep(part.id, s)) continue;
      const pose = poses.get(part.id)!;
      const q: Quat = qMul(pose.q, s.rot ? qEuler(s.rot) : { x: 0, y: 0, z: 0, w: 1 });
      out.push({ c: apply(pose, s.at), axes: [v3(1, 0, 0), v3(0, 1, 0), v3(0, 0, 1)].map((a) => qRot(q, a)), half: [s.size.x / 2, s.size.y / 2, s.size.z / 2], what: `${part.id}:${s.is}` });
    }
  return out;
}

/** Separating axes: true if the two boxes overlap by more than `slack` metres on every axis. */
function overlap(a: OBB, b: OBB, slack = 0): boolean {
  const d = sub(b.c, a.c);
  const axes = [...a.axes, ...b.axes];
  for (const p of a.axes) for (const q of b.axes) {
    const c = cross(p, q);
    if (Math.hypot(c.x, c.y, c.z) > 1e-6) axes.push(norm(c));
  }
  for (const ax of axes) {
    const ra = a.half.reduce((s, h, i) => s + h * Math.abs(dot(a.axes[i]!, ax)), 0);
    const rb = b.half.reduce((s, h, i) => s + h * Math.abs(dot(b.axes[i]!, ax)), 0);
    if (Math.abs(dot(d, ax)) > ra + rb - slack) return false;
  }
  return true;
}

describe('World I leans', () => {
  it('turns ring space into the world and back in one place', () => {
    // The design's table: the crown 1,286 high and 1,532 north now; 1,970 high and 347 north after.
    const now = onRing(0, 2000, 0);
    expect(now.y).toBeCloseTo(1286, -1);
    expect(-now.z).toBeCloseTo(1532, -1);
    const after = onRing(0, 2000, 0, -LEAN_AFTER);
    expect(after.y).toBeCloseTo(1970, -1);
    expect(-after.z).toBeCloseTo(347, -1);
    const p = v3(812, 640, -33);
    const back = ringOf(onRing(p.x, p.y, p.z));
    expect(back.x).toBeCloseTo(p.x, 6);
    expect(back.y).toBeCloseTo(p.y, 6);
    expect(back.z).toBeCloseTo(p.z, 6);
    // The rim's underside is where the design says: north = height tan(lean) + 60 / cos(lean).
    const under = onRing(0, 300, -60);
    expect(-under.z).toBeCloseTo(under.y * Math.tan(LEAN_NOW) + 60 / Math.cos(LEAN_NOW), 6);
  });

  it('builds a box turned onto any basis', () => {
    const X = norm(v3(0.3, 0.5, -0.2));
    const Y = norm(cross(v3(0, 0, 1), X));
    const Z = cross(X, Y);
    const q = qEuler(eulerOf(X, Y, Z));
    for (const [a, b] of [[v3(1, 0, 0), X], [v3(0, 1, 0), Y], [v3(0, 0, 1), Z]] as const) {
      const r = qRot(q, a);
      expect(dot(r, b)).toBeCloseTo(1, 6);
    }
  });

  it('nothing standing in the world is in the rim’s way, at any lean from 50 down to 10', () => {
    const plan = buildMeridian();
    // The rim at every lean. The mullions rest on the ribs' heads and beams at 50 (that is what holds the ring up), so
    // they need only come clear once it starts to rise.
    const ringPart = (lean: number) => (part: string, s: Solid) => part === 'ring' && (s.is === 'rim' || (lean <= 47 && (s.is === 'mullion' || s.is === 'spine')));
    const fixed = new Set(['bay', 'cradle-e', 'cradle-w', 'drive']);
    const hits: string[] = [];
    for (let lean = 50; lean >= 10; lean -= 1) {
      const angles = new Map([['ring', -lean * DEG]]);
      const ring = worldBoxes(plan, angles, ringPart(lean));
      const walls = worldBoxes(plan, angles, (part) => fixed.has(part));
      for (const r of ring) for (const w of walls) if (overlap(r, w)) hits.push(`${lean}: ${r.what} x ${w.what} at ${w.c.x.toFixed(0)},${w.c.y.toFixed(0)},${w.c.z.toFixed(0)}`);
    }
    expect(hits.slice(0, 12)).toEqual([]);
  });

  it('level now: the water on the lakes and the rain in the governor’s house, whose own floor leans as the ring does', () => {
    const plan = buildMeridian();
    const upOf = (lean: number, part: string, is: string) => {
      const boxes = worldBoxes(plan, new Map([['ring', -lean]]), (p, s) => p === part && s.is === is);
      return Math.max(...boxes.map((b) => b.axes[1]!.y));
    };
    for (const l of LAKES) if (l.slat) expect(upOf(LEAN_NOW, l.slat, 'lake'), l.id).toBeCloseTo(1, 6);
    expect(upOf(LEAN_NOW, 'landing', 'lake')).toBeCloseTo(1, 6);
    expect(upOf(LEAN_NOW, 'pool', 'house-pool')).toBeCloseTo(1, 6);
    expect(upOf(LEAN_NOW, 'governor', 'house-floor')).toBeCloseTo(Math.cos(LEAN_NOW), 6);
    expect(upOf(LEAN_AFTER, 'governor', 'house-floor')).toBeCloseTo(Math.cos(LEAN_AFTER), 6);
  });
});
