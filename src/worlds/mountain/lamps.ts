import { AdditiveBlending, BufferAttribute, BufferGeometry, DataTexture, DataUtils, HalfFloatType, LinearFilter, Points, RGBAFormat, ShaderMaterial, Vector4 } from 'three';
import type { Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import { FLOOR, SLOPE, TOUCH } from './rock';
import { HANDS, LAMP, type Town, WALK } from './town';

/**
 * The people's lamps, and the light they lay on the floor and the roof. Under a roof this wide the lamps are most of the
 * light there is: from outside, a band of sparks under the mountain; from inside, pools on the slabs, and the columns of the
 * roof lit warm from below wherever people live.
 */

/** Metres a texel of the lamps' light. */
const TEXEL = 8;

/** The lamps' light as seen from 8, 18, 40 and 90 m off, over the slit: how many lamps a square metre, spread that far. */
export function lampField(town: Town, hands: [number, number][], at: readonly number[]): { texture: DataTexture; at: Vector4 } {
  const [w0, s0, w, h] = at as [number, number, number, number];
  const nx = Math.ceil(w / TEXEL) + 1, ny = Math.ceil(h / TEXEL) + 1;
  const d = new Float32Array(nx * ny);
  const splat = (x: number, y: number, p: number) => {
    const gx = (x - w0) / TEXEL, gy = (y - s0) / TEXEL;
    const i = Math.floor(gx), j = Math.floor(gy);
    if (i < 0 || j < 0 || i >= nx - 1 || j >= ny - 1) return;
    const fx = gx - i, fy = gy - j, q = p / (TEXEL * TEXEL);
    d[j * nx + i]! += q * (1 - fx) * (1 - fy);
    d[j * nx + i + 1]! += q * fx * (1 - fy);
    d[(j + 1) * nx + i]! += q * (1 - fx) * fy;
    d[(j + 1) * nx + i + 1]! += q * fx * fy;
  };
  for (let k = 0; k < town.lamps.length; k += 4) splat(town.lamps[k]!, -town.lamps[k + 1]!, town.lamps[k + 3] === LAMP.rim ? 0.6 : 1);
  for (const [x, y] of hands) for (let k = 0; k < HANDS; k++) splat(x + Math.cos((k / HANDS) * 6.283) * WALK, y + Math.sin((k / HANDS) * 6.283) * WALK, 1.5);
  const blur = (src: Float32Array, r: number) => {
    let a = src.slice();
    for (let pass = 0; pass < 3; pass++) {
      const b = new Float32Array(a.length);
      for (let j = 0; j < ny; j++) {
        let s = 0;
        for (let i = -r; i <= r; i++) s += a[j * nx + Math.min(nx - 1, Math.max(0, i))]!;
        for (let i = 0; i < nx; i++) {
          b[j * nx + i] = s / (2 * r + 1);
          s += a[j * nx + Math.min(nx - 1, i + r + 1)]! - a[j * nx + Math.max(0, i - r)]!;
        }
      }
      const c = new Float32Array(a.length);
      for (let i = 0; i < nx; i++) {
        let s = 0;
        for (let j = -r; j <= r; j++) s += b[Math.min(ny - 1, Math.max(0, j)) * nx + i]!;
        for (let j = 0; j < ny; j++) {
          c[j * nx + i] = s / (2 * r + 1);
          s += b[Math.min(ny - 1, j + r + 1) * nx + i]! - b[Math.max(0, j - r) * nx + i]!;
        }
      }
      a = c;
    }
    return a;
  };
  const layers = [blur(d, 1), blur(d, 2), blur(d, 4), blur(d, 9)];
  const out = new Uint16Array(nx * ny * 4);
  // Rows from the north, as the light of the slit is kept.
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) for (let c = 0; c < 4; c++) out[((ny - 1 - j) * nx + i) * 4 + c] = DataUtils.toHalfFloat(layers[c]![j * nx + i]!);
  const texture = new DataTexture(out, nx, ny, RGBAFormat, HalfFloatType);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return { texture, at: new Vector4(w0, s0, (nx - 1) * TEXEL, (ny - 1) * TEXEL) };
}

