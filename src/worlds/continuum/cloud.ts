import { BufferAttribute, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Vector3 } from 'three';
import { REALM, type Realm } from './air';

/** A bank of cloud: where its middle runs, how wide and tall it is, how many puffs, and how thick. */
interface Bank {
  line: readonly (readonly [number, number, number])[];
  wide: number;
  tall: number;
  puffs: number;
  size: readonly [number, number];
  thick: number;
}

/** Cloud gathers where the land goes up: a torn collar round the arc's foot. */
const BANKS: readonly Bank[] = [
  // Round the foot, on the side that is seen from the land and from the sea.
  { line: [[-1900, 1150, 1500], [-300, 1300, -2100], [1300, 1420, -2900], [3000, 1500, -2900], [4100, 1500, -1500]], wide: 520, tall: 250, puffs: 84, size: [520, 1050], thick: 0.7 },
  { line: [[2500, 1850, -2300], [3600, 2000, -2200], [4700, 2100, -1500]], wide: 380, tall: 130, puffs: 20, size: [420, 820], thick: 0.5 },
  // Behind it, to the south.
  { line: [[4700, 1500, -1700], [4300, 1400, 1900], [1900, 1300, 3300], [-900, 1200, 3500]], wide: 600, tall: 180, puffs: 40, size: [450, 900], thick: 0.55 },
];

/** The middle line of the arc, a share of the way from its near foot to its far one: metres east, up and south. */
export const arc = (t: number): [number, number, number] => [46000 * t, 13000 * (1 - Math.abs(2 * t - 1) ** 2.35), -6000 * Math.sin(Math.PI * t) ** 1.25];

const VERT = /* glsl */ `
${REALM}
varying vec3 vP;
varying vec3 vMirror;
attribute vec4 iPuff;    // place, size
attribute vec4 iLook;    // chance, thickness, how flat, turn
varying vec2 vAt;
flat varying vec4 vLook;
flat varying vec3 vRight;
flat varying vec3 vUp;
flat varying float vSize;
flat varying float vHalf;        // half the arc's width where it passes, and how far a point is across it and over it
varying vec2 vPast;
flat varying vec3 vHighLit;      // the sky's light from the side the sun will come
varying vec4 vAir;               // the air before it: what it adds, and what it lets through
vec3 arcAt(float t) { return vec3(46000.0 * t, 13000.0 * (1.0 - pow(abs(2.0 * t - 1.0), 2.35)), -6000.0 * pow(sin(3.14159265 * t), 1.25)); }
void main() {
  vec3 c = iPuff.xyz + vec3(14.0, 0.0, 9.0) * sin(uTime * 0.01 + iLook.x * 40.0) * 6.0;
  vec3 to = normalize(cameraPosition - c);
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), to)), up = cross(to, right);
  vAt = position.xy;
  vLook = iLook;
  vRight = right;
  vUp = up;
  vSize = iPuff.w;
  float t = clamp(c.x / 46000.0, 0.002, 0.45);
  vec3 T = normalize(arcAt(t + 1e-3) - arcAt(t - 1e-3));
  t = clamp(t + dot(c - arcAt(t), T) * T.x / 46000.0, 0.002, 0.45);
  T = normalize(arcAt(t + 1e-3) - arcAt(t - 1e-3));
  vHalf = 105.0 + 2100.0 * exp(-t / 0.045) + 800.0 * exp(-t / 0.15);
  vec3 across = normalize(vec3(0.0, 0.0, -1.0) + T * T.z), over = cross(across, T);
  vHighLit = skyLit(vec3(uHighWay.x, 0.25, uHighWay.z));
  vP = vMirror = c + (right * position.x + up * position.y * iLook.z) * iPuff.w;
  vec3 from = cameraPosition;
  if (uReflect > 0.5) {
    vMirror.y = 2.0 * uPlane - vP.y;
    from += (vMirror - from) * (from.y - uPlane) / max(from.y - vMirror.y, 1e-3);
  }
  vPast = vec2(dot(vP - arcAt(t), across), dot(vP - arcAt(t), over) * sign(over.y));
  vAir.rgb = airBetween(vec3(0.0), from, vP);
  vAir.a = airBetween(vec3(1.0), from, vP).r - vAir.r;
  gl_Position = projectionMatrix * viewMatrix * vec4(vMirror, 1.0);
}
`;

