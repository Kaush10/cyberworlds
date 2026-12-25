import { AdditiveBlending, BufferAttribute, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, type IUniform, Mesh, ShaderMaterial, Vector3 } from 'three';
import { smoothstep } from '../sim/math';
import type { WorldState } from '../sim/world/types';
import type { Pipeline } from './pipeline';

const deg = Math.PI / 180;
/** The way from the eye to a place in the sky, by degrees north of east and up. */
export const way = (yaw: number, up: number) => new Vector3(Math.cos(yaw * deg) * Math.cos(up * deg), Math.sin(up * deg), -Math.sin(yaw * deg) * Math.cos(up * deg));

/** The six worlds that answer: the way each stands in the last world's sky (degrees north of east, and up), its warmth, its strength,
 * in the order they come. */
const SIX = [
  { yaw: -23.5, up: 13.5, tint: [0.92, 0.97, 1], strength: 1 },
  { yaw: -13, up: 21.5, tint: [1, 0.93, 0.8], strength: 1.3 },
  { yaw: -38.5, up: 15, tint: [1, 0.88, 0.66], strength: 0.75 },
  { yaw: -19.5, up: 29.5, tint: [0.88, 0.94, 1], strength: 1.15 },
  { yaw: -40.5, up: 25, tint: [1, 0.76, 0.56], strength: 0.9 },
  { yaw: -31, up: 31, tint: [1, 0.8, 0.62], strength: 0.85 },
] as const;
/** Between which of them a thread is drawn once both are lit. The last world but one closes the ring. */
const THREADS = [[0, 1], [0, 2], [1, 3], [2, 4], [4, 5], [3, 5]] as const;
/** The seventh, in the middle of them, which comes last of all and is joined to every one. */
const HEART = { yaw: -28, up: 22.4, tint: [1, 0.8, 0.46], strength: 5 } as const;
/** Degrees north of east at which the middle of them stands there. */
const MIDDLE = -27;

const VERT = /* glsl */ `
attribute vec3 iFrom;
attribute vec3 iTo;      // a star's own place again, or where a thread runs to
attribute vec4 iTint;
attribute float iLit;
uniform float uReflect;
varying vec2 vAt;        // radians off its middle
varying vec4 vTint;
varying float vWide;     // radians to a star's edge; none for a thread
void main() {
  bool thread = iFrom != iTo;
  vWide = thread ? 0.0 : 0.075;
  vec3 across = thread ? normalize(iTo - iFrom) : normalize(cross(iFrom, vec3(0.0, 1.0, 0.0)));
  vec3 up = normalize(cross(across, iFrom));
  float wide = thread ? 0.004 : vWide;
  vAt = position.xy * wide;
  vTint = vec4(iTint.rgb, iTint.a * iLit);
  // A thread stops short of its stars, as on a chart, and is faintest halfway.
  vec3 p = thread ? mix(iFrom, iTo, 0.5 + 0.41 * position.x) : iFrom + across * vAt.x;
  p += up * vAt.y;
  if (uReflect > 0.5) p.y = -p.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + p * 88000.0, 1.0);
}
`;
const FRAG = /* glsl */ `
uniform float uPxPerRad;
varying vec2 vAt;
varying vec4 vTint;
varying float vWide;
void main() {
  float px = 1.0 / uPxPerRad;
  if (vWide < 0.01) {
    float along = vAt.x / 0.004, off = vAt.y / (1.3 * px);
    gl_FragColor = vec4(vTint.rgb * vTint.a * (0.2 + 0.8 * along * along) * exp(-off * off), 1.0);
    return;
  }
  float r = length(vAt);
  if (r > vWide) discard;
  float disc = max(0.0019 * pow(max(vTint.a, 0.05), 0.4), px * 0.8);
  float q = r / disc;
  // A point with its own light round it, and nowhere an edge.
  float k = 26.0 * (1.0 - smoothstep(0.75, 1.15, q)) + 0.85 * exp(-pow(max(q - 0.8, 0.0) / 2.6, 1.0)) + 0.035 * exp(-q * q / 170.0);
  k *= pow(1.0 - r / vWide, 1.5);
  gl_FragColor = vec4(vTint.rgb * k * vTint.a, 1.0);
}
`;

