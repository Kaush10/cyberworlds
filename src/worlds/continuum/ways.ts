import type { Shape } from './shape';
import { marks } from './weir';

export interface Footing {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

/** A line people walk: the lip itself, or a path worn along the terraces. */
export class Way {
  readonly length: number;
  private hint = 0;

  /** `at` holds place after place in the engine's axes, `run` the metres walked to each. */
  constructor(private readonly at: Float32Array, private readonly run: Float32Array) {
    this.length = run[run.length - 1]!;
  }

  /** The ground `u` metres along and `w` to the right of the way. */
  on(u: number, w: number, to: Footing) {
    const { at, run } = this;
    let i = this.hint;
    if (run[i]! > u) i = 0;
    while (i < run.length - 2 && run[i + 1]! < u) i++;
    this.hint = i;
    const t = (u - run[i]!) / (run[i + 1]! - run[i]! || 1);
    const [a, b] = [i * 3, i * 3 + 3];
    const [dx, dz] = [at[b]! - at[a]!, at[b + 2]! - at[a + 2]!];
    const d = Math.hypot(dx, dz) || 1;
    to.x = at[a]! + dx * t - (dz / d) * w;
    to.y = at[a + 1]! + (at[b + 1]! - at[a + 1]!) * t;
    to.z = at[a + 2]! + dz * t + (dx / d) * w;
    to.yaw = Math.atan2(-dz, dx);
  }
}

function way(points: readonly (readonly [number, number, number])[]): Way {
  const run = new Float32Array(points.length);
  for (let i = 1; i < points.length; i++) run[i] = run[i - 1]! + Math.hypot(points[i]![0] - points[i - 1]![0], points[i]![2] - points[i - 1]![2]);
  return new Way(new Float32Array(points.flat()), run);
}

/** The rounds the compasses walk on the plan, once each. */
function rounds(shape: Shape): Way[] {
  const a = shape.floats('folk.pairs');
  return Array.from({ length: a.length / 3 }, (_, i) => {
    const [x, y, r] = [a[i * 3]!, a[i * 3 + 1]!, a[i * 3 + 2]!];
    const n = 48;
    return way(Array.from({ length: n + 1 }, (_, k) => [x + r * Math.cos((k / n) * 2 * Math.PI), 12.06, -(y + r * Math.sin((k / n) * 2 * Math.PI))] as const));
  });
}

/** Every way there is: first the lip, then the paths in the order the scripts found them, then the rounds on the plan. */
export function ways(shape: Shape): Way[] {
  const at = shape.floats('paths.at');
  const ends = shape.read('paths.ends');
  let from = 0;
  return [way(marks(700, 1).map((q) => [q.at.x, -0.22, -q.at.y])), ...Array.from(ends, (end) => {
    const p = Array.from({ length: end - from }, (_, i) => [at[(from + i) * 3]!, at[(from + i) * 3 + 2]! - 0.3, -at[(from + i) * 3 + 1]!] as const);
    from = end;
    return way(p);
  }), ...rounds(shape)];
}
