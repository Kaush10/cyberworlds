/** Seconds from one blow to the next. Everything in the forge that moves, shines or sounds keeps this count. */
export const BEAT = 1.5;

/** The slack is taken up half a second before contact. The dogs lock, then release. */
export function brace(beat: number): number {
  const f = beat - Math.floor(beat);
  return Math.max(0, Math.min(1, (f - 0.48) / 0.19, (0.97 - f) / 0.14));
}

/** How far down whatever strikes on the beat is: 1 as it lands, let back up in more than half the beat, 0 while it hangs, then driven down. */
export function stroke(beat: number): number {
  const f = beat - Math.floor(beat);
  if (f > 0.71) return ((f - 0.71) / 0.29) ** 2.25;
  const t = Math.min(1, Math.max(0, (f - 0.05) / 0.51));
  return 1 - t * t * (3 - 2 * t);
}
