import { DoubleSide, DynamicDrawUsage, Group, InstancedBufferAttribute, type InstancedBufferGeometry, Matrix4, Mesh, type PerspectiveCamera, ShaderMaterial } from 'three';
import { CASTS } from '../../render/pipeline';
import { PLACE, REALM, type Realm, SURFACE } from './air';
import { body, BODY_VERT, FINENESS } from './body';
import type { Hearth } from './fire';
import { WEATHER } from './ground';
import type { Shape } from './shape';
import type { Sparks } from './sparks';
import type { Footing, Way } from './ways';

const VERT = /* glsl */ `
${PLACE}
attribute vec4 iFireA;
attribute vec4 iFireB;
varying vec4 vFireA;
varying vec4 vFireB;
varying float vSeed;
${BODY_VERT}
void main() { stand(); vFireA = iFireA; vFireB = iFireB; vSeed = iMore.z; }
`;

const FRAG = /* glsl */ `
${REALM}
${SURFACE}
${WEATHER}
varying vec3 vN;
varying vec2 vSkin;
varying float vDeep;
varying float vKind;
varying float vHigh;
varying vec4 vFireA;
varying vec4 vFireB;
varying float vSeed;
/** Light of a fire on a surface: wrapped a little round it, for flames stand taller than a point. */
vec3 fireOn(vec4 f, vec3 p, vec3 n, float through) {
  if (f.w <= 0.0) return vec3(0.0);
  vec3 d = f.xyz - p;
  float q = dot(d, d);
  float c = dot(n, d) * inversesqrt(q);
  return vec3(1.0, 0.42, 0.13) * f.w / (q + 0.5) * (max((c + 0.18) / 1.18, 0.0) + through * max(-c, 0.0));
}
void main() {
  drown();
  vec3 p = vP;
  vec3 n = normalize(vN);
  vec3 v = toEye();
  bool comb = vKind > 1.5 && vKind < 2.5;
  if (dot(n, v) < 0.0 && !(vKind > 2.5)) n = -n;
  float ground = mix(0.45, 1.0, smoothstep(0.0, 1.3, vHigh));
  vec3 col, glow = vec3(0.0);
  float through = 0.0, wet = 0.0;
  if (comb) {
    // Gill: thin leaves full of blood, darkest at the root, that light comes through.
    float k = vDeep;
    float vein = texture(uHeights, vec2(vSkin.x * 0.7, k * 0.35 + vSeed)).b;
    col = k < 0.55 ? mix(vec3(0.10, 0.016, 0.008), vec3(0.55, 0.11, 0.025), k / 0.55) : mix(vec3(0.55, 0.11, 0.025), vec3(1.0, 0.50, 0.17), (k - 0.55) / 0.45);
    glow = vec3(1.0, 0.36, 0.085) * 0.62 * pow(k, 2.6) * mix(0.55, 1.2, part(vein, 0.3, 0.7));
    through = mix(0.25, 0.75, k);
    ground *= 0.7;
  } else if (vKind < 1.5) {
    // A hide of plates, like drying mud, rubbed and healed, with old salt on it.
    vec4 a = texture(uHeights, vSkin), b = texture(uHeights, vSkin * 3.0 + vSeed), c = texture(uHeights, vSkin * 0.31 + 0.3);
    float crack = part(a.g, 0.10, 0.34);
    col = mix(vec3(0.050, 0.052, 0.058), vec3(0.185, 0.165, 0.145), part(a.r * 0.6 + c.r * 0.6, 0.45, 0.78));
    col = mix(col, vec3(0.40, 0.37, 0.32), part(b.b * 0.6 + c.a * 0.5, 0.60, 0.72) * 0.6);
    col *= mix(0.32, 1.0, crack) * mix(0.75, 1.15, fract(vSeed * 7.3));
    wet = part(c.b * 0.5 + c.r * 0.5, 0.46, 0.62) * (1.0 - 0.5 * smoothstep(0.6, 2.0, vHigh));
    col *= mix(1.0, 0.55, wet);
    // The leans of the skin lie along and round the body.
    vec3 T = normalize(cross(n, vec3(0.0, 1.0, 0.0)) + 1e-4), B = cross(n, T);
    float close = 1.0 - smoothstep(30.0, 90.0, distance(p, cameraPosition));
    if (close > 0.0) {
      vec4 l = texture(uLeans, vSkin) - 0.502, l3 = texture(uLeans, vSkin * 3.0 + vSeed) - 0.502;
      n = normalize(n - close * (T * (l.w * 1.7 + l3.y * 0.9) + B * (l.z * 1.7 + l3.x * 0.9)));
    }
  } else if (vKind < 3.5) col = vec3(0.045, 0.044, 0.046);
  else if (vKind < 4.5) { col = vec3(0.02, 0.01, 0.01); glow = vec3(1.0, 0.30, 0.06) * 11.0 * (0.7 + 0.5 * texture(uHeights, vec2(vSeed, uTime * 0.12 + vSeed)).r); }
  else col = vec3(0.17, 0.125, 0.07);

  vec3 lit = skyLit(n) * ground * mix(0.62, 1.0, n.y * 0.5 + 0.5) + uStarLit * max(dot(n, uStarWay), 0.0) * ground;
  if (uSunCol.r > 0.0) {
    float c = dot(n, uSunDir);
    lit += uSunCol * (max(c, 0.0) + through * max(-c, 0.0)) * shadowVis(p + n * 0.12) / PI;
  }
  vec3 fire = fireOn(vFireA, p, n, through) + fireOn(vFireB, p, n, through);
  vec3 light = col * (lit + fire) + glow;
  // The wet of the hide gives back the low sky and the fire.
  float F = (0.03 + 0.5 * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0)) * mix(0.35, 1.0, wet) * (comb ? 0.5 : 1.0);
  vec3 r = reflect(-v, n);
  light += F * softSky(bearing(normalize(vec3(r.x, abs(r.y) + 0.05, r.z)))) * ground;
  vec3 h = normalize(normalize(vFireA.xyz - p) + v);
  light += vec3(1.0, 0.42, 0.13) * vFireA.w / (dot(vFireA.xyz - p, vFireA.xyz - p) + 0.5) * pow(max(dot(n, h), 0.0), 40.0) * 0.35 * wet;
  gl_FragColor = vec4(airPath(light), 1.0);
}
`;

