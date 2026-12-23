/**
 * FXAA 3.11, quality path with the twelve-step search of preset 39, on sRGB colour with luma in alpha.
 * Then film grain, which doubles as the dither for the 8-bit canvas, so it must be the very last thing.
 */
export const EDGE = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uSource;
uniform vec2 uTexel;
uniform float uFrame;

#define SUBPIX 0.5
#define EDGE_THRESHOLD 0.125
#define EDGE_THRESHOLD_MIN 0.0312
const float STEP[12] = float[12](1.0, 1.0, 1.0, 1.0, 1.0, 1.5, 2.0, 2.0, 2.0, 2.0, 4.0, 8.0);

float lumaAt(vec2 uv) { return textureLod(uSource, uv, 0.0).a; }
#define lumaOff(uv, o) textureLodOffset(uSource, uv, 0.0, o).a

vec3 fxaa(vec2 posM) {
  vec4 rgbyM = textureLod(uSource, posM, 0.0);
  float lumaM = rgbyM.a;
  float lumaS = lumaOff(posM, ivec2(0, 1));
  float lumaE = lumaOff(posM, ivec2(1, 0));
  float lumaN = lumaOff(posM, ivec2(0, -1));
  float lumaW = lumaOff(posM, ivec2(-1, 0));
  float rangeMax = max(max(lumaN, lumaW), max(lumaE, max(lumaS, lumaM)));
  float rangeMin = min(min(lumaN, lumaW), min(lumaE, min(lumaS, lumaM)));
  float range = rangeMax - rangeMin;
  if (range < max(EDGE_THRESHOLD_MIN, rangeMax * EDGE_THRESHOLD)) return rgbyM.rgb;

  float lumaNW = lumaOff(posM, ivec2(-1, -1));
  float lumaSE = lumaOff(posM, ivec2(1, 1));
  float lumaNE = lumaOff(posM, ivec2(1, -1));
  float lumaSW = lumaOff(posM, ivec2(-1, 1));
  float lumaNS = lumaN + lumaS;
  float lumaWE = lumaW + lumaE;
  float edgeHorz1 = -2.0 * lumaM + lumaNS;
  float edgeVert1 = -2.0 * lumaM + lumaWE;
  float lumaNESE = lumaNE + lumaSE;
  float lumaNWNE = lumaNW + lumaNE;
  float edgeHorz2 = -2.0 * lumaE + lumaNESE;
  float edgeVert2 = -2.0 * lumaN + lumaNWNE;
  float lumaNWSW = lumaNW + lumaSW;
  float lumaSWSE = lumaSW + lumaSE;
  float edgeHorz = abs(-2.0 * lumaW + lumaNWSW) + abs(edgeHorz1) * 2.0 + abs(edgeHorz2);
  float edgeVert = abs(-2.0 * lumaS + lumaSWSE) + abs(edgeVert1) * 2.0 + abs(edgeVert2);
  bool horzSpan = edgeHorz >= edgeVert;
  float lengthSign = horzSpan ? uTexel.y : uTexel.x;
  if (!horzSpan) { lumaN = lumaW; lumaS = lumaE; }
  float subpixB = ((lumaNS + lumaWE) * 2.0 + lumaNWSW + lumaNESE) / 12.0 - lumaM;
  float gradientN = lumaN - lumaM;
  float gradientS = lumaS - lumaM;
  float lumaNN = lumaN + lumaM;
  float lumaSS = lumaS + lumaM;
  bool pairN = abs(gradientN) >= abs(gradientS);
  float gradient = max(abs(gradientN), abs(gradientS));
  if (pairN) lengthSign = -lengthSign;
  float subpixC = clamp(abs(subpixB) / range, 0.0, 1.0);

  vec2 posB = posM;
  vec2 offNP = horzSpan ? vec2(uTexel.x, 0.0) : vec2(0.0, uTexel.y);
  if (horzSpan) posB.y += lengthSign * 0.5; else posB.x += lengthSign * 0.5;
  vec2 posN = posB - offNP * STEP[0];
  vec2 posP = posB + offNP * STEP[0];
  if (!pairN) lumaNN = lumaSS;
  float gradientScaled = gradient / 4.0;
  bool lumaMLTZero = lumaM - lumaNN * 0.5 < 0.0;
  float lumaEndN = lumaAt(posN) - lumaNN * 0.5;
  float lumaEndP = lumaAt(posP) - lumaNN * 0.5;
  bool doneN = abs(lumaEndN) >= gradientScaled;
  bool doneP = abs(lumaEndP) >= gradientScaled;
  for (int i = 1; i < 12; i++) {
    if (doneN && doneP) break;
    if (!doneN) posN -= offNP * STEP[i];
    if (!doneP) posP += offNP * STEP[i];
    if (!doneN) lumaEndN = lumaAt(posN) - lumaNN * 0.5;
    if (!doneP) lumaEndP = lumaAt(posP) - lumaNN * 0.5;
    doneN = doneN || abs(lumaEndN) >= gradientScaled;
    doneP = doneP || abs(lumaEndP) >= gradientScaled;
  }
  float dstN = horzSpan ? posM.x - posN.x : posM.y - posN.y;
  float dstP = horzSpan ? posP.x - posM.x : posP.y - posM.y;
  bool goodSpan = dstN < dstP ? (lumaEndN < 0.0) != lumaMLTZero : (lumaEndP < 0.0) != lumaMLTZero;
  float pixelOffset = goodSpan ? 0.5 - min(dstN, dstP) / (dstP + dstN) : 0.0;
  float subpixF = (3.0 - 2.0 * subpixC) * subpixC * subpixC;
  float offset = max(pixelOffset, subpixF * subpixF * SUBPIX);
  if (horzSpan) posM.y += offset * lengthSign; else posM.x += offset * lengthSign;
  return textureLod(uSource, posM, 0.0).rgb;
}

/** Three independent uniform values per pixel and frame. */
vec3 hash(vec3 p) {
  uvec3 v = uvec3(ivec3(p)) * uvec3(1664525u) + uvec3(1013904223u);
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return vec3(v) * (1.0 / 4294967295.0);
}

void main() {
  vec3 c = fxaa(vUv);
  vec3 n = hash(vec3(gl_FragCoord.xy, uFrame));
  vec3 m = hash(vec3(gl_FragCoord.xy, uFrame + 7919.0));
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  // Monochrome grain strongest in the mid tones, plus triangular per-channel dither of one code value.
  float grain = (n.x + n.y - 1.0) * 0.014 * l * (1.0 - l);
  gl_FragColor = vec4(c + grain + (m - n.zxy) / 255.0, 1.0);
}`;
