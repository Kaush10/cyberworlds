import { BufferGeometry, Float32BufferAttribute, type IUniform, type Matrix3, type ShaderMaterial, type Texture } from 'three';
import { CLOSE } from '../../render/harbour';

/**
 * The ring's stone and iron within a stone's throw: what the building of it and two hundred years of rain have left.
 * It is the harbour's own stone and iron (`CLOSE`), laid over the renderer's plain one, and gone again before a pixel
 * covers a hand's breadth, so from the sea the ring stays as it was.
 */

/** Replaces every given piece of a shader, and will not go on without one. */
function patch(source: string, pairs: readonly [string, string][]): string {
  return pairs.reduce((s, [from, to]) => {
    if (!s.includes(from)) throw new Error(`the stone's shader has changed: ${from}`);
    return s.replaceAll(from, to);
  }, source);
}

/**
 * The builders write as they stand, on three stilts: a figure is three stilt tips set down in wet stone, each dragged
 * one of two ways, so it counts from 0 to 7. p: metres from the number's low end; n: the number, four figures long.
 */
const MARKS = /* glsl */ `
/** How far p lies inside the grooves of a number; the slope of their sides. */
float marks(vec2 p, float n, float px, out vec2 slope) {
  slope = vec2(0.0);
  float i = floor(p.x / 0.92);
  if (i < 0.0 || i > 3.0 || abs(p.y) > 0.6) return 0.0;
  float figure = mod(floor(n / pow(8.0, 3.0 - i)), 8.0);
  vec2 q = vec2(p.x - (i + 0.5) * 0.92, p.y);
  float best = 9.0;
  vec2 away = vec2(0.0);
  for (int k = 0; k < 3; k++) {
    vec2 a = k == 0 ? vec2(-0.24, -0.3) : k == 1 ? vec2(0.2, -0.16) : vec2(-0.08, 0.16);
    float bit = mod(floor(figure / exp2(float(k))), 2.0);
    vec2 to = bit > 0.5 ? vec2(0.03, 0.3) : vec2(0.2, 0.06);
    vec2 e = q - a - to * clamp(dot(q - a, to) / dot(to, to), 0.0, 1.0);
    // The tip goes in deep and is drawn out light.
    float d = length(e) - mix(0.075, 0.035, clamp(dot(q - a, to) / dot(to, to), 0.0, 1.0));
    if (d < best) { best = d; away = e / max(length(e), 1e-4); }
  }
  slope = -away * (1.0 - smoothstep(0.03, 0.09, px)) * smoothstep(-0.07, -0.02, best) * (1.0 - smoothstep(0.0, 0.015 + px, best));
  // Worn soft, and gone before a groove is finer than a pixel: a sharp one would creep as the eye passes.
  return (1.0 - smoothstep(-0.03 - px, 0.02 + px, best)) * (1.0 - smoothstep(0.03, 0.09, px));
}
`;

const LAID = /* glsl */ `
${CLOSE}
${MARKS}
uniform mat3 uRingInv;
/** How much more or less light a dent takes: turned to the open sky and the low sun, or away. */
float turned(vec3 was, vec3 now) { return clamp(1.0 + 1.5 * dot(now - was, normalize(uSunDir + vec3(0.0, 0.5, 0.0))), 0.2, 2.2); }
`;

const POURS = /* glsl */ `
const float POUR = 8.467;
/** Where pour k begins, metres along the rim. */
float poured(float k) { return (k + 0.62 * (hash12(vec2(k + 540.0, 71.0)) - 0.5)) * POUR; }
`;
/**
 * The rim: cast in pours of 5 to 12 m, each risen in uneven lifts; wedged across every joint; stood on, while it was
 * made, by scaffolds with three feet, whose seats were stopped with mortar or left open; numbered where a builder could
 * reach from the scaffold. Rain has come out of all of it ever since.
 */
