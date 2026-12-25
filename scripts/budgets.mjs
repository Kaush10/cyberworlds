// Keep 300,000 triangles free even on a frame that refreshes every reflection and shadow.
export const TRIANGLES = 2_200_000;

const sorted = values => [...values].sort((a, b) => a - b);
const middle = values => values[Math.floor(values.length / 2)];

export function measure(...scenes) {
  const ms = sorted(scenes.flat());
  const mean = ms.reduce((sum, dt) => sum + dt, 0) / ms.length;
  // A whole-millisecond clock reports a steady 60 Hz as 17, 17, 16.
  // Six consecutive frames span 100 ms. Keep the individual intervals for the gate.
  const periods = scenes.flatMap(samples => samples.slice(5).map((_, i) =>
    samples.slice(i, i + 6).reduce((sum, dt) => sum + dt, 0) / 6));
  return { frames: ms.length, mean, median: middle(ms), p95: ms[Math.floor(ms.length * 0.95)], cadence: middle(sorted(periods)) };
}

export function slowScenes(scenes, ultra) {
  // Allow jitter around 60 Hz. The 4K geometry sweep has four times the pixels.
  const limit = ultra ? 50 : 20;
  return Object.entries(scenes).filter(([, t]) => t.median > limit || t.p95 > 2 * limit).map(([name]) => name);
}
