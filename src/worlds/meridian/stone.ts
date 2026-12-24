/**
 * World I's cast stone, as sharp as the eye is near: what a trace cannot hold. The traced maps carry the light alone;
 * this is what the light falls on. One casting, poured in lifts, with the seams between them, the holes the air left, grain
 * down to a millimetre, and the streaks of whatever has run down it since. Nothing in it is a tile.
 *
 * `noise2(p)` must be there already. q is metres along the stone and up it, px how many metres a pixel covers there.
 */
export const CAST = /* glsl */ `
struct Cast { float tone; float high; float stain; float seam; };
float sees(float f, float px) { return 1.0 - smoothstep(0.15, 0.6, f * px); }
/** Every scale of grain from a hand to a millimetre, as much of it as a pixel can hold; its mean is 0. */
float grainOf(vec2 q, float px) {
  mat2 R = mat2(0.8, 0.6, -0.6, 0.8);
  float g = 0.0, a = 0.15, f = 1.3;
  for (int i = 0; i < 6; i++) {
    float s = sees(f, px);
    if (s <= 0.0) break;
    g += (noise2(q * f + float(i) * 1.7) - 0.5) * a * s;
    q = R * q;
    f *= 2.9;
    a *= 1.13;
  }
  return g;
}
/** Holes the air left in the pour: few, round, dark. */
float holesOf(vec2 q, float f, float px) {
  float s = sees(f, px);
  if (s <= 0.0) return 0.0;
  vec2 c = floor(q * f), o = fract(q * f) - 0.5;
  vec2 h = fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5);
  float r = 0.02 + 0.15 * h.x * h.x * h.y;
  vec2 to = o - (h - 0.5) * 0.7;
  float far = length(to * vec2(1.0, 0.7 + 0.6 * h.y)) * (1.0 + 0.7 * (noise2(q * f * 5.0) - 0.5));
  return step(0.62, fract(h.x * 7.3 + h.y * 3.1)) * (1.0 - smoothstep(r * 0.6, r, far)) * s;
}
/** \`lift\` is the height of one pour, 0 where the stone lies flat and shows none. */
Cast castOf(vec2 q, float px, float lift, float own) {
  Cast s;
  float grain = grainOf(q, px);
  float broad = noise2(q * 0.055 + own) * 0.6 + noise2(q * 0.17 + own * 2.0) * 0.4 - 0.5;
  s.tone = 1.0 + 0.34 * broad + 0.85 * grain;
  s.high = grain * 0.5;
  s.seam = 0.0;
  s.stain = 0.0;
  if (lift > 0.0) {
    float y = q.y + (noise2(vec2(q.x * 0.045, own)) - 0.5) * min(lift, 3.0) * 0.35 + (noise2(vec2(q.x * 0.6, own + 3.0)) - 0.5) * 0.05;
    float k = floor(y / lift), over = (y / lift - k) * lift, under = lift - over;
    float w = max(0.022, px * 1.2);
    float whole = 0.35 + 0.65 * smoothstep(0.30, 0.55, noise2(vec2(q.x * 0.5, k * 2.7 + own)));
    s.seam = (1.0 - smoothstep(w * 0.4, w, min(over, under))) * min(1.0, 0.030 / w) * whole;
    // Gravel shows just over a seam, where the pour was thin.
    float gravel = smoothstep(0.55, 0.75, noise2(q * vec2(5.0, 6.5) + k)) * exp(-over / 0.16) * smoothstep(0.45, 0.6, noise2(vec2(q.x * 0.23, k * 1.3))) * sees(6.0, px);
    // Long streaks, and short ones that hang from the seams.
    float run = noise2(vec2(q.x * 0.55, q.y * 0.020 + own)) * 0.55 + noise2(vec2(q.x * 2.3 + 4.0, q.y * 0.05)) * 0.45;
    float hang = smoothstep(0.50, 0.78, noise2(vec2(q.x * 1.9, k * 3.1))) * exp(-under / (lift * 0.42));
    s.stain = clamp(smoothstep(0.52, 0.72, run) * 0.75 + hang * 0.55, 0.0, 1.0);
    s.tone *= 1.0 + 0.05 * (fract(sin(k * 12.9 + own) * 437.5) - 0.5);
    s.tone *= (1.0 - 0.55 * s.seam) * (1.0 - 0.45 * gravel);
    s.high -= 0.4 * s.seam + 0.3 * gravel;
  }
  // They gather where the pour was stiff, and leave the rest whole.
  float stiff = smoothstep(0.42, 0.68, noise2(q * 0.21 + own + 6.0));
  float holes = max(holesOf(q, 1.7, px), holesOf(mat2(0.8, 0.6, -0.6, 0.8) * q + 3.7, 5.3, px)) * stiff * (lift > 0.0 ? 1.0 : 0.45);
  s.tone *= 1.0 - 0.55 * holes;
  s.high -= 0.55 * holes;
  return s;
}
/** The way a face is turned by how high its stone stands, \`depth\` metres for one. */
vec3 roughened(vec3 n, vec3 p, float high, float depth) {
  vec3 dx = dFdx(p), dy = dFdy(p);
  vec3 a = cross(dy, n), b = cross(n, dx);
  float det = dot(dx, a);
  vec3 g = sign(det) * (dFdx(high) * a + dFdy(high) * b) * depth;
  // Where one face meets another the height jumps: no grain stands steeper than this.
  g /= max(length(g) / max(abs(det) * 0.9, 1e-9), 1.0);
  return normalize(abs(det) * n - g + n * 1e-9);
}
`;