const WALL = /* glsl */ `
  vec2 fx = dFdx(q), fy = dFdy(q);
  if (abs(fx.x) + abs(fy.x) > 100.0) fx.x = fy.x = 0.0;
  float px = max(length(fx), length(fy));
  float near = 1.0 - smoothstep(0.07, 0.4, sqrt(length(fx) * length(fy)));
  if (near > 0.0) {
    vec3 a = albedo;
    vec2 tilt = vec2(0.0);
    float open = 1.0;
    // Down the face, along the rim and across it, as it has lain all these years.
    vec2 dn = side ? uFall.x * vec2(sin(th), -cos(th)) : vec2(uFall.x * sin(th), -uFall.y);
    float steep = length(dn);
    dn /= max(steep, 0.05);
    float pour = floor(q.x / POUR);
    pour += step(poured(pour + 1.0), q.x) - step(q.x, poured(pour));
    float x = q.x - poured(pour), broad = poured(pour + 1.0) - poured(pour);
    float wide = pour + 540.0;  // its number: they counted from the foot, west about
    vec3 g = grainAt(q, fx, fy);
    float blot = noise2(q * 0.21 + pour * 1.7) * 0.6 + noise2(q * 0.9) * 0.4;
    a *= 0.86 + 0.3 * hash12(vec2(wide, 3.0));
    a *= mix(vec3(0.8, 0.78, 0.76), vec3(1.16, 1.13, 1.06), smoothstep(0.3, 0.7, blot));

    // Lifts: the line where one day's pour lay hardened under the next, never quite level.
    float wob = (noise2(vec2(q.x * 0.33, wide * 3.7)) - 0.5) * 0.3 + (noise2(vec2(q.x * 1.4, wide)) - 0.5) * 0.06;
    float lift = (q.y + wob) / 1.9 + 5.0 * hash12(vec2(wide, 9.0));
    float dl = (fract(lift + 0.5) - 0.5) * 1.9, day = floor(lift + 0.5);
    float cold = smoothstep(0.15, 0.7, hash12(vec2(day, wide + 7.0))) * (0.5 + 0.5 * smoothstep(0.35, 0.6, noise2(vec2(q.x * 0.6, day))));
    a *= 0.9 + 0.2 * hash12(vec2(floor(lift), wide));
    a *= (1.0 - 0.5 * cold * line(dl, 0.014)) * (1.0 + 0.3 * cold * line(dl - 0.06, 0.035));
    tilt.y += cold * 0.35 * (line(dl + 0.03, 0.02) - line(dl - 0.03, 0.02));

    // The joint between two pours, and what has run from it.
    float dj = x < broad * 0.5 ? x : x - broad;
    float broken = 0.03 + 0.09 * pow(noise2(vec2(q.y * 1.1, wide)), 3.0);
    float cut = line(dj, broken);
    a *= 1.0 - 0.8 * cut;
    open *= 1.0 - 0.5 * exp(-abs(dj) / 0.12);
    tilt.x += sign(dj) * 0.7 * (1.0 - smoothstep(0.0, 0.06 + px, abs(abs(dj) - broken - 0.03)));
    float run = (dn.x > 0.0 ? x : broad - x) / max(abs(dn.x), 0.12), from = q.y - run * dn.y;
    float weep = smoothstep(0.42, 0.72, noise2(vec2(from * 0.9, wide * 5.1)) * 0.65 + noise2(vec2(from * 3.1, wide)) * 0.35);
    a *= mix(vec3(1.0), vec3(0.34, 0.31, 0.28), weep * exp(-run / 2.6) * smoothstep(0.1, 0.4, abs(dn.x)) * steep);

    // Wedges driven across the joint, two metres apart: some gone, some still bleeding rust.
    float wy = (fract(q.y / 2.3 + 0.5) - 0.5) * 2.3, nth = floor(q.y / 2.3 + 0.5), luck = hash12(vec2(nth, wide + 31.0));
    vec2 wq = vec2(dj, wy);
    float wedge = max(abs(wq.x) - mix(0.26, 0.1, clamp(wq.y / 0.6 + 0.5, 0.0, 1.0)), abs(wq.y) - 0.3);
    float held = 1.0 - smoothstep(-px, px, wedge);
    if (luck > 0.3) {
      a = mix(a, mix(vec3(0.05, 0.046, 0.044), vec3(0.13, 0.055, 0.024), smoothstep(-0.1, 0.25, g.x + luck - 0.6)), held);
      tilt = mix(tilt, vec2(sign(wq.x) * 0.9, 0.0) * step(0.05, abs(wq.x)), held);
    } else a *= 1.0 - 0.85 * held;
    a *= 1.0 - 0.45 * (1.0 - smoothstep(0.0, 0.05 + px, abs(wedge - 0.03)));
    vec2 below = vec2(dot(wq, dn), dot(wq, vec2(-dn.y, dn.x)) + (noise2(vec2(dot(wq, dn) * 1.3, luck * 40.0)) - 0.5) * 0.3);
    float rust = step(0.0, below.x) * (1.0 - smoothstep(0.05, 0.22, abs(below.y))) * exp(-below.x / 0.9) * step(0.3, luck);
    a = mix(a, a * vec3(0.62, 0.32, 0.17) + vec3(0.012, 0.004, 0.0), 0.8 * rust);

    // The scaffolds' seats: three holes, for something that stood on three feet.
    float up = dn.y > 0.0 ? -1.0 : 1.0;
    for (int j = 0; j < 2; j++) {
      float first = 6.4 * hash12(vec2(wide, 17.0)), cy = floor((q.y - first) / 6.4) + float(j) * up, own = hash12(vec2(cy, wide + 50.0));
      if (own < 0.45) continue;
      vec2 c = vec2(broad * (0.2 + 0.5 * own), (cy + 0.32) * 6.4 + first);
      for (int i = 0; i < 3; i++) {
        vec2 foot = i == 0 ? vec2(0.0) : i == 1 ? vec2(1.75, 0.7) : vec2(0.45, 2.0);
        vec2 e = vec2(x, q.y) - c - foot;
        float l = length(e), r = 0.2, luck = hash12(vec2(float(i) + cy * 3.0, wide + 90.0));
        float in_ = 1.0 - smoothstep(r - px, r + px, l), rim = 1.0 - smoothstep(0.0, 0.05 + px, abs(l - r - 0.02));
        vec2 w = e / max(l, 1e-3);
        if (luck > 0.45) {
          // Open: dark, but for the lower side of the hole, which sees the sky.
          a *= 1.0 - in_ * (0.93 - 0.4 * smoothstep(0.35, 1.0, l / r) * max(dot(w, dn), 0.0));
          tilt += w * rim * 0.8;
        } else {
          a *= mix(1.0, luck > 0.2 ? 1.35 : 0.62, in_) * (1.0 - 0.5 * rim);
          tilt += w * rim * 0.4;
        }
        float along = dot(e, dn), beside = dot(e, vec2(-dn.y, dn.x));
        beside += (noise2(vec2(along * 0.7, luck * 60.0)) - 0.5) * (0.2 + 0.12 * along);
        float wet = step(r * 0.6, along) * (1.0 - smoothstep(0.08, 0.24 + 0.05 * along, abs(beside))) * exp(-along / (1.4 + 4.0 * luck));
        a *= mix(vec3(1.0), luck > 0.7 ? vec3(0.5, 0.33, 0.24) : vec3(0.32, 0.3, 0.28), wet * steep);
      }
      // The number of the pour, pressed in beside the seat and rubbed with lime.
      if (own > 0.74 && broad > 6.5) {
        vec2 groove;
        float m = marks(vec2(x - 0.5 * broad + 1.84, q.y - c.y - 3.55), wide, px, groove);
        a = mix(a, vec3(0.44, 0.41, 0.36) * (0.75 + 0.8 * g.x), m * (0.45 + 0.4 * smoothstep(0.35, 0.6, blot)));
        tilt += groove * 0.9;
      }
    }

    // Edges of the steps have been knocked and washed pale.
    if (!side) {
      float edge = min(abs(abs(q.y) - 20.0), abs(abs(q.y) - 40.0)), knock = 0.05 + 0.3 * pow(noise2(vec2(q.x * 0.5, floor(q.y / 20.0))), 3.0);
      a *= 1.0 + 0.55 * (1.0 - smoothstep(knock, knock + 0.06 + px, edge + g.x * 0.1));
    }

    a *= clamp(1.0 + g.x * 1.5, 0.1, 2.0);
    tilt += g.yz * 0.9;
    vec3 tu = transpose(uRingInv) * vec3(cos(th), -sin(th), 0.0);
    vec3 tw = transpose(uRingInv) * (side ? vec3(sin(th), cos(th), 0.0) : vec3(0.0, 0.0, 1.0));
    vec3 bent = normalize(n + tu * tilt.x + tw * tilt.y);
    // The lakes and the lit sea under the ring throw the evening back up at it.
    vec3 lit = (e + uAmb * 0.35 * (0.6 + 0.4 * abs(n.z))) * turned(n, bent) * open;
    albedo = mix(albedo, a, near);
    e = mix(e, lit, near);
    n = normalize(mix(n, bent, near));
  }
`;

