import { newHit, Solids } from '../../src/sim/solids';
import type { Piece } from './fit';

/**
 * A cut through one piece: the visible surface where the plane crosses it drawn as white lines, and the inside
 * of its solids shaded blue, so a fit can be judged by eye. Axis is the plane's normal, in world space.
 */
export function slice(piece: Piece, axis: 'x' | 'y' | 'z', value: number, pixels = 1100): { width: number; height: number; rgb: Uint8Array } {
  const k = { x: 0, y: 1, z: 2 }[axis];
  // The picture's right and up axes.
  const [u, v] = axis === 'y' ? [0, 2] : axis === 'x' ? [2, 1] : [0, 1];
  const segments: number[] = [];
  const min = [Infinity, Infinity];
  const max = [-Infinity, -Infinity];
  for (const part of piece.parts) {
    const t = part.triangles;
    for (let i = 0; i < t.length; i += 9) {
      const hits: number[] = [];
      for (let e = 0; e < 3; e++) {
        const a = i + e * 3;
        const b = i + ((e + 1) % 3) * 3;
        const da = t[a + k]! - value;
        const db = t[b + k]! - value;
        if ((da < 0) === (db < 0)) continue;
        const f = da / (da - db);
        hits.push(t[a + u]! + (t[b + u]! - t[a + u]!) * f, t[a + v]! + (t[b + v]! - t[a + v]!) * f);
      }
      if (hits.length < 4) continue;
      segments.push(hits[0]!, hits[1]!, hits[2]!, hits[3]!);
      for (let j = 0; j < 4; j++) {
        min[j % 2] = Math.min(min[j % 2]!, hits[j]!);
        max[j % 2] = Math.max(max[j % 2]!, hits[j]!);
      }
    }
  }
  const pad = 12;
  const scale = (pixels - 2 * pad) / Math.max(max[0]! - min[0]!, max[1]! - min[1]!, 1);
  const w = Math.ceil((max[0]! - min[0]!) * scale) + 2 * pad;
  const h = Math.ceil((max[1]! - min[1]!) * scale) + 2 * pad;
  const rgb = new Uint8Array(w * h * 3).fill(18);
  const solids = new Solids([piece.solids]);
  const hit = newHit();
  const p = [0, 0, 0];
  p[k] = value;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      p[u] = min[0]! + (x - pad) / scale;
      p[v] = min[1]! + (h - 1 - y - pad) / scale;
      const d = solids.nearest(p[0]!, p[1]!, p[2]!, 1e5, hit).distance;
      const o = (y * w + x) * 3;
      if (d < 0) rgb.set([30, 70, 150], o);
      // Metre grid every 10 m, faintly.
      else if (Math.abs(p[u]! / 10 - Math.round(p[u]! / 10)) * 10 < 0.5 / scale || Math.abs(p[v]! / 10 - Math.round(p[v]! / 10)) * 10 < 0.5 / scale) rgb.set([34, 34, 34], o);
    }
  for (let i = 0; i < segments.length; i += 4) {
    const x0 = (segments[i]! - min[0]!) * scale + pad;
    const y0 = h - 1 - ((segments[i + 1]! - min[1]!) * scale + pad);
    const x1 = (segments[i + 2]! - min[0]!) * scale + pad;
    const y1 = h - 1 - ((segments[i + 3]! - min[1]!) * scale + pad);
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)) + 1;
    for (let j = 0; j <= n; j++) {
      const x = Math.round(x0 + ((x1 - x0) * j) / n);
      const y = Math.round(y0 + ((y1 - y0) * j) / n);
      if (x >= 0 && y >= 0 && x < w && y < h) rgb.set([240, 240, 230], (y * w + x) * 3);
    }
  }
  console.log(`slice ${piece.id} ${axis}=${value}: ${w}x${h}px, ${(1 / scale).toFixed(2)} m/px, ${axis === 'y' ? 'x right, z up' : axis === 'x' ? 'z right, y up' : 'x right, y up'}, from (${min[0]!.toFixed(0)}, ${min[1]!.toFixed(0)})`);
  return { width: w, height: h, rgb };
}
