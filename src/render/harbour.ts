import {
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  type IUniform,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearMipmapLinearFilter,
  type Material,
  MathUtils,
  Matrix4,
  Mesh,
  type Points,
  RepeatWrapping,
  ShaderMaterial,
  type Texture,
  SRGBColorSpace,
  TextureLoader,
  TorusGeometry,
  Vector3,
} from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { type AirSettings } from './hours';
import { type Lamp, LampField, LAMPLIGHT } from './lamplight';
import { lampPoints, PATH, type Shared, SURFACE_VERT, WET_FLOOR } from './matter';
import { AIR } from './optics';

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
}

const PARTS: Record<string, Part> = {
  wall: { plates: true },
  hollow: { plates: true, fill: 2.6 },
  paving: { wet: true },
  iron: { metal: 1, fill: 2.6 },
  rod: { metal: 1 },
  leaf: { metal: 1 },
  slit: { glow: [6, 3, 1] },
};
const FLAME = new Color(75, 40, 13);
/** Height people set their lamps to once the ring has risen, metres. */
const RAISED = 4;
/** What is left of a lamp's light then: those who live here carry their own, and theirs is the line one sees. */
const LOWERED = 0.012;
/** What a lamp throws on a body a metre off; the stone has it baked in. */
const LIGHT = new Color(5.2, 2.9, 1.05);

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
uniform sampler2D uLm0, uLm1, uColour, uGrain;
uniform float uRange;
uniform float uRisen;
uniform vec2 uTraced;   // 1 under the sun the bake was made by; the sky's light as a share of the bake's
uniform vec3 uBakeSun;
uniform float uPosts;   // how much of the lamps' own light is left
uniform vec3 uEmit;
uniform vec3 uFill;
uniform vec3 uAbsorb;
/** The grain at two scales, turned against each other so the tile never shows: colour detail, slope. */
vec3 grainAt(vec2 p) {
  vec3 a = texture(uGrain, p / 2.4).rgb - 0.5;
  vec3 b = texture(uGrain, vec2(p.x * 0.8 - p.y * 0.6, p.x * 0.6 + p.y * 0.8) / 11.0).rgb - 0.5;
  b.yz = vec2(b.y * 0.8 + b.z * 0.6, -b.y * 0.6 + b.z * 0.8);
  return a + b * 0.8;
}
float line(float d, float w) { float f = fwidth(d) * 0.75 + 1e-4; return (1.0 - smoothstep(w, w + f, abs(d))) * min(1.0, w * 2.0 / f); }
void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < uPlane - 0.05) discard;
#ifdef WET
  if (uPlane > 0.0) discard;  // a floor is not in its own mirror
#endif
  if (dot(p.yz, uRoof.xy) > -0.5) discard;  // the lens lies on the bay: nothing of it stands up through the glass
  vec4 l = mix(texture(uLm0, vUv), texture(uLm1, vUv), uRisen);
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
  vec3 gu = grainAt(q.yz), gv = grainAt(q.xz), gy = grainAt(q.xy);
  float g = gu.x * k.x + gv.x * k.y + gy.x * k.z;
  vec3 bump = (out_ * gu.y + vec3(0, 1, 0) * gu.z) * k.x + (along * gv.y + vec3(0, 1, 0) * gv.z) * k.y + (along * gy.y + out_ * gy.z) * k.z;
#ifdef METAL
  bump *= 0.4;
  g *= 0.5;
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
  vec3 f0 = mix(vec3(0.03), alb * 1.6, 0.6), diffuse = alb * 0.45;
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
  vec3 col = diffuse * (sky + sun) + glint + sheen + uEmit;
#ifdef WET
  if (n0.y > 0.9 && uReflect < 0.5) col = wetFloor(col, p, v);
#endif
  gl_FragColor = vec4(airPath(col, p), 1.0);
}
`;

/** One lamp, its glass of radius 1 at the origin, held in a round iron frame; below it a post 1 long. */
function lampShape(): BufferGeometry {
  const glass = new IcosahedronGeometry(1, 3);
  const frame = new TorusGeometry(1.2, 0.12, 6, 24).toNonIndexed();
  const pin = new CylinderGeometry(0.1, 0.14, 0.4, 8).translate(0, 1.45, 0).toNonIndexed();
  const post = new CylinderGeometry(0.13, 0.24, 1, 10, 1, true).translate(0, -0.5, 0).toNonIndexed();
  const parts = [glass, frame, pin, post];
  const kind = parts.flatMap((g, i) => new Array<number>(g.getAttribute('position').count).fill(i === 0 ? 0 : i === 3 ? 2 : 1));
  const join = (name: string) => new Float32BufferAttribute(parts.flatMap((g) => Array.from(g.getAttribute(name).array)), 3);
  const out = new BufferGeometry();
  out.setAttribute('position', join('position'));
  out.setAttribute('normal', join('normal'));
  out.setAttribute('aKind', new Float32BufferAttribute(kind, 1));
  return out;
}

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
void main() {
  float h = mix(aLamp.x, max(aLamp.x, ${RAISED.toFixed(1)}), uRisen), r = aLamp.y;
  vec3 p = position * r;
  if (aKind > 1.5) p.y = -1.2 * r + position.y * (h - 1.2 * r);
  mat3 turn = mat3(instanceMatrix);
  vFrom = turn * p / r;
  vKind = aKind;
  vLit = aLit;
  vUv = vec2(0.0);
  vec4 w = modelMatrix * instanceMatrix * vec4(p + vec3(0.0, h, 0.0), 1.0);
  vMirror = vP = w.xyz;
  vN = turn * normal;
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
void main() {
  if (uReflect > 0.5 && vP.y < uPlane - 0.05) discard;
  vec3 n = normalize(vN), v = -eyeTo();
  vec3 flame = uFlame * max(vLit, 0.002);
  vec3 col = flame * mix(0.12, 1.0, pow(max(dot(n, v), 0.0), 0.7));  // thinner light at the glass's edge
  if (vKind > 0.5) {
    float d2 = dot(vFrom, vFrom);
    vec3 glow = flame * (max(dot(n, -vFrom) / sqrt(d2), 0.0) + 0.02) / d2;
    col = vec3(0.05, 0.04, 0.032) * (glow + uAmb + uSunCol * max(dot(n, uSunDir), 0.0));
  }
  gl_FragColor = vec4(airPath(col, vP), 1.0);
}
`;

