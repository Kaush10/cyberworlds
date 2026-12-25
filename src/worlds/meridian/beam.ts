import { AdditiveBlending, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import { ALOFT } from '../../render/optics';
import type { Pipeline } from '../../render/pipeline';

/** Far harbours over the southern sea, each with a great ring that still stands: bearing (from east toward south, degrees), how far off, and the ring's radius. One for every world that is still to be woken. */
export const HARBOURS = [
  { bearing: 57, far: 15500, r: 760 },
  { bearing: 72, far: 21000, r: 980 },
  { bearing: 83, far: 14000, r: 640 },
  { bearing: 101, far: 18500, r: 900 },
  { bearing: 112, far: 13500, r: 700 },
  { bearing: 128, far: 20000, r: 940 },
] as const;

/** How fast the light goes out over the sea, metres a second: slow enough to be seen on its way. */
const GOES = 1500;
/** Half the width of the beam at its lamp, metres, how much wider each metre makes it, and how far the air carries it. */
const BEAM = { wide: 8, opens: 0.0065, long: 30000 };

const SHAFT_VERT = /* glsl */ `
varying vec3 vWay;
flat varying vec2 vDeep;
void main() {
  vec4 v = inverse(projectionMatrix) * vec4(position.xy, 1.0, 1.0);
  vWay = mat3(inverse(viewMatrix)) * (v.xyz / abs(v.z));
  vDeep = vec2(projectionMatrix[2][2], projectionMatrix[3][2]);
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

/** Metres from the eye's plane to what stands at this place in the picture. */
const STANDS = /* glsl */ `
flat varying vec2 vDeep;
float standsAt() {
  float z = texelFetch(uStands, ivec2(gl_FragCoord.xy), 0).r;
  return min(abs(vDeep.y / ((uReversed > 0.5 ? z : z * 2.0 - 1.0) + vDeep.x)), 90000.0);
}`;

/** The beam is all the lit air along a line of sight, added up at once: a thread from the side, a well of light to one who looks down it. */
const SHAFT_FRAG = /* glsl */ `
${ALOFT}
${STANDS}
uniform vec3 uFrom, uAlong;
uniform float uFront, uTime;
varying vec3 vWay;
void main() {
  float len = length(vWay), reach = standsAt() * len;
  vec3 d = vWay / len, o = cameraPosition - uFrom;
  float c = dot(d, uAlong), s0 = dot(o, uAlong);
  vec3 op = o - s0 * uAlong, dp = d - c * uAlong;
  float sn = max(length(dp), 4e-4), near = -dot(op, dp) / (sn * sn);
  // The stretch of the line of sight between the lamp and the light's front.
  float even = abs(c) < 1e-4 ? 1e-4 : c, a = -s0 / even, b = (uFront - s0) / even;
  float t0 = max(min(a, b), 42.0), t1 = min(max(a, b), reach);
  if (t1 <= t0) discard;
  float s = clamp(s0 + c * clamp(near, t0, t1), 0.0, uFront);
  float off = max(dot(op, op) - near * near * sn * sn, 0.0);
  vec3 light = vec3(0.0);
  for (int i = 0; i < 2; i++) {
    float w = (${BEAM.wide.toFixed(1)} + s * ${BEAM.opens}) * (i == 0 ? 1.0 : 7.0);
    // Past six it is one to every bit, and some cards make nothing of the tanh of a great number.
    vec2 ends = tanh(clamp(1.2 * (vec2(t0, t1) - near) * sn / w, -6.0, 6.0));
    float lit = 0.886 * w / sn * (ends.y - ends.x) * exp(-off / (w * w));
    light += i == 0 ? vec3(1.0, 0.86, 0.60) * 1.5 * lit / (lit + 46.0) : vec3(1.0, 0.60, 0.26) * 0.26 * lit / (lit + 1100.0);
  }
  // Slow swells of light run out along it.
  float q = fract(s / 2600.0 - uTime * 0.16) - 0.5;
  light *= exp(-s / 9000.0) * (0.8 + 0.9 * exp(-q * q * 180.0) * min(1.0, sn * 3.0));
  gl_FragColor = vec4(light, 1.0);
}`;

/** The answers: a light on the crown of each far ring, the shaft it sends up, and both again in the sea. */
const ANSWER_VERT = /* glsl */ `
attribute vec2 aAnswer;   // when it answers, seconds after the light went out, and how high its lamp stands
uniform float uSince, uTime, uPxPerRad;
varying vec2 vAt;
varying float vLit, vPx;
varying vec3 vP;
flat varying vec2 vDeep;
void main() {
  vec3 foot = instanceMatrix[3].xyz;
  float age = uSince - aAnswer.x;
  vLit = smoothstep(0.0, 2.2, age) * (1.0 + 1.6 * exp(-max(age, 0.0) * 0.7)) * (0.92 + 0.08 * sin(uTime * 0.5 + aAnswer.x));
  float d = distance(cameraPosition, foot);
  vPx = d / uPxPerRad;
  vec3 out_ = foot - cameraPosition, side = normalize(vec3(-out_.z, 0.0, out_.x));
  vAt = vec2(position.x * 1500.0, position.y > 0.0 ? position.y * 14000.0 : position.y * 2400.0);
  vP = foot + side * vAt.x + vec3(0.0, vAt.y, 0.0);
  vAt.y = abs(vAt.y) - aAnswer.y;
  vDeep = vec2(projectionMatrix[2][2], projectionMatrix[3][2]);
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
  if (vLit <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;

const ANSWER_FRAG = /* glsl */ `
${ALOFT}
${STANDS}
uniform float uTime;
varying vec2 vAt;
varying float vLit, vPx;
varying vec3 vP;
void main() {
  float share = 1.0, x = vAt.x;
  if (vP.y < 0.0) {
    // Its light in the water lies on the sea itself: nothing that stands over the water carries it.
    vec3 way = normalize(vP - cameraPosition), ahead = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
    float far = standsAt() / dot(way, ahead);
    if (abs(cameraPosition.y + way.y * far) > 2.0 + 0.002 * far) discard;
    share = 0.42 * (0.75 + 0.25 * sin(vP.y * 0.021 + uTime * 0.7));
    x *= 0.6;
  } else if (hidden()) discard;
  float wide = max(16.0, 0.9 * vPx), up = max(vAt.y, 0.0);
  float thread = exp(-x * x / (wide * wide)) * 16.0 / wide * step(0.0, vAt.y) * exp(-up / 3600.0);
  float r = length(vec2(x, vAt.y)), star = max(46.0, 1.8 * vPx);
  float light = 2.1 * thread + 0.26 * exp(-abs(x) / 210.0) * exp(-up / 1700.0) * step(0.0, vAt.y) + 3.4 * exp(-r * r / (star * star)) * 46.0 / star + 0.75 * exp(-r / 240.0);
  float edge = 1.0 - smoothstep(1000.0, 1500.0, abs(vAt.x));
  gl_FragColor = vec4(mix(vec3(1.0, 0.62, 0.30), vec3(1.0, 0.93, 0.78), min(light, 1.0)) * light * share * edge * vLit, 1.0);
}`;

/**
 * The light the crown sends beyond the sea, and what comes back. The beam goes out from `from` along `way`; as its front
 * passes over them, six far harbours that have waited as long as this one light their own.
 */
export function beam(pipeline: Pipeline, from: Vector3, way: Vector3): (since: number) => void {
  const own = { uFrom: { value: from }, uAlong: { value: way }, uFront: { value: 0 }, uSince: { value: 0 } };
  const look = { uniforms: { ...pipeline.shared, ...own }, transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending };
  const shaft = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ ...look, vertexShader: SHAFT_VERT, fragmentShader: SHAFT_FRAG }));
  // Two sheets, one over the water and one under it.
  const answers = new InstancedMesh(new PlaneGeometry(2, 2, 1, 2), new ShaderMaterial({ ...look, vertexShader: ANSWER_VERT, fragmentShader: ANSWER_FRAG }), HARBOURS.length);
  answers.geometry.setAttribute('aAnswer', new InstancedBufferAttribute(new Float32Array(HARBOURS.flatMap(({ far, r }) => [far / GOES, 1.62 * r])), 2));
  HARBOURS.forEach(({ bearing, far }, i) => {
    const a = (bearing * Math.PI) / 180;
    answers.setMatrixAt(i, new Matrix4().makeTranslation(far * Math.cos(a), 0, far * Math.sin(a)));
  });
  shaft.frustumCulled = answers.frustumCulled = false;
  pipeline.aloft.add(shaft, answers);
  return (since) => {
    shaft.visible = answers.visible = since > 0;
    own.uFront.value = Math.min(since * GOES * 2, BEAM.long);
    own.uSince.value = Math.min(since, 1000);
  };
}
