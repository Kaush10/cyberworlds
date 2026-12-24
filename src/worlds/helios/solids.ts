import { add, clamp, eulerOf, qRot, v3, type Quat, type Vec3 } from '../../sim/world/space';
import type { Shape, Solid } from '../../sim/world/types';
import type { SetName, WorldInfo } from './shape';

/** The picture's own files, which the rules read too, and the boxes solids.py cut from the kit's pieces. */
export interface HeliosFiles {
  info: WorldInfo;
  bin: ArrayBuffer;
  /** For each piece of the kit a body can touch: centre and size of every box, in the piece's own metres. */
  kit: Readonly<Record<string, readonly (readonly number[])[]>>;
}

/** The ball: its middle, its radius, the last gap, and the belly it was never closed over. Metres; assets/blender/helios/plan.py. */
export const BALL = v3(0, 820, 0);
export const RADIUS = 600;
export const GAP = 150;
const BELLY = (-36 * Math.PI) / 180;
/** The core inside each half, and how far down it reaches. */
const CORE = { r: 390, top: (-20 * Math.PI) / 180 };
/** Where each jaw's housing begins while the gap is shut. */
export const JAW = 1150;

/** The least a box must measure, on its middle side and on its longest, to stop a body. */
const LEAST = { middle: 1, most: 2.4 };
/** How thick a bare face of the lathe is taken to be, below what is seen. */
const FACE = 1;

/** What part of the rules each set of the picture belongs to: what stands, what each half carries, what the jaws drive back, and what goes when the halves part. */
export type SolidGroup = 'bowl' | 'ballW' | 'ballE' | 'armW' | 'armE' | 'gap' | 'beat';
const GROUP: Partial<Record<SetName, SolidGroup>> = {
  bowl: 'bowl', hammers: 'bowl', landing: 'bowl', pier: 'bowl', skin: 'ballW', tally: 'bowl', rim: 'bowl', rest: 'bowl', arms: 'bowl', lip: 'bowl',
  ballW: 'ballW', clawW: 'ballW', ballE: 'ballE', clawE: 'ballE', armW: 'armW', armE: 'armE', gap: 'gap', beat: 'beat',
};

const turned = (q: Quat): Vec3 => eulerOf(qRot(q, v3(1, 0, 0)), qRot(q, v3(0, 1, 0)), qRot(q, v3(0, 0, 1)));

/** Every box of the picture's sets that is big enough to stop a body, by the part it belongs to. */
export function boxesOf({ info, bin }: HeliosFiles): Record<SolidGroup, Solid[]> {
  const out: Record<SolidGroup, Solid[]> = { bowl: [], ballW: [], ballE: [], armW: [], armE: [], gap: [], beat: [] };
  for (const s of info.sets) {
    const group = GROUP[s.set];
    if (!group) continue;
    const at = new Float32Array(bin, s.at[0], s.at[1]);
    const size = new Float32Array(bin, s.size[0], s.size[1]);
    const quat = new Int16Array(bin, s.quat[0], s.quat[1]);
    for (let i = 0; i < s.n; i++) {
      const [a, b, c] = [size[i * 3]!, size[i * 3 + 1]!, size[i * 3 + 2]!];
      const [, middle, most] = [a, b, c].sort((x, y) => x - y) as [number, number, number];
      if (middle < LEAST.middle || most < LEAST.most) continue;
      const q = { x: quat[i * 4]! / 32767, y: quat[i * 4 + 1]! / 32767, z: quat[i * 4 + 2]! / 32767, w: quat[i * 4 + 3]! / 32767 };
      out[group].push({ at: v3(at[i * 3]!, at[i * 3 + 1]!, at[i * 3 + 2]!), size: v3(a, b, c), rot: turned(q), is: s.set });
    }
  }
  return out;
}

/** The boxes of one piece of the kit where it stands: turned about the upright, scaled along its own axes. */
export function piece(kit: HeliosFiles['kit'], name: string, at: Vec3, yaw: number, k: Vec3 = v3(1, 1, 1)): Solid[] {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  return (kit[name] ?? []).map(([x, y, z, sx, sy, sz]) => {
    const [lx, ly, lz] = [x! * k.x, y! * k.y, z! * k.z];
    return { at: add(at, v3(lx * c + lz * s, ly, -lx * s + lz * c)), size: v3(sx! * k.x, sy! * k.y, sz! * k.z), rot: v3(0, yaw, 0), is: name };
  });
}

/** The pieces of the kit the picture places, by the part each belongs to; the rams are left to the story, which lifts them. */
export function piecesOf({ info, bin, kit }: HeliosFiles): Record<SolidGroup, Solid[]> {
  const out: Record<SolidGroup, Solid[]> = { bowl: [], ballW: [], ballE: [], armW: [], armE: [], gap: [], beat: [] };
  for (const p of info.parts) {
    const group = GROUP[p.set];
    if (!group || !kit[p.part]) continue;
    out[group].push(...piece(kit, p.part, v3(...p.at), p.yaw, v3(...p.scale)));
  }
  const { houses } = info;
  const at = new Float32Array(bin, houses.at[0], houses.at[1]);
  const yaw = new Float32Array(bin, houses.yaw[0], houses.yaw[1]);
  const scale = new Float32Array(bin, houses.scale[0], houses.scale[1]);
  const kind = new Uint8Array(bin, houses.kind[0], houses.kind[1]);
  for (let h = 0; h < houses.n; h++)
    out.bowl.push(...piece(kit, houses.kinds[kind[h]!]!, v3(at[h * 3]!, at[h * 3 + 1]!, at[h * 3 + 2]!), yaw[h]!, v3(scale[h * 3]!, scale[h * 3 + 1]!, scale[h * 3 + 2]!)));
  return out;
}

