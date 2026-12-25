import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  type IUniform,
  InstancedBufferAttribute,
  InstancedMesh,
  type Material,
  MathUtils,
  Matrix4,
  Mesh,
  type Object3D,
  type Points,
  RepeatWrapping,
  ShaderMaterial,
  type Texture,
  Vector2,
  Vector3,
} from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { type Arrival, arrive } from './arrivals';
import { type AirSettings } from './hours';
import { type Lamp, LampField, LAMPLIGHT } from './lamplight';
import { lampPoints, PATH, type Shared, SURFACE_VERT, WET_FLOOR } from './matter';
import { AIR } from './optics';
import { CASTS } from './pipeline';

/**
 * World I's harbour: the bay of ribs under the leaning ring, x 440 to 1,390 along the north shore of the basin.
 * Its light is traced offline (assets/blender/harbour/bake.py) in two parts, the sun alone and the sky with the lamps,
 * for the ring at its first lean (50 degrees) and risen to 10, so the open light that floods in as the ring rises is a
 * blend of two traced states. Air, sky, sea and tone are the renderer's.
 */
interface Meta {
  /** The maps store sqrt(E / range); the sun's share is a brightness of this colour. */
  range: number;
  sunTint: Record<string, [number, number, number]>;
  /** Foot x, y, z, height of the glass above it, radius of the glass. */
  lamps: [number, number, number, number, number][];
  /** Where the split pipe stains the wall, metres along the bay from its middle. */
  leak: number;
  /** The bay's ends, metres along it. */
  span: [number, number];
}

interface Part {
  /** 1 for iron: its colour is its shine. */
  metal?: number;
  /** Cast in plates, 9 by 5 m, laid along the bay. */
  plates?: boolean;
  /** The quay's paving, under standing rain. */
  wet?: boolean;
  /** How much of the sea's light finds its way here, where the plain stone has 1. */
  fill?: number;
  glow?: [number, number, number];
  /** Drawn by what its second texture coordinates tell of wear: pushed iron, laid line, a net's meshes, weed's strands. */
  worn?: 'LEAF' | 'ROPE' | 'NET' | 'WEED';
  /** Broken slats of the ring's lens. */
  glass?: boolean;
}

const PARTS: Record<string, Part> = {
  wall: { plates: true },
  hollow: { plates: true, fill: 2.6 },
  paving: { wet: true },
  iron: { metal: 1, fill: 2.6 },
  rod: { metal: 1 },
  leaf: { metal: 1, worn: 'LEAF' },
  slit: { glow: [6, 3, 1] },
  rope: { worn: 'ROPE' },
  net: { worn: 'NET' },
  weed: { worn: 'WEED' },
  shard: { glass: true },
};
const FLAME = new Color(75, 40, 13);
/** Height people set their lamps to once the ring has risen, metres. */
const RAISED = 4;
/** What is left of a lamp's light then: those who live here carry their own, and theirs is the line one sees. */
const LOWERED = 0.012;
/** What a lamp throws on a body a metre off; the stone has it baked in. */
const LIGHT = new Color(5.2, 2.9, 1.05);

/** What makes the bay's stone and iron hold at arm's length, for every place that is built of them. */
export const CLOSE = /* glsl */ `
uniform sampler2D uGrain;
const mat2 ASKEW = mat2(0.8, 0.6, -0.6, 0.8);
/** The grain at two scales, turned against each other so the tile never shows: colour detail, slope. */
vec3 grainAt(vec2 p, vec2 px, vec2 py) {
  vec3 a = textureGrad(uGrain, p / 2.4, px / 2.4, py / 2.4).rgb - 0.5;
  vec3 b = textureGrad(uGrain, ASKEW * p / 11.0, ASKEW * px / 11.0, ASKEW * py / 11.0).rgb - 0.5;
  b.yz = vec2(b.y * 0.8 + b.z * 0.6, -b.y * 0.6 + b.z * 0.8);
  return a + b * 0.8;
}
float line(float d, float w) { float f = fwidth(d) * 0.75 + 1e-4; return (1.0 - smoothstep(w, w + f, abs(d))) * min(1.0, w * 2.0 / f); }
/** Iron: its colour is its shine. */
void iron(vec3 alb, out vec3 f0, out vec3 diffuse) { f0 = mix(vec3(0.03), alb * 1.6, 0.6); diffuse = alb * 0.45; }
`;

/**
 * Stone, iron and the rest, one shader. From far off the bake speaks: stain, tide, salt and green in the parts' own
 * colour, under the traced light. Nearer, joints and the runs below them are drawn sharp along the bay's own directions,
 * and at arm's length the scanned grain, raked by the same sun.
 */
