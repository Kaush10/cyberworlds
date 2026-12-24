import { BoxGeometry, BufferGeometry, DoubleSide, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, ShapeUtils, Vector2, Vector3 } from 'three';
import { type Shared, stoneMaterial } from '../../render/matter';
import { CASTS } from '../../render/pipeline';
import { type Shard, SHARDS } from './panes';
import { PANE_FRAG, paneMaterial, type Places } from './starglass';

/**
 * The drowned field of fallen glass under the tear, read from `SHARDS`. Every pane still holds the piece of sky it last
 * saw, whichever way it now lies: ice, ember, bone or green. All of it is one mesh.
 */

const THICK = 0.4;

const VERT = /* glsl */ `
uniform float uReflect;
uniform float uPlane;
varying vec3 vP;
varying vec3 vMirror;
varying vec3 vN;
varying vec3 vL;
varying float vNear;
attribute vec3 aAlong;
attribute vec3 aUp;
attribute vec4 aSky;   // which sky, how high its river runs, on the cut edge 1 to 2 across it, a number of its own
varying vec3 vAlong;
varying vec3 vUp;
varying vec4 vSky;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vL = vec3(uv, 0.0);
  vMirror = vP = w.xyz;
  vN = mat3(modelMatrix) * normal;
  if (uReflect > 0.5) vP.y = 2.0 * uPlane - vP.y;
  vNear = 1.0;
  vAlong = mat3(modelMatrix) * aAlong;
  vUp = mat3(modelMatrix) * aUp;
  vSky = aSky;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const FRAG = /* glsl */ `
