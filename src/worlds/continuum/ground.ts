import { type BufferGeometry, DoubleSide, Group, Mesh, ShaderMaterial, type Texture, Vector3 } from 'three';
import { CASTS } from '../../render/pipeline';
import { PLACE, REALM, type Realm, SURFACE } from './air';
import type { Shape } from './shape';

/** The two squares of land the scripts measured: west and south corner, metres a point (assets/blender/continuum/ground.py). */
export const ISLAND = { west: -9592, south: -6342, cell: 8, width: 16384 } as const;
export const NEAR = { west: -2344, south: 6906, cell: 1, width: 2048 } as const;

/** Reads the maps of the ground: how it leans, how much sky it sees. */
export const GROUND_MAPS = /* glsl */ `
uniform sampler2D uIsland;
uniform sampler2D uNear;
uniform vec3 uIslandAt;    // west, north edge as z, one over the width
uniform vec3 uNearAt;
/** Lean of the ground east and south, and the share of the sky it sees. */
vec3 groundAt(vec3 p) {
  vec2 n = (p.xz - uNearAt.xy) * uNearAt.z;
  vec2 i = (p.xz - uIslandAt.xy) * uIslandAt.z;
  vec2 e = min(n, 1.0 - n);
  float w = smoothstep(0.0, 0.02, min(e.x, e.y));
  vec3 a = texture(uIsland, i).rgb, b = texture(uNear, n).rgb;
  vec3 m = mix(a, b, w);
  vec2 s = tan((m.xy - 0.50196) * PI);
  return vec3(s.x, -s.y, m.z);
}
`;

/** Weathering laid on from the three sides: heights at one scale, and their lean as a push on the normal. */
export const WEATHER = /* glsl */ `
// On the flats the two upright projections together carry less than one
// 8-bit colour step. Take gradients before branching at the edge of a bank.
vec4 grainAt(vec3 p, vec3 w, float s) {
  vec3 q = p * s, dx = dFdx(q), dy = dFdy(q);
  vec4 top = texture(uHeights, q.xz);
  if (w.y > 0.997) return top;
  return top * w.y + textureGrad(uHeights, q.zy, dx.zy, dy.zy) * w.x + textureGrad(uHeights, q.xy, dx.xy, dy.xy) * w.z;
}
vec2 slope(vec4 sample_, bool plate) { return (plate ? sample_.zw : sample_.xy) - 0.5; }
vec3 leanAt(vec3 p, vec3 w, float s, bool plate) {
  vec3 q = p * s, dx = dFdx(q), dy = dFdy(q);
  vec2 a = slope(texture(uLeans, q.xz), plate);
  if (w.y > 0.997) return vec3(a.x, 0.0, a.y);
  vec2 b = slope(textureGrad(uLeans, q.zy, dx.zy, dy.zy), plate);
  vec2 c = slope(textureGrad(uLeans, q.xy, dx.xy, dy.xy), plate);
  return vec3(a.x * w.y + c.x * w.z, b.y * w.x + c.y * w.z, a.y * w.y + b.x * w.x);
}
vec3 leanAt(vec3 p, vec3 w, float s) { return leanAt(p, w, s, false); }
vec3 sides(vec3 n) { vec3 w = pow(abs(n), vec3(4.0)); return w / (w.x + w.y + w.z); }
/** Tilts a normal by a slope that lies in the world, keeping to the surface. */
vec3 tilted(vec3 n, vec3 g) { return normalize(n - (g - n * dot(g, n))); }
float ease(float x, float a, float b) { return smoothstep(a, b, x); }
float part(float x, float a, float b) { return clamp((x - a) / (b - a), 0.0, 1.0); }
`;

const VERT = /* glsl */ `
${PLACE}
attribute float aRun;
varying float vRun;
void main() { vRun = aRun; place(position); }
`;