const BAY_FRAG = /* glsl */ `
${AIR}
${PATH}
${LAMPLIGHT}
#ifdef WET
${WET_FLOOR}
#endif
${CLOSE}
uniform sampler2D uLm0, uLm1, uColour;
uniform float uRange;
uniform float uRisen;
uniform vec2 uTraced;   // 1 under the sun the bake was made by; the sky's light as a share of the bake's
uniform vec3 uBakeSun;
uniform float uPosts;   // how much of the lamps' own light is left
uniform vec3 uEmit;
uniform vec3 uFill;
uniform vec3 uAbsorb;
uniform sampler2D uTracks;  // how far to the nearest worn way, 0 to 3 m: along the bay, then 0 to 64 m out
uniform vec2 uSpan;
uniform float uLeak;
uniform float uWay;        // where along the bay the one worn way goes up
#ifdef WORN
varying vec2 vWear;
#endif
float dither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < uPlane - 0.05) discard;
#ifdef WET
  if (uPlane > 0.0) discard;  // a floor is not in its own mirror
#endif
  if (dot(p.yz, uRoof.xy) > -0.5) discard;  // the lens lies on the bay: nothing of it stands up through the glass
  vec4 l = texture(uLm0, vUv);
  if (uRisen > 0.0) l = mix(l, texture(uLm1, vUv), uRisen);  // most of the time the ring is down
  l *= l * uRange;
  // The lamps are in the sky's share. Their light is far redder than the sky's, so it can be told apart and taken down.
  l.rgb = max(l.rgb - (1.0 - uPosts) * clamp((0.72 * l.r - l.b) / 0.55, 0.0, l.r) * vec3(1.0, 0.53, 0.17), 0.0);
  vec4 a = texture(uColour, vUv);
  vec3 alb = a.rgb;
  float rough = a.a;
  vec3 n0 = normalize(vN);
  if (!gl_FrontFacing) n0 = -n0;
  vec3 v = -eyeTo();

  // The bay's own directions: along the arc, up, and out to sea.
  vec2 rel = p.xz - vec2(930.0, -1150.0);
  float ang = atan(rel.x, rel.y);
  vec3 along = vec3(cos(ang), 0.0, -sin(ang)), out_ = vec3(-sin(ang), 0.0, -cos(ang));
  vec3 q = vec3(ang * 1000.0, 1000.0 - length(rel), p.y);
  vec3 k = pow(vec3(abs(dot(n0, along)), abs(dot(n0, out_)), abs(n0.y)), vec3(6.0));
  k /= k.x + k.y + k.z;
  // Only the sides that show, and none where a pixel covers more than the grain does.
  vec3 qx = dFdx(q), qy = dFdy(q), gu = vec3(0.0), gv = vec3(0.0), gy = vec3(0.0);
  if (min(length(qx), length(qy)) < 0.5) {
    if (k.x > 0.08) gu = grainAt(q.yz, qx.yz, qy.yz);
    if (k.y > 0.08) gv = grainAt(q.xz, qx.xz, qy.xz);
    if (k.z > 0.08) gy = grainAt(q.xy, qx.xy, qy.xy);
  }
  float g = gu.x * k.x + gv.x * k.y + gy.x * k.z;
  vec3 bump = (out_ * gu.y + vec3(0, 1, 0) * gu.z) * k.x + (along * gv.y + vec3(0, 1, 0) * gv.z) * k.y + (along * gy.y + out_ * gy.z) * k.z;
#ifdef METAL
  bump *= 0.4;
  g *= 0.5;
#endif
#ifdef ROPE
  {
    // three strands laid round each other: the twist follows the line's own length and the way its surface turns
    float run = vWear.x * 64.0;
    vec3 px = dFdx(p), py = dFdy(p);
    vec3 along = normalize((cross(py, n0) * dFdx(run) + cross(n0, px) * dFdy(run)) * sign(dot(cross(px, py), n0)) + 1e-6);
    vec3 side = normalize(cross(along, vec3(0.0, 1.0, 0.0)) + 1e-5);
    float turn = atan(n0.y, dot(n0, side)) * 3.0 + run * 24.0, near = 1.0 - smoothstep(0.03, 0.12, fwidth(run));
    alb *= mix(1.0, 0.55 + 0.75 * smoothstep(-1.0, 0.4, sin(turn)), near);
    bump = bump * 0.4 + along * cos(turn) * 0.6 * near;
  }
#endif
#ifdef NET
  {
    // knotted in diamonds a hand and a half across; far off, a thin cloth
    vec2 w = vWear * 16.0, m = vec2(w.x + w.y, w.x - w.y) / 0.36, f = fwidth(m);
    vec2 e = abs(fract(m) - 0.5), l = 1.0 - smoothstep(vec2(0.05), 0.05 + f, 0.5 - e);
    float knot = 1.0 - smoothstep(0.1, 0.14 + max(f.x, f.y), length(0.5 - e));
    float solid = mix(max(max(l.x, l.y), knot), 0.3, smoothstep(0.25, 0.8, max(f.x, f.y)));
    if (solid < 0.15 + 0.7 * dither(gl_FragCoord.xy)) discard;
    alb *= 0.7 + 0.6 * knot;
  }
#endif
#ifdef WEED
  {
    // strands as wide as two fingers, each its own length, rust-red where they dry and near black in the water
    float s = q.x / 0.05 + 0.7 * sin(q.z * 4.0 + q.x * 1.3) + 0.3 * sin(q.z * 11.0 + q.x * 7.0), id = floor(s);
    float h = fract(sin(id * 12.9898) * 43758.5453), len = 0.75 * h * h + 0.5 * texture(uGrain, vec2(q.x * 0.013, 0.4)).r;
    float down = 1.12 - q.z, w = 0.46 * (1.0 - smoothstep(0.55, 1.0, down / (0.25 + len * 1.2)));
    float far = smoothstep(0.4, 1.5, fwidth(s));
    if (mix(step(abs(fract(s) - 0.5), w), step(dither(gl_FragCoord.xy), w * 1.6), far) < 0.5) discard;
    alb = mix(vec3(0.042, 0.021, 0.011), vec3(0.014, 0.016, 0.009), clamp(down * 0.9, 0.0, 1.0)) * (0.6 + 0.8 * h);
    rough = 0.3;
    bump = along * (fract(s) - 0.5) * 1.6;
  }
#endif
#ifdef LEAF
  {
    // rust weeps down the plate in threads and tongues; where stilts have pushed, bare bright metal
    float thread = texture(uGrain, vec2(q.x * 0.17, q.z * 0.012)).r + 0.7 * texture(uGrain, vec2(q.x * 0.043 + 0.2, q.z * 0.02 + 0.6)).r;
    // but only here and there: threads all over would read as the grain of wood
    float patchy = texture(uGrain, vec2(q.x * 0.11 + 0.3, q.z * 0.09)).r + 0.5 * texture(uGrain, vec2(q.x * 0.31, q.z * 0.27 + 0.4)).r;
    thread = mix(patchy * 1.13, thread, 0.15 + 0.85 * smoothstep(0.72, 0.95, patchy));
    float weep = smoothstep(0.72, 1.0, thread);
    alb = mix(alb * 0.5, vec3(0.05, 0.024, 0.012), 0.75 * weep);
    alb = mix(alb, vec3(0.012, 0.011, 0.01), 0.6 * (1.0 - smoothstep(0.45, 0.62, thread)));
    alb = mix(alb, vec3(0.2, 0.18, 0.15), step(40.0, q.z) * 0.6 * smoothstep(-0.35, 0.4, g));  // high up, a century of salt wind has dulled it pale
    alb = mix(alb, vec3(0.3, 0.24, 0.18), smoothstep(0.35, 1.0, vWear.y + g * 0.5));
    rough = mix(mix(rough, 0.75, weep), 0.2, smoothstep(0.3, 0.9, vWear.y));
  }
#endif
#ifdef PLATES
  float s = mix(q.x, q.y, step(k.y, k.x));
  float row = floor(q.z / 5.0);
  float across = s + (mod(row, 2.0) < 0.5 ? 4.5 : 0.0);
  float dz = q.z - 5.0 * floor(q.z / 5.0 + 0.5);
  float dx = across - 9.0 * floor(across / 9.0 + 0.5);
  float wall = 1.0 - k.z;
  float seam = max(line(dz, 0.035), line(dx, 0.03)) * wall;
  // Wet runs from every joint, strongest just under it, gone in three metres.
  float below = 5.0 * (row + 1.0) - q.z;
  float thread = texture(uGrain, vec2(s * 0.11, q.z * 0.004 + row * 0.37)).r + 0.6 * texture(uGrain, vec2(s * 0.031 + 0.3, row * 0.21)).r;
  float run = smoothstep(0.82, 1.05, thread) * exp(-below / 1.7) * wall;
  alb *= (1.0 - 0.55 * run) * (1.0 - 0.75 * seam);
  rough = mix(rough, 0.35, run * 0.7);
  alb *= 1.0 + 0.35 * line(dz + 0.07, 0.03) * wall;  // the joint's lower lip catches the light
  {
    // a pipe's joint split a century ago: black where it still runs, rust beside it, pale crust at its edges
    float down = clamp((8.0 - q.z) / 5.8, 0.0, 1.0);
    if (abs(q.x - uLeak) < 7.0 && q.y > -3.5 && q.y < 3.5 && q.z < 8.2) {
      float wob = textureLod(uGrain, vec2(q.x * 0.03, q.z * 0.05), 0.0).r - 0.5;
      float x = (q.x - uLeak + (wob * 3.0 + 0.7) * down) / mix(0.6, 2.7, down * (1.7 - 0.7 * down));
      float drip = textureLod(uGrain, vec2(q.x * 0.35, q.z * 0.02), 0.5).r + 0.6 * textureLod(uGrain, vec2(q.x * 0.09 + 0.7, q.z * 0.03), 0.0).r - 0.8, a = abs(x) + drip * 1.7;
      alb = mix(alb, vec3(0.33, 0.3, 0.24) * (0.8 + g), 0.5 * (1.0 - smoothstep(0.95, 1.25, a)));
      alb = mix(alb, alb * vec3(0.5, 0.29, 0.16) + vec3(0.01, 0.004, 0.001), 0.88 * (1.0 - smoothstep(0.7, 0.92, a)));
      float run = (1.0 - smoothstep(0.16, 0.34, a));
      alb = mix(alb, vec3(0.025, 0.021, 0.015), 0.9 * run);
      rough = mix(rough, 0.22, run);
    }
  }
  if (q.z < 1.6 && q.y > 10.0) {
    // weed and slime on whatever the tide covers, its upper edge ragged
    float ragged = textureLod(uGrain, vec2(q.x * 0.05, 0.3), 1.0).r + 0.5 * textureLod(uGrain, vec2(q.x * 0.31, 0.7), 2.0).r;
    float slime = (1.0 - smoothstep(-0.1, 0.35, q.z - 0.1 - ragged * 0.9));
    alb = mix(alb, vec3(0.03, 0.028, 0.011) * (0.8 + g * 1.5), 0.85 * slime);
    rough = mix(rough, 0.28, slime);
  }
#endif
#if !defined(METAL) && !defined(WORN) && !defined(GLASS)
  {
    // The one way that leads up: stone worn pale and smooth down its middle, by whatever went up it for so long.
    float off = abs(q.x - uWay + 0.5 * sin(q.z * 0.11) + g), w = 1.0 - smoothstep(0.7, 2.6, off);
    w *= 0.72 + 0.9 * textureLod(uGrain, vec2(q.x * 0.05, q.z * 0.013 + q.y * 0.017), 0.0).r - 0.45;
    w = clamp(w, 0.0, 1.0) * (1.0 - smoothstep(60.0, 90.0, q.y)) * step(1.2, q.z);
    alb = mix(alb, max(alb * 1.6, vec3(0.62, 0.57, 0.48)), 0.85 * w);
    rough = mix(rough, 0.32, w);
  }
#endif
  alb *= max(1.0 + g * 1.5, 0.1);
  vec3 n = normalize(n0 + bump * 0.9);

  // The sun's traced light, turned to the grain it rakes; under another sun, the live one with the ring's shadow.
  float d0 = dot(n0, uSunDir);
  float relief = d0 > 0.03 ? clamp(dot(n, uSunDir) / d0, 0.0, 2.0) : 1.0;
  vec3 sun = l.a * uBakeSun * mix(1.0, relief, 0.8);
  if (uTraced.x < 0.5) sun = uSunCol * max(dot(n, uSunDir), 0.0) * shadowVis(p + n0 * 2.0);
  // The bright sea lights undersides and hollows too, which the bake leaves out.
  vec3 sky = (l.rgb + uFill * (0.6 - 0.4 * n0.y)) * uTraced.y;
  sky = sky * underBody(p, n0) + lampOn(p, n);
  float drowned = exp(-(uAbsorb.g * 4.0 + 0.8) * max(-p.y, 0.0));
  sky *= drowned;
  sun *= drowned;
  // Those who live here: their shade, and the light they carry. It reaches no higher than the ledges, and is lost far off.
  float away = distance(p, cameraPosition);
  if (p.y < 28.0 && uReflect < 0.5 && away < 260.0) {
    if (away < 90.0) {
      vec2 through = bodyShade(p, uSunDir);
      sun *= through.x;
      sky *= through.y;
    }
    vec3 none;
    sky += lampLight(p, n, v, 0.0, uLampOwn, none);
  }

  float c = clamp(dot(n, v), 0.0, 1.0);
#ifdef METAL
  vec3 f0, diffuse;
  iron(alb, f0, diffuse);
#else
  vec3 f0 = vec3(0.026), diffuse = alb;
#endif
  vec3 F = f0 + (1.0 - f0) * pow(1.0 - c, 5.0) * (1.0 - 0.5 * rough);
  float m2 = max(rough * rough, 0.01);
  m2 *= m2;
  float nh = max(dot(n, normalize(v + uSunDir)), 0.0), dn = nh * nh * (m2 - 1.0) + 1.0;
  vec3 glint = sun * F * m2 / (dn * dn) / (4.0 * mix(0.25, 1.0, c)) * step(0.0, d0);
  vec3 r = reflect(-v, n);
  vec3 sheen = panoAt(vec3(r.x, abs(r.y), r.z), 3.0 + rough * 4.0) * F * clamp(dot(sky, vec3(1.1)), 0.0, 1.0) * (1.0 - 0.92 * roofCover(p, r));
#ifdef METAL
  sheen += sky * 0.8 * f0;
#endif
#ifdef GLASS
  // Near black, giving back the sky; light from behind comes through green only along the broken edges.
  diffuse = vec3(0.0008, 0.004, 0.003) + vec3(0.003, 0.034, 0.024) * smoothstep(0.55, 0.95, k.x + 0.5 * k.z) * (0.7 + g);
  diffuse += vec3(0.045, 0.041, 0.033) * smoothstep(-0.5, 0.6, g) * (0.6 + 0.4 * n0.y);  // salt dried on it in the boat
  r = reflect(-v, normalize(n0 + bump * 0.05));
  sheen = panoAt(vec3(r.x, abs(r.y), r.z), 2.5) * (0.05 + 0.95 * pow(1.0 - clamp(dot(n0, v), 0.0, 1.0), 5.0)) * (1.0 - 0.8 * roofCover(p, r));
  glint *= 0.3;
#endif
#ifdef WET
  float held = 0.0;
  if (n0.y > 0.8 && q.z < 3.2) {
    // Three stilts, always set down in the same three lines: grooves worn smooth, that hold the rain.
    vec2 at = vec2((q.x - uSpan.x) / (uSpan.y - uSpan.x), q.y / 64.0);
    float d = textureLod(uTracks, at, 0.0).r * 3.0 + g * 0.1;
    float wear = 0.65 + 0.7 * textureGrad(uGrain, q.xy / 9.0, qx.xy / 9.0, qy.xy / 9.0).r, soft = 0.07 + max(length(qx), length(qy)) * 0.5;
    held = max(1.0 - smoothstep(0.09, 0.09 + soft, d), 1.0 - smoothstep(0.08, 0.08 + soft, abs(d - 0.8))) * clamp(wear, 0.0, 1.0);
    float used = 1.0 - smoothstep(0.7, 1.9, d);
    float lip = 1.0 - smoothstep(0.0, 0.06 + soft, min(abs(d - 0.2), min(abs(d - 0.68), abs(d - 0.94))));
    diffuse *= (1.0 + 0.9 * used + 1.6 * lip * wear) * (1.0 - 0.65 * held);
    // What the split pipe has carried over the stones to the edge.
    float seep = 1.0 - smoothstep(0.5, 1.0, abs(q.x - uLeak + 0.7 + g * 4.0) / (2.4 + 0.05 * q.y));
    diffuse = mix(diffuse, vec3(0.085, 0.036, 0.014), 0.65 * seep * step(0.0, q.y) * (1.0 - smoothstep(9.0, 17.0, q.y + g * 6.0)));
  }
#endif
  // A lit room is seen past a door's edge: brightest low down, where people keep their lamps.
  vec3 emit = uEmit * (0.55 + 0.9 * (1.0 - smoothstep(0.0, 3.2, mod(q.z - 2.3, 5.9))));
  vec3 col = diffuse * (sky + sun) + glint + sheen + emit;
#ifdef WET
  if (n0.y > 0.9 && uReflect < 0.5) col = wetFloor(col, p, v, held);
#endif
  gl_FragColor = vec4(airPath(col, p), 1.0);
}
`;

