import { Float32BufferAttribute, InstancedBufferGeometry } from 'three';

export type Wings = 'bird' | 'ray';
/** How fast they beat, and how deep: birds beat a while and glide a while. */
export const STROKE = { bird: { rate: 5, deep: '0.44 * smoothstep(0.3, 0.9, sin(stroke * 0.18))' }, ray: { rate: 2.3, deep: '0.29' } } as const;

/** A smooth line through points given as [at, value]. */
function through(points: readonly (readonly [number, number])[]): (x: number) => number {
  const lean = points.map((_, i) => {
    const a = points[Math.max(i - 1, 0)]!, b = points[Math.min(i + 1, points.length - 1)]!;
    return (b[1] - a[1]) / (b[0] - a[0]);
  });
  return (x) => {
    const i = Math.max(1, points.findIndex((p) => p[0] >= x)), [x0, y0] = points[i - 1]!, [x1, y1] = points[i]!;
    const h = x1 - x0, t = (x - x0) / h, s = 1 - t;
    return s * s * (1 + 2 * t) * y0 + t * t * (3 - 2 * t) * y1 + h * s * t * (s * lean[i - 1]! - t * lean[i]!);
  };
}

/**
 * Shares of half a span out: leading edge, trailing edge, how high the wing is carried and how thick it is, all in spans.
 * A ray has horns at its mouth and tips that hook back; its wings are its body, with a back and a belly.
 */
const PLAN = {
  bird: {
    along: 8, chord: 3, sheets: [1],
    nose: through([[0, -0.07], [0.08, -0.078], [0.42, -0.1], [0.68, -0.04], [1, 0.135]]),
    tail: through([[0, 0.07], [0.08, 0.072], [0.42, 0.024], [0.68, 0.05], [1, 0.145]]),
    high: through([[0, 0], [0.08, 0.018], [0.42, 0.108], [0.68, 0.08], [1, 0.04]]),
    thick: (a: number, c: number) => 0.05 * (1 - 0.7 * a) * Math.sqrt(c) * (1 - c),
  },
  ray: {
    along: 10, chord: 5, sheets: [1, -0.55],
    nose: (a: number) => (-5 + 9.4 * a ** 1.25 + 2.8 * a ** 7 - 1.5 * Math.exp(-(((a - 0.13) / 0.045) ** 2))) / 26,
    tail: (a: number) => (6 - 3.1 * Math.min(1, a / 0.42) ** 1.5 + 5.2 * a ** 3.2) / 26,
    high: (a: number) => 0.05 * a * a,
    thick: (a: number, c: number) => 0.125 * (1 - a) ** 1.7 * Math.sqrt(c) * (1 - c),
  },
} as const;
/** A bird's body from beak to rump: how far back, and how wide. */
const BODY = [[-0.19, 0.001], [-0.163, 0.011], [-0.132, 0.022], [-0.098, 0.019], [-0.02, 0.034], [0.08, 0.021], [0.16, 0.004]] as const;
const ROUND = 6;

/**
 * One pair of wings a metre across, nose to -z, to be drawn many times over. `aLook` says where on it a place is: the
 * share of the way out, the share from the leading edge back, and 1 on its back, -1 on its belly, 0 on a bird's body.
 * Those that never come near are cut `coarser`, that many times.
 */
export function wings(kind: Wings, coarser = 1): InstancedBufferGeometry {
  const at: number[] = [], look: number[] = [], index: number[] = [];
  const put = (x: number, y: number, z: number, ...l: [number, number, number]) => (at.push(x, y, z), look.push(...l), at.length / 3 - 1);
  const { sheets, nose, tail, high, thick } = PLAN[kind], cut = (n: number) => Math.floor(n / coarser);
  const along = cut(PLAN[kind].along), chord = cut(PLAN[kind].chord), round = cut(ROUND);
  for (const up of sheets) {
    const first = at.length / 3;
    for (let i = -along; i <= along; i++) for (let j = 0; j <= chord; j++) {
      const a = Math.abs(i / along) ** 1.15, c = (1 - Math.cos((j / chord) * Math.PI)) / 2;
      put(Math.sign(i) * a * 0.5, high(a) + up * thick(a, c), nose(a) + (tail(a) - nose(a)) * c, a, c, Math.sign(up));
    }
    for (let i = 0; i < 2 * along; i++) for (let j = 0; j < chord; j++) {
      const k = first + i * (chord + 1) + j, n = k + chord + 1;
      index.push(...(up > 0 ? [k, k + 1, n, n, k + 1, n + 1] : [k, n, k + 1, n, n + 1, k + 1]));
    }
  }
  if (kind === 'bird') {
    const first = at.length / 3;
    for (const [z, r] of BODY) for (let j = 0; j < round; j++) put(r * Math.cos((j / round) * 2 * Math.PI), r * Math.sin((j / round) * 2 * Math.PI), z, 0, 0.5, 0);
    for (let i = 0; i < BODY.length - 1; i++) for (let j = 0; j < round; j++) {
      const k = first + i * round + j, n = first + i * round + ((j + 1) % round);
      index.push(k, n, k + round, n, n + round, k + round);
    }
    const fan = [put(0, 0.004, 0.09, 0, 0.5, 0), put(-0.052, 0.002, 0.235, 0, 1, 0), put(-0.018, 0.004, 0.252, 0, 1, 0), put(0.018, 0.004, 0.252, 0, 1, 0), put(0.052, 0.002, 0.235, 0, 1, 0)];
    for (let i = 1; i < 4; i++) index.push(fan[0]!, fan[i]!, fan[i + 1]!);
  } else {
    // A whip of a tail.
    for (let k = 0; k <= 5; k++) for (const side of [-1, 1]) {
      const n = put(side * 0.0065 * (1 - k / 5.4), 0.004, 0.215 + 0.088 * k, 0, 0.5, 1);
      if (k && side > 0) index.push(n - 3, n - 2, n - 1, n - 1, n - 2, n);
    }
  }
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(at, 3));
  g.setAttribute('aLook', new Float32BufferAttribute(look, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** What a wing of that ink is painted with: dark tips to a bird; a slate back, pale shoulders and a white belly to a ray. */
export const MARKS: Readonly<Record<Wings, string>> = {
  bird: /* glsl */ `
vec3 marked(vec3 ink, vec3 look) {
  float tip = smoothstep(0.66, 0.90, look.x + 0.10 * look.y);
  return ink * mix(1.12 - 0.30 * (1.0 - smoothstep(0.0, 0.35, look.y)) * step(0.5, look.z), 0.30, tip);
}
`,
  ray: /* glsl */ `
vec3 marked(vec3 ink, vec3 look) {
  float a = look.x, c = look.y, shoulder = (1.0 - smoothstep(0.04, 0.10, abs(a - 0.17 - c * 0.16))) * (1.0 - smoothstep(0.40, 0.62, c));
  vec3 back = mix(ink * vec3(0.46, 0.45, 0.60), ink * 1.75, shoulder * 0.8);
  back = mix(back, vec3(0.80, 0.45, 0.16), (1.0 - smoothstep(0.02, 0.10, c)) * 0.7);
  return look.z > 0.0 ? back : mix(ink * 2.5, ink * 0.6, smoothstep(0.62, 1.0, a) * 0.8);
}
`,
};