const CHILD = 1;
const ELDER = 2;
export const CARRIES = 4;
export const FEEDS = 8;
const WADES = 16;
const WALKS = 32;

/** Ways to stand: height, span, lean of the crown forward and to the side, lift of the light foot. */
type Pose = readonly [number, number, number, number, number];
const POSES: readonly Pose[] = [
  [3.1, 1.35, 0, 0, 0],
  [2.5, 2.5, 0, 0.55, 0],
  [2.8, 1.7, 0, -0.5, 0.55],
  [2.35, 2.0, 0, -1.25, 0],
  [1.35, 2.9, 0, 0, 0],
  [2.55, 1.6, -1.95, 0, 0],
  [2.3, 1.8, 1.0, 0, 0],
];
const REST = POSES[4]!;
const LOOK = POSES[5]!;
const BOW = POSES[6]!;

interface Person {
  x: number;
  y: number;
  z: number;
  yaw: number;
  size: number;
  seed: number;
  /** Seconds after the first light until it looks up. */
  see: number;
  pose: Pose;
  who: number;
  /** What it looks up at, once it does. */
  sight: number;
  fires: { hearth: Hearth; pull: number }[];
  /** The way it walks, if it is going somewhere: `x` is then how far along it set out, `z` how far to the right. */
  way: Way | null;
}

const STEP = 1.75;