/**
 * One lamp, the shape of the people who set it there: a banded seed of a shell, open to the sea and a little down,
 * with the glass in its low end, held on one thin stilt that passes through its high end. In glass radii, the glass's middle at
 * the origin, the shell's length along x; the stilt (kind 2) is a unit tube the shader draws from ground to collar.
 */
function lampShape(far: boolean): BufferGeometry {
  const at: number[] = [], normal: number[] = [], kind: number[] = [], index: number[] = [];
  const sheet = (k: number, m: number, n: number, p: (i: number, j: number) => Vector3) => {
    const base = at.length / 3, e = 1e-3;
    for (let i = 0; i <= m; i++)
      for (let j = 0; j <= n; j++) {
        const u = i / m, v = j / n, o = p(u, v);
        const du = p(Math.min(u + e, 1), v).sub(p(Math.max(u - e, 0), v)), dv = p(u, Math.min(v + e, 1)).sub(p(u, Math.max(v - e, 0)));
        const c = du.cross(dv).normalize();
        at.push(o.x, o.y, o.z);
        normal.push(c.x, c.y, c.z);
        kind.push(k);
        if (i < m && j < n) index.push(base + i * (n + 1) + j, base + (i + 1) * (n + 1) + j, base + i * (n + 1) + j + 1, base + (i + 1) * (n + 1) + j, base + (i + 1) * (n + 1) + j + 1, base + i * (n + 1) + j + 1);
      }
  };
  const SEA = -1.15;  // which way it opens, about its length, from straight down
  const HALF = 2.5, MID = 0.75; // the shell's half length, and how far its middle lies uphill of the glass's
  const seed = (t: number) => 1.18 * Math.max(1 - Math.abs(t) ** 2.3, 0) ** 0.72 + 0.015;
  const round = (x: number, r: number, a: number) => new Vector3(x, -r * Math.cos(a), r * Math.sin(a));
  sheet(0, far ? 5 : 10, far ? 8 : 20, (u, v) => round(-1.35 * Math.cos(u * Math.PI), 0.93 * Math.sin(u * Math.PI) + 1e-3, v * 2 * Math.PI));
  // open toward -z, the sea: wide at the glass, closing to nothing uphill of it
  const open = (t: number) => 2.15 * Math.max(1 - ((t + 0.4) / 0.75) ** 2, 0) ** 0.6;
  sheet(1, far ? 10 : 22, far ? 6 : 16, (u, v) => {
    const t = -Math.cos(u * Math.PI), a = open(t);
    return round(MID + t * HALF, seed(t), SEA + a + v * (2 * Math.PI - 2 * a));
  });
  sheet(2, 1, far ? 4 : 8, (u, v) => new Vector3(Math.cos(v * 2 * Math.PI), u, -Math.sin(v * 2 * Math.PI)));
  const out = new BufferGeometry();
  out.setAttribute('position', new Float32BufferAttribute(at, 3));
  out.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  out.setAttribute('aKind', new Float32BufferAttribute(kind, 1));
  out.setIndex(index);
  return out;
}

