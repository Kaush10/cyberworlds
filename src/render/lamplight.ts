import { type Camera, type Color, Frustum, Matrix4, Vector3, Vector4 } from 'three';

/**
 * Small lamps near the eye, as light that falls on things, and the bodies that stand between a surface and the sun.
 * The sun and sky are the air's; this is what the people of a place bring to it. Every material given the same
 * `LampField` sums the same short list, so a lamp carried past a wall lights the wall, the wet floor and the carrier.
 * Stone whose light is baked has the lamps that never move in it already, and sums only those that are carried.
 */
export const MAX_LAMPS = 16;
export const MAX_BODIES = 8;

export interface Lamp {
  at: Vector3;
  /** Light at one metre. */
  color: Color;
  /** How bright it burns now, 0 to 1. */
  lit: number;
  /** How far its light is followed, metres. */
  reach: number;
}

export class LampField {
  readonly uniforms = {
    uLampP: { value: Array.from({ length: MAX_LAMPS }, () => new Vector4()) },
    uLampC: { value: Array.from({ length: MAX_LAMPS }, () => new Vector3()) },
    /** how many there are, and how many of those, first in the list, are carried */
    uLampN: { value: 0 },
    uLampOwn: { value: 0 },
    uBodies: { value: Array.from({ length: MAX_BODIES }, () => new Matrix4()) },
    /** where each is, and how far it reaches from there */
    uBodiesAt: { value: Array.from({ length: MAX_BODIES }, () => new Vector4()) },
    uBodiesN: { value: 0 },
  };

  private readonly view = new Frustum();
  private readonly viewMat = new Matrix4();
  private readonly near = Array.from({ length: MAX_LAMPS + 1 }, () => ({ l: null as unknown as Lamp, own: 0, d: 0 }));
  private readonly shown: { l: Lamp; own: number; d: number }[] = [];

  constructor(private readonly fixed: readonly Lamp[]) {}

  /** The lamps nearest the eye, faded out by the distance at which the list is full, so none ever pops in; of those, the
   * ones whose light falls anywhere between the frame's two sides. `bodies` are the nearest ones, nearest first, each as
   * the matrix that takes a unit ball to it. */
  set(camera: Camera, carried: readonly Lamp[], bodies: readonly Matrix4[]) {
    const eye = camera.position;
    camera.updateMatrixWorld();
    const [left, right] = this.view.setFromProjectionMatrix(this.viewMat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).planes;
    const { uLampP, uLampC, uLampN, uLampOwn, uBodies, uBodiesAt, uBodiesN } = this.uniforms;
    // The nearest of them all, and one more, nearest first.
    const near = this.near;
    let n = 0;
    for (let pass = 0; pass < 2; pass++) {
      const list = pass === 0 ? this.fixed : carried;
      for (let k = 0; k < list.length; k++) {
        const l = list[k]!;
        const dx = l.at.x - eye.x, dy = l.at.y - eye.y, dz = l.at.z - eye.z, d = dx * dx + dy * dy + dz * dz;
        if (l.lit <= 0.002 || (n === near.length && d >= near[n - 1]!.d)) continue;
        let i = n < near.length ? n++ : n - 1;
        const free = near[i]!;
        for (; i > 0 && near[i - 1]!.d > d; i--) near[i] = near[i - 1]!;
        free.l = l;
        free.own = pass;
        free.d = d;
        near[i] = free;
      }
    }
    for (let i = 0; i < n; i++) near[i]!.d = Math.sqrt(near[i]!.d);
    const end = n > MAX_LAMPS ? near[MAX_LAMPS]!.d : Infinity;
    const shown = this.shown;
    shown.length = 0;
    const limit = Math.min(n, MAX_LAMPS);
    let ownCount = 0;
    for (let i = 0; i < limit; i++) {
      const entry = near[i]!;
      if (left!.distanceToPoint(entry.l.at) > -entry.l.reach && right!.distanceToPoint(entry.l.at) > -entry.l.reach) {
        shown.push(entry);
        if (entry.own) ownCount++;
      }
    }
    // Carried lamps first, preserving distance order within each group.
    let outIdx = 0;
    for (let own = 1; own >= 0; own--) {
      for (let i = 0; i < shown.length; i++) {
        const entry = shown[i]!;
        if (entry.own !== own) continue;
        const { l, d } = entry;
        const fade = end === Infinity ? 1 : Math.min(1, (end - d) / (end * 0.25));
        uLampP.value[outIdx]!.set(l.at.x, l.at.y, l.at.z, l.reach);
        uLampC.value[outIdx]!.set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.lit * fade);
        outIdx++;
      }
    }
    uLampN.value = shown.length;
    uLampOwn.value = ownCount;
    uBodiesN.value = Math.min(bodies.length, MAX_BODIES);
    for (let i = 0; i < uBodiesN.value; i++) {
      const e = bodies[i]!.elements;
      uBodies.value[i]!.copy(bodies[i]!).invert();
      uBodiesAt.value[i]!.set(e[12]!, e[13]!, e[14]!, bodies[i]!.getMaxScaleOnAxis());
    }
  }

  /** No lamp and no body at all, until the next `set`. */
  dark() {
    this.uniforms.uLampN.value = this.uniforms.uLampOwn.value = this.uniforms.uBodiesN.value = 0;
  }
}