const FRAG = /* glsl */ `
${REALM}
${SURFACE}
${GROUND_MAPS}
${WEATHER}
uniform sampler2D uMirror;
uniform sampler2D uMirrorTall;
uniform mat4 uMirrorVP;
varying float vRun;
void main() {
  drown();
  vec3 p = vP;
  vec3 m = groundAt(p);
  vec3 n0 = normalize(vec3(-m.x, 1.0, -m.y));
  vec3 w = sides(n0);
  float far = distance(p, cameraPosition);
  vec4 a = grainAt(p, w, 1.0 / 5.5), b = grainAt(p.zyx, w.zyx, 1.0 / 47.0), c = grainAt(p, w, 1.0 / 410.0);
  float big = texture(uHeights, p.xz / 2600.0).a;
  // Beds of rock lie level in the cliffs, each its own hardness.
  float bed = texture(uHeights, vec2(p.y / 95.0 + (b.r - 0.5) * 0.12, (p.x + p.z) / 5000.0)).r;
  vec3 g = leanAt(p, w, 1.0 / 5.5) * 0.16 * (1.0 - ease(far, 120.0, 700.0)) + leanAt(p.zyx, w.zyx, 1.0 / 47.0).zyx * mix(0.30, 1.4, ease(p.y, 60.0, 130.0)) + leanAt(p, w, 1.0 / 410.0) * 1.1 * ease(p.y, 20.0, 160.0);
  g += leanAt(p, w, 1.0 / 1.3) * 0.16 * (1.0 - ease(far, 12.0, 70.0));
  float up = n0.y;
  // Close to, the ground is slabs with grit blown into their joints, and stones lying on them.
  float close = 1.0 - ease(far, 40.0, 220.0);
  vec4 s1 = grainAt(p, w, 1.0 / 9.0), s2 = grainAt(p, w, 1.0 / 2.1);
  float joint = (1.0 - part(s1.g, 0.06, 0.24)) * close;
  float grit = part(up, 0.80, 0.96) * part(b.r * 0.5 + s1.r * 0.7 + joint * 0.25, 0.36, 0.60) * (1.0 - ease(p.y, 60.0, 130.0));
  g += leanAt(p, w, 1.0 / 9.0, true) * 0.8 * close * (1.0 - grit);
  float stone = part(s2.b, 0.60, 0.70) * part(s1.a * 0.5 + b.b * 0.6, 0.48, 0.62) * (1.0 - ease(far, 18.0, 90.0)) * step(0.7, up);
  float high = ease(p.y, 20.0, 120.0);
  vec3 n = tilted(n0, g);

  float tone = bed * 0.42 + b.r * 0.34 + c.r * 0.25 + a.r * 0.4;
  vec3 col = mix(vec3(0.046, 0.044, 0.044), vec3(0.170, 0.155, 0.138), part(tone, 0.48, 0.92));
  col = mix(col, mix(vec3(0.200, 0.168, 0.134), vec3(0.300, 0.262, 0.212), ease(p.y, 25.0, 45.0)) * (0.72 + 0.56 * s2.r), grit * 0.8);
  col *= 1.0 - 0.6 * joint * (1.0 - grit);
  col = mix(col, vec3(0.085, 0.080, 0.078) * (0.6 + s2.r), stone);
  float face = 1.0 - part(up, 0.55, 0.88);
  // Rain has run down the faces and left them dark.
  float run = texture(uHeights, vec2((p.x - p.z) / 60.0, p.y / 700.0)).r;
  col = mix(col, vec3(0.038, 0.036, 0.035), part(run, 0.52, 0.70) * face * 0.8);
  // Moss and thin soil on the treads, where the wind lets it lie.
  float soil = part(up, 0.6, 0.86) * part(p.y, 6.0, 40.0) * part(c.r * 0.7 + b.r * 0.5, 0.52, 0.72);
  col = mix(col, mix(vec3(0.060, 0.043, 0.026), vec3(0.050, 0.058, 0.026), part(b.r, 0.4, 0.62)), soil * 0.85);
  // Snow: thick on what lies level, blown off the edges.
  float line = p.y + (big - 0.5) * 900.0 + (c.r - 0.5) * 260.0;
  float snow = part(line, 330.0, 720.0) * part(n.y * 0.55 + up * 0.45 + (b.r - 0.5) * 0.35, 0.58, 0.76);
  col = mix(col, vec3(0.66, 0.70, 0.76), snow);
  float stream = part(vRun, 0.70, 0.88) * part(p.y, 2.0, 14.0);
  float rushing = texture(uHeights, vec2((p.x - p.z) / 26.0, p.y / 130.0 + uTime * 0.05)).r;
  col = mix(col, vec3(0.62, 0.68, 0.72), stream * part(rushing, 0.32, 0.62));

  // The beach: the tide flats hold a film of water, and the last wave has only just left the edge.
  float over = p.y < -6.0 ? p.y + 16.0 : p.y;
  float low = part(p.y, 6.0, -11.0);
  float reach = 0.22 + 0.20 * (b.r - 0.4) + 0.05 * sin(uTime * 0.55 + b.a * 9.0 + p.x * 0.03);
  float wet = (1.0 - part(over, reach, reach + 0.5)) * step(-1.0, over);
  float pool = part(a.a * 0.5 + b.a * 0.6, 0.50, 0.60) * low * part(up, 0.97, 0.995) * (1.0 - part(over, 0.8, 1.9));
  float film = max(wet * part(up, 0.90, 0.985), pool);
  col *= mix(1.0, 0.6, max(low * 0.6 * (1.0 - face), wet));

  float sky = m.z;
  float star = max(dot(n, uStarWay), 0.0) * sky;
  float sun = 0.0;
  if (uSunCol.r > 0.0) sun = max(dot(n, uSunDir), 0.0) * shadowVis(p + n0 * 0.6);
  vec3 lit = skyLit(n) * max(sky, 0.65) + uStarLit * star + uSunCol * sun / PI + hearthLit(p, n);
  vec3 light = col * lit;

  vec3 v = toEye();
  vec3 nw = normalize(mix(n, vec3(0.0, 1.0, 0.0) + (n - n0) * 0.10, film));
  vec3 r = reflect(-v, nw);
  float F = mix(0.03, 0.02, film) + (1.0 - 0.02) * pow(1.0 - clamp(dot(nw, v), 0.0, 1.0), 5.0) * mix(0.16, 0.9, film);
  vec3 seen = softSky(bearing(normalize(vec3(r.x, abs(r.y) + 0.03, r.z)))) * sky;
  if (uReflect < 0.5 && film > 0.01 && far < 400.0) {
    vec4 q = uMirrorVP * vec4(r.x, -abs(r.y), r.z, 0.0);
    vec2 uv = q.xy / max(q.w, 1e-3) * 0.5 + 0.5;
    float in_ = step(0.0, q.w) * smoothstep(0.0, 0.05, min(min(uv.x, 1.0 - uv.x) * 3.0, min(uv.y, 1.0 - uv.y)));
    vec3 there = mix(textureLod(uMirrorTall, uv, 0.0).rgb, textureLod(uMirror, uv, 0.0).rgb, film * 0.6);
    seen = mix(seen, there, in_ * film * part(over, 1.6, 0.6));
  }
  light = light * (1.0 - F) + seen * F;
  gl_FragColor = vec4(airPath(light), 1.0);
}
`;