/** They lean as the people lean, 40 degrees from level with the glass low; as the ring rises they slide up their stilts
 * from where people set them, and stand up to 80 degrees. */
const LAMP_VERT = /* glsl */ `
attribute float aKind;
attribute vec2 aLamp;   // height of the glass over its foot, its radius
attribute float aLit;
uniform float uReflect;
uniform float uPlane;
uniform float uRisen;
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec2 vUv;
varying float vKind;
varying vec3 vFrom;     // from the glass's middle, in its radii
varying float vLit;
varying float vAlong;   // up the shell
void main() {
  float h = mix(aLamp.x, max(aLamp.x, ${RAISED.toFixed(1)}), uRisen), r = aLamp.y;
  float lean = radians(mix(40.0, 80.0, uRisen)), c = cos(lean), s = sin(lean);
  mat3 tip = mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0);
  vec3 p = tip * position * r, n = tip * normal;
  if (aKind > 1.5) {
    // From its foot on the stone through the shell, and a little beyond.
    vec3 foot = vec3(-0.25, -h, 0.0), up = tip * vec3(1.55, 0.0, 0.0) * r - foot;
    float len = length(up);
    up /= len;
    vec3 side = vec3(up.y, -up.x, 0.0);
    p = foot + up * position.y * (len + 0.45) + (side * position.x + vec3(0.0, 0.0, position.z)) * 0.042;
    n = side * normal.x + vec3(0.0, 0.0, normal.z);
  }
  mat3 turn = mat3(instanceMatrix);
  vFrom = turn * p / r;
  vKind = aKind;
  vLit = aLit;
  vAlong = position.x;
  vUv = vec2(0.0);
  vec4 w = modelMatrix * instanceMatrix * vec4(p + vec3(0.0, h, 0.0), 1.0);
  vMirror = vP = w.xyz;
  vN = turn * n;
  if (uReflect > 0.5) vP.y = 2.0 * uPlane - vP.y;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const LAMP_FRAG = /* glsl */ `
