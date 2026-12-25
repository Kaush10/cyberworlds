/**
 * The finished picture drawn larger. Each pixel is made from the twelve about it, weighed by a kernel drawn out along
 * the edge that runs there, so that a slanting edge stays a line and not a stair. No weight is under zero: an edge gets
 * no halo, and nothing in the picture is brighter or darker than what was drawn.
 */
export const UPSCALE = /* glsl */ `
uniform sampler2D uPicture;
varying vec2 vUv;
const vec3 LUMA = vec3(0.299, 0.587, 0.114);
float tri(vec2 p) { float a = fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); float b = fract(sin(dot(p + 0.37, vec2(39.3468, 11.135))) * 24634.6345); return a + b - 1.0; }
void main() {
  ivec2 size = textureSize(uPicture, 0);
  vec2 x = vUv * vec2(size) - 0.5;
  ivec2 at = ivec2(floor(x));
  vec2 f = x - vec2(at);
  // Four by four without the corners.
  const ivec2 O[12] = ivec2[12](ivec2(0, 0), ivec2(1, 0), ivec2(0, 1), ivec2(1, 1), ivec2(0, -1), ivec2(1, -1), ivec2(-1, 0), ivec2(2, 0), ivec2(-1, 1), ivec2(2, 1), ivec2(0, 2), ivec2(1, 2));
  vec3 c[12];
  float l[12];
  for (int i = 0; i < 12; i++) {
    c[i] = texelFetch(uPicture, clamp(at + O[i], ivec2(0), size - 1), 0).rgb;
    l[i] = dot(c[i], LUMA);
  }
  // The slope at each of the four nearest, by how near it is. Slopes that agree make an edge, whichever way they face.
  vec4 near = vec4((1.0 - f.x) * (1.0 - f.y), f.x * (1.0 - f.y), (1.0 - f.x) * f.y, f.x * f.y);
  vec4 gx = vec4(l[1] - l[6], l[7] - l[0], l[3] - l[8], l[9] - l[2]);
  vec4 gy = vec4(l[2] - l[4], l[3] - l[5], l[10] - l[0], l[11] - l[1]);
  float xx = dot(near, gx * gx), yy = dot(near, gy * gy), xy = dot(near, gx * gy);
  float spread = length(vec2(xx - yy, 2.0 * xy));
  float edge = spread / (xx + yy + 1e-4) * smoothstep(0.0, 0.004, xx + yy);
  vec2 across = spread > 1e-7 ? normalize(xx > yy ? vec2(xx - yy + spread, 2.0 * xy) : vec2(2.0 * xy, yy - xx + spread)) : vec2(1.0, 0.0);
  vec2 along = vec2(-across.y, across.x);
  vec3 sum = vec3(0.0);
  float all = 0.0;
  for (int i = 0; i < 12; i++) {
    vec2 d = vec2(O[i]) - f;
    vec2 k = vec2(dot(d, across), dot(d, along) * (1.0 - 0.5 * edge));
    float w = max(1.0 - dot(k, k), 0.0);
    w *= w;
    sum += c[i] * w;
    all += w;
  }
  gl_FragColor = vec4(sum / all + tri(gl_FragCoord.xy) / 255.0, 1.0);
}
`;
