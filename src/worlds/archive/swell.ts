/** Cloudy noise in a cube that repeats: eight cells a side, four octaves, mean a half, two independent channels. */
export const CLOUD = 64;
let made: Uint8Array<ArrayBuffer> | undefined;
export function cloud(): Uint8Array<ArrayBuffer> {
  if (made) return made;
  const N = CLOUD;
  const data = new Float32Array(N * N * N * 2);
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let c = 0; c < 2; c++) {
    let gain = 1;
    for (const cells of [8, 16, 32]) {
      const v = Float32Array.from({ length: cells ** 3 }, rnd);
      const step = cells / N;
      const at = (x: number, y: number, z: number) => v[(x % cells) + cells * ((y % cells) + cells * (z % cells))]!;
      const ease = Float32Array.from({ length: N }, (_, i) => ((f) => f * f * (3 - 2 * f))((i * step) % 1));
      const base = Uint8Array.from({ length: N }, (_, i) => Math.floor(i * step));
      for (let z = 0, o = c; z < N; z++)
        for (let y = 0; y < N; y++)
          for (let x = 0; x < N; x++, o += 2) {
            const i = base[x]!, j = base[y]!, k = base[z]!;
            const u = ease[x]!, w = ease[y]!, t = ease[z]!;
            const a = (at(i, j, k) * (1 - u) + at(i + 1, j, k) * u) * (1 - w) + (at(i, j + 1, k) * (1 - u) + at(i + 1, j + 1, k) * u) * w;
            const b = (at(i, j, k + 1) * (1 - u) + at(i + 1, j, k + 1) * u) * (1 - w) + (at(i, j + 1, k + 1) * (1 - u) + at(i + 1, j + 1, k + 1) * u) * w;
            data[o]! += gain * (a * (1 - t) + b * t - 0.5);
          }
      gain *= 0.55;
    }
  }
  const rms = Math.sqrt(data.reduce((s, v) => s + v * v, 0) / data.length);
  made = Uint8Array.from(data, (v) => Math.max(0, Math.min(255, 127.5 + (v / rms) * 0.085 * 255)));
  return made;
}

/** The first channel of the noise at a place, as the picture's shaders read it. */
function n3(x: number, y: number, z: number): number {
  const data = cloud();
  const px = (x * 0.125 * CLOUD - 0.5 + CLOUD * 1024) % CLOUD;
  const py = (y * 0.125 * CLOUD - 0.5 + CLOUD * 1024) % CLOUD;
  const pz = (z * 0.125 * CLOUD - 0.5 + CLOUD * 1024) % CLOUD;
  const i0 = Math.floor(px), j0 = Math.floor(py), k0 = Math.floor(pz);
  const i1 = (i0 + 1) % CLOUD, j1 = (j0 + 1) % CLOUD, k1 = (k0 + 1) % CLOUD;
  const u = px - i0, v = py - j0, w = pz - k0;
  const c000 = data[2 * (i0 + CLOUD * (j0 + CLOUD * k0))]!;
  const c100 = data[2 * (i1 + CLOUD * (j0 + CLOUD * k0))]!;
  const c010 = data[2 * (i0 + CLOUD * (j1 + CLOUD * k0))]!;
  const c110 = data[2 * (i1 + CLOUD * (j1 + CLOUD * k0))]!;
  const c001 = data[2 * (i0 + CLOUD * (j0 + CLOUD * k1))]!;
  const c101 = data[2 * (i1 + CLOUD * (j0 + CLOUD * k1))]!;
  const c011 = data[2 * (i0 + CLOUD * (j1 + CLOUD * k1))]!;
  const c111 = data[2 * (i1 + CLOUD * (j1 + CLOUD * k1))]!;
  const a0 = c000 + (c100 - c000) * u;
  const a1 = c010 + (c110 - c010) * u;
  const b0 = c001 + (c101 - c001) * u;
  const b1 = c011 + (c111 - c011) * u;
  const a = a0 + (a1 - a0) * v;
  const b = b0 + (b1 - b0) * v;
  return (a + (b - a) * w) / 255;
}