export const LAMPLIGHT = /* glsl */ `
uniform vec4 uLampP[${MAX_LAMPS}];
uniform vec3 uLampC[${MAX_LAMPS}];
uniform int uLampN;
uniform int uLampOwn;
uniform mat4 uBodies[${MAX_BODIES}];
uniform vec4 uBodiesAt[${MAX_BODIES}];
uniform int uBodiesN;
/** What the bodies let through to p: x of the sun, in long shadows softer the further they fall; y of the sky. */
vec2 bodyShade(vec3 p, vec3 l) {
  vec2 vis = vec2(1.0);
  for (int i = 0; i < ${MAX_BODIES}; i++) {
    if (i >= uBodiesN) break;
    // Its shade on p is nothing twice its length to the side of the way to the sun, and of the way up.
    vec3 c = uBodiesAt[i].xyz - p;
    float along = dot(c, l), wide = 4.0 * uBodiesAt[i].w * uBodiesAt[i].w;
    if ((along < -uBodiesAt[i].w || dot(c, c) - along * along > wide) && (c.y < -uBodiesAt[i].w || dot(c.xz, c.xz) > wide)) continue;
    vec3 o = (uBodies[i] * vec4(p, 1.0)).xyz;
    if (dot(o, o) < 1.4) continue;
    mat3 m = mat3(uBodies[i]);
    vec3 d = m * l;
    float t = -dot(o, d) / dot(d, d);
    if (t > 0.0) {
      float w = min(0.06 + t * 0.03, 0.7);
      vis.x *= 1.0 - (1.0 - smoothstep(1.0 - w, 1.0 + w, length(o + d * t))) * (1.0 - 0.4 * w);
    }
    d = m[1];
    t = -dot(o, d) / dot(d, d);
    if (t > 0.0) vis.y *= 1.0 - 0.75 * (1.0 - smoothstep(0.1, 2.0, length(o + d * t))) / (1.0 + 0.25 * t * t);
  }
  return vis;
}
/** Light at p from the first \`many\` lamps, and their highlight for a surface of the given gloss (Blinn exponent; 0: none). */
vec3 lampLight(vec3 p, vec3 n, vec3 v, float gloss, int many, out vec3 spec) {
  vec3 d = vec3(0.0);
  spec = vec3(0.0);
  for (int i = 0; i < ${MAX_LAMPS}; i++) {
    if (i >= many) break;
    vec3 l = uLampP[i].xyz - p;
    float r2 = dot(l, l);
    float reach = uLampP[i].w;
    if (r2 > reach * reach) continue;
    float r = sqrt(r2);
    l /= max(r, 1e-4);
    vec3 c = uLampC[i] * (1.0 - smoothstep(reach * 0.4, reach, r)) / (r2 + 0.3);
    d += c * max(dot(n, l), 0.0);
    if (gloss > 0.0) spec += c * pow(max(dot(n, normalize(l + v)), 0.0), gloss) * (gloss + 8.0) * 0.04 * step(0.0, dot(n, l));
  }
  return d;
}
`;