export interface Fold {
  people: Person[];
  hearths: Hearth[];
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** A slow wandering between -1 and 1, each its own. */
const drift = (t: number, seed: number) => Math.sin(t * 0.61 + seed * 71) * 0.5 + Math.sin(t * 0.37 + seed * 133) * 0.35 + Math.sin(t * 1.27 + seed * 211) * 0.15;
const turn = (from: number, to: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** Numbers that say where one scene's people, fires and rafts lie in the file. */
export const SPAN = 6;

/** Reads one scene's people and fires. */
export function fold(shape: Shape, scene: number, hearths: readonly Hearth[], ways: readonly Way[]): Person[] {
  const [first, count, fire0, fires] = Array.from(shape.read('folk.spans').subarray(scene * SPAN, scene * SPAN + 4)) as [number, number, number, number];
  const at = shape.floats('folk.at');
  const how = shape.floats('folk.how');
  const pose = shape.read('folk.pose');
  const who = shape.read('folk.who');
  const near = hearths.slice(fire0, fire0 + fires);
  return Array.from({ length: count }, (_, k) => {
    const i = first + k;
    const walks = (who[i]! & WALKS) > 0;
    const [x, y, z] = [at[i * 3]!, at[i * 3 + 2]!, at[i * 3 + 1]! * (walks ? 1 : -1)];
    const seed = how[i * 4 + 2]!;
    const lit = (walks ? [] : near).map((h) => ({ h, d: (h.x - x) ** 2 + (h.z - z) ** 2 })).filter((f) => f.d < 400).sort((a, b) => a.d - b.d).slice(0, 2);
    return { x, y, z, yaw: how[i * 4]!, size: how[i * 4 + 1]!, seed, see: how[i * 4 + 3]!, pose: POSES[walks ? 1 : pose[i]!]!, way: walks ? ways[pose[i]!]! : null, who: who[i]!, sight: (-34 * Math.PI) / 180 - Math.PI / 2 + (((seed * 91) % 1) - 0.5) * 0.7, fires: lit.map((f) => ({ hearth: f.h, pull: 1 })) };
  });
}

const FIELDS = ['iAt', 'iPose', 'iMore', 'iFireA', 'iFireB'] as const;
const FAR = [12, 36, 94, 1250];

/** Bodies of one fineness, filled anew each frame with those it is right for. */
class Bodies {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  count = 0;
  private readonly data: Float32Array[];

  constructor(fineness: number, room: number, material: ShaderMaterial, shade: ShaderMaterial, casts: boolean, mirrored: boolean, realm: Realm) {
    const g = body(FINENESS[fineness]!);
    this.data = FIELDS.map((name) => {
      const a = new InstancedBufferAttribute(new Float32Array(room * 4), 4);
      a.setUsage(DynamicDrawUsage);
      g.setAttribute(name, a);
      return a.array as Float32Array;
    });
    this.mesh = new Mesh(g, material);
    this.mesh.customDepthMaterial = shade;
    this.mesh.frustumCulled = false;
    if (casts) this.mesh.layers.enable(CASTS);
    this.mesh.onBeforeRender = () => void (g.instanceCount = realm.uReflect!.value > 0 === mirrored ? this.count : 0);
  }

  get room() {
    return this.data[0]!.length / 4;
  }

  put(row: Float32Array) {
    if (this.count >= this.room) return;
    for (let k = 0; k < FIELDS.length; k++) for (let c = 0; c < 4; c++) this.data[k]![this.count * 4 + c] = row[k * 4 + c]!;
    this.count++;
  }

  send() {
    for (const name of FIELDS) {
      const a = this.mesh.geometry.getAttribute(name) as InstancedBufferAttribute;
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.count * 4);
      a.needsUpdate = this.count > 0;
    }
    this.mesh.visible = this.count > 0;
  }
}

/** Everyone who stands in the picture. They breathe, shift their weight, feed their fires, wade; and in the end look up. */
export class People {
  readonly group = new Group();
  private readonly bodies: Bodies[];
  private readonly mirrored: Bodies;
  private readonly batches: Bodies[];
  private readonly row = new Float32Array(20);
  private readonly view = new Matrix4();
  private readonly foot: Footing = { x: 0, y: 0, z: 0, yaw: 0 };
  private folk: readonly Person[] = [];
  /** Where each stands now: its two feet, for the light the fires throw between them. */
  readonly feet = new Map<Person, [number, number, number, number]>();

