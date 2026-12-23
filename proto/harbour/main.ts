import {
  BackSide,
  Data3DTexture,
  DoubleSide,
  HalfFloatType,
  ImageLoader,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  type Mesh,
  Mesh as MeshObject,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  type Texture,
  TextureLoader,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { HAZE, light, loadHarbour, MIRROR, SKY } from '../../src/render/harbour';

/**
 * A thin page to look at the harbour: the bay as the engine draws it, under the photographed sky, over a mirror sea,
 * with a plain stand-in for the ring (its glass, mullions and rim) turned as the ring rises. Views are the offline
 * renders' (assets/blender/harbour/bay.py, Blender axes there; engine axes here: x east, y up, z south).
 */
const BASE = `${import.meta.env.BASE_URL}harbour/`;
const renderer = new WebGLRenderer({ antialias: false, powerPreference: 'high-performance', reversedDepthBuffer: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);
const size = renderer.getDrawingBufferSize(new Vector2());
const scene = new Scene();
const camera = new PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.3, 60000);
const composer = new EffectComposer(renderer, new WebGLRenderTarget(size.x, size.y, { type: HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
/**
 * The stills' view transform, AgX with its High Contrast look, as Blender itself computes it: a 33-step table over
 * log2 of the linear colour from -12 to 5 (assets/blender/harbour/view.py), sRGB values out.
 */
const VIEW_N = 33;
async function viewTable(url: string): Promise<Data3DTexture> {
  const img = await new ImageLoader().loadAsync(url);
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  const src = ctx.getImageData(0, 0, img.width, img.height).data;
  const n = VIEW_N;
  const data = new Uint8Array(n * n * n * 4);
  for (let b = 0; b < n; b++)
    for (let g = 0; g < n; g++)
      for (let r = 0; r < n; r++) {
        const s4 = (g * n * n + b * n + r) * 4, d4 = ((b * n + g) * n + r) * 4;
        data.set(src.subarray(s4, s4 + 4), d4);
      }
  const t = new Data3DTexture(data, n, n, n);
  t.minFilter = t.magFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uView: { value: null } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    precision highp sampler3D;
    uniform sampler2D tDiffuse;
    uniform sampler3D uView;
    varying vec2 vUv;
    void main() {
      vec3 c = max(texture2D(tDiffuse, vUv).rgb, 1e-6);
      vec3 e = clamp((log2(c) + 12.0) / 17.0, 0.0, 1.0);
      gl_FragColor = vec4(texture(uView, e * ${(VIEW_N - 1) / VIEW_N} + ${0.5 / VIEW_N}).rgb, 1.0);
    }
  `,
});
grade.material.toneMapped = false;
composer.addPass(grade);

function skyDome(sky: Texture): Mesh {
  const m = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms: { ...light, uSky: { value: sky } },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uExposure;
      varying vec3 vDir;
      ${HAZE}
      ${SKY}
      void main() {
        vec3 d = normalize(vDir);
        vec3 col = skyAt(d) * uExposure;
        gl_FragColor = vec4(haze(col, airEnd(cameraPosition, d)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new MeshObject(new SphereGeometry(50000, 64, 32), m);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  mesh.onBeforeRender = (_r, _s, cam) => mesh.position.copy(cam.position);
  return mesh;
}

/**
 * The ring's stand-in: dark green glass holding the far sky with its stars and a warm river of them, giving back
 * the sky at a slant; iron mullions; a stone rim lit live. Its own frame is the ring at its first lean.
 */
function standinMaterial(kind: string, sky: Texture): ShaderMaterial {
  return new ShaderMaterial({
    defines: { KIND: ['lens', 'edge', 'mullion', 'rim'].indexOf(kind) },
    side: DoubleSide,
    uniforms: { ...light, uSky: { value: sky } },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying vec3 vLocal;
      varying vec3 vNormal;
      void main() {
        vLocal = position;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uExposure;
      varying vec3 vWorld;
      varying vec3 vLocal;
      varying vec3 vNormal;
      ${HAZE}
      ${SKY}
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      vec2 hash2(vec2 p) { return vec2(hash(p), hash(p + 19.19)); }
// stars are points in space cut by the glass, so most cells show none
      float stars(vec2 p, float scale, float r, float k) {
        vec2 q = p * scale, c = floor(q);
        float off = hash(c + 3.3) * 0.5, rr = sqrt(max(r * r - off * off, 0.0));
        float d = length(q - c - 0.15 - 0.7 * hash2(c));
        return rr > 0.0 ? max(1.0 - d / rr, 0.0) * pow(hash(c + 7.7), 2.0) * k : 0.0;
      }
      void main() {
        vec3 n = normalize(vNormal);
        vec3 v = normalize(cameraPosition - vWorld);
        if (dot(n, v) < 0.0) n = -n;
        vec3 col;
        #if KIND == 0
          vec2 p = vec2(vLocal.x, -vLocal.z / 0.766);
          float across = p.x * 0.5736 - p.y * 0.8192;
          float river = pow(clamp(1.0 - abs(across - 330.0) / 300.0, 0.0, 1.0), 2.0);
          float st = stars(p, 0.05, 0.05, 40.0) + stars(p + 9.0, 0.13, 0.1, 14.0) + river * (stars(p + 5.0, 0.32, 0.2, 14.0) + 0.05);
          vec3 em = mix(vec3(0.75, 0.95, 0.85), vec3(1.0, 0.72, 0.42), river) * st + vec3(0.25, 1.0, 0.72) * 0.012;
          float F = 0.02 + 0.98 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
          float k = 0.02 + F * 0.22;
          col = mix(em, vec3(0.55, 0.8, 0.7) * skyBlur(reflect(-v, n), 2.0), k);
        #elif KIND == 1
          col = vec3(0.12, 0.5, 0.36) * 0.05 + vec3(0.1, 0.3, 0.22) * (0.12 + 1.6 * uSunColor * max(dot(n, uSunDir), 0.0));
        #else
          vec3 alb = KIND == 2 ? vec3(0.05, 0.045, 0.04) : vec3(0.42, 0.4, 0.36);
          vec3 e = uSunColor * 6.0 / 3.14159 * max(dot(n, uSunDir), 0.0) * 0.6 + vec3(0.22, 0.2, 0.22) * (0.6 + 0.4 * n.y);
          col = alb * e;
        #endif
        gl_FragColor = vec4(haze(col * uExposure, vWorld), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * The sea: a dark body under a mirror, its fine chop drawing the lamps out in long streaks. The mirror view folds
 * the water plane into the reversed-depth projection (three's Reflector assumes the usual depth range).
 */
function sea(sky: Texture): { mesh: Mesh; draw: (r: WebGLRenderer, s: Scene, cam: PerspectiveCamera) => void } {
  const target = new WebGLRenderTarget(size.x >> 1, size.y >> 1, { type: HalfFloatType, samples: 4, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, anisotropy: 16 });
  const material = new ShaderMaterial({
    uniforms: { ...light, uSky: { value: sky }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uExposure;
      varying vec3 vWorld;
      ${HAZE}
      ${SKY}
      ${MIRROR}
      vec2 hash2(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453) * 2.0 - 1.0; }
      // slope of gradient noise
      vec2 slope(vec2 p) {
        vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0), du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
        vec2 ga = hash2(i), gb = hash2(i + vec2(1, 0)), gc = hash2(i + vec2(0, 1)), gd = hash2(i + vec2(1, 1));
        float a = dot(ga, f), b = dot(gb, f - vec2(1, 0)), c = dot(gc, f - vec2(0, 1)), d = dot(gd, f - vec2(1, 1));
        return ga + u.x * (gb - ga) + u.y * (gc - ga) + u.x * u.y * (ga - gb - gc + gd) + du * (u.yx * (a - b - c + d) + vec2(b, c) - a);
      }
      void main() {
        vec3 toCam = cameraPosition - vWorld;
        float dist = length(toCam);
        vec3 v = toCam / dist;
        vec2 p = vWorld.xz;
        // each octave of the chop is drawn while it is wider than a pixel; what is lost goes into the streaks
        float foot = sqrt(length(dFdx(p)) * length(dFdy(p)));
        // long crests, lying across the bay: stretched, then turned
        const mat2 turn = mat2(0.8776, 0.4794, -0.4794, 0.8776);
        const vec2 squash = vec2(0.6, -1.5);
        vec2 m = turn * (squash * p);
        vec2 d = vec2(0.0);
        float lost = 0.0, f = 0.1, amp = 0.075;
        for (int i = 0; i < 8; i++) {
          float keep = 1.0 - smoothstep(0.3, 1.0, foot * f);
          vec2 g = slope(m * f + uTime * vec2(0.05, 0.11) * sqrt(f) * 2.0 + float(i) * 17.3) * amp;
          d += g * keep;
          lost += amp * amp * 0.11 * (1.0 - keep * keep);
          f *= 2.05;
          amp *= 0.97;
        }
        vec2 gc = p * 0.004;
        float gust = mix(0.4, 1.0, smoothstep(-0.25, 0.25, slope(gc).x * 0.5));
        d = squash * (d * turn) * gust;
        vec3 n = normalize(vec3(-d.x, 1.0, -d.y));
        vec3 refl = wetGlint(vWorld, n, v, sqrt(lost * gust * gust + 0.0003), 0.5, 0.017);
        vec3 col = (vec3(0.004, 0.017, 0.014) * 0.35 + refl) * uExposure;
        gl_FragColor = vec4(haze(col, vWorld), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new MeshObject(new PlaneGeometry(40000, 40000), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.updateMatrixWorld();
  const eye = new PerspectiveCamera();
  const bias = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const plane = new Plane();
  const clip = new Vector4();
  const corner = new Vector4();
  const dir = new Vector3();
  const up = new Vector3();
  const draw = (r: WebGLRenderer, s: Scene, cam: PerspectiveCamera) => {
    Object.assign(eye, { _reversedDepth: r.state.buffers.depth.getReversed() });
    eye.fov = cam.fov;
    eye.aspect = cam.aspect;
    eye.near = cam.near;
    eye.far = cam.far;
    eye.updateProjectionMatrix();
    cam.getWorldDirection(dir);
    up.set(0, 1, 0).applyQuaternion(cam.quaternion);
    eye.position.set(cam.position.x, -cam.position.y, cam.position.z);
    eye.up.set(up.x, -up.y, up.z);
    eye.lookAt(eye.position.x + dir.x, eye.position.y - dir.y, eye.position.z + dir.z);
    eye.updateMatrixWorld();
    light.uMirrorMatrix.value.copy(bias).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
    plane.set(new Vector3(0, 1, 0), 0).applyMatrix4(eye.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    corner.set(Math.sign(clip.x), Math.sign(clip.y), 0, 1).applyMatrix4(eye.projectionMatrixInverse);
    corner.divideScalar(corner.w);
    const a = -corner.z / clip.dot(corner);
    const e = eye.projectionMatrix.elements;
    e[2] = -a * clip.x;
    e[6] = -a * clip.y;
    e[10] = -1 - a * clip.z;
    e[14] = -a * clip.w;
    mesh.visible = false;
    light.uMirrorOn.value = 0;
    light.uMirror.value = null;
    const previous = r.getRenderTarget();
    r.setRenderTarget(target);
    r.state.buffers.depth.setMask(true);
    r.clear();
    r.render(s, eye);
    r.setRenderTarget(previous);
    light.uMirror.value = target.texture;
    light.uMirrorOn.value = 1;
    mesh.visible = true;
  };
  return { mesh, draw };
}

// ------------------------------------------------ the offline renders' views, in the bay's own terms
const CX = 930, R = 1000, CY = 150 + R, QUAY = 2.2;
const UC = Math.asin((1290 - CX) / R) * R;
/** Blender's P(a, v, z) along the bay's arc, as engine coordinates. */
const P = (u: number, v: number, z: number): [number, number, number] => {
  const a = u / R, r = R - v;
  return [CX + r * Math.sin(a), z, -(CY - r * Math.cos(a))];
};
const B = (x: number, y: number, z: number): [number, number, number] => [x, z, -y];
/** name: eye, direction, horizontal field of view, as in the renders. */
const VIEWS: Record<string, [[number, number, number], [number, number, number], number]> = {
  quay: [P(UC + 29.64, 26.16, QUAY + 2.54), B(-0.9985, -0.035, 0.176), 74.5],
  water: [P(UC - 60, 230, 2.2), B(-1, -0.12, 0.22), 72],
  wide: [P(UC + 40, 620, 60), B(-0.86, -0.5, 0.1), 70],
  arrive: [B(900, 900, 9), B(-0.35, -0.94, 0.3), 84],
  far: [B(3600, 4200, 40), B(-0.65, -0.72, 0.1), 60],
  out: [B(700, 900, 5), B(0.55, -0.75, 0.22), 78],
  under: [P(UC - 100, 10, 4), B(-0.5, 0.35, 0.8), 80],
};

function setView(eye: [number, number, number], dir: [number, number, number], hfov: number): void {
  camera.position.set(...eye);
  camera.fov = (2 * Math.atan(Math.tan((hfov * Math.PI) / 360) / camera.aspect) * 180) / Math.PI;
  camera.updateProjectionMatrix();
  camera.lookAt(eye[0] + dir[0], eye[1] + dir[1], eye[2] + dir[2]);
}

async function main(): Promise<void> {
  const loader = new TextureLoader();
  const sky = await loader.loadAsync(BASE + 'sky.webp');
  sky.generateMipmaps = true;
  sky.minFilter = LinearMipmapLinearFilter;
  const [view3d, harbour, standin] = await Promise.all([
    viewTable(BASE + 'view.png'),
    loadHarbour(BASE, sky),
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(BASE + 'standin.glb'),
  ]);
  grade.uniforms.uView!.value = view3d;
  scene.add(skyDome(sky));
  const water = sea(sky);
  scene.add(water.mesh);
  standin.scene.traverse((o) => {
    const m = o as Mesh;
    if (m.isMesh) m.material = standinMaterial(o.name, sky);
  });
  scene.add(standin.scene);
  scene.add(harbour.group);

  const params = new URLSearchParams(location.search);
  const risen = (r: number) => {
    harbour.setRisen(r);
    standin.scene.rotation.x = (40 * Math.PI) / 180 * r;
  };
  risen(Number(params.get('risen') ?? 0));
  setView(...VIEWS[params.get('view') ?? 'water']!);

  // the bay alone, for its own GPU time
  const bayOnly = new Scene();
  const timerExt = renderer.getContext().getExtension('EXT_disjoint_timer_query_webgl2') as { TIME_ELAPSED_EXT: number } | null;
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const gpuTime = async (draw: () => void, frames: number): Promise<number | null> => {
    if (!timerExt) return null;
    const qs: WebGLQuery[] = [];
    for (let i = 0; i < frames; i++) {
      const q = gl.createQuery()!;
      gl.beginQuery(timerExt.TIME_ELAPSED_EXT, q);
      draw();
      gl.endQuery(timerExt.TIME_ELAPSED_EXT);
      qs.push(q);
    }
    const ms: number[] = [];
    for (const q of qs) {
      while (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) await new Promise((r) => setTimeout(r, 5));
      ms.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
      gl.deleteQuery(q);
    }
    ms.sort((a, b) => a - b);
    return ms[ms.length >> 1]!;
  };

  const frame = () => {
    camera.updateMatrixWorld();
    water.draw(renderer, scene, camera);
    composer.render();
  };
  let time = 0;
  let manual = false;
  let last = performance.now();
  renderer.setAnimationLoop(() => {
    const now = performance.now();
    if (!manual) time += Math.min(0.05, (now - last) / 1000);
    last = now;
    (water.mesh.material as ShaderMaterial).uniforms.uTime!.value = time;
    frame();
  });

  const view = {
    ready: true,
    views: Object.keys(VIEWS),
    lamps: harbour.lamps,
    view(name: string) {
      setView(...VIEWS[name]!);
    },
    look(eye: [number, number, number], dir: [number, number, number], hfov = 70) {
      setView(eye, dir, hfov);
    },
    risen,
    exposure(e: number) {
      light.uExposure.value = e;
    },
    hold(t: number) {
      manual = true;
      time = t;
    },
    /** Median GPU time of a whole frame and of the bay alone (drawn into the frame's target), with its draws and triangles. */
    async stats(frames = 40) {
      const target = composer.readBuffer;
      const parent = harbour.group.parent!;
      const whole = await gpuTime(frame, frames);
      bayOnly.add(harbour.group);
      renderer.setRenderTarget(target);
      renderer.info.autoReset = false;
      renderer.info.reset();
      renderer.render(bayOnly, camera);
      const { calls, triangles } = renderer.info.render;
      renderer.info.autoReset = true;
      const bay = await gpuTime(() => {
        renderer.setRenderTarget(target);
        renderer.clear();
        renderer.render(bayOnly, camera);
      }, frames);
      parent.add(harbour.group);
      renderer.setRenderTarget(null);
      return { frameMs: whole, bayMs: bay, bayCalls: calls, bayTriangles: triangles, buffer: [size.x, size.y] };
    },
  };
  (window as unknown as { __harbour: typeof view }).__harbour = view;
}

main().catch((e: unknown) => console.error(e));