const ARC_VERT = /* glsl */ `
${PLACE}
attribute vec3 aOwn;
varying vec3 vOwn;
varying vec2 vUv;
varying vec3 vT;
varying vec3 vB;
vec3 arc(float t) { return vec3(46000.0 * t, 13000.0 * (1.0 - pow(abs(2.0 * t - 1.0), 2.35)), -6000.0 * pow(sin(3.14159265 * clamp(t, 0.0, 1.0)), 1.25)); }
void main() {
  vOwn = aOwn;
  vUv = uv;
  float t = clamp(aOwn.x, 0.0015, 0.9985);
  vT = normalize(arc(t + 1e-3) - arc(t - 1e-3));
  vB = normalize(vec3(0.0, 0.0, -1.0) + vT * vT.z);
  place(position);
}
`;

const ARC_FRAG = /* glsl */ `
${REALM}
${SURFACE}
${WEATHER}
uniform sampler2D uLay;
uniform float uRim;       // where round the arc its land ends and its hull begins
varying vec3 vOwn;
varying vec2 vUv;
varying vec3 vT;
varying vec3 vB;
void main() {
  drown();
  vec3 p = vP;
  vec3 T = normalize(vT), B = normalize(vB), N = cross(B, T);
  if (N.y < 0.0) N = -N;
  float back = vUv.y < uRim ? 1.0 : 0.0;
  vec3 m = texture(uLay, vec2(vUv.x, 1.0 - fract(vUv.y))).rgb;
  vec2 q = m.xy * 2.0 - 1.0;
  vec3 n0 = normalize(B * q.x + T * q.y + N * sqrt(max(1.0 - dot(q, q), 0.0)) * (back * 2.0 - 1.0));
  bool torn = vOwn.z > 1.02;
  if (torn) {
    vec3 f = normalize(cross(dFdx(vMirror), dFdy(vMirror)));
    if (uReflect > 0.5) f.y = -f.y;
    n0 = dot(f, toEye()) < 0.0 ? -f : f;
  }
  vec3 w = sides(n0);
  vec4 a = grainAt(p, w, 1.0 / 310.0), b = grainAt(p.zyx, w.zyx, 1.0 / 2300.0);
  float far = distance(p, cameraPosition);
  vec4 fine = grainAt(p, w, 1.0 / 46.0);
  vec3 g = leanAt(p, w, 1.0 / 310.0) * 1.5 + leanAt(p.zyx, w.zyx, 1.0 / 2300.0).zyx * 0.8 + leanAt(p, w, 1.0 / 46.0) * 1.4 * (1.0 - ease(far, 2500.0, 9000.0));
  vec3 n = tilted(n0, g);

  // The hull: laid in courses, streaked by all that has run down it.
  float along = vOwn.x * 56000.0, round_ = vUv.y;
  float lines = texture(uHeights, vec2(round_ * 9.0, along / 9000.0)).r;
  float drip = texture(uHeights, vec2(along / 1300.0, round_ * 1.1)).r;
  vec3 hull = mix(vec3(0.030, 0.030, 0.034), vec3(0.200, 0.185, 0.165), part(lines * 0.55 + a.r * 0.5, 0.40, 0.70));
  hull = mix(hull, vec3(0.018, 0.018, 0.020), part(drip, 0.53, 0.70) * 0.75);
  // The land: rock where it is steep, thin growth on the terraces, scree under the walls, snow from where it is cold.
  float level = dot(n0, N);
  vec3 land = mix(vec3(0.028, 0.028, 0.027), vec3(0.135, 0.120, 0.102), part(a.r * 0.6 + b.r * 0.3 + fine.r * 0.25, 0.44, 0.74));
  land = mix(land, vec3(0.040, 0.048, 0.024), part(level, 0.80, 0.94) * part(b.a + a.r * 0.4, 0.58, 0.78) * (1.0 - part(p.y, 2200.0, 5200.0)) * 0.8);
  float cold = p.y + (b.r - 0.5) * 2600.0 + (a.r - 0.5) * 500.0 + 900.0 * (level - 0.8);
  float snow = part(cold, 1700.0, 5200.0) * part(level * 0.6 + dot(n, N) * 0.4 + (a.r - 0.5) * 0.9 + (b.r - 0.5) * 0.7, 0.62, 0.95) * 0.85;
  land = mix(land, vec3(0.66, 0.70, 0.76), snow);
  vec3 col = torn ? mix(vec3(0.05, 0.048, 0.046), vec3(0.20, 0.18, 0.155), part(a.r, 0.35, 0.65)) : mix(hull, land, back);

  float sky = torn ? 0.7 : m.z;
  vec3 light = skyLit(n) * sky + uStarLit * max(dot(n, uStarWay), 0.0) * sky;
  if (uSunCol.r > 0.0) light += uSunCol * max(dot(n, uSunDir), 0.0) / PI;
  // Before sunrise its height already stands in sunlight: red where the light has just come, white gold at the top.
  float h = part(p.y, 1800.0, 11500.0);
  // What stands high on its back has red sky on more sides of it than one.
  float stand = part(vOwn.y, 0.45, 1.05) * back;
  vec3 dawn = h < 0.35 ? mix(vec3(0.55, 0.10, 0.045), vec3(1.0, 0.32, 0.12), h / 0.35) : mix(vec3(1.0, 0.32, 0.12), vec3(1.0, 0.70, 0.42), (h - 0.35) / 0.65);
  light += dawn * part(dot(n, uHighWay), mix(-0.12, -0.95, stand), 0.70) * part(p.y + stand * 3200.0, 1500.0, 8800.0) * uHigh * mix(1.0, sky, 0.6);
  gl_FragColor = vec4(airPath(col * light), 1.0);
}
`;