  constructor(realm: Realm, private readonly sparks: Sparks) {
    const material = new ShaderMaterial({ uniforms: realm, vertexShader: VERT, fragmentShader: FRAG, side: DoubleSide });
    const shade = new ShaderMaterial({ uniforms: realm, vertexShader: `${PLACE}\n${BODY_VERT}\nvoid main() { stand(); }`, fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }', side: DoubleSide });
    this.bodies = [40, 220, 700, 1400].map((room, k) => new Bodies(k, room, material, shade, k < 3, false, realm));
    this.mirrored = new Bodies(3, 700, material, shade, false, true, realm);
    this.batches = [...this.bodies, this.mirrored];
    for (const b of this.batches) this.group.add(b.mesh);
  }

  enter(folk: readonly Person[]) {
    this.folk = folk;
    this.feet.clear();
  }

  /** `since` is seconds since the first of the six shone, below 0 before it. */
  update(time: number, since: number, camera: PerspectiveCamera, waterline: number) {
    for (const b of this.batches) b.count = 0;
    this.sparks.begin();
    camera.updateMatrixWorld();
    this.view.copy(camera.projectionMatrix).multiply(camera.matrixWorldInverse);
    const e = this.view.elements;
    const eye = camera.position;
    const sx = 1 / Math.cos(Math.atan(1 / camera.projectionMatrix.elements[0]!));
    const sy = 1 / Math.cos(Math.atan(1 / camera.projectionMatrix.elements[5]!));
    const px = sx * Math.abs(camera.projectionMatrix.elements[0]!);
    const py = sy * Math.abs(camera.projectionMatrix.elements[5]!);
    const row = this.row;
    const e0 = e[0]!, e1 = e[1]!, e3 = e[3]!, e4 = e[4]!, e5 = e[5]!, e7 = e[7]!, e8 = e[8]!, e9 = e[9]!, e11 = e[11]!, e12 = e[12]!, e13 = e[13]!, e15 = e[15]!;
    for (let idx = 0; idx < this.folk.length; idx++) {
      const p = this.folk[idx]!;
      const moves = (p.who & (WALKS | WADES)) !== 0;
      const reach = 3.4 * p.size;
      if (!moves) {
        const px0 = p.x, py0 = p.y - 0.04 + 1.4 * p.size, pz0 = p.z;
        const dx = px0 - eye.x, dy = py0 - eye.y, dz = pz0 - eye.z;
        const d2 = dx * dx + dy * dy + dz * dz;
        const nearFire = p.fires.length > 0 && d2 < 260 * 260;
        const w = e3 * px0 + e7 * py0 + e11 * pz0 + e15;
        const horiz = w >= -reach && Math.abs(e0 * px0 + e4 * py0 + e8 * pz0 + e12) <= w + reach * px;
        if (!horiz) {
          if (nearFire) this.stand(p, time, since);
          continue;
        }
        const vert = Math.abs(e1 * px0 + e5 * py0 + e9 * pz0 + e13) <= w + reach * py;
        const inMirror = Math.abs(p.y - 0.04 - waterline) < 4 && d2 < 500 * 500;
        const inSparks = (p.who & CARRIES) !== 0 && d2 > 160 * 160;
        if (!vert && !inMirror && !inSparks && !nearFire) continue;
        this.stand(p, time, since);
        const d = Math.sqrt(d2);
        if (inSparks) this.sparks.put(px0, py0, pz0, 1.1 * p.size, p.seed);
        if (inMirror) this.mirrored.put(row);
        if (!vert) continue;
        const range = d / (0.6 + 0.4 * p.size);
        let k = 0;
        while (k < FAR.length && range >= FAR[k]!) k++;
        if (k < FAR.length) this.bodies[k]!.put(row);
        continue;
      }
      this.stand(p, time, since);
      const x = row[0]!, y = row[1]! + 1.4 * p.size, z = row[2]!;
      const w = e3 * x + e7 * y + e11 * z + e15;
      if (w < -reach) continue;
      if (Math.abs(e0 * x + e4 * y + e8 * z + e12) > w + reach * px) continue;
      const d = Math.hypot(x - eye.x, y - eye.y, z - eye.z);
      if (p.who & CARRIES && d > 160) this.sparks.put(x, y, z, 1.1 * p.size, p.seed);
      // The sea's mirror shows nobody who stands far below it, down in the basin, or past sub-pixel range.
      if (Math.abs(row[1]! - waterline) < 4 && d < 500) this.mirrored.put(row);
      if (Math.abs(e1 * x + e5 * y + e9 * z + e13) > w + reach * py) continue;
      const range = d / (0.6 + 0.4 * p.size);
      let k = 0;
      while (k < FAR.length && range >= FAR[k]!) k++;
      if (k < FAR.length) this.bodies[k]!.put(row);
    }
    for (const b of this.batches) b.send();
    this.sparks.send();
  }

  /** Works out how one of them stands now, into `row`. */
  private stand(p: Person, time: number, since: number) {
    const { seed } = p;
    let [h, span, lean, side, lift] = p.pose;
    let { x, y, z, yaw } = p;
    const who = p.who & 3;
    const own = time + seed * 97;
    const breath = Math.sin(own * 1.1);
    const seen = p.see < 900 ? smooth(0, 1, (since - p.see) / (1.9 + seed * 1.6)) : 0;
    const idle = 1 - seen;
    if (p.who & WALKS || (p.who & WADES && seed < 0.62)) {
      // It goes the way a pair of dividers does: round on one foot, then round on the other.
      const beat = own * (0.42 + 0.2 * (p.who & WALKS ? 0.5 : seed));
      const go = Math.floor(beat);
      const f = smooth(0.12, 0.88, beat - go) * idle;
      let n = go;
      let way = 1;
      let along = p.yaw;
      if (p.who & WALKS) {
        // On along the way to its end, and where it began others set out.
        const { foot } = this;
        p.way!.on((p.x + (go + 0.5) * STEP) % p.way!.length, p.z, foot);
        along = foot.yaw;
        ({ x, y, z } = foot);
      } else {
        const lap = 14;
        const there = go % (2 * lap);
        [n, way] = there < lap ? [there, 1] : [2 * lap - there, -1];
        x = p.x + Math.cos(along) * (n + way * 0.5) * STEP;
        z = p.z - Math.sin(along) * (n + way * 0.5) * STEP;
      }
      const swing = (go % 2 === 0 ? 1 : -1) * Math.PI * f;
      yaw = along + (n % 2 === 0 ? 0 : Math.PI) + swing;
      const back = -way * STEP * 0.5;
      x += Math.cos(along + swing) * back;
      z -= Math.sin(along + swing) * back;
      h = 2.65;
      span = STEP;
      const up = Math.sin(Math.PI * f) * 0.5;
      // Which foot is in the air depends on which end leads.
      lift = (n % 2 === 0) === way > 0 ? up : -up;
      if (Math.abs(lift) < 1e-3) lift = 0;
      side = 0;
    } else {
      yaw += 0.16 * drift(own * 0.5, seed);
      side += 0.14 * drift(own * 0.8, seed + 0.3);
      lean += 0.10 * drift(own * 0.7, seed + 0.6);
      if (p.who & FEEDS) {
        // It lays something on the fire, holds back from the heat, and settles.
        const f = (own / 13) % 1;
        const reach = smooth(0.0, 0.10, f) * (1 - smooth(0.17, 0.30, f));
        lean = mix(lean, BOW[2] * 1.35, reach);
        h = mix(h, BOW[0] * 0.93, reach);
        lift += 0.35 * reach;
      } else if (seed > 0.72 && p.pose !== REST) {
        // Now and then one straightens and turns to another.
        const f = (own / 23) % 1;
        const up = smooth(0.0, 0.12, f) * (1 - smooth(0.45, 0.6, f));
        h = mix(h, 3.05, up);
        lean *= 1 - up;
        yaw += up * (seed - 0.86) * 9;
      }
    }
    if (seen > 0) {
      // It rises, then goes slowly over backward until the opening it carries its fire in faces the sky.
      const rise = Math.sin(Math.PI * Math.min(seen * 1.25, 1));
      const own2 = (seed * 53) % 1;
      const low = p.pose === REST ? 0.55 : 0.8 + 0.42 * own2;
      h = mix(h, LOOK[0] * low, seen) + 0.35 * rise;
      span = mix(span, LOOK[1] * (0.92 + 0.3 * ((seed * 17) % 1)), seen);
      lean = mix(lean, LOOK[2] * (0.62 + 0.55 * ((seed * 5) % 1)) * (0.6 + 0.4 * low), smooth(0.25, 1, seen)) + 0.05 * drift(own, seed) * seen;
      side = mix(side, 0.9 * (((seed * 29) % 1) - 0.5), seen);
      lift = mix(lift, 0, seen);
      yaw = mix(yaw, turn(yaw, p.sight), smooth(0, 0.7, seen)) + 0.04 * drift(own * 0.6, seed) * seen;
    }
    if (who === CHILD) span *= 1.12;
    if (who === ELDER) {
      h *= 0.94;
      side += 0.18;
    }
    const r = this.row;
    r[0] = x;
    r[1] = y - 0.04;
    r[2] = z;
    r[3] = yaw;
    r[4] = h * (1 + 0.012 * breath);
    r[5] = span;
    r[6] = lean;
    r[7] = side;
    r[8] = lift;
    r[9] = p.size;
    r[10] = seed;
    r[11] = p.who & CARRIES ? 1 : 0;
    for (let k = 0; k < 2; k++) {
      const f = p.fires[k];
      if (f) {
        r[12 + k * 4] = f.hearth.x;
        r[13 + k * 4] = f.hearth.y + f.hearth.size * 1.15;
        r[14 + k * 4] = f.hearth.z;
      }
      r[15 + k * 4] = f ? f.hearth.now : 0;
    }
    const half = span * 0.5 * p.size;
    const [cx, cz] = [Math.cos(yaw) * half, -Math.sin(yaw) * half];
    let feet = this.feet.get(p);
    if (!feet) this.feet.set(p, (feet = [0, 0, 0, 0]));
    feet[0] = x - cx;
    feet[1] = z - cz;
    feet[2] = x + cx;
    feet[3] = z + cz;
  }
}
export type { Person };
