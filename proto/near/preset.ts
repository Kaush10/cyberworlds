// World I near: pale ceramic plate and salt stone, satin and worn, never poured concrete.
import type { SurfacePreset } from '../surface/surface';
import { WORLDS } from '../surface/worlds';

export const MERIDIAN: SurfacePreset = {
  ...WORLDS[1]!.surface,
  // Bone ceramic: a narrow, warm ramp so the scan's blotches stay faint; satin, a little glossier where it is dense.
  body: { lo: '#a39d90', hi: '#d6d0c2', rough: [0.52, 0.34], metal: 0, tile: 3.2, relief: 0.45 },
  // Repairs and plain plates: a greyer, coarser stone laid by people with fewer means.
  second: { lo: '#77736a', hi: '#aaa497', rough: [0.85, 0.66], metal: 0, tile: 2.2, relief: 0.9 },
  // Salt: lumpy, white, dry on top.
  crust: { lo: '#8f8b80', hi: '#ebe7dd', rough: [0.95, 0.72], metal: 0, tile: 0.7, relief: 2.0 },
  fitting: { color: '#3a352e', rough: 0.5, metal: 0.7 },
  courses: [8, 10, 6],
  widths: [14, 10, 18],
  plateTint: 0.11,
  plateRough: 0.2,
  repairs: 0.05,
  runs: { color: '#5a5145', amount: 0.32, length: 6 },
  scorch: { amount: 0, height: 0, heat: '#7b4a24' },
  salt: { height: 0.45, amount: 0.8 },
  tide: { color: '#4a514a', height: 3.5, amount: 0.45 },
  bleach: 0.2,
  grime: { color: '#4d4a42', amount: 0.55 },
  wear: 1.0,
  wetness: 0,
  waterY: 0,
};
