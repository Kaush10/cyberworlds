import { BoxGeometry, CylinderGeometry, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial } from 'three';
import type { Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import { CASTS } from '../../render/pipeline';
import { GRAIN } from './grain';
import { LAMPLIGHT } from './lamps';
import { FLOOR, SLOPE, TOUCH } from './rock';
import { SLIT } from './skin';
import { WALK } from './town';

/**
 * The jacks: drums of dressed basalt sixty metres across, from the floor to the sole, each cut with one great thread.
 * Bars stand out from its foot, and the people walk them round; as they go the thread climbs, and so does the mountain.
 */

/** Bars to a drum, and how far they reach. */
const BARS = 14;
const REACH = 52;

const VERT = /* glsl */ `
uniform float uReflect;
uniform float uPlane;
uniform float uDrop;
uniform float uTurn;
attribute vec4 aJack;       // x, z, radius, which
varying vec3 vP;
varying vec3 vMirror;
varying vec3 vN;
varying vec3 vL;
float gap(float x) { return max(0.0, (${TOUCH.toFixed(1)} - x) * ${SLOPE} - uDrop); }
void main() {
  float g = gap(aJack.x);
  vec3 l;
  vec3 n;
#ifdef BAR
  // One bar: out from the drum along its own bearing, at the height of a man's chest.
  float a = float(gl_InstanceID % ${BARS}) / ${BARS}.0 * 6.2832 + uTurn;
  vec3 q = position * vec3(${REACH - 30}.0, 0.5, 0.5) + vec3(30.0 + ${(REACH - 30) / 2}.0, 1.25, 0.0);
  vec2 cs = vec2(cos(a), sin(a));
  l = vec3(q.x * cs.x - q.z * cs.y, q.y, -(q.x * cs.y + q.z * cs.x));
  n = vec3(normal.x * cs.x - normal.z * cs.y, normal.y, -(normal.x * cs.y + normal.z * cs.x));
  vL = vec3(q.x, q.y, 0.0);
#else
  l = vec3(position.x * aJack.z, (position.y + 0.5) * (g + 3.0), position.z * aJack.z);
  n = normal;
  vL = vec3(atan(position.z, position.x), l.y, aJack.w);
#endif
  vec4 w = modelMatrix * vec4(aJack.x + l.x, ${FLOOR.toFixed(1)} + l.y, aJack.y + l.z, 1.0);
  vN = n;
  vMirror = w.xyz;
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = 2.0 * uPlane - vP.y;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const FRAG = /* glsl */ `
${AIR}
${GRAIN}
${SLIT}
${LAMPLIGHT}
uniform float uReflect;
uniform float uPlane;
uniform float uTurn;
uniform float uDrop;
uniform float uPxPerRad;
varying vec3 vP;
varying vec3 vMirror;
varying vec3 vN;
varying vec3 vL;
void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < uPlane) discard;
  vec3 n = normalize(vN);
  float px = distance(p, cameraPosition) / uPxPerRad;
  vec3 w = sides(n);
  vec4 g2 = grainAt(p, w, 1.0 / 7.0, 1.3), g3 = grainAt(p, w, 1.0 / 1.3, 2.1);
  float fine = 1.0 - part(px, 0.08, 0.5);
  vec3 c;
#ifdef BAR
  // Black wood, oiled by hands.
  c = vec3(0.02, 0.014, 0.011) * (0.8 + 0.4 * g3.r);
#else
  // Courses five metres high, blocks eleven long, and the thread: one turn every nine metres up, turning with the drum.
  float round_ = vL.x * 30.0;
  float course = floor(vL.y / 5.0);
  float u = round_ + course * 4.0 + vL.z * 13.0;
  float block = abs(fract(u / 11.0) - 0.5) * 11.0, bed = abs(fract(vL.y / 5.0) - 0.5) * 5.0;
  float joint = (1.0 - smoothstep(0.05, 0.12 + px, min(5.5 - block, 2.5 - bed))) * (1.0 - part(px, 0.2, 0.9));
  float turn = fract((vL.x - uTurn) / 6.2832 + vL.y / 9.0);
  float thread = abs(turn - 0.5) * 9.0 * 2.0;
  float lip = smoothstep(0.0, 0.25 + px, thread - 1.0) * (1.0 - smoothstep(1.4, 1.6 + px, thread));
  float groove = 1.0 - smoothstep(0.6, 1.0 + px, thread);
  float tone = hash12(vec2(floor(u / 11.0), course) + vL.z * 7.0);
  c = mix(vec3(0.03, 0.03, 0.035), vec3(0.07, 0.068, 0.075), part(tone * 0.6 + g2.r * 0.6, 0.2, 1.0));
  c *= (1.0 - 0.55 * joint) * (1.0 - 0.65 * groove) * (1.0 + 0.5 * lip);
  // Worn bright where hands and bars have rubbed for ages, about the foot.
  c = mix(c, vec3(0.13, 0.12, 0.125), (1.0 - smoothstep(0.0, 3.5, vL.y)) * 0.5);
  n = normalize(n + vec3(0.0, 0.8, 0.0) * lip - vec3(0.0, 0.5, 0.0) * groove * sign(turn - 0.5));
#endif
  c *= 0.85 + 0.3 * (g3.r - 0.5) * fine + 0.2 * (g2.r - 0.5);
  float off = max(p.y - ${FLOOR.toFixed(1)}, 4.0);
  vec3 light = slitLight(p, n) + lampsAt(p, off * 1.4) * 0.75;
  // The ring of hands walking round, each with a light, at the drum's foot.
  float d = max(p.y - ${FLOOR.toFixed(1)} - 1.7, 0.0);
  light += vec3(1.0, 0.74, 0.52) * uLampPower * 0.5 * ${WALK - 30}.0 / pow(d * d + ${(WALK - 30) ** 2}.0, 1.0);
  light += lampOn(p, n);
  gl_FragColor = vec4(hazeTo(c * light, cameraPosition, p), 1.0);
}
`;

export function jackMeshes(shared: Shared, jacks: readonly (readonly number[])[], uniforms: Shared): Group {
  const at = new InstancedBufferAttribute(new Float32Array(jacks.flatMap(([x, y, r], k) => [x!, -y!, r!, k])), 4);
  const make = (base: CylinderGeometry | BoxGeometry, bars: boolean) => {
    const g = new InstancedBufferGeometry();
    g.index = base.index;
    for (const name of ['position', 'normal'] as const) g.setAttribute(name, base.getAttribute(name));
    g.setAttribute('aJack', bars ? new InstancedBufferAttribute(new Float32Array(jacks.flatMap(([x, y, r], k) => Array.from({ length: BARS }, () => [x!, -y!, r!, k]).flat())), 4) : at);
    g.instanceCount = bars ? jacks.length * BARS : jacks.length;
    const m = new Mesh(g, new ShaderMaterial({ defines: bars ? { BAR: 1 } : {}, uniforms: { ...shared, ...uniforms }, vertexShader: VERT, fragmentShader: FRAG }));
    m.frustumCulled = false;
    m.layers.enable(CASTS);
    return m;
  };
  const group = new Group();
  group.add(make(new CylinderGeometry(1, 1, 1, 72, 24, true), false), make(new BoxGeometry(1, 1, 1), true));
  return group;
}