/** How bright one of them is `t` seconds after it begins to answer: it comes up past itself and settles. */
export const kindled = (t: number) => smoothstep(0, 3.2, t) * (1 + 0.5 * Math.exp(-(((t - 3) / 1.3) ** 2)));
/** Lit together, they take turns, one slow swell at a time. */
export const swell = (t: number, nth: number) => 0.55 * Math.max(0, Math.cos((t / 9 - nth / 6) * 2 * Math.PI)) ** 6;

/** The six lights and the threads between them, and the seventh with its own to each, in one draw, `turned` degrees round the sky from where the last world has them. */
export class Constellation {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly lit = new InstancedBufferAttribute(new Float32Array(2 * SIX.length + THREADS.length + 1), 1);

  constructor(uniforms: Record<string, IUniform>, turned = 0) {
    const g = new InstancedBufferGeometry();
    const at = SIX.map((s) => way(s.yaw + turned, s.up).toArray()), heart = way(HEART.yaw + turned, HEART.up).toArray();
    const each = (name: string, stars: readonly (readonly number[])[], threads: readonly (readonly number[])[]) =>
      g.setAttribute(name, new InstancedBufferAttribute(new Float32Array([...stars, ...threads].flat()), stars[0]!.length));
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    each('iFrom', at, [...THREADS.map(([a]) => at[a]!), heart, ...at.map(() => heart)]);
    each('iTo', at, [...THREADS.map(([, b]) => at[b]!), heart, ...at]);
    each('iTint', SIX.map((s) => [...s.tint, s.strength]), [...THREADS.map(() => [0.8, 0.86, 1, 0.2]), [...HEART.tint, HEART.strength], ...at.map(() => [1, 0.86, 0.6, 0.34])]);
    g.setAttribute('iLit', this.lit);
    g.instanceCount = this.lit.count;
    this.mesh = new Mesh(g, new ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, depthWrite: false, transparent: true, blending: AdditiveBlending, side: DoubleSide }));
    this.mesh.renderOrder = 902;
    this.mesh.frustumCulled = false;
  }

  /** How bright each of the six stands now, and the seventh. */
  answer(six: ArrayLike<number>, seventh = 0): void {
    let any = 0;
    for (let i = 0; i < SIX.length; i++) this.lit.setX(i, six[i]!), any = Math.max(any, six[i]!);
    for (let i = 0; i < THREADS.length; i++) this.lit.setX(SIX.length + i, Math.min(1, six[THREADS[i]![0]]!, six[THREADS[i]![1]]!));
    const heart = SIX.length + THREADS.length;
    this.lit.setX(heart, seventh);
    // Its threads run out once it stands.
    for (let i = 0; i < SIX.length; i++) this.lit.setX(heart + 1 + i, Math.min(1, six[i]!) * smoothstep(0.7, 1, seventh) * Math.min(1, seventh));
    this.lit.needsUpdate = true;
    this.mesh.visible = any > 0;
  }
}

/** Seconds from a world's waking until its light comes up. */
const COMES = 2;

/**
 * The lights of the worlds already woken, in the sky of the `nth`, about `yaw` degrees north of east; and as it wakes, its
 * own among them. By the last there are six.
 */
export function waylights({ shared, mirror }: Pick<Pipeline, 'shared' | 'mirror'>, nth: number, yaw: number): (state: Pick<WorldState, 'time' | 'story'>) => void {
  const lights = new Constellation(shared, yaw - MIDDLE);
  const six = new Float32Array(SIX.length);
  mirror.add(lights.mesh);
  let woke = Infinity;
  return ({ time, story }) => {
    if (woke === Infinity && (story.act === 'after' || story.act === 'departed')) woke = time;
    const t = time - woke - COMES;
    for (let i = 0; i <= nth; i++) six[i] = (i < nth ? 1 : kindled(t)) + (t > 4 ? smoothstep(4, 9, t) * swell(t, i) : 0);
    lights.answer(six);
  };
}
