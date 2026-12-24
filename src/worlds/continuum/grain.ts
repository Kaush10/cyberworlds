import { LinearFilter, LinearMipmapLinearFilter, Mesh, OrthographicCamera, PlaneGeometry, RepeatWrapping, RGBAFormat, Scene, ShaderMaterial, type Texture, UnsignedByteType, WebGLRenderTarget, type WebGLRenderer } from 'three';

const NOISE = /* glsl */ `
varying vec2 vUv;
vec2 h2(vec2 p, float period) { p = mod(p, period); vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float grad(vec2 p, float period) {
  vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  #define G(o) dot(normalize(h2(i + o, period) - 0.5 + 1e-4), f - o)
  return mix(mix(G(vec2(0, 0)), G(vec2(1, 0)), u.x), mix(G(vec2(0, 1)), G(vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p, float period, int n, float gain) {
  float s = 0.0, a = 1.0;
  for (int k = 0; k < n; k++) { s += a * grad(p * period + float(k) * 7.0, period); period *= 2.0; a *= gain; }
  return s;
}
/** 0 in the cracks between plates, rising into each. */
float plates(vec2 p, float period) {
  p *= period;
  p += 0.35 * vec2(grad(p * 1.0 + 3.0, period), grad(p * 1.0 + 11.0, period));
  vec2 i = floor(p), f = fract(p);
  float a = 9.0, b = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(x, y);
    float d = length(o + h2(i + o, period) - f);
    if (d < a) { b = a; a = d; } else b = min(b, d);
  }
  return smoothstep(0.0, 0.3, b - a);
}
float rough(vec2 p) { return fbm(p, 4.0, 8, 0.56); }
float hide(vec2 p) { return plates(p, 12.0) * 0.6 + plates(p + 0.31, 31.0) * 0.28 + 0.35 * fbm(p + 0.7, 24.0, 5, 0.6); }
`;

const HEIGHTS = /* glsl */ `
${NOISE}
void main() { gl_FragColor = vec4(rough(vUv) * 0.42 + 0.5, hide(vUv) * 0.8, fbm(vUv + 0.37, 16.0, 6, 0.62) * 0.4 + 0.5, fbm(vUv + 0.61, 3.0, 4, 0.5) * 0.5 + 0.5); }
`;

/** How the same heights lean: red and green for the first, blue and alpha for the hide. */
const LEANS = /* glsl */ `
${NOISE}
void main() {
  const float e = 1.0 / 1024.0;
  vec2 r = vec2(rough(vUv + vec2(e, 0)) - rough(vUv - vec2(e, 0)), rough(vUv + vec2(0, e)) - rough(vUv - vec2(0, e))) / (2.0 * e);
  vec2 h = vec2(hide(vUv + vec2(e, 0)) - hide(vUv - vec2(e, 0)), hide(vUv + vec2(0, e)) - hide(vUv - vec2(0, e))) / (2.0 * e);
  gl_FragColor = vec4(r / 60.0 + 0.5, h / 160.0 + 0.5);
}
`;

/** Weathering for every surface: two tiles drawn once by the graphics card, so none of it has to be downloaded. */
export function grain(renderer: WebGLRenderer, anisotropy: number): { heights: Texture; leans: Texture } {
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const draw = (fragmentShader: string) => {
    const target = new WebGLRenderTarget(1024, 1024, { format: RGBAFormat, type: UnsignedByteType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, depthBuffer: false, anisotropy, wrapS: RepeatWrapping, wrapT: RepeatWrapping });
    const material = new ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader, depthTest: false, depthWrite: false });
    const quad = new Mesh(new PlaneGeometry(2, 2), material);
    quad.frustumCulled = false;
    const scene = new Scene();
    scene.add(quad);
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    quad.geometry.dispose();
    material.dispose();
    return target.texture;
  };
  return { heights: draw(HEIGHTS), leans: draw(LEANS) };
}