/** The land at the arc's west foot, and the arc itself: 46 km from foot to foot, 13 km high, with 1.4 km gone out of it. */
export class Ground {
  readonly group = new Group();
  readonly land: BufferGeometry[];

  constructor(shape: Shape, realm: Realm, maps: Record<'island' | 'near' | 'arc0' | 'arc1', Texture>) {
    const material = new ShaderMaterial({
      uniforms: { ...realm, ...groundUniforms(maps) },
      vertexShader: VERT,
      fragmentShader: FRAG,
      side: DoubleSide,
    });
    const island = shape.land('island', ISLAND.west, ISLAND.south, ISLAND.cell);
    const near = shape.land('near', NEAR.west, NEAR.south, NEAR.cell);
    this.land = [...near, ...island];
    for (const g of this.land) this.add(g, material);
    for (const [name, rim] of [['arc0', 560 / 768], ['arc1', 160 / 256]] as const) {
      const m = new ShaderMaterial({ uniforms: { ...realm, uLay: { value: maps[name] }, uRim: { value: rim } }, vertexShader: ARC_VERT, fragmentShader: ARC_FRAG, side: DoubleSide });
      for (const g of shape.arc(name)) this.add(g, m);
    }
  }

  private add(g: BufferGeometry, material: ShaderMaterial) {
    const m = new Mesh(g, material);
    m.layers.enable(CASTS);
    this.group.add(m);
  }
}

export const groundUniforms = (maps: { island: Texture; near: Texture }) => ({
  uIsland: { value: maps.island },
  uNear: { value: maps.near },
  uIslandAt: { value: new Vector3(ISLAND.west, -(ISLAND.south + ISLAND.width), 1 / ISLAND.width) },
  uNearAt: { value: new Vector3(NEAR.west, -(NEAR.south + NEAR.width), 1 / NEAR.width) },
});