/** What a bar knows of itself: metres along it and across the face, half the face's width, its whole length; which way it runs; its own number. */
const BAR = /* glsl */ `
varying vec4 vBar;
varying vec3 vRuns;
varying float vOwnNo;
`;
/**
 * Iron, as the ring's builders cast it: joints every eight metres, each bar numbered at its joints; its arrises and the
 * three lines that stilts have always kept to are worn bright, and rust runs down the rest.
 */
const IRON = /* glsl */ `
  vec2 bar = vBar.xy, bx = dFdx(bar), by = dFdy(bar);
  float px = max(length(bx), length(by));
  float near = 1.0 - smoothstep(0.07, 0.4, sqrt(length(bx) * length(by)));
  vec3 shine = vec3(0.0);
  if (near > 0.0) {
    vec3 ts = normalize(vRuns), ta = normalize(cross(n, ts));
    vec3 g = grainAt(bar + vOwnNo * 9.0, bx, by) * vec3(0.5, 0.4, 0.4);
    vec2 tilt = g.yz * 0.9, dn = -vec2(ts.y, ta.y);
    float steep = length(dn);
    dn /= max(steep, 0.05);
    float along = dot(bar, dn), beside = dot(bar, vec2(-dn.y, dn.x)) + vOwnNo * 40.0;
    float thread = textureLod(uGrain, vec2(beside * 0.17, along * 0.012), 1.0).r + 0.7 * textureLod(uGrain, vec2(beside * 0.043 + 0.2, along * 0.02 + 0.6), 1.0).r;
    float weep = smoothstep(0.72, 1.0, thread);
    vec3 a = mix(uAlbedo * 1.5, vec3(0.085, 0.036, 0.017), 0.75 * weep);
    a = mix(a, vec3(0.016, 0.015, 0.016), 0.6 * (1.0 - smoothstep(0.45, 0.62, thread)));
    float rough = mix(0.5, 0.75, weep);
    const vec3 BARE = vec3(0.2, 0.165, 0.13);
    float half_ = vBar.z, bare = 0.0;
    float edge = half_ - abs(bar.y);
    bare = max(bare, 0.75 * (1.0 - smoothstep(0.015, 0.07 + px, edge + g.x * 0.12)) * (1.0 - 0.8 * smoothstep(0.03, 0.12, px)));
    // Joints, with a wrapped band of thinner iron over some of them.
    float ds = (fract(bar.x / 8.0 + 0.5) - 0.5) * 8.0, nth = floor(bar.x / 8.0 + 0.5);
    float cut = line(ds, 0.018);
    float banded = step(0.55, hash12(vec2(nth, vOwnNo * 77.0))) * step(20.0, vBar.w);
    float lap = abs(ds) - 0.42 - 0.05 * noise2(vec2(bar.y * 1.3, nth));
    float wound = (ds + bar.y * 0.09 + 0.05 * noise2(vec2(bar.y * 0.9, ds * 3.0 + nth))) * 40.0, turns = sin(wound);
    float band = banded * (1.0 - smoothstep(-px, px, lap));
    a = mix(a * (1.0 - 0.7 * cut), vec3(0.075, 0.05, 0.034) * (0.75 + 0.3 * turns), band);
    a *= 1.0 - banded * 0.55 * (1.0 - smoothstep(0.0, 0.08 + px, abs(lap - 0.05)));
    tilt.x += band * 0.35 * cos(wound) * (1.0 - smoothstep(0.02, 0.05, px));
    // Where they walk: three stilts, always in the same three lines.
    if (n.y > 0.3 && half_ > 0.7) {
      float way = min(abs(bar.y + 0.27 * half_), min(abs(bar.y - 0.05 * half_), abs(bar.y - 0.36 * half_)));
      way += 0.16 * (noise2(vec2(bar.x * 0.31, bar.y * 0.4 + vOwnNo * 9.0)) - 0.5);
      // A tip is set down here and there along its line, seldom twice on the same spot.
      float used = smoothstep(0.38, 0.7, noise2(vec2(bar.x * 0.23, floor(bar.y * 1.3) * 3.7 + vOwnNo * 9.0)) * 0.6 + noise2(vec2(bar.x * 1.9, bar.y * 2.7)) * 0.4);
      bare = max(bare, 0.8 * used * (1.0 - smoothstep(0.02, 0.2 + px, way + g.x * 0.5)));
      a *= 1.0 + 0.5 * (1.0 - smoothstep(0.1, 0.8, way));
    }
    if (half_ > 0.9 && vBar.w > 6.0 && hash12(vec2(nth, vOwnNo * 31.0)) > 0.5) {
      vec2 groove;
      float m = marks(vec2(ds - 0.9, bar.y + (hash12(vec2(nth, vOwnNo)) - 0.5) * half_ * 0.6), mod(nth + floor(vOwnNo * 512.0) * 8.0, 4096.0), px, groove);
      a = mix(a, vec3(0.2, 0.18, 0.15), m * 0.6);
      tilt += groove * 0.35;
    }
    a = mix(a, BARE, bare);
    rough = mix(rough, 0.22, bare);
    a *= max(1.0 + g.x * 1.5, 0.1);
    vec3 bent = normalize(n + ts * tilt.x + ta * tilt.y), f0, diffuse;
    iron(a, f0, diffuse);
    vec3 F = f0 + (1.0 - f0) * pow(1.0 - clamp(dot(bent, v), 0.0, 1.0), 5.0) * (1.0 - 0.5 * rough);
    vec3 back = reflect(-v, bent);
    e *= mix(1.0, turned(n, bent), near);
    shine = near * (F * panoAt(vec3(back.x, abs(back.y), back.z), 3.0 + rough * 4.0) * (1.0 - 0.92 * roofCover(p, back)) + sky * 0.8 * f0);
    albedo = mix(albedo, diffuse, near);
    n = normalize(mix(n, bent, near));
  }
`;

