import { DataArrayTexture, HalfFloatType, type IUniform, LinearFilter, LinearSRGBColorSpace, NoColorSpace, RepeatWrapping, RGBAFormat, type Texture, TextureLoader, Vector3 } from 'three';
import type { Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import { HOUR_LIGHT, type HourLight, type Moment, SKIES, type SkyName } from './hours';
import type { Shape } from './shape';

const ACROSS = 256;
const ROWS = 66;
/** The bounce between things, which these pictures give the sky's light in place of a trace. */
const FILL = 1.35;

/** Everything a material of this world shares with the others: the moment's sky and air, the fires, the weathering. */
export type Realm = Shared;

const deg = Math.PI / 180;
/** From a bearing, degrees north of east, and a height in degrees to a way in the engine's axes. */
export const way = (yaw: number, up: number) => new Vector3(Math.cos(yaw * deg) * Math.cos(up * deg), Math.sin(up * deg), -Math.sin(yaw * deg) * Math.cos(up * deg));

/** The sky and the air of the world, at a moment between two of its hours. */
export class Air {
  readonly uniforms: Realm;
  /** The hour's numbers, blended. */
  now: HourLight = HOUR_LIGHT.before;
  private readonly light: Float32Array;
  private readonly blend = new Vector3();
  /** The skies sent for: null until they are here. */
  private failed: unknown;
  private readonly skies = new Map<SkyName, Texture | null>();

  constructor(shape: Shape, shared: Shared) {
    const soft = new DataArrayTexture(shape.read('sky.air') as Uint16Array, ACROSS, ROWS, SKIES.length);
    Object.assign(soft, { format: RGBAFormat, type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, colorSpace: LinearSRGBColorSpace, needsUpdate: true });
    this.light = shape.floats('sky.light');
    this.uniforms = {
      ...shared,
      uAirs: { value: soft },
      uHours: { value: new Vector3() },
      uSkyFrom: { value: null },
      uSkyTo: { value: null },
      uLight: { value: Array.from({ length: 9 }, () => new Vector3()) },
      uFog: { value: 1 },
      uStarWay: { value: way(-112, 34) },
      uStarLit: { value: new Vector3() },
      uHigh: { value: 0 },
      uHighWay: { value: way(6, 0.5) },
      uStars: { value: 1 },
    };
  }

  get ready() {
    if (this.failed) throw this.failed;
    return [...this.skies.values()].every((t) => t !== null);
  }

  private load(name: SkyName): Promise<Texture> {
    return new TextureLoader().loadAsync(`${import.meta.env.BASE_URL}continuum/sky-${name}.webp`).then((t) => Object.assign(t, { wrapS: RepeatWrapping, colorSpace: NoColorSpace, minFilter: LinearFilter, generateMipmaps: false, needsUpdate: true }));
  }

  /** Sends for the skies of an hour. */
  prepare({ from, to }: Pick<Moment, 'from' | 'to'>) {
    for (const name of [from, to]) {
      if (this.skies.has(name)) continue;
      this.skies.set(name, null);
      void this.load(name).then((t) => this.skies.set(name, t)).catch((error) => { this.failed = error; });
    }
  }

  /** Makes it this moment, once its skies are here: until then the last hour stands, light and sky together. */
  set(moment: Moment) {
    const { from, to, mix } = moment;
    if (!this.skies.has(from) || !this.skies.has(to)) this.prepare(moment);
    const [first, second] = [this.skies.get(from), this.skies.get(to)];
    if (!first || !second) return;
    const u = this.uniforms as Record<string, IUniform>;
    if (first === u.uSkyFrom!.value && second === u.uSkyTo!.value && mix === u.uHours!.value.z) return;
    u.uSkyFrom!.value = first;
    u.uSkyTo!.value = second;
    const [i, j] = [SKIES.indexOf(from), SKIES.indexOf(to)];
    (u.uHours!.value as Vector3).set(i, j, mix);
    (u.uLight!.value as Vector3[]).forEach((v, k) => v.fromArray(this.light, (i * 9 + k) * 3).lerp(this.blend.fromArray(this.light, (j * 9 + k) * 3), mix).multiplyScalar(FILL));
    const [a, b] = [HOUR_LIGHT[from], HOUR_LIGHT[to]];
    const n = (k: 'fog' | 'star' | 'stars' | 'high' | 'highFrom' | 'sun' | 'exposure' | 'chop') => a[k] + (b[k] - a[k]) * mix;
    const channel = (k: 0 | 1 | 2) => a.sunColor[k] + (b.sunColor[k] - a.sunColor[k]) * mix;
    this.now = { fog: n('fog'), star: n('star'), stars: n('stars'), high: n('high'), highFrom: n('highFrom'), sun: n('sun'), sunColor: [channel(0), channel(1), channel(2)], exposure: n('exposure'), chop: n('chop') };
    u.uFog!.value = this.now.fog;
    u.uStars!.value = this.now.stars;
    (u.uStarLit!.value as Vector3).set(0.52, 0.7, 1).multiplyScalar(this.now.star / Math.PI);
    u.uHigh!.value = this.now.high * 6;
    (u.uHighWay!.value as Vector3).copy(way(this.now.highFrom, 0.5));
  }
}

/** The world's one model of sky, air and light, for every material's fragment shader. */
export const REALM = /* glsl */ `
${AIR}
precision highp sampler2DArray;
uniform sampler2DArray uAirs;
uniform vec3 uHours;
uniform vec3 uLight[9];
uniform float uFog;
uniform vec3 uStarWay;
uniform vec3 uStarLit;
uniform float uHigh;
uniform vec3 uHighWay;
uniform float uReflect;
uniform float uPlane;
uniform sampler2D uHeights;
uniform sampler2D uLeans;
uniform sampler2D uHearths;    // light of the fires on level ground, seen from above
uniform vec4 uHearthsAt;       // its corner, and one over its width

/** Where a way in the world stands in the stored skies: across, and radians up. */
vec2 bearing(vec3 d) { return vec2(0.5 - atan(-d.z, d.x) * 0.15915494, asin(clamp(d.y, -1.0, 1.0))); }

vec3 softSky(vec2 b) {
  float v = ((b.y / PI + 0.5) * 128.0 - 62.0) / 66.0;
  return mix(textureLod(uAirs, vec3(b.x, v, uHours.x), 0.0).rgb, textureLod(uAirs, vec3(b.x, v, uHours.y), 0.0).rgb, uHours.z);
}

/** The sky's light on a surface, by the way it faces: radiance of a white one. Sea, sand and snow give some of it back from below and beside, so nothing stands quite black. */
vec3 skyLit(vec3 n) {
  float x = n.x, y = -n.z, z = n.y;
  return max(uLight[0] * 0.282095 + 0.488603 * (uLight[1] * y + uLight[2] * z + uLight[3] * x) + 1.092548 * (uLight[4] * x * y + uLight[5] * y * z + uLight[7] * x * z)
    + uLight[6] * 0.315392 * (3.0 * z * z - 1.0) + uLight[8] * 0.546274 * (x * x - y * y), 0.0) + uLight[0] * 0.282095 * 0.75;
}

/** Far things take the colour of the sky behind them, more so low down. */
vec3 airBetween(vec3 col, vec3 from, vec3 to) {
  vec3 d = to - from;
  float L = max(length(d), 1e-3);
  d /= L;
  float lo = max(min(from.y, to.y), -20.0), sg = max(abs(to.y - from.y), 10.0);
  float mean = (exp(-lo / 1500.0) - exp(-(lo + sg) / 1500.0)) / sg * 1500.0;
  float f = 1.0 - exp(-L * mean * uFog / 21000.0);
  return f < 0.002 ? col : mix(col, 0.92 * softSky(bearing(normalize(vec3(d.x, max(d.y, 0.012), d.z)))), f);
}

/** Light the fires throw on a surface, from the map of what they throw on the ground. */
vec3 hearthLit(vec3 p, vec3 n) {
  vec2 uv = (p.xz - uHearthsAt.xy) * uHearthsAt.z;
  if (min(uv.x, uv.y) <= 0.0 || max(uv.x, uv.y) >= 1.0) return vec3(0.0);
  return texture(uHearths, uv).rgb * max(0.35 + 0.65 * n.y, 0.0);
}
`;

export const SURFACE = /* glsl */ `
varying vec3 vP;
varying vec3 vMirror;
/** In the mirror the air runs only from the surface to the water; the water adds the rest. */
vec3 airPath(vec3 col) {
  if (uReflect < 0.5) return airBetween(col, cameraPosition, vP);
  float s = (cameraPosition.y - uPlane) / max(cameraPosition.y - vMirror.y, 1e-3);
  return airBetween(col, cameraPosition + (vMirror - cameraPosition) * s, vP);
}
vec3 toEye() { return normalize(cameraPosition - (uReflect > 0.5 ? vMirror : vP)); }
void drown() { if (uReflect > 0.5 && vP.y < uPlane - 0.05) discard; }
`;

/** The vertex side of SURFACE: call it with the true place of the point. */
export const PLACE = /* glsl */ `
uniform float uReflect;
uniform float uPlane;
varying vec3 vP;
varying vec3 vMirror;
void place(vec3 p) {
  vP = p;
  vMirror = uReflect > 0.5 ? vec3(p.x, 2.0 * uPlane - p.y, p.z) : p;
  gl_Position = projectionMatrix * viewMatrix * vec4(vMirror, 1.0);
}
`;
