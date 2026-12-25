import { AdditiveBlending, type Camera, type Color, HalfFloatType, LinearFilter, Mesh, OrthographicCamera, PlaneGeometry, RedFormat, Scene, ShaderMaterial, Vector3, WebGLRenderTarget } from 'three';
import type { Shared } from './matter';
import type { Pipeline } from './pipeline';

/** How much of the open sky shows at a place on the screen: none where something stands, a share where cloud lies before it. */
const OPEN = (cover: string) => /* glsl */ `
uniform highp sampler2D uStands;
uniform float uReversed;
varying vec2 vUv;
${cover}
float openAt(vec2 uv, float z) {
  if (uReversed > 0.5 ? z > 0.0 : z < 1.0) return 0.0;
  return ${cover ? '1.0 - coverAt(uv, 1e9).a' : '1.0'};
}
`;

/** Eight looks toward the sun, taken twice: the second time each is itself eight, so the light runs out as if by sixty-four. */
const STREAM = (cover: string) => /* glsl */ `
#ifdef FIRST
${OPEN(cover)}
uniform vec3 uUp;        // where the horizon lies: above it this times the place on the screen is over 0
#else
uniform sampler2D uFrom;
varying vec2 vUv;
#endif
uniform vec3 uAt;        // the sun on the screen, and the shape of the frame
uniform float uWide;     // how many frame heights a radian fills
void main() {
  vec2 to = (uAt.xy - vUv) * STEP;
  float sum = 0.0;
  for (int i = 0; i < 8; i++) {
    vec2 uv = clamp(vUv + to * float(i), 0.0, 1.0);
#ifdef FIRST
    float off = length((uv - uAt.xy) * vec2(uAt.z, 1.0)) / uWide;
    sum += openAt(uv, textureLod(uStands, uv, 0.0).r) * smoothstep(0.0, 0.02, dot(uUp, vec3(uv * 2.0 - 1.0, 1.0))) / (1.0 + off * off * 11.0);
#else
    sum += textureLod(uFrom, uv, 0.0).r;
#endif
  }
  gl_FragColor = vec4(sum * 0.125, 0.0, 0.0, 1.0);
}
`;

const LAY_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vDir;
flat varying vec2 vDeep;
void main() {
  vec4 v = inverse(projectionMatrix) * vec4(position.xy, 1.0, 1.0);
  vDir = mat3(inverse(viewMatrix)) * (v.xyz / v.w);
  vDeep = vec2(projectionMatrix[2][2], projectionMatrix[3][2]);
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const LAY = (cover: string) => /* glsl */ `
${OPEN(cover)}
uniform vec3 uSunDir;
uniform vec3 uLight;
uniform float uAir;      // metres of air that hold most of the light a long way holds
uniform float uStreams;
uniform sampler2D uStream;
varying vec3 vDir;
flat varying vec2 vDeep;
void main() {
  vec3 dir = normalize(vDir);
  float off = acos(clamp(dot(dir, uSunDir), -1.0, 1.0));
  float z = texelFetch(uStands, ivec2(gl_FragCoord.xy), 0).r;
  float open = openAt(vUv, z) * smoothstep(-0.003, 0.012, dir.y);
  // A sun seen through haze: no hard disc, and its fire round it.
  float fire = open * (4.0 * (1.0 - smoothstep(0.013, 0.024, off)) + 0.55 * exp(-off / 0.034) + 0.06 * exp(-off / 0.16));
  // What stands near has little lit air before it. The sky's own photograph already holds some of that light.
  float far = open > 0.0 ? 0.5 : 1.0 - exp(-abs(vDeep.y / ((uReversed > 0.5 ? z : z * 2.0 - 1.0) + vDeep.x)) / uAir);
  float stream = uStreams * texture(uStream, vUv).r * far / (1.0 + off * off * 3.0);
  gl_FragColor = vec4(uLight * (fire + 0.30 * stream), 1.0);
}
`;

/**
 * A low sun that its sky's photograph does not show: its fire where the sky is open, and the light that runs out past
 * whatever stands before it. It stands where the sheet's sun does. Call what this returns with its light for each frame;
 * with none it costs nothing.
 */
export function lowSun(pipeline: Pipeline, air: number, cover?: { glsl: string; uniforms: Shared }): (light: Color) => void {
  const { shared, aloft } = pipeline;
  const target = () => new WebGLRenderTarget(1, 1, { type: HalfFloatType, format: RedFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
  const first = target(), whole = target();
  const own = { uAt: { value: new Vector3() }, uUp: { value: new Vector3() }, uWide: { value: 1 }, uFrom: { value: first.texture }, uStream: { value: whole.texture }, uStreams: { value: 0 }, uAir: { value: air }, uLight: { value: new Vector3() } };
  const uniforms = { ...shared, ...cover?.uniforms, ...own };
  const flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const pass = (defines: Record<string, string>) => {
    const quad = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ defines, uniforms, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: STREAM(cover?.glsl ?? ''), depthTest: false, depthWrite: false }));
    quad.frustumCulled = false;
    const scene = new Scene();
    scene.add(quad);
    return scene;
  };
  const short = pass({ FIRST: '1', STEP: '0.015625' }), long = pass({ STEP: '0.125' });
  const lay = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ uniforms, vertexShader: LAY_VERT, fragmentShader: LAY(cover?.glsl ?? ''), transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending }));
  lay.frustumCulled = false;
  lay.renderOrder = -1;  // before anything else in the frame's light is drawn, so the card changes targets once
  const sun = new Vector3();
  lay.onBeforeRender = (renderer, _, camera: Camera) => {
    const frame = renderer.getRenderTarget()!;
    const w = Math.ceil(frame.width / 4), h = Math.ceil(frame.height / 4);
    if (first.width !== w || first.height !== h) (first.setSize(w, h), whole.setSize(w, h));
    const p = camera.projectionMatrix.elements, m = camera.matrixWorld.elements;
    sun.copy(shared.uSunDir!.value as Vector3).transformDirection(camera.matrixWorldInverse);
    const ahead = -sun.z;
    if (ahead < 0.05) return void (own.uStreams.value = 0);
    sun.applyMatrix4(camera.projectionMatrix);
    // Once it has gone out of the frame nothing tells what stands before it, so its streams go with it.
    const out = Math.max(Math.abs(sun.x), Math.abs(sun.y));
    const k = Math.min(1, Math.max(0, 1.5 - out / 1.2)) * Math.min(1, (ahead - 0.05) * 5);
    own.uStreams.value = k * k * (3 - 2 * k);
    if (k <= 0) return;
    own.uAt.value.set(sun.x * 0.5 + 0.5, sun.y * 0.5 + 0.5, p[5]! / p[0]!);
    own.uWide.value = p[5]! / 2;
    own.uUp.value.set(m[1]! / p[0]!, m[5]! / p[5]!, -m[9]!);
    renderer.setRenderTarget(first);
    renderer.render(short, flat);
    renderer.setRenderTarget(whole);
    renderer.render(long, flat);
    renderer.setRenderTarget(frame);
  };
  // Never drawn from here: the pipeline builds the shaders of all that hangs in its scenes before a world is shown.
  for (const scene of [short, long]) {
    const built = scene.children[0]!.clone();
    built.visible = false;
    lay.add(built);
  }
  aloft.add(lay);
  return (light) => {
    own.uLight.value.set(light.r, light.g, light.b);
    lay.visible = light.r > 0.001;
  };
}
