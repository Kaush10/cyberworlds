import type { WorldSave } from './save';
import { dist, type Vec3 } from './space';
import type { VoyagerState } from './voyager';

export interface Trail {
  name: string;
  inscription: string;
  hint: string;
  stone: Vec3;
  radius: number;
  rings: readonly Vec3[];
}

/** A gate counts only when the path through its plane passes inside the rim, going down the course. */
function crosses(trail: Trail, index: number, from: Vec3, to: Vec3): boolean {
  const centre = trail.rings[index]!;
  const a = trail.rings[Math.max(0, index - 1)]!;
  const b = trail.rings[Math.min(index + 1, trail.rings.length - 1)]!;
  const dx = b.x - a.x, dz = b.z - a.z;
  const start = dx * (from.x - centre.x) + dz * (from.z - centre.z);
  const end = dx * (to.x - centre.x) + dz * (to.z - centre.z);
  if (start >= 0 || end < 0) return false;
  const t = start / (start - end);
  const x = from.x + t * (to.x - from.x) - centre.x;
  const y = from.y + t * (to.y - from.y) - centre.y;
  const z = from.z + t * (to.z - from.z) - centre.z;
  return x * x + y * y + z * z <= trail.radius ** 2;
}

/** The inscription and the finish persist. An unfinished run belongs only to the current flight. */
export class Resonance {
  memory: boolean;
  complete: boolean;
  count = 0;
  near = false;
  lit = -10;
  passed = -10;

  constructor(readonly trail: Trail, saved?: Partial<WorldSave>) {
    this.memory = !!saved?.inscription;
    this.complete = !!saved?.ringRun;
  }

  /** Returns zero for the monolith, or the number of the ring struck. */
  step(from: Vec3, v: VoyagerState, time: number): number | undefined {
    const { trail } = this;
    const flying = v.mode === 'skim' || v.mode === 'lift' || v.mode === 'fold';
    this.near = flying && dist(v.at, trail.stone) < trail.radius * 3;
    if (this.count && (!flying || time - this.passed > (this.count === trail.rings.length ? 2 : 12))) this.count = 0;
    if (!flying) return;
    if (this.near && v.signal.pulse && time - this.lit > 1) {
      this.lit = time;
      this.memory = true;
      return 0;
    }
    if (this.count === trail.rings.length || !crosses(trail, this.count, from, v.at)) return;
    this.passed = time;
    if (++this.count === trail.rings.length) this.complete = true;
    const kick = 7 + this.count * 2;
    const b = v.body;
    b.surge = kick;
    b.vx -= Math.sin(b.yaw) * kick;
    b.vz -= Math.cos(b.yaw) * kick;
    return this.count;
  }
}
