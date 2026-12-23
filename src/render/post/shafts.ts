import { type Matrix4, RGFormat, type Texture, Vector2, type Vector4 } from 'three';
import { smoothstep } from '../../sim/math';
import type { RenderContext } from '../contract';
import { halfFloatTarget, pass, type Quad, scaled } from './quad';

/** Shafts are marched at this fraction of the frame and brought back up by depth in the composite. */
export const SHAFT_DIVISOR = 2;

/** Three keeps the per-cascade view depths on a field its types do not declare. */
const cascadesOf = (shadow: RenderContext['sun']['shadow']) => (shadow as unknown as { _cascadeData: Vector4[] })._cascadeData;

const MARCH = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uDepth;
uniform sampler2DShadow uShadowMap;
uniform mat4 uShadowMatrix[2];
uniform vec4 uCascade[2];
uniform mat4 uProjInv;
uniform mat4 uCamWorld;
uniform vec2 uClip;
uniform vec3 uSunDir;
uniform float uFog;
uniform float uFogHeight;
uniform float uStrength;

float viewZ(float d) { return uClip.x * uClip.y / (uClip.y - d * (uClip.y - uClip.x)); }

float henyeyGreenstein(float cosine, float g) {
  float g2 = g * g;
  return (1.0 - g2) / (12.566371 * pow(1.0 + g2 - 2.0 * g * cosine, 1.5));
}