const LIT = '  vec3 col = albedo * e;\n';
type Ring = { uRingInv: IUniform<Matrix3> };
/** The plain stone calls how weathered it is by the name the scanned grain has in `CLOSE`. */
function lay(m: ShaderMaterial, places: Ring, grain: Texture, before: string, marks: string, after = '') {
  Object.assign(m.uniforms, { uRingInv: places.uRingInv, uWeathered: m.uniforms.uGrain, uGrain: { value: grain } });
  m.fragmentShader = patch(m.fragmentShader, [
    ['uniform float uGrain;', 'uniform float uWeathered;'],
    [' rain), uGrain);', ' rain), uWeathered);'],
    ['varying vec3 vOwn;\nvoid main() {', `varying vec3 vOwn;\n${before}\n${LAID}\nvoid main() {`],
    [LIT, `${marks}${LIT}${after}`],
  ]);
}

/** The rim's stone, taught what is seen of it from 5 to 100 m. */
export function wornStone(m: ShaderMaterial, places: Ring, grain: Texture): ShaderMaterial {
  lay(m, places, grain, POURS, WALL);
  return m;
}

/** Iron bars, drawn as copies of `bar()`. bevel: how far their arrises are cut back, metres. */
export function wornIron(m: ShaderMaterial, places: Ring, grain: Texture, bevel = 0.12): ShaderMaterial {
  lay(m, places, grain, BAR, IRON, '  col += shine;\n');
  m.vertexShader = patch(m.vertexShader, [
    ['vec4(position, 1.0)', 'vec4(cut, 1.0)'],
    ['vN = normalize(mat3(m) * normal);', 'vN = normalize(mat3(modelMatrix) * (mat3(instanceMatrix) * (normal / size)));'],
    [
      'void main() {',
      /* glsl */ `attribute vec3 aIn;
${BAR}
void main() {
  vec3 size = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  vec3 cut = position - aIn * min(vec3(${bevel.toFixed(3)}), size * 0.3) / size, own = cut * size, face = abs(normal);
  // Along its longest side, and across whichever other side this face has.
  int runs = size.x > size.y && size.x > size.z ? 0 : size.y > size.z ? 1 : 2;
  int faces = face.x > 0.8 ? 0 : face.y > 0.8 ? 1 : face.z > 0.8 ? 2 : (runs + 1) % 3;
  int s = faces == runs ? (runs + 1) % 3 : runs, a = 3 - s - faces;
  vBar = vec4(own[s], own[a], 0.5 * size[a], size[s]);
  vRuns = mat3(modelMatrix) * instanceMatrix[s].xyz;
  vOwnNo = fract(dot(instanceMatrix[3].xyz, vec3(0.137, 0.0713, 0.319)));`,
    ],
  ]);
  return m;
}