const FRAG = /* glsl */ `
${REALM}
varying vec3 vP;
varying vec3 vMirror;
flat varying float vHalf;
varying vec2 vPast;
flat varying vec3 vHighLit;
varying vec4 vAir;
uniform sampler2D uBedFar;
uniform vec3 uBedFarAt;
varying vec2 vAt;
flat varying vec4 vLook;
flat varying vec3 vRight;
flat varying vec3 vUp;
flat varying float vSize;
/** Metres of open air between here and the arc, which runs straight for as far as one puff goes. */
float offArc() { return max(abs(vPast.x) - vHalf, vPast.y > 0.0 ? vPast.y - 0.24 * vHalf : -vPast.y - min(0.46 * vHalf, 900.0)); }
void main() {
  if (uReflect > 0.5 && vP.y < uPlane) discard;
  vec2 q = vAt;
  float r = length(q);
  if (r > 1.0) discard;
  float own = vLook.x;
  float c = cos(vLook.w), s = sin(vLook.w);
  vec2 x = mat2(c, s, -s, c) * q * vSize / 2600.0 + own * 7.0;
  // Read soft: a cloud this far off has no grain.
  float n = texture(uHeights, x * 0.7 + uTime * 0.0004, 2.0).r * 0.88 + 0.05;
  float d = (1.0 - r * r) * 1.15 + (n - 0.49) * 2.3 - 0.36;
  float alpha = smoothstep(0.0, 0.85, d) * vLook.y * (1.0 - smoothstep(0.82, 1.0, r));
  if (alpha < 0.003) discard;
  // It thins to nothing where it touches rock.
  vec2 f = (vP.xz - uBedFarAt.xy) * uBedFarAt.z;
  float over = min(f.x, f.y) > 0.0 && max(f.x, f.y) < 1.0 ? vP.y - texture(uBedFar, vec2(f.x, 1.0 - f.y)).r : 1e4;
  // And before an eye that comes near: a cloud one flies by is mist, never a wall.
  alpha *= smoothstep(250.0, 1900.0, distance(vMirror, cameraPosition));
  alpha *= smoothstep(0.0, 200.0, over) * smoothstep(0.0, 330.0, offArc());
  // Lit as a heap of drops: the way it bulges, softened by what comes through it.
  vec2 g = mat2(c, -s, s, c) * (texture(uLeans, x * 0.7 + uTime * 0.0004, 4.0).xy - 0.502) * 2.0;
  vec3 to = normalize(cameraPosition - (uReflect > 0.5 ? vMirror : vP));
  vec3 m = normalize(vRight * (q.x * 0.55 - g.x) + vUp * (q.y * 0.75 + 0.25 - g.y) + to * 0.75);
  if (uReflect > 0.5) m.y = -m.y;
  float thin = 1.0 - smoothstep(0.1, 1.1, d);
  vec3 light = skyLit(m) * 0.95 + vHighLit * (0.25 + 0.55 * thin) + uStarLit * (0.35 + 0.65 * max(dot(m, uStarWay), 0.0));
  // The first of the sun, long before it is up below.
  float h = clamp((vP.y - 900.0) / 7000.0, 0.0, 1.0);
  vec3 dawn = mix(vec3(0.62, 0.17, 0.09), vec3(1.0, 0.50, 0.26), h);
  float side = dot(m, uHighWay);
  light += dawn * uHigh * (0.022 + 0.10 * h) * (0.4 + clamp(side * 0.8 + 0.35, 0.0, 1.0) * 1.6 + thin * 0.8);
  if (uSunCol.r > 0.0) light += uSunCol / PI * (clamp(dot(m, uSunDir) * 0.7 + 0.3, 0.0, 1.0) * 0.85 + thin * 0.25);
  gl_FragColor = vec4(light * 0.93 * vAir.a + vAir.rgb, alpha);
}
`;

/** Cloud round the arc's foot, in soft heaps that turn to the eye. `bed` tells it where the land is. */
export function clouds(realm: Realm, bed: Realm): Mesh {
  const puff: number[] = [];
  const look: number[] = [];
  let k = 0;
  const chance = () => {
    k = (k + 0.61803398875) % 1;
    const v = Math.sin(k * 9973.13 + puff.length) * 43758.5453;
    return v - Math.floor(v);
  };
  for (const b of BANKS) {
    const line = b.line.map((p) => new Vector3(...p));
    for (let i = 0; i < b.puffs; i++) {
      const s = ((i + chance()) / b.puffs) * (line.length - 1);
      const j = Math.min(Math.floor(s), line.length - 2);
      const p = line[j]!.clone().lerp(line[j + 1]!, s - j);
      // Torn thin toward its ends.
      const full = Math.sin(Math.PI * Math.min(1, Math.max(0, (i + 0.5) / b.puffs))) ** 0.7;
      const out = (chance() + chance() - 1) * b.wide * (0.35 + 0.65 * full);
      const turn = chance() * Math.PI * 2;
      const size = (b.size[0] * 0.55 + (b.size[1] - b.size[0] * 0.55) * chance() ** 1.7) * (0.4 + 0.6 * full);
      puff.push(p.x + Math.cos(turn) * out, p.y + (chance() + chance() - 1) * b.tall, p.z + Math.sin(turn) * out, size);
      look.push(chance(), b.thick * (0.35 + 0.65 * chance()) * (0.25 + 0.75 * full), 0.42 + 0.28 * chance(), (chance() - 0.5) * 0.9);
    }
  }
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const at = new InstancedBufferAttribute(new Float32Array(puff), 4);
  const own = new InstancedBufferAttribute(new Float32Array(look), 4);
  g.setAttribute('iPuff', at);
  g.setAttribute('iLook', own);
  g.instanceCount = puff.length / 4;
  const mesh = new Mesh(g, new ShaderMaterial({ uniforms: { ...realm, ...bed }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: DoubleSide }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;
  // The farthest is drawn first; they stand far off, so once for each new place of the eye will do.
  const last = new Vector3(Infinity, 0, 0);
  mesh.onBeforeRender = (_r, _s, camera) => {
    if (camera.position.distanceTo(last) < 150) return;
    last.copy(camera.position);
    const order = Array.from({ length: g.instanceCount }, (_, i) => i).sort((a, b) => dist(b) - dist(a));
    function dist(i: number) {
      return Math.hypot(puff[i * 4]! - last.x, puff[i * 4 + 1]! - last.y, puff[i * 4 + 2]! - last.z);
    }
    order.forEach((i, j) => {
      at.set(puff.slice(i * 4, i * 4 + 4), j * 4);
      own.set(look.slice(i * 4, i * 4 + 4), j * 4);
    });
    at.needsUpdate = own.needsUpdate = true;
  };
  return mesh;
}