/** The great train of the swell that comes at the machine: the way it runs over the design's plane, its length, its rate. */
export const TRAIN = { x: 0.26, y: -0.9656, long: 330 } as const;
const RATE = Math.sqrt((9.81 * 2 * Math.PI) / TRAIN.long);
/** Seconds from one crest to the next. */
export const PERIOD = (2 * Math.PI) / RATE;
/** Metres out from the wall's line at which a crest meets the machine. */
const MEETS = 290;

/** Turns of the great train that have passed a place on the machine's sea side: whole as each crest strikes it. */
export function strikes(x: number, t: number): number {
  return (RATE * t - ((2 * Math.PI) / TRAIN.long) * (TRAIN.x * x + TRAIN.y * MEETS) - (n3(x * 0.001, MEETS * 0.001, 2) - 0.5) * 16) / (2 * Math.PI);
}

/** How great the waves come there: they run in groups, from about a third of their height to a third above it. */
export function strength(x: number, t: number): number {
  const v = n3((x - TRAIN.x * t * 11) * 0.0013, (MEETS - TRAIN.y * t * 11) * 0.0013, 5);
  return 0.35 + 0.95 * Math.min(1, Math.max(0, (v - 0.36) / 0.26));
}

/** The first moment after `from` that a crest strikes the machine at `x`. */
export function nextStrike(x: number, from: number): number {
  const n = strikes(x, from);
  return from + (Math.ceil(n) - n) * PERIOD;
}

/** How high the sea stands over the drowned streets, metres. */
export const SEA = 480;

/** In place, forward or back: a square of n by n complex numbers, rows then columns. */
function fft2(re: Float64Array, im: Float64Array, n: number, sign: 1 | -1) {
  const bits = Math.log2(n);
  const cos = Float64Array.from({ length: n / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / n));
  const sin = Float64Array.from({ length: n / 2 }, (_, i) => sign * Math.sin((2 * Math.PI * i) / n));
  const back = Uint32Array.from({ length: n }, (_, i) => { let r = 0; for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b); return r; });
  const a = new Float64Array(n), b = new Float64Array(n);
  const line = (from: number, step: number) => {
    for (let i = 0; i < n; i++) { const j = from + back[i]! * step; a[i] = re[j]!; b[i] = im[j]!; }
    for (let half = 1, skip = n / 2; half < n; half *= 2, skip /= 2)
      for (let i = 0; i < n; i += half * 2)
        for (let k = 0, w = 0; k < half; k++, w += skip) {
          const p = i + k, q = p + half, c = cos[w]!, s = sin[w]!;
          const x = a[q]! * c - b[q]! * s, y = a[q]! * s + b[q]! * c;
          a[q] = a[p]! - x; b[q] = b[p]! - y; a[p]! += x; b[p]! += y;
        }
    for (let i = 0; i < n; i++) { re[from + i * step] = a[i]!; im[from + i * step] = b[i]!; }
  };
  for (let i = 0; i < n; i++) line(i * n, 1);
  for (let i = 0; i < n; i++) line(i, n);
}

export interface Swell { n: number; length: number; wind: number; height: number; seed: number; shortest: number; breaks: number; turn: number; speed: number }
/** The design's two seas laid over each other: long storm swells, and the shorter waves the wind drives across them. */
export const SWELLS: readonly [Swell, Swell] = [
  { n: 256, length: 1730, wind: 27, height: 27, seed: 5, shortest: 16, breaks: 0.5, turn: 0.31, speed: 21 },
  { n: 256, length: 610, wind: 12.5, height: 8.5, seed: 8, shortest: 4.8, breaks: 0.34, turn: -0.47, speed: 10 },
];
/** Where the wind blows, in the design's plane. */
export const WIND = Math.atan2(-0.83, 0.55);

