/** Rows of [when, ...values], read smoothly between: through every row, never past it where a value turns or rests. */
export function track(rows: readonly (readonly number[])[]): { at(when: number): number[] } {
  const slope = (i: number, k: number): number => {
    const [a, b, c] = [rows[i - 1], rows[i]!, rows[i + 1]];
    if (!a || !c) return 0;
    const before = (b[k]! - a[k]!) / (b[0]! - a[0]!);
    const after = (c[k]! - b[k]!) / (c[0]! - b[0]!);
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  };
  return {
    at(when) {
      let i = 0;
      while (i < rows.length - 2 && rows[i + 1]![0]! < when) i++;
      const a = rows[i]!;
      const b = rows[i + 1]!;
      const wide = b[0]! - a[0]!;
      const t = Math.min(1, Math.max(0, (when - a[0]!) / wide));
      return a.slice(1).map((from, j) => {
        const k = j + 1;
        const to = b[k]!;
        return from * (1 + 2 * t) * (1 - t) ** 2 + to * t * t * (3 - 2 * t) + wide * (slope(i, k) * t * (1 - t) ** 2 - slope(i + 1, k) * t * t * (1 - t));
      });
    },
  };
}
