import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, type Matrix4, NoColorSpace, RepeatWrapping, ShaderMaterial, type Texture, TextureLoader, Vector3 } from 'three';
import type { Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import { HAZE } from './air';
import { STRENGTH } from './hours';
import { PLACE, SEEN, sizeOf, TOOLS } from './matter';
import { SHEER } from './wires';
import { unpacked } from './world';

const BASE = `${import.meta.env.BASE_URL}zenith/`;

type Slice = [from: number, count: number];
type Triple = [number, number, number];
/** What assets/blender/zenith/kit.py writes. Metres, y up. */
type Parts = Record<string, { box: [Triple, Triple]; matter: Record<string, [at: Slice, normal: Slice, shade: Slice, triangles: Slice, wide: boolean, base: Triple]> }>;
/** Four bunches of harps: the parts each is strung from, their places, turns about the upright, and sizes. */
export interface Bunches {
  wide: number;
  tall: number;
  made: [part: string, x: number, y: number, z: number, turn: number, size: number][][];
}
interface KitInfo {
  parts: Parts;
  bunches: Bunches;
}

/** How a matter takes light. through is what passes from behind, sway how far the wind carries it. */
interface Look {
  shine: number;
  through?: number;
  sway?: number;
  metal?: boolean;
  /** Bone's own surface lies on it. */
  tile?: boolean;
  glow?: boolean;
  /** Water that falls: streaks sliding down it. */
  falls?: boolean;
  /** Hair: each strand its own shade, dark where they stand close. */
  strands?: boolean;
  tint?: Triple;
}
const LOOKS: Record<string, Look> = {
  bone: { shine: 0.12, through: 0.1, tile: true },
  deck: { shine: 1.1, tile: true, tint: [0.86, 0.87, 0.92] },
  hull: { shine: 0.4, tile: true },
  iron: { shine: 0.35, metal: true },
  worn: { shine: 0.7, metal: true },
  cut: { shine: 0.2 },
  cord: { shine: 0.1 },
  vein: { shine: 0.1 },
  tar: { shine: 0.8 },
  tine: { shine: 0.2, through: 0.45, sway: 0.12 },
  fin: { shine: 0.5, through: 0.55, sway: 1, tint: [0.86, 0.77, 0.66], strands: true },
  body: { shine: 0.35 },
  stem: { shine: 0.3, through: 0.2, tint: [0.8, 0.72, 0.62] },
  thread: { shine: 0.5, through: 0.9, sway: 0.4, tint: [0.72, 0.60, 0.50] },
  seed: { shine: 0.5, through: 0.6 },
  glow: { shine: 0, glow: true },
  felt: { shine: 0.03, tint: [0.62, 0.5, 0.36] },
  skin: { shine: 0.35, through: 0.7 },
  water: { shine: 0.6, falls: true },
};

const VERT = /* glsl */ `
${PLACE}
uniform float uTime;
uniform float uSway;
uniform float uGust;
attribute vec4 color;
attribute vec2 iOwn;       // its dice, and how far a mouth's fingers stand open
varying vec3 vOwn;
varying vec3 vN;
varying vec4 vShade;
void main() {
  vec3 p = uLo + position.xyz * uSize, n = normal;
#ifdef FINGERS
  if (color.a > 0.5) {
    // Each finger swings about its own root, ninety metres out.
    float a = floor(atan(p.z, p.x) / 0.785398 + 0.5) * 0.785398, k = -0.62 * (1.0 - iOwn.y), c = cos(k), s = sin(k);
    vec3 r = vec3(cos(a), 0.0, sin(a)); float out_ = dot(p, r) - 90.0, up = p.y + 10.0, no = dot(n, r);
    p += r * (out_ * c - up * s - out_) + vec3(0.0, out_ * s + up * c - up, 0.0);
    n += r * (no * c - n.y * s - no) + vec3(0.0, no * s + n.y * c - n.y, 0.0);
  }
#endif
  mat4 m = modelMatrix * instanceMatrix;
  if (uSway > 0.0) {
    // One wave every four seconds, running with the wind at nine metres a second.
    vec3 at = (m * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    float wave = sin(uTime * 1.571 - dot(at.xz, vec2(0.848, -0.530)) * 0.1745 + iOwn.x * 0.9), far = length(p.xz);
    p += (vec3(0.0, 0.10, 0.0) * wave + vec3(0.0, 0.05, 0.11) * sin(uTime * 3.7 + p.x * 2.3 + iOwn.x * 40.0)) * uSway * min(far * far * 0.4, 1.4) * (0.45 + uGust);
  }
  vOwn = (m * vec4(p, 0.0)).xyz;
  vN = turned(mat3(m), n);
  vShade = color;
  place(m * vec4(p, 1.0));
}
`;

const FRAG = /* glsl */ `
${AIR}
${HAZE}
${TOOLS}
${SEEN}
uniform sampler2D uBone;
uniform vec3 uBase;
uniform vec3 uTint;
uniform float uShine;
uniform float uThrough;
varying vec3 vOwn;
varying vec3 vN;
varying vec4 vShade;
void main() {
  if (uReflect > 0.5 && vP.y < 0.0) discard;
#ifdef GLOW
  gl_FragColor = vec4(throughAir(vec3(1.0, 0.56, 0.24) * ${(9 * STRENGTH).toFixed(3)}), 1.0);
#else
  vec3 n = normalize(vN), d = eyeWay();
  if (!gl_FrontFacing) n = -n;
  vec3 c = uBase * vShade.rgb * uTint;
  float rough = 1.0;
#ifdef TILE
  // The tile lies on it from three sides, four metres wide, and is gone by the time it would repeat to the eye.
  float px = length(fwidth(vOwn)), near = 1.0 - smoothstep(0.03, 0.22, px);
  c *= vec3(0.82, 0.80, 0.78);
#ifndef TRODDEN
  c *= mix(vec3(1.0), vec3(0.66, 0.60, 0.53), ramp(softAt(vOwn * vec3(0.055, 0.02, 0.055), max(log2(px * 1.8), 0.0)), 0.40, 0.62));
#endif
  if (near > 0.0) {
    vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z;
    vec3 q = vOwn * 0.25;
    vec3 a = texture(uBone, q.zy).rgb, b = texture(uBone, q.xz).rgb, e = texture(uBone, q.xy).rgb;
    float l = a.b * w.x + b.b * w.y + e.b * w.z;
    c *= mix(1.0, pow(l / 0.793, 1.6), near);
    vec3 t = vec3(0.0, a.g - 0.5, a.r - 0.5) * w.x + vec3(b.r - 0.5, 0.0, b.g - 0.5) * w.y + vec3(e.r - 0.5, e.g - 0.5, 0.0) * w.z;
    n = normalize(n + t * 1.6 * near);
    rough = l;
  }
#endif
#ifdef STRANDS
  float grain = softAt(vOwn * vec3(13.0, 0.3, 13.0), max(log2(length(fwidth(vOwn)) * 416.0), 0.0));
  c *= pow(vShade.g, 2.6) * mix(vec3(0.80, 0.77, 0.73), vec3(1.10, 1.09, 1.06), ramp(grain, 0.34, 0.66));
#endif
  vec3 sky = mix(uGround, uAmb, n.y * 0.5 + 0.5) * 0.60;
  float s = dot(n, uSunDir);
  vec3 e = sky + uSunCol * 0.17 * max(s, 0.0);
  vec3 col = c * e;
  // Thin things: what falls on the back comes through, warmer.
  col += c * vec3(1.05, 0.88, 0.62) * uThrough * (uSunCol * 0.17 * max(-s, 0.0) + uSunCol * 0.10 * pow(max(dot(d, uSunDir), 0.0), 4.0) + sky * 0.3);
  vec3 r = reflect(d, n);
  float f = pow(1.0 - clamp(dot(n, -d), 0.0, 1.0), 5.0);
#ifdef METAL
  col = c * 0.35 * e + panoAt(vec3(r.x, abs(r.y), r.z), 5.0) * mix(c, vec3(1.0), f) * uShine * vShade.g * (0.35 + 0.65 * smoothstep(-0.4, 0.5, r.y));
#else
  col += panoAt(vec3(r.x, abs(r.y), r.z), 4.0 + rough) * (0.035 + 0.6 * f) * uShine * smoothstep(-0.3, 0.3, r.y);
#endif
#ifdef FALLS
  // Threads of it part and join as they go down, quicker than the eye can hold.
  float streak = softAt(vec3(vOwn.xz * 3.2, vOwn.y * 0.10 + uTime * 1.9), 0.0) * 0.6 + softAt(vec3(vOwn.zx * 8.0, vOwn.y * 0.22 + uTime * 3.6), 0.0) * 0.4;
  float a = vShade.a * smoothstep(0.36, 0.66, streak) * 0.62;
  gl_FragColor = vec4(throughAir((sky * 0.9 + uSunCol * 0.05 * (0.4 + pow(max(dot(d, uSunDir), 0.0), 3.0))) * (0.7 + 0.6 * streak)) * a, a);
#else
  gl_FragColor = vec4(throughAir(col), 1.0);
#endif
#endif
}
`;

/** For the renderer: not worth laying its depth down first, and what no mirror needs to show. */
export const ONCE = { depth: null };
export const SMALL = { depth: null, small: true };

/** One thing of the kit, drawn many times: a mesh for each matter in it, all with the same places. */
export class Copies {
  readonly group = new Group();
  private readonly meshes: InstancedMesh[] = [];
  private readonly own: InstancedBufferAttribute;
  private n = 0;

  constructor(kit: Kit, name: string, private readonly room: number) {
    this.group.name = name;
    this.own = new InstancedBufferAttribute(new Float32Array(room * 2), 2);
    this.own.setUsage(DynamicDrawUsage);
    for (const [shape, look] of kit.part(name)) {
      const g = new BufferGeometry();
      g.setIndex(shape.getIndex());
      for (const [k, a] of Object.entries(shape.attributes)) g.setAttribute(k, a);
      g.setAttribute('iOwn', this.own);
      const m = new InstancedMesh(g, look, room);
      m.instanceMatrix.setUsage(DynamicDrawUsage);
      if (this.meshes[0]) m.instanceMatrix = this.meshes[0].instanceMatrix;
      m.frustumCulled = false;
      this.meshes.push(m);
      this.group.add(m);
    }
    this.end();
  }

  begin() {
    this.n = 0;
  }
  add(at: Matrix4, dice = 0, open = 1) {
    if (this.n >= this.room) return;
    this.meshes[0]!.setMatrixAt(this.n, at);
    this.own.setXY(this.n++, dice, open);
  }
  end() {
    this.group.visible = this.n > 0;
    for (const m of this.meshes) m.count = this.n;
    if (!this.n) return;
    this.meshes[0]!.instanceMatrix.needsUpdate = true;
    this.own.needsUpdate = true;
  }
  /** For what never moves. */
  put(all: readonly Matrix4[]): this {
    this.begin();
    all.forEach((m, i) => this.add(m, (i * 0.618) % 1));
    this.end();
    return this;
  }
}

/** What stands within reach of the eye, made by the design by hand. */
export class Kit {
  private readonly looks = new Map<string, ShaderMaterial>();
  readonly gust = { value: 0 };

  private constructor(
    private readonly shared: Shared,
    private readonly info: KitInfo,
    private readonly bin: ArrayBuffer,
    readonly bone: Texture,
    readonly harps: Texture,
  ) {}

  get bunches(): Bunches {
    return this.info.bunches;
  }

  /** Fetches it all; the lights it stands in are given after. */
  static async load(): Promise<(shared: Shared) => Kit> {
    const [info, bin, bone, harps] = await Promise.all([fetch(`${BASE}kit.json`).then((r) => r.json() as Promise<KitInfo>), unpacked(`${BASE}kit.bin.gz`), new TextureLoader().loadAsync(`${BASE}bone.webp`), new TextureLoader().loadAsync(`${BASE}harps.webp`)]);
    harps.colorSpace = NoColorSpace;
    harps.anisotropy = 4;
    bone.wrapS = bone.wrapT = RepeatWrapping;
    bone.colorSpace = NoColorSpace;
    bone.anisotropy = 8;
    return (shared) => new Kit(shared, info, bin, bone, harps);
  }

  part(name: string): [BufferGeometry, ShaderMaterial][] {
    const p = this.info.parts[name];
    if (!p) throw new Error(`the kit has no ${name}`);
    const lo = new Vector3(...p.box[0]), box = { lo, size: new Vector3(...p.box[1]).sub(lo) };
    return Object.entries(p.matter).map(([matter, [at, normal, shade, triangles, wide, base]]) => {
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(new Uint16Array(this.bin, ...at), 4, true));
      g.setAttribute('normal', new BufferAttribute(new Int8Array(this.bin, ...normal), 4, true));
      g.setAttribute('color', new BufferAttribute(new Uint8Array(this.bin, ...shade), 4, true));
      g.setIndex(new BufferAttribute(wide ? new Uint32Array(this.bin, ...triangles) : new Uint16Array(this.bin, ...triangles), 1));
      const look = LOOKS[matter] ?? { shine: 0.2 }, key = `${name}/${matter}`;
      let m = this.looks.get(key);
      if (!m) {
        const defines: Record<string, number> = {};
        if (look.tile) defines.TILE = 1;
        if (matter === 'deck') defines.TRODDEN = 1;
        if (look.metal) defines.METAL = 1;
        if (look.glow) defines.GLOW = 1;
        if (look.falls) defines.FALLS = 1;
        if (look.strands) defines.STRANDS = 1;
        if (name === 'mouth_open') defines.FINGERS = 1;
        m = new ShaderMaterial({ defines, uniforms: { ...this.shared, ...sizeOf(box), uBone: { value: this.bone }, uBase: { value: base }, uTint: { value: look.tint ?? (name.startsWith('mouth') && matter === 'bone' ? [0.62, 0.62, 0.67] : [1, 1, 1]) }, uShine: { value: look.shine }, uThrough: { value: look.through ?? 0 }, uSway: { value: look.sway ?? 0 }, uGust: this.gust }, vertexShader: VERT, fragmentShader: FRAG, side: 2, userData: name.startsWith('mouth') ? ONCE : SMALL, ...(look.falls ? SHEER : {}) });
        this.looks.set(key, m);
      }
      return [g, m];
    });
  }
}