/** A box of side 1 whose arrises can be cut back: every corner knows which way is in. For `wornIron`. */
export function bar(): BufferGeometry {
  const at: number[] = [];
  const inward: number[] = [];
  const normals: number[] = [];
  /** A corner of the box as the face across `axis` has it. */
  const corner = (sign: readonly number[], axis: number) => ({ p: sign.map((s) => s / 2), i: sign.map((s, k) => (k === axis ? 0 : s)) });
  type Corner = ReturnType<typeof corner>;
  const face = (list: Corner[], n: number[]) => {
    const long = Math.hypot(...n);
    const [a, b, c] = list.map((q) => q.p.map((v, k) => v - q.i[k]! * 0.1)) as [number[], number[], number[]];
    const [u, v] = [b.map((x, k) => x - a[k]!), c.map((x, k) => x - a[k]!)] as [number[], number[]];
    const out = (u[1]! * v[2]! - u[2]! * v[1]!) * n[0]! + (u[2]! * v[0]! - u[0]! * v[2]!) * n[1]! + (u[0]! * v[1]! - u[1]! * v[0]!) * n[2]!;
    const ring = out > 0 ? list : [...list].reverse();
    for (let k = 1; k + 1 < ring.length; k++)
      for (const q of [ring[0]!, ring[k]!, ring[k + 1]!]) {
        at.push(...q.p);
        inward.push(...q.i);
        normals.push(...n.map((x) => x / long));
      }
  };
  const signs = [-1, 1];
  const put = (list: [number, number][]) => {
    const v = [0, 0, 0];
    for (const [k, s] of list) v[k] = s;
    return v;
  };
  for (let k = 0; k < 3; k++) {
    const [l, m] = [(k + 1) % 3, (k + 2) % 3];
    for (const s of signs) {
      face(([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]) => corner(put([[k, s], [l, a], [m, b]]), k)), put([[k, s]]));
      // The cut arris between this face and the next.
      for (const t of signs) {
        const c = (e: number) => put([[k, s], [l, t], [m, e]]);
        face([corner(c(-1), k), corner(c(1), k), corner(c(1), l), corner(c(-1), l)], put([[k, s], [l, t]]));
      }
    }
  }
  for (const x of signs) for (const y of signs) for (const z of signs) face([0, 1, 2].map((k) => corner([x, y, z], k)), [x, y, z]);
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(at, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  g.setAttribute('uv', new Float32BufferAttribute(new Float32Array((at.length / 3) * 2), 2));
  g.setAttribute('aIn', new Float32BufferAttribute(inward, 3));
  return g;
}