const squares = new Map<Swell, Float32Array>();
/** One square of storm sea that repeats: height, sideways pull along and across, and foam with its trail upwind. */
export function square(s: Swell): Float32Array {
  const known = squares.get(s);
  if (known) return known;
  const { n, length } = s;
  let seed = s.seed * 7919;
  const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  const normal = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
  const l = (s.wind * s.wind) / 9.81;
  const heading = WIND - s.turn;
  const cx = Math.cos(heading), cy = Math.sin(heading);
  const hr = new Float64Array(n * n), hi = new Float64Array(n * n);
  const k1 = (i: number) => ((i < n / 2 ? i : i - n) * 2 * Math.PI) / length;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const kx = k1(i), ky = k1(j), k = Math.hypot(kx, ky);
      const x = normal(), y = normal();
      if (!k) continue;
      const c = (kx * cx + ky * cy) / k;
      const a = Math.sqrt((Math.exp(-1 / (k * l) ** 2) / k ** 4) * c * c * (c < 0 ? 0.04 : 1) * Math.exp(-(((k * s.shortest) / (2 * Math.PI)) ** 2)));
      hr[i * n + j] = a * x; hi[i * n + j] = a * y;
    }
  /** The sum of the waves, each turned by a factor of its own: real, or a quarter turn. */
  const field = (f: (kx: number, ky: number, k: number) => number, quarter: boolean) => {
    const re = new Float64Array(n * n), im = new Float64Array(n * n);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const kx = k1(i), ky = k1(j), o = i * n + j;
        const m = f(kx, ky, Math.hypot(kx, ky) || 1);
        re[o] = quarter ? -hi[o]! * m : hr[o]! * m;
        im[o] = quarter ? hr[o]! * m : hi[o]! * m;
      }
    fft2(re, im, n, 1);
    return re;
  };
  const h = field(() => 1, false);
  const q = s.height / (4 * Math.sqrt(h.reduce((a, v) => a + v * v, 0) / h.length));
  const dx = field((kx, _, k) => kx / k, true), dy = field((_, ky, k) => ky / k, true);
  const xx = field((kx, _, k) => (-kx * kx) / k, false), yy = field((_, ky, k) => (-ky * ky) / k, false), xy = field((kx, ky, k) => (-kx * ky) / k, false);
  const g = 1.25 * q;
  const broken = new Float32Array(n * n);
  for (let o = 0; o < n * n; o++) {
    const fold = (1 + g * xx[o]!) * (1 + g * yy[o]!) - (g * xy[o]!) ** 2;
    broken[o] = Math.min(1, Math.max(0, (s.breaks - fold) / 0.16));
  }
  const data = new Float32Array(n * n * 4);
  const wrap = (v: number) => ((v % n) + n) % n;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      let foam = 0;
      for (let m = 0; m < 7; m++) {
        const d = (m * n) / 190;
        foam = Math.max(foam, broken[wrap(Math.round(i + cx * d)) * n + wrap(Math.round(j + cy * d))]! * (1 - m / 7) ** 1.5);
      }
      const o = i * n + j;
      // Along x in the picture's rows.
      const at = (j * n + i) * 4;
      [h[o]! * q, dx[o]! * g, dy[o]! * g, foam].forEach((v, c) => (data[at + c] = v));
    }
  squares.set(s, data);
  return data;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (a: number, b: number, x: number) => ((t) => t * t * (3 - 2 * t))(clamp01((x - a) / (b - a)));

const READ_A = [0, 0, 0];
const READ_B = [0, 0, 0];

