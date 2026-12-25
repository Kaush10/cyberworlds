import {
  BufferGeometry, Float32BufferAttribute, HalfFloatType, LinearFilter, MaxEquation, CustomBlending, Mesh, type Object3D, OneFactor, OrthographicCamera, RGFormat, Scene,
  ShaderMaterial, type WebGLRenderer, WebGLRenderTarget,
} from 'three';

/** Land that stands in a world's sea, for the water to know how deep it is and where it breaks. */
export interface Shore {
  /** The ground, above the water and under it, in world space. */
  ground: Mesh[];
  /** What stands sheer in the water: x, z and how far out it reaches. */
  walls: [number, number, number][];
  /** Middle x and z of the square it covers, and half its side. */
  over: [number, number, number];
}

const SIZE = 2048;
const DEEP = -60;
const HEIGHT = 'varying float vY; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; }';

/** A plan of the shore: the ground's height, and how close a wall is, from 0 a few metres off to 1 at its foot. */
export function survey(renderer: WebGLRenderer, { ground, walls, over: [x, z, half] }: Shore): WebGLRenderTarget {
  const plan = new WebGLRenderTarget(SIZE, SIZE, { format: RGFormat, type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter });
  const cam = new OrthographicCamera(-half, half, half, -half, 0, 4000);
  cam.position.set(x, 2000, z);
  cam.up.set(0, 0, 1);
  cam.lookAt(x, 0, z);
  cam.updateMatrixWorld();
  const height = new ShaderMaterial({ vertexShader: HEIGHT, fragmentShader: 'varying float vY; void main() { gl_FragColor = vec4(vY, 0.0, 0.0, 1.0); }', side: 2 });
  const scene = new Scene();
  const own: Object3D[] = ground.map((g) => new Mesh(g.geometry, height));
  const at: number[] = [], reach: number[] = [], index: number[] = [];
  walls.forEach(([wx, wz, r], i) => {
    const R = r + 9;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      at.push(wx + a * R, 3, wz + b * R);
      reach.push(a * R, b * R, r);
    }
    index.push(4 * i, 4 * i + 1, 4 * i + 2, 4 * i, 4 * i + 2, 4 * i + 3);
  });
  const near = new BufferGeometry();
  near.setAttribute('position', new Float32BufferAttribute(at, 3));
  near.setAttribute('aReach', new Float32BufferAttribute(reach, 3));
  near.setIndex(index);
  const feet = new ShaderMaterial({
    vertexShader: 'attribute vec3 aReach; varying vec3 vReach; void main() { vReach = aReach; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vReach; void main() { gl_FragColor = vec4(${DEEP}.0, clamp(1.0 - (length(vReach.xy) - vReach.z) / 9.0, 0.0, 1.0), 0.0, 1.0); }`,
    side: 2, depthTest: false, depthWrite: false, transparent: true, blending: CustomBlending, blendEquation: MaxEquation, blendSrc: OneFactor, blendDst: OneFactor,
  });
  scene.add(...own, new Mesh(near, feet));
  for (const o of scene.children) o.frustumCulled = false;
  renderer.setRenderTarget(plan);
  (renderer.getContext() as WebGL2RenderingContext).clearBufferfv(WebGL2RenderingContext.COLOR, 0, [DEEP, 0, 0, 1]);
  renderer.clear(false, true, false);
  renderer.render(scene, cam);
  renderer.setRenderTarget(null);
  height.dispose();
  feet.dispose();
  near.dispose();
  return plan;
}

/** The sea over a surveyed shore. Needs AIR. */
export const SHORE = /* glsl */ `
uniform sampler2D uShore;     // height of the ground, and how close a wall is
uniform vec3 uShoreOver;
vec2 shoreAt(vec2 xz) {
  vec2 uv = (xz - uShoreOver.xy) / (2.0 * uShoreOver.z);
  uv = vec2(0.5 - uv.x, 0.5 + uv.y);
  vec2 e = abs(uv - 0.5);
  return max(e.x, e.y) > 0.499 ? vec2(-60.0, 0.0) : textureLod(uShore, uv, 0.0).rg;
}
/** Thin froth, as it lies on the water: a torn net whose holes open as it thins. */
float froth(vec2 x, float foot, float thick) {
  vec2 q = x * 0.42 + vec2(noiseAt(x * 0.21, foot * 0.21), noiseAt(x.yx * 0.23 + 3.0, foot * 0.23)) * 2.2;
  float a = noiseAt(q + vec2(0.05, 0.03) * uTime, foot * 0.42), b = noiseAt(q.yx * 1.31 + 5.0 - 0.04 * uTime, foot * 0.55);
  float web = 1.0 - abs(a - b) * 4.2;
  float fine = noiseAt(x * 2.3, foot * 2.3), broad = noiseAt(x * 0.9 + 11.0, foot * 0.9);
  float seen = 1.0 - smoothstep(0.7, 2.6, foot);
  float torn = smoothstep(1.02 - 0.95 * thick, 1.5 - 0.75 * thick, web * 0.55 + fine * 0.4 + broad * 0.35);
  return mix(thick * 0.5, torn, seen) * 0.86;
}
/** How white the water is where the sea comes in: long low waves that rise over the shallows, break in a line that is
 * never whole, and run up the sand; and a collar round whatever stands sheer in it. */
float breaking(vec2 x, float depth, float wall, float foot) {
  float slow = noiseAt(x * 0.016, foot * 0.016), at = noiseAt(x * 0.055 + 7.0, foot * 0.055);
  float d = max(depth, 0.0);
  float phase = d * 1.55 + uTime * 0.62 + slow * 9.0;
  float sweep = fract(phase * 0.15915494);
  float line = smoothstep(0.74, 0.97, sweep) * (1.0 - smoothstep(0.97, 1.0, sweep)) + 0.34 * (1.0 - smoothstep(0.0, 0.1, sweep)) + 0.3 * smoothstep(0.25, 0.74, sweep) * (1.0 - smoothstep(0.2, 1.4, d));
  float rows = line * (1.0 - smoothstep(0.7, 3.7, d)) * smoothstep(0.30, 0.62, at + 0.16 * sin(uTime * 0.21 + slow * 12.0));
  float edge = smoothstep(0.55 + 0.25 * sin(phase), 0.0, d);
  float lap = 0.5 + 0.5 * sin(uTime * 0.9 + slow * 20.0 + x.x * 0.05);
  float collar = smoothstep(0.45 - 0.2 * lap, 1.0, wall) * (0.35 + 0.5 * at);
  return clamp(max(max(rows * 0.95, edge * 0.85), collar), 0.0, 1.0);
}
`;