void main() {
  ivec2 lo = ivec2(gl_FragCoord.xy);
  ivec2 last = textureSize(uDepth, 0) - 1;
  ivec2 hi = lo * ${SHAFT_DIVISOR};
  float a = texelFetch(uDepth, min(hi, last), 0).r;
  float b = texelFetch(uDepth, min(hi + ivec2(1, 0), last), 0).r;
  float c = texelFetch(uDepth, min(hi + ivec2(0, 1), last), 0).r;
  float d = texelFetch(uDepth, min(hi + ivec2(1, 1), last), 0).r;
  // A checkerboard of nearest and farthest keeps both sides of every silhouette for the upsample.
  float depth = ((lo.x + lo.y) & 1) == 0 ? min(min(a, b), min(c, d)) : max(max(a, b), max(c, d));
  float z = viewZ(depth);

  vec4 farPoint = uProjInv * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 viewDir = normalize(farPoint.xyz / farPoint.w);
  float forward = -viewDir.z;
  // Beyond the last cascade every point is lit and the shared fog already carries that light.
  float reach = min(z, uCascade[1].y) / forward;
  vec3 origin = uCamWorld[3].xyz;
  vec3 dir = mat3(uCamWorld) * viewDir;
  vec3 end = origin + dir * reach;
  vec3 nearA = (uShadowMatrix[0] * vec4(origin, 1.0)).xyz;
  vec3 nearB = (uShadowMatrix[0] * vec4(end, 1.0)).xyz;
  vec3 farA = (uShadowMatrix[1] * vec4(origin, 1.0)).xyz;
  vec3 farB = (uShadowMatrix[1] * vec4(end, 1.0)).xyz;

  // Interleaved gradient noise: a fixed screen pattern, so it never crawls, and the blur dissolves it.
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float dt = reach / float(STEPS);
  float depthAlong = 0.0;
  float light = 0.0;
  float air = 0.0;
  for (int i = 0; i < STEPS; i++) {
    float f = (float(i) + jitter) / float(STEPS);
    float t = f * reach;
    float sigma = uFog * exp(-max(origin.y + dir.y * t, 0.0) / uFogHeight);
    float ahead = t * forward;
    float lit = ahead < uCascade[0].y ? textureLod(uShadowMap, mix(nearA, nearB, f), 0.0) : textureLod(uShadowMap, mix(farA, farB, f), 0.0);
    float scatter = sigma * exp(-depthAlong) * dt;
    light += scatter * lit;
    air += scatter;
    depthAlong += sigma * dt;
  }
  float cosine = dot(dir, uSunDir);
  float broad = henyeyGreenstein(cosine, 0.25);
  float tight = mix(broad, henyeyGreenstein(cosine, 0.85), 0.4);
  // The shared fog already glows as if all air were lit, aureole included. So open air gains nothing here:
  // the shadowed share comes back out with the full forward lobe, which carves the dark rays behind every
  // silhouette, and the lit share adds only a little through the broad lobe, so beams glow from the side
  // without the whole sky round the sun turning to milk.
  // Kept as one signed amount of sunlight; the composite tints what it adds and darkens neutrally what it takes.
  gl_FragColor = vec4((light * broad * 0.6 - (air - light) * tight) * uStrength, z, 0.0, 1.0);
}`;

/** Separable blur that refuses to cross depth edges. The view depth rides along in green. */
const BLUR = /* glsl */ `
uniform sampler2D uSource;
uniform ivec2 uAxis;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  ivec2 last = textureSize(uSource, 0) - 1;
  vec2 centre = texelFetch(uSource, p, 0).rg;
  float sum = centre.r;
  float total = 1.0;
  for (int i = -4; i <= 4; i++) {
    if (i == 0) continue;
    vec2 s = texelFetch(uSource, clamp(p + uAxis * i, ivec2(0), last), 0).rg;
    float w = exp(-float(i * i) / 10.0) * exp(-abs(s.g - centre.g) / (centre.g * 0.04 + 0.2));
    sum += s.r * w;
    total += w;
  }
  gl_FragColor = vec4(sum / total, centre.g, 0.0, 1.0);
}`;

export interface Shafts {
  /** Low resolution signed in-scatter of sunlight in red, the view depth it was marched to in green. */
  readonly texture: Texture;
  readonly size: Vector2;
  render(depth: Texture): void;
  setSize(width: number, height: number): void;
  dispose(): void;
}

export function createShafts(ctx: RenderContext, quad: Quad): Shafts {
  const { sun, camera, shared } = ctx;
  const march = pass(
    MARCH,
    {
      uDepth: { value: null },
      uShadowMap: { value: null },
      uShadowMatrix: { value: [0, 1].map((i) => sun.shadow.getMatrix(i)) satisfies Matrix4[] },
      uCascade: { value: cascadesOf(sun.shadow) },
      uProjInv: { value: camera.projectionMatrixInverse },
      uCamWorld: { value: camera.matrixWorld },
      uClip: shared.uClip,
      uSunDir: shared.uSunDir,
      uFog: shared.uFog,
      uFogHeight: shared.uFogHeight,
      uStrength: { value: 0 },
    },
    { STEPS: ctx.profile.shafts },
  );
  const blur = pass(BLUR, { uSource: { value: null }, uAxis: { value: [1, 0] } });
  const ping = halfFloatTarget(RGFormat);
  const pong = halfFloatTarget(RGFormat);
  const size = new Vector2(1, 1);
  const u = march.uniforms;
  const across = [1, 0];
  const down = [0, 1];

  return {
    texture: ping.texture,
    size,
    render(depth) {
      const awake = smoothstep(0, 1, shared.uAwaken.value);
      u.uDepth!.value = depth;
      u.uShadowMap!.value = sun.shadow.map?.depthTexture ?? null;
      // Veiled and faint in the dormant mist, full and golden once the realm hums again.
      u.uStrength!.value = 2.5 * (0.3 + 0.7 * awake) * (1 - 0.5 * shared.uCloud.value);
      quad.draw(march, ping);
      blur.uniforms.uSource!.value = ping.texture;
      blur.uniforms.uAxis!.value = across;
      quad.draw(blur, pong);
      blur.uniforms.uSource!.value = pong.texture;
      blur.uniforms.uAxis!.value = down;
      quad.draw(blur, ping);
    },
    setSize(width, height) {
      size.set(scaled(width, SHAFT_DIVISOR), scaled(height, SHAFT_DIVISOR));
      ping.setSize(size.x, size.y);
      pong.setSize(size.x, size.y);
    },
    dispose() {
      march.dispose();
      blur.dispose();
      ping.dispose();
      pong.dispose();
    },
  };
}