/** The lamps' light at a place, on a face that looks up (floor) or down (roof), from lamps `off` metres away across the gap. Needs AIR. */
export const LAMPLIGHT = /* glsl */ `
uniform sampler2D uLamps;
uniform vec4 uLampsAt;
uniform float uLampPower;
vec3 lampsAt(vec3 p, float off) {
  vec2 uv = (vec2(p.x, -p.z) - uLampsAt.xy) / uLampsAt.zw;
  if (min(uv.x, uv.y) < 0.0 || max(uv.x, uv.y) > 1.0) return vec3(0.0);
  vec4 f = texture(uLamps, vec2(uv.x, 1.0 - uv.y));
  float k = clamp(log2(max(off, 8.0) / 8.0) / 1.2, 0.0, 3.0);
  float e = k < 1.0 ? mix(f.r, f.g, k) : k < 2.0 ? mix(f.g, f.b, k - 1.0) : mix(f.b, f.a, k - 2.0);
  return vec3(1.0, 0.74, 0.52) * e * 6.2832 * uLampPower;
}
`;

const VERT = /* glsl */ `
${AIR}
uniform float uReflect;
uniform float uPlane;
uniform float uPxPerRad;
uniform float uDrop;
uniform float uTurn;
uniform vec3 uAnswer;
uniform float uLampPower;
attribute vec4 aLamp;      // x, z, height, what; or for a hand: drum x, z, angle, 3
varying vec3 vCol;
varying vec3 vP;
void main() {
  float gap = max(0.0, (${TOUCH.toFixed(1)} - aLamp.x) * ${SLOPE} - uDrop);
  vec3 l = vec3(aLamp.x, ${FLOOR.toFixed(1)} + aLamp.z, aLamp.y);
  if (aLamp.w == 1.0) l.y = ${FLOOR.toFixed(1)} + gap - aLamp.z;
  if (aLamp.w == 3.0) {
    float a = aLamp.z + uTurn;
    l = vec3(aLamp.x + cos(a) * ${WALK.toFixed(1)}, ${FLOOR.toFixed(1)} + 1.7, aLamp.y - sin(a) * ${WALK.toFixed(1)});
  }
  float age = uTime - uAnswer.z - distance(l.xz, uAnswer.xy) / 90.0;
  float lifted = smoothstep(0.0, 0.7, age) * (1.0 - smoothstep(1.5, 4.5, age));
  l.y += lifted * 1.5;
  vec4 w = modelMatrix * vec4(l, 1.0);
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = 2.0 * uPlane - vP.y;
  vec4 v = viewMatrix * w;
  float id = float(gl_VertexID);
  float px = 0.5 / max(-v.z, 1.0) * uPxPerRad;
  float shown = max(px, 2.2);
  float power = pow(max(px, 0.9 * min(uPxPerRad / 600.0, 1.0)) / shown, 2.0);
  float own = 0.5 + hash12(vec2(id, 3.0));
  float flicker = 0.85 + 0.15 * sin(uTime * (5.0 + 4.0 * hash12(vec2(id, 7.0))) + id);
  vCol = mix(vec3(1.0, 0.66, 0.4), vec3(1.0, 0.86, 0.7), hash12(vec2(id, 9.0))) * 40.0 * power * own * flicker;
  // Under a gap too low to stand in, nobody is; the lamps there go out.
  vCol *= (uLampPower / 60.0 + lifted * 4.0) * smoothstep(1.5, 4.0, gap);
  gl_PointSize = shown;
  gl_Position = projectionMatrix * v;
  if (uReflect > 0.5 && vP.y < uPlane) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;

const FRAG = /* glsl */ `
${AIR}
varying vec3 vCol;
varying vec3 vP;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(c, c);
  if (r2 > 1.0) discard;
  vec3 through = hazeTo(vec3(1.0), cameraPosition, vP) - hazeTo(vec3(0.0), cameraPosition, vP);
  gl_FragColor = vec4(vCol * exp(-r2 * 2.6) * (1.0 - r2 * r2) * through, 1.0);
}
`;

export function lampPoints(shared: Shared, town: Town, jacks: readonly (readonly number[])[], uniforms: Shared): Points {
  const n = town.lamps.length / 4, m = town.hands.length / 2;
  const a = new Float32Array((n + m) * 4);
  a.set(town.lamps);
  for (let k = 0; k < m; k++) {
    const j = jacks[town.hands[k * 2]!]!;
    a.set([j[0]!, -j[1]!, town.hands[k * 2 + 1]!, 3], (n + k) * 4);
  }
  const g = new BufferGeometry();
  g.setAttribute('aLamp', new BufferAttribute(a, 4));
  g.setAttribute('position', new BufferAttribute(new Float32Array((n + m) * 3), 3));
  const p = new Points(g, new ShaderMaterial({ uniforms: { ...shared, ...uniforms }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, blending: AdditiveBlending, depthWrite: false }));
  p.frustumCulled = false;
  p.renderOrder = 30;
  return p;
}