export interface Harbour {
  /** What stands on the shore. */
  group: Group;
  /** The roof beams that run up under the lens, placed for the ring at its first lean: they belong to the ring. */
  rods: Group;
  /** Its lamps, as light on whoever passes. */
  lamps: LampField;
  /** How far the ring has risen, 0 at its first lean of 50 degrees, 1 at 10. */
  setRisen(r: number): void;
  /** `tended`: how brightly the lamps burn that someone looks after, by their number in the harbour's list. */
  setTime(seconds: number, tended?: readonly { id: number; lit: number }[]): void;
  /** `sameSun`: whether this hour's sun is the one the bake was lit by. */
  setHour(air: AirSettings, sameSun: boolean): void;
}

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

/** Loads the bay from `base` (public/harbour/) and builds it with its materials. */
export async function loadHarbour(base: string, shared: Shared): Promise<Harbour> {
  const tex = (name: string, srgb = false) =>
    new TextureLoader().loadAsync(base + name).then((t) => {
      t.flipY = false;
      t.minFilter = LinearMipmapLinearFilter;
      t.anisotropy = 8;
      if (srgb) t.colorSpace = SRGBColorSpace;
      return t;
    });
  const [gltf, meta, lm0, lm1, colour, grain] = await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(base + 'bay.glb'),
    fetch(base + 'harbour.json').then((r) => r.json() as Promise<Meta>),
    tex('lm-50.webp'),
    tex('lm-10.webp'),
    tex('albedo.webp', true),
    tex('grain.webp'),
  ]);
  grain.wrapS = grain.wrapT = RepeatWrapping;
  const cast = meta.lamps.map(([x, y, z, h]): Lamp => ({ at: new Vector3(x, y + h, z), color: LIGHT, lit: 1, reach: 13 }));
  const field = new LampField(cast);
  const flame = FLAME.clone();
  const own: Record<string, IUniform> = { uRisen: { value: 0 }, uPosts: { value: 1 }, uTraced: { value: [1, 1] }, uBakeSun: { value: new Color(...meta.sunTint['50']!) } };
  const material = (part: Part): ShaderMaterial =>
    new ShaderMaterial({
      side: DoubleSide,
      defines: { ...(part.metal && { METAL: 1 }), ...(part.plates && { PLATES: 1 }), ...(part.wet && { WET: 1 }) },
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
  gltf.scene.traverse((o) => o instanceof Mesh && parts.push(o));
  for (const mesh of parts) {
    const name = (mesh.material as Material).name;
    mesh.material = material(PARTS[name] ?? {});
    if (name === 'rod') rods.attach(mesh);
  }

  const lamps = meta.lamps;
  const shape = lampShape();
  shape.setAttribute('aLamp', new InstancedBufferAttribute(new Float32Array(lamps.flatMap((l) => [l[3], l[4]])), 2));
  const lit = new Float32Array(lamps.length);
  const ofPosts = new InstancedBufferAttribute(lit, 1);
  shape.setAttribute('aLit', ofPosts);
  const posts = new InstancedMesh(shape, new ShaderMaterial({ uniforms: { ...shared, ...own, uFlame: { value: flame } }, vertexShader: LAMP_VERT, fragmentShader: LAMP_FRAG }), lamps.length);
  const m = new Matrix4();
  // The frames face the sea, each turned a little its own way.
  lamps.forEach(([x, y, z], i) => posts.setMatrixAt(i, m.makeRotationY(Math.atan2(x - 930, z + 1150) + Math.PI + Math.sin(i * 12.9) * 0.5).setPosition(x, y, z)));
  posts.frustumCulled = false;
  const glassAt = (r: number) => lamps.flatMap(([x, y, z, h]) => [x, y + h + (Math.max(h, RAISED) - h) * r, z]);
  const glow: Points = lampPoints(shared, glassAt(0), 0.8, flame);
  const ofGlow = new BufferAttribute(lit, 1);
  glow.geometry.setAttribute('lit', ofGlow);
  group.add(posts, glow);

  return {
    group,
    rods,
    lamps: field,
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
      ofPosts.needsUpdate = ofGlow.needsUpdate = true;
    },
    setHour(air, sameSun) {
      own.uTraced!.value = [sameSun ? 1 : 0, (air.ambient[0] + air.ambient[1] + air.ambient[2]) / 3 / BAKE_SKY];
      (own.uBakeSun!.value as Color).setRGB(...air.sun.color).multiplyScalar(meta.sunTint['50']![0] / air.sun.color[0]);
    },
  };
}