${PANE_FRAG}
varying vec3 vAlong;
varying vec3 vUp;
varying vec4 vSky;
uniform mat3 uRingInv;
vec3 hue(float h) {
  vec3 ember = vec3(1.12, 0.74, 0.50), bone = vec3(1.0, 0.95, 0.8), ice = vec3(0.55, 0.85, 1.5), green = vec3(0.6, 1.25, 0.95);
  return h < 0.33 ? mix(ember, bone, h / 0.33) : h < 0.62 ? mix(bone, ice, (h - 0.33) / 0.29) : mix(ice, green, min((h - 0.62) / 0.33, 1.0));
}
void main() {
  if (cutAway()) discard;
  vec3 v = eyeTo(), n = normalize(vN);
  if (vSky.z > 0.5) {
    vec2 way = vec2(-dot(n, vUp), dot(n, vAlong));
    gl_FragColor = vec4(airPath(cutEdge(vec2(dot(vL.xy, way), vSky.z - 1.0), ${THICK.toFixed(1)}, v, n, cross(vAlong, vUp), skyAt(vP, n) * 0.6 + 1.3, vSky.w), vP), 1.0);
    return;
  }
  float c = abs(dot(v, n));
  vec2 par = vec2(dot(v, vAlong), dot(v, vUp)) / max(c, 0.1);
  vec2 own = vec2(vSky.w * 700.0, vSky.w * 300.0);
  vec2 q = vL.xy;
  vec3 col = starfield(q + own, par, vec2(2.3, 0.75), vec3(-40.0 * vSky.y + dot(own, vec2(sin(0.6), -cos(0.6))), 20.0, 0.6), 1.0, dFdx(q), dFdy(q)) * hue(vSky.x);
  // What it gives back of the evening, a little uneven, as old glass is.
  vec2 wave = (vec2(noise2(q * 0.25 + own), noise2(q.yx * 0.25 + own + 7.0)) - 0.5) * 0.02;
  vec3 face = normalize(n * sign(-dot(n, v)) + vAlong * wave.x + vUp * wave.y);
  vec3 r = reflect(v, face);
  vec3 up = normalize(vec3(r.x, abs(r.y) + 0.02, r.z));
  float open = 1.0 - 0.9 * roofCover(vP, up) * (1.0 - torn(uRingInv * vP, uRingInv * up));
  col = mix(col, vec3(0.8, 0.95, 0.9) * evening(r, 3.0) * open, 0.02 + 0.26 * schlick(c, 0.03));
  // Salt, and the runs of old rain down it.
  float salt = smoothstep(0.56, 0.74, cloudy(q * 0.35 + own, fwidth(q.x) * 0.35));
  float runs = smoothstep(0.5, 0.75, noise2(vec2(q.x * 0.8, q.y * 0.05) + own));
  vec3 e = skyAt(vP, face) + uSunCol * max(dot(face, uSunDir), 0.0) * shadowVis(vP + face);
  col = mix(col, vec3(0.42, 0.47, 0.4) * e, max(salt, runs * 0.35) * 0.12);
  // The tide's line on what stands in it.
  if (vP.y > -0.2) col = mix(col, vec3(0.05, 0.06, 0.04) * e, 0.7 * (1.0 - smoothstep(0.25, 0.9, vP.y + 0.5 * noise2(q * 0.8))));
  gl_FragColor = vec4(airPath(col, vP), 1.0);
}
`;

export function shards(shared: Shared, places: Places, list: readonly Shard[] = SHARDS): Group {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const along: number[] = [];
  const up: number[] = [];
  const sky: number[] = [];
  const index: number[] = [];
  const shoes: Matrix4[] = [];
  const V = (p: { x: number; y: number; z: number }) => new Vector3(p.x, p.y, p.z);
  list.forEach((s, i) => {
    const [foot, a, u, f] = [V(s.foot), V(s.along), V(s.up), V(s.face)];
    const own = (i * 0.618034) % 1;
    const point = (x: number, y: number, off: number, n: Vector3, edge: number) => {
      const p = foot.clone().addScaledVector(a, x).addScaledVector(u, y).addScaledVector(f, off);
      pos.push(p.x, p.y, p.z);
      nor.push(n.x, n.y, n.z);
      uv.push(x, y);
      along.push(a.x, a.y, a.z);
      up.push(u.x, u.y, u.z);
      sky.push(s.sky[0], s.sky[1], edge, own);
      return pos.length / 3 - 1;
    };
    const flat = s.outline.map(([x, y]) => new Vector2(x, y));
    const faces = ShapeUtils.triangulateShape(flat, []);
    for (const side of [1, -1]) {
      const n = f.clone().multiplyScalar(side);
      const at = flat.map((p) => point(p.x, p.y, (side * THICK) / 2, n, 0));
      for (const [p, q, r] of faces) index.push(at[p!]!, at[q!]!, at[r!]!);
    }
    flat.forEach((p, k) => {
      const q = flat[(k + 1) % flat.length]!;
      const n = a.clone().multiplyScalar(q.y - p.y).addScaledVector(u, p.x - q.x).normalize();
      const [b0, b1, b2, b3] = [point(p.x, p.y, THICK / 2, n, 2), point(q.x, q.y, THICK / 2, n, 2), point(q.x, q.y, -THICK / 2, n, 1), point(p.x, p.y, -THICK / 2, n, 1)];
      index.push(b0, b1, b2, b0, b2, b3);
    });
    if (s.shod) {
      const long = Math.max(...s.outline.map(([x]) => x)) - Math.min(...s.outline.map(([x]) => x));
      shoes.push(new Matrix4().makeBasis(a, u, f).setPosition(foot).scale(new Vector3(long * 1.02, 1.6, 1.6)));
    }
  });
  const g = new BufferGeometry();
  for (const [name, list, size] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['aAlong', along, 3], ['aUp', up, 3], ['aSky', sky, 4]] as const) g.setAttribute(name, new Float32BufferAttribute(list, size));
  g.setIndex(index);
  const glass = new Mesh(g, paneMaterial(shared, { ...places }, VERT, FRAG, DoubleSide));
  const iron = new InstancedMesh(new BoxGeometry(1, 1, 1), stoneMaterial(shared, { albedo: [0.05, 0.05, 0.052], sheen: 0.2 }), shoes.length);
  shoes.forEach((m, i) => iron.setMatrixAt(i, m));
  const group = new Group().add(glass, iron);
  group.name = 'shards';
  for (const o of group.children) o.frustumCulled = false;
  glass.layers.enable(CASTS);
  return group;
}