/** Metres from a point (r out, y up) to a segment of a profile, and the way out, as [distance, dr, dy]. */
function toSegment(r: number, y: number, a: readonly number[], b: readonly number[]): [number, number, number] {
  const [dr, dy] = [b[0]! - a[0]!, b[1]! - a[1]!];
  const k = clamp(((r - a[0]!) * dr + (y - a[1]!) * dy) / (dr * dr + dy * dy || 1), 0, 1);
  const [ox, oy] = [r - a[0]! - dr * k, y - a[1]! - dy * k];
  return [Math.hypot(ox, oy), ox, oy];
}

/**
 * Every ring the picture turns on its lathe, as one body: each profile a face `FACE` thick, laid under what is seen, swept
 * round the bowl or the part of it the ring goes round.
 */
export function lathe(rings: WorldInfo['rings'], is: string): Shape {
  const profiles = rings.map((r) => ({ prof: r.prof.map(([pr, y]) => [pr, y - FACE] as const), whole: r.a1 - r.a0 > 6.28, a0: r.a0, a1: r.a1 }));
  const reach = Math.max(...rings.flatMap((r) => r.prof.map(([pr]) => pr)));
  const [lo, hi] = [Math.min(...rings.flatMap((r) => r.prof.map(([, y]) => y))), Math.max(...rings.flatMap((r) => r.prof.map(([, y]) => y)))];
  return {
    is,
    at: v3(0, (lo + hi) / 2, 0),
    radius: Math.hypot(reach, (hi - lo) / 2) + FACE,
    near(p, out) {
      const r = Math.hypot(p.x, p.z);
      // Clockwise from north, as the design counts round the bowl.
      const a = (Math.atan2(p.x, -p.z) + 2 * Math.PI) % (2 * Math.PI);
      let best = Infinity, nr = 0, ny = 1;
      for (const { prof, whole, a0, a1 } of profiles) {
        if (!whole && (a < a0 || a > a1)) continue;
        for (let i = 1; i < prof.length; i++) {
          const [d, dr, dy] = toSegment(r, p.y, prof[i - 1]!, prof[i]!);
          if (d < best) [best, nr, ny] = [d, dr, dy];
        }
      }
      const l = Math.hypot(nr, ny) || 1;
      Object.assign(out, v3(((nr / l) * p.x) / (r || 1), ny / l || (l ? 0 : 1), ((nr / l) * p.z) / (r || 1)));
      return best - FACE;
    },
  };
}

/** One half of the ball where it stood before the jaws pulled: its plates and lining, cut at the gap and open under its belly, and the core inside. */
export function half(side: -1 | 1): Shape {
  const far = (q: Vec3): number => {
    const r = Math.hypot(q.x, q.y, q.z);
    const lat = Math.asin(clamp(q.y / r, -1, 1));
    const gap = GAP / 2 - side * q.x;
    const plates = Math.max(Math.abs(r - (RADIUS - 2)) - 3.5, gap, r * Math.sin(BELLY - lat));
    const core = Math.max(Math.abs(r - CORE.r) - 3, gap, r * Math.sin(lat - CORE.top));
    return Math.min(plates, core);
  };
  const e = 0.5;
  return {
    is: 'plate',
    at: add(BALL, v3(side * RADIUS * 0.5, 0, 0)),
    radius: RADIUS * 1.15,
    near(p, out) {
      const q = v3(p.x - BALL.x, p.y - BALL.y, p.z - BALL.z);
      const d = far(q);
      const n = v3(far(v3(q.x + e, q.y, q.z)) - far(v3(q.x - e, q.y, q.z)), far(v3(q.x, q.y + e, q.z)) - far(v3(q.x, q.y - e, q.z)), far(v3(q.x, q.y, q.z + e)) - far(v3(q.x, q.y, q.z - e)));
      const l = Math.hypot(n.x, n.y, n.z) || 1;
      Object.assign(out, v3(n.x / l, n.y / l, n.z / l));
      return d;
    },
  };
}

/** A housing's leg, round, from its pin to its foot on a terrace. */
export function leg(a: Vec3, b: Vec3, r: number): Shape {
  const d = v3(b.x - a.x, b.y - a.y, b.z - a.z);
  const long2 = d.x * d.x + d.y * d.y + d.z * d.z;
  return {
    is: 'leg',
    at: v3((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2),
    radius: Math.sqrt(long2) / 2 + r,
    near(p, out) {
      const k = clamp(((p.x - a.x) * d.x + (p.y - a.y) * d.y + (p.z - a.z) * d.z) / long2, 0, 1);
      const o = v3(p.x - a.x - d.x * k, p.y - a.y - d.y * k, p.z - a.z - d.z * k);
      const l = Math.hypot(o.x, o.y, o.z) || 1;
      Object.assign(out, v3(o.x / l, o.y / l, o.z / l));
      return l - r;
    },
  };
}
