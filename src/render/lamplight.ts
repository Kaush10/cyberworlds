import { type Camera, type Color, Frustum, Matrix4, Vector3, Vector4 } from 'three';

/**
 * Small lamps near the eye, as light that falls on things, and the bodies that stand between a surface and the sun.
 * The sun and sky are the air's; this is what the people of a place bring to it. Every material given the same
 * `LampField` sums the same short list, so a lamp carried past a wall lights the wall, the wet floor and the carrier.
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
    uLampN: { value: 0 },
    uBody: { value: Array.from({ length: MAX_BODIES }, () => new Matrix4()) },
    /** where each is, and how far it reaches from there */
    uBodyAt: { value: Array.from({ length: MAX_BODIES }, () => new Vector4()) },
    uBodyN: { value: 0 },
  };

  private readonly view = new Frustum();

  constructor(private readonly fixed: readonly Lamp[]) {}

  /** The lamps nearest the eye, faded out by the distance at which the list is full, so none ever pops in; of those, the
   * ones whose light falls anywhere between the frame's two sides. `bodies` are the nearest ones, nearest first, each as
   * the matrix that takes a unit ball to it. */
  set(camera: Camera, carried: readonly Lamp[], bodies: readonly Matrix4[]) {
    const eye = camera.position;
    camera.updateMatrixWorld();
    const [left, right] = this.view.setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).planes;
    const { uLampP, uLampC, uLampN, uBody, uBodyAt, uBodyN } = this.uniforms;
    const near = [...this.fixed, ...carried].filter((l) => l.lit > 0.002).map((l) => ({ l, d: l.at.distanceTo(eye) })).sort((a, b) => a.d - b.d);
    const end = near[MAX_LAMPS]?.d ?? Infinity;
    let n = 0;
    for (const { l, d } of near.slice(0, MAX_LAMPS)) {
      if (left!.distanceToPoint(l.at) < -l.reach || right!.distanceToPoint(l.at) < -l.reach) continue;
      const fade = end === Infinity ? 1 : Math.min(1, (end - d) / (end * 0.25));
      uLampP.value[n]!.set(l.at.x, l.at.y, l.at.z, l.reach);
      uLampC.value[n++]!.set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.lit * fade);
    }
    uLampN.value = n;
    uBodyN.value = Math.min(bodies.length, MAX_BODIES);
    for (let i = 0; i < uBodyN.value; i++) {
      const e = bodies[i]!.elements;
      uBody.value[i]!.copy(bodies[i]!).invert();
      uBodyAt.value[i]!.set(e[12]!, e[13]!, e[14]!, bodies[i]!.getMaxScaleOnAxis());
    }
  }

  /** No lamp and no body at all, until the next `set`. */
  dark() {
    this.uniforms.uLampN.value = this.uniforms.uBodyN.value = 0;
  }
}

export const LAMPLIGHT = /* glsl */ `
uniform vec4 uLampP[${MAX_LAMPS}];
uniform vec3 uLampC[${MAX_LAMPS}];
uniform int uLampN;
uniform mat4 uBody[${MAX_BODIES}];
uniform vec4 uBodyAt[${MAX_BODIES}];
uniform int uBodyN;
/** What the bodies let through to p: x of the sun, in long shadows softer the further they fall; y of the sky. */
vec2 bodyShade(vec3 p, vec3 l) {
  vec2 vis = vec2(1.0);
  for (int i = 0; i < ${MAX_BODIES}; i++) {
    if (i >= uBodyN) break;
    // Its shade on p is nothing twice its length to the side of the way to the sun, and of the way up.
    vec3 c = uBodyAt[i].xyz - p;
    float along = dot(c, l), wide = 4.0 * uBodyAt[i].w * uBodyAt[i].w;
    if ((along < -uBodyAt[i].w || dot(c, c) - along * along > wide) && (c.y < -uBodyAt[i].w || dot(c.xz, c.xz) > wide)) continue;
    vec3 o = (uBody[i] * vec4(p, 1.0)).xyz;
    if (dot(o, o) < 1.4) continue;
    mat3 m = mat3(uBody[i]);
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
/** The nearest body a ray from p along r meets, as a mirror shows it: how squarely it is met, 0 to 1, and in at where. */
float bodyAlong(vec3 p, vec3 r, out vec3 at) {
  float far = 1e6;
  float met = 0.0;
  at = p;
  for (int i = 0; i < ${MAX_BODIES}; i++) {
    if (i >= uBodyN) break;
    vec3 o = (uBody[i] * vec4(p, 1.0)).xyz;
    vec3 d = mat3(uBody[i]) * r;
    float t = -dot(o, d) / dot(d, d);
    float q = length(o + d * t);
    if (t > 0.0 && t < far && q < 1.15) { far = t; at = p + r * t; met = 1.0 - smoothstep(0.75, 1.15, q); }
  }
  return met;
}
/** Light from the lamps at p, and their highlight for a surface of the given gloss (Blinn exponent). */
vec3 lampLight(vec3 p, vec3 n, vec3 v, float gloss, out vec3 spec) {
  vec3 d = vec3(0.0);
  spec = vec3(0.0);
  for (int i = 0; i < ${MAX_LAMPS}; i++) {
    if (i >= uLampN) break;
    vec3 l = uLampP[i].xyz - p;
    float r2 = dot(l, l);
    float reach = uLampP[i].w;
    if (r2 > reach * reach) continue;
    float r = sqrt(r2);
    l /= max(r, 1e-4);
    vec3 c = uLampC[i] * (1.0 - smoothstep(reach * 0.4, reach, r)) / (r2 + 0.3);
    d += c * max(dot(n, l), 0.0);
    spec += c * pow(max(dot(n, normalize(l + v)), 0.0), gloss) * (gloss + 8.0) * 0.04 * step(0.0, dot(n, l));
  }
  return d;
}
`;
