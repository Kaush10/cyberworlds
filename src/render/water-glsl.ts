/** GLSL for the sea surface. Each chunk declares its own uniforms; water.ts supplies them. */

export const NOISE_GLSL = /* glsl */ `
#ifndef CW_NOISE
#define CW_NOISE
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), u.x), u.y);
}
#endif
`;

/** swell, ground, shelter openness, metres offshore: the near map inside the lagoon, the far map to the horizon. */
export const SEA_MAPS_GLSL = /* glsl */ `
uniform sampler2D uSeaNear;
uniform sampler2D uSeaFar;
uniform vec4 uSeaNearBounds;
uniform vec4 uSeaFarBounds;
vec4 seaMaps(vec2 p) {
  vec2 near = (p - uSeaNearBounds.xy) / uSeaNearBounds.z;
  bool inside = all(greaterThan(near, vec2(0.002))) && all(lessThan(near, vec2(0.998)));
  vec2 uv = inside ? near : (p - uSeaFarBounds.xy) / uSeaFarBounds.z;
  return inside ? textureLod(uSeaNear, uv, 0.0) : textureLod(uSeaFar, uv, 0.0);
}
`;

/** The Gerstner terms of \`Sea\`, phases wrapped on the CPU. */
export const WAVES_GLSL = /* glsl */ `
uniform vec4 uWave[WAVES];
uniform vec4 uWaveShape[WAVES];
uniform float uWavePhase[WAVES];

/** Displacement of a rest point at full swell. Waves the mesh cannot carry at this vertex spacing fade out. */
vec3 waveOffset(vec2 rest, float spacing) {
  vec3 offset = vec3(0.0);
  for (int i = 0; i < WAVES; i++) {
    vec4 w = uWave[i];
    vec4 s = uWaveShape[i];
    float keep = 1.0 - smoothstep(s.z * 0.12, s.z * 0.3, spacing);
    float theta = dot(w.xy, rest) - uWavePhase[i];
    offset.xz += cos(theta) * w.w * keep * s.xy;
    offset.y += sin(theta) * w.z * keep;
  }
  return offset;
}

struct WaveSurface {
  vec3 normal;
  /** Slope variance the pixel can no longer resolve, handed to the roughness. */
  float variance;
  /** Below 1 where the surface folds into a crest. */
  float jacobian;
  float crest;
};

/** Per-pixel analytic normal. \`footprint\` is metres per pixel. */
WaveSurface waveSurface(vec2 rest, float swell, float footprint) {
  vec2 grad = vec2(0.0);
  vec3 fold = vec3(0.0);
  WaveSurface o;
  o.variance = 0.0;
  o.crest = 0.0;
  for (int i = 0; i < WAVES; i++) {
    vec4 w = uWave[i];
    vec4 s = uWaveShape[i];
    float keep = 1.0 - smoothstep(s.z * 0.16, s.z * 0.5, footprint);
    float k = 6.2831853 / s.z;
    float theta = dot(w.xy, rest) - uWavePhase[i];
    float sn = sin(theta);
    float a = w.z * swell;
    grad += keep * a * cos(theta) * w.xy;
    float pinch = keep * w.w * swell * k * sn;
    fold += pinch * vec3(s.x * s.x, s.y * s.y, s.x * s.y);
    o.crest += keep * a * sn;
    float slope = a * k;
    o.variance += (1.0 - keep * keep) * 0.5 * slope * slope;
  }
  vec3 tx = vec3(1.0 - fold.x, grad.x, -fold.z);
  vec3 tz = vec3(-fold.z, grad.y, 1.0 - fold.y);
  o.normal = normalize(cross(tz, tx));
  o.jacobian = (1.0 - fold.x) * (1.0 - fold.y) - fold.z * fold.z;
  return o;
}
`;

/** Fast water streams: distance to their centre lines, matching flow.ts. */
export const STREAMS_GLSL = /* glsl */ `
uniform vec4 uStreamSeg[STREAM_SEGMENTS];
/** Path length at the segment start, radius, push, openness. */
uniform vec4 uStreamInfo[STREAM_SEGMENTS];

struct StreamSample { float strength; vec2 dir; float along; float across; float push; };

StreamSample streamAt(vec2 p) {
  StreamSample o = StreamSample(0.0, vec2(0.0, 1.0), 0.0, 0.0, 0.0);
  // The nearest segment decides the strength. Distances across and along are shared between neighbours in proportion to
  // their nearness, so threads drawn in them round a bend instead of folding at the corner.
  float nearest = 1e9;
  float total = 0.0;
  vec4 course = vec4(0.0);
  for (int i = 0; i < STREAM_SEGMENTS; i++) {
    vec4 info = uStreamInfo[i];
    if (info.w <= 0.0) continue;
    vec4 seg = uStreamSeg[i];
    vec2 e = seg.zw - seg.xy;
    vec2 w = p - seg.xy;
    float len = length(e);
    float t = clamp(dot(w, e) / (len * len), 0.0, 1.0);
    float away = length(w - e * t);
    vec2 dir = e / len;
    float share = exp(-0.18 * away);
    total += share;
    course += share * vec4(dir, info.x + t * len, dir.x * w.y - dir.y * w.x);
    if (away >= nearest) continue;
    nearest = away;
    o.strength = (1.0 - smoothstep(info.y * 0.45, info.y * 1.15, away)) * info.w;
    o.push = info.z;
  }
  if (o.strength > 0.0) {
    course /= total;
    o.dir = normalize(course.xy);
    o.along = course.z;
    o.across = course.w;
  }
  return o;
}
`;

/** Renders one tile of the fine ripple field: slopes, laplacian and height, all periodic. */
export const RIPPLE_FRAGMENT = /* glsl */ `
uniform vec4 uRippleWave[RIPPLES];
uniform float uRipplePhase[RIPPLES];
uniform float uRippleSize;
void main() {
  vec2 uv = gl_FragCoord.xy / uRippleSize;
  vec4 o = vec4(0.0);
  for (int i = 0; i < RIPPLES; i++) {
    vec4 w = uRippleWave[i];
    vec2 k = 6.2831853 * w.xy;
    float theta = dot(k, uv) - uRipplePhase[i];
    float s = sin(theta) * w.z;
    float c = cos(theta) * w.z;
    o += vec4(k * c, -dot(k, k) * s, s);
  }
  gl_FragColor = o;
}
`;