${AIR}
${PATH}
uniform vec3 uFlame;
varying float vKind;
varying vec3 vFrom;
varying float vLit;
varying float vAlong;
void main() {
  if (uReflect > 0.5 && vP.y < uPlane - 0.05) discard;
  // In the mirror the lamp is still drawn upright, so its own directions are those of the eye above the water.
  vec3 n = normalize(vN), v = normalize(cameraPosition - vMirror);
  if (dot(n, v) < 0.0) n = -n;
  vec3 col, flame = uFlame * max(vLit, 0.002);
  if (vKind < 0.5) {
    // Old amber glass, thick at its edges, with one small flame hanging in it. Far off, and in the water, all of it is flame.
    float edge = 1.0 - max(dot(n, v), 0.0), miss = length(cross(vFrom, v));
    vec3 near = flame * (0.028 * mix(1.0, 0.25, edge * edge) * vec3(1.0, 0.7, 0.4) + 0.16 * exp(-miss * miss * 11.0));
    col = mix(near, flame, max(uReflect, smoothstep(60.0, 220.0, length(vMirror - cameraPosition))));
  } else {
    float d2 = max(dot(vFrom, vFrom), 0.3);
    vec3 glow = flame * 0.35 * (max(dot(n, -vFrom) / sqrt(d2), 0.0) + 0.02) / d2;
    float band = vKind < 1.5 ? smoothstep(-0.5, 0.5, sin(vAlong * 7.0 + 0.8 * sin(vAlong * 2.3))) : 0.5;
    col = mix(vec3(0.02, 0.016, 0.013), vec3(0.042, 0.031, 0.022), band) * (glow + uAmb * (0.7 + 0.5 * n.y) + uSunCol * max(dot(n, uSunDir), 0.0));
    col += uSunCol * pow(max(dot(n, normalize(v + uSunDir)), 0.0), 30.0) * 0.08;
  }
  gl_FragColor = vec4(airPath(col, vP), 1.0);
}
`;

export interface Harbour {
  /** What stands on the shore. */
  group: Group;
  /** The roof beams that run up under the lens, placed for the ring at its first lean: they belong to the ring. */
  rods: Group;
  /** The scanned grain, which `CLOSE` reads. */
  grain: Texture;
  /** Its lamps, as light on whoever passes. */
  lamps: LampField;
  /** Its great shapes and its lamps: all of it that a small picture of the bay can show. */
  great: Object3D[];
  /** A mirror in water is drawn, or has been: it takes the plain shapes, which alone throw the shadows. */
  mirrored(on: boolean): void;
  /** How far the ring has risen, 0 at its first lean of 50 degrees, 1 at 10. */
  setRisen(r: number): void;
  /** `tended`: how brightly the lamps burn that someone looks after, by their number in the harbour's list. */
  setTime(seconds: number, tended?: readonly { id: number; lit: number }[]): void;
  /** Before each frame, once its time is set: the lamps near the eye are drawn round, the rest with a sixth of it. */
  seenFrom(eye: Vector3): void;
  /** `sameSun`: whether this hour's sun is the one the bake was lit by. */
  setHour(air: AirSettings, sameSun: boolean): void;
}

interface LampList {
  posts: InstancedMesh;
  size: InstancedBufferAttribute;
  burns: InstancedBufferAttribute;
  /** Which lamps are in it, by their number in the harbour's list. */
  ids: number[];
}
/** Metres within which a lamp is drawn round, and how far the eye goes before that is looked at again. */
const ROUND = 90;
const RESORTS = 6;

/** Now and then a lamp goes out, seconds apart; someone comes and lights it again. So with those no one is seen to tend. */
const OUT_EVERY = 6;
const OUT_FOR = 26;
function litAt(time: number, lit: Float32Array) {
  lit.fill(1);
  for (let s = Math.floor(time / OUT_EVERY); time - s * OUT_EVERY < OUT_FOR + 2; s--) {
    const since = time - s * OUT_EVERY;
    const lamp = Math.floor((Math.abs(Math.sin(s * 127.1 + 3.7) * 43758.5453) % 1) * lit.length);
    lit[lamp] = Math.min(lit[lamp]!, since < OUT_FOR ? Math.max(1 - since / 1.4, 0) : (since - OUT_FOR) / 2);
  }
}

/** Ambient light the bake's sky stands for, as the mean of its channels. */
const BAKE_SKY = 0.467;

/** Loads the bay from `base` (public/harbour/) and builds it with its materials. `worn`: where along it, in metres, the one worn way up is. */
/** Metres by which the plain bay may miss the true one: less than a texel of the sun's shadow map. */
const MISSES = 0.12;

/** The same points with the small steps between them left out, for shadows and for the pictures in water. */
function plainer(mesh: Mesh): BufferGeometry {
  const { geometry } = mesh, at = geometry.getAttribute('position'), plain = new BufferGeometry();
  const points = Float32Array.from({ length: at.count * 3 }, (_, i) => at.getComponent(Math.floor(i / 3), i % 3));
  const [index] = MeshoptSimplifier.simplify(new Uint32Array(geometry.index!.array), points, 3, 0, MISSES / mesh.getWorldScale(new Vector3()).x, ['ErrorAbsolute', 'Prune']);
  for (const [name, attribute] of Object.entries(geometry.attributes)) plain.setAttribute(name, attribute);
  return plain.setIndex(new BufferAttribute(index, 1));
}

export async function loadHarbour(base: string, shared: Shared, worn: number): Promise<Harbour> {
  const tex = (name: string, srgb = false, late: Arrival = {}) => arrive(base + name, { anisotropy: 4, srgb, ...late }).texture;
  const [gltf, meta, lm0, lm1, colour, grain, tracks] = await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(base + 'bay.glb'),
    fetch(base + 'harbour.json').then((r) => r.json() as Promise<Meta>),
    tex('lm-50.webp'),
    tex('lm-10.webp', false, { late: true }),
    tex('albedo.webp', true),
    tex('grain.webp', false, { late: true, blank: 128 }),
    tex('tracks.webp'),
    MeshoptSimplifier.ready,
  ]);
  grain.anisotropy = 2;  // read many times over; the maps read once keep their sharpness
  grain.wrapS = grain.wrapT = RepeatWrapping;
  const cast = meta.lamps.map(([x, y, z, h]): Lamp => ({ at: new Vector3(x, y + h, z), color: LIGHT, lit: 1, reach: 13 }));
  const field = new LampField(cast);
  const flame = FLAME.clone();
  const own: Record<string, IUniform> = { uRisen: { value: 0 }, uPosts: { value: 1 }, uTraced: { value: [1, 1] }, uBakeSun: { value: new Color(...meta.sunTint['50']!) } };
  const material = (part: Part): ShaderMaterial =>
    new ShaderMaterial({
      side: DoubleSide,
      defines: { ...(part.metal && { METAL: 1 }), ...(part.plates && { PLATES: 1 }), ...(part.wet && { WET: 1 }), ...(part.glass && { GLASS: 1 }), ...(part.worn && { WORN: 1, [part.worn]: 1 }) },
      uniforms: {
        ...shared,
        ...own,
        ...field.uniforms,
        uGrid: { value: 1 },
        uInset: { value: 0 },
        uRange: { value: meta.range },
        uLm0: { value: lm0 },
        uLm1: { value: lm1 },
        uColour: { value: colour satisfies Texture },
        uGrain: { value: grain },
        uTracks: { value: tracks },
        uSpan: { value: new Vector2(...meta.span) },
        uLeak: { value: meta.leak },
        uWay: { value: worn },
        uFill: { value: new Color(0.09, 0.075, 0.068).multiplyScalar(part.fill ?? 1) },
        uEmit: { value: new Color(...(part.glow ?? [0, 0, 0])) },
      },
      vertexShader: SURFACE_VERT,
      fragmentShader: BAY_FRAG,
    });
  const group = new Group().add(gltf.scene);
  group.updateMatrixWorld(true);
  const rods = new Group();
  const parts: Mesh[] = [];
  const great: Object3D[] = [];
  const plain: Mesh[] = [];
  gltf.scene.traverse((o) => o instanceof Mesh && parts.push(o));
  for (const mesh of parts) {
    const name = (mesh.material as Material).name;
    mesh.material = material(PARTS[name] ?? {});
    if (name === 'rod') rods.attach(mesh);
    else plain.push(new Mesh(plainer(mesh), mesh.material));
    if (name === 'wall' || name === 'paving') great.push(mesh);
  }

  const fine = parts.filter((mesh) => mesh.parent !== rods);
  fine.forEach((mesh, i) => {
    plain[i]!.layers.set(CASTS);
    plain[i]!.applyMatrix4(mesh.matrix);
    mesh.parent!.add(plain[i]!);
  });

  const lamps = meta.lamps;
  const lit = new Float32Array(lamps.length);
  const lampStuff = new ShaderMaterial({ side: DoubleSide, uniforms: { ...shared, ...own, uFlame: { value: flame } }, vertexShader: LAMP_VERT, fragmentShader: LAMP_FRAG });
  // Every lamp is in one of two lists: those near the eye, and the rest, whose roundness nobody can see.
  const list = (far: boolean): LampList => {
    const shape = lampShape(far), size = new InstancedBufferAttribute(new Float32Array(lamps.length * 2), 2), burns = new InstancedBufferAttribute(new Float32Array(lamps.length), 1);
    const posts = new InstancedMesh(shape.setAttribute('aLamp', size).setAttribute('aLit', burns), lampStuff, lamps.length);
    posts.frustumCulled = false;
    return { posts, size, burns, ids: [] };
  };
  const near = list(false), far = list(true);
  // Each leans along the bay, one way or the other, and turns its open side to the sea.
  const stands = lamps.map(([x, y, z], i) => new Matrix4().makeRotationY(Math.atan2(x - 930, z + 1150) + Math.sin(i * 12.9) * 0.4).multiply(new Matrix4().makeScale(Math.sin(i * 7.7) > 0.2 ? -1 : 1, 1, 1)).setPosition(x, y, z));
  const sorted = new Vector3(Infinity);
  const glassAt = (r: number) => lamps.flatMap(([x, y, z, h]) => [x, y + h + (Math.max(h, RAISED) - h) * r, z]);
  const glow: Points = lampPoints(shared, glassAt(0), 0.8, flame);
  const ofGlow = new BufferAttribute(lit, 1);
  glow.geometry.setAttribute('lit', ofGlow);
  group.add(near.posts, far.posts, glow);
  great.push(glow);

  return {
    group,
    rods,
    grain,
    lamps: field,
    great,
    mirrored(on) {
      for (const mesh of fine) mesh.visible = !on;
      for (const { layers } of plain) if (on) layers.enable(0); else layers.disable(0);
      // Distant lamp housings are sub-pixel in the mirror; the point halos carry their light.
      far.posts.visible = !on;
    },
    setRisen(r) {
      const up = (own.uRisen!.value = Math.min(Math.max(r, 0), 1));
      const glass = glassAt(up);
      glow.geometry.setAttribute('position', new Float32BufferAttribute(glass, 3));
      own.uPosts!.value = 1 - (1 - LOWERED) * MathUtils.smoothstep(up, 0, 0.8);
      flame.copy(FLAME).multiplyScalar(own.uPosts!.value);
      cast.forEach((l, i) => (l.at.y = glass[i * 3 + 1]!));
    },
    setTime(seconds, tended = []) {
      litAt(seconds, lit);
      for (const l of tended) lit[l.id] = l.lit;
      cast.forEach((l, i) => (l.lit = lit[i]! * own.uPosts!.value));
      ofGlow.needsUpdate = true;
    },
    seenFrom(eye) {
      if (!(sorted.distanceTo(eye) < RESORTS)) {
        sorted.copy(eye);
        near.ids = [];
        far.ids = [];
        lamps.forEach(([x, y, z], i) => (Math.hypot(x - eye.x, y - eye.y, z - eye.z) < ROUND ? near : far).ids.push(i));
        for (const { posts, size, ids } of [near, far]) {
          ids.forEach((id, i) => (posts.setMatrixAt(i, stands[id]!), size.setXY(i, lamps[id]![3], lamps[id]![4])));
          posts.count = ids.length;
          posts.instanceMatrix.needsUpdate = size.needsUpdate = true;
        }
      }
      for (const { burns, ids } of [near, far]) ids.forEach((id, i) => burns.setX(i, lit[id]!)), (burns.needsUpdate = true);
    },
    setHour(air, sameSun) {
      own.uTraced!.value = [sameSun ? 1 : 0, (air.ambient[0] + air.ambient[1] + air.ambient[2]) / 3 / BAKE_SKY];
      (own.uBakeSun!.value as Color).setRGB(...air.sun.color).multiplyScalar(meta.sunTint['50']![0] / air.sun.color[0]);
    },
  };
}