/** One square of the storm at a place of the design's plane: height, and the pull along and across that plane. */
function readInto(s: Swell, qx: number, qy: number, t: number, out: number[]): void {
  const data = square(s), { n } = s;
  const c = Math.cos(s.turn), k = Math.sin(s.turn), run = t * s.speed;
  const u = ((qx * c + qy * k - Math.cos(WIND - s.turn) * run) / s.length) * n - 0.5;
  const v = ((-qx * k + qy * c - Math.sin(WIND - s.turn) * run) / s.length) * n - 0.5;
  const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
  const i0 = ((i % n) + n) % n, i1 = (i0 + 1) % n;
  const j0 = ((j % n) + n) % n, j1 = (j0 + 1) % n;
  const r0 = j0 * n * 4, r1 = j1 * n * 4;
  const o00 = r0 + i0 * 4, o10 = r0 + i1 * 4, o01 = r1 + i0 * 4, o11 = r1 + i1 * 4;
  const u0 = 1 - fu, v0 = 1 - fv;
  const w00 = u0 * v0, w10 = fu * v0, w01 = u0 * fv, w11 = fu * fv;
  const h = data[o00]! * w00 + data[o10]! * w10 + data[o01]! * w01 + data[o11]! * w11;
  const dx = data[o00 + 1]! * w00 + data[o10 + 1]! * w10 + data[o01 + 1]! * w01 + data[o11 + 1]! * w11;
  const dy = data[o00 + 2]! * w00 + data[o10 + 2]! * w10 + data[o01 + 2]! * w01 + data[o11 + 2]! * w11;
  out[0] = h;
  out[1] = dx * c - dy * k;
  out[2] = dx * k + dy * c;
}

/** Metres out from the wall, or from the machine that stands in its breach. */
function offshore(x: number, y: number): number {
  return y - (-20 + (140 - (x * x) / 26000) * ease(720, 910, Math.abs(x)));
}

/**
 * How high the red sea stands at a place of the world, metres: the sum its picture is drawn from, wave for wave.
 * `z` runs into the city; there is no sea behind the wall's line.
 */
export function seaAt(x: number, z: number, t: number, calm = 0): number {
  let qx = x, qy = -z, waves = 0;
  // The crests lean: find the water that has been drawn to stand here.
  for (let k = 0; k < 3; k++) {
    readInto(SWELLS[0], qx, qy, t, READ_A);
    readInto(SWELLS[1], qx, qy, t, READ_B);
    const near = clamp01(offshore(qx, qy) / 60);
    waves = READ_A[0]! + READ_B[0]!;
    qx = x - (READ_A[1]! + READ_B[1]!) * near;
    qy = -z - (READ_A[2]! + READ_B[2]!) * near;
  }
  const turns = 2 * Math.PI * ((RATE * t - ((2 * Math.PI) / TRAIN.long) * (TRAIN.x * qx + TRAIN.y * qy) - (n3(qx * 0.001, qy * 0.001, 2) - 0.5) * 16) / (2 * Math.PI));
  const bunch = 0.35 + 0.95 * clamp01((n3((qx - TRAIN.x * t * 11) * 0.0013, (qy - TRAIN.y * t * 11) * 0.0013, 5) - 0.36) / 0.26);
  const bend = (n3(qx * 0.0017, qy * 0.0017, 9) - 0.5) * 14;
  const a = 0.5 + 0.5 * Math.cos(turns);
  const b = 0.5 + 0.5 * Math.cos(0.0331 * (-0.17 * qx - 0.985 * qy) - 0.57 * t + bend);
  const c = 0.5 + 0.5 * Math.cos(0.0571 * (0.58 * qx - 0.814 * qy) - 0.748 * t - bend * 1.3);
  const roll = ((a ** 2.4 - 0.34) * 31 * bunch + (b ** 1.8 - 0.4) * 11 + (c ** 1.5 - 0.42) * 4.5) * (1 - 0.5 * calm);
  const hull = (1 - ease(700, 900, Math.abs(qx))) * (1 - ease(290, 520, qy));
  const shoulder = Math.exp(-Math.max(offshore(qx, qy), 0) / 170) * clamp01((1250 - Math.abs(qx)) / 400);
  const pulse = 17 + 9 * Math.sin(qx * 0.011 + t * 0.23) + 6 * Math.sin(qx * 0.031 + 1 - t * 0.5);
  const heave = (n3((qx - 0.55 * t * 7) * 0.045, (qy + 0.83 * t * 7) * 0.045, t * 0.03) - 0.5) * 34;
  return SEA + waves * (0.55 - 0.15 * calm) + roll * (1 + 0.2 * hull) + hull * 7 + shoulder * pulse * (1 - 0.45 * calm) + heave;
}
