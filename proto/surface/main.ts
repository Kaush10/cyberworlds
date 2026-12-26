// The test wall, in the light of each world's picture, driven by proto/surface/capture.mjs.
//   /cyberworlds/proto/surface/?world=1&low=0
import {
  ACESFilmicToneMapping,
  BackSide,
  Color,
  type CompressedArrayTexture,
  DirectionalLight,
  FogExp2,
  Mesh,
  MeshStandardMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  type Texture,
  UniformsLib,
  UniformsUtils,
  Vector3,
  WebGLRenderer,
} from 'three';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { createSurfaceMaterial } from './surface';
import { buildWall, centre, WALL } from './wall';
import { WORLDS } from './worlds';

const params = new URLSearchParams(location.search);
const worldId = Number(params.get('world') ?? 1);
const low = params.get('low') === '1';
const mirror = params.get('mirror') !== '0';
const found = WORLDS[worldId];
if (!found) throw new Error(`no world ${worldId}: use 1 to 7`);
const world = found;
const L = world.light;

const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = SRGBColorSpace;
renderer.toneMapping = ACESFilmicToneMapping;
renderer.toneMappingExposure = L.exposure;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new Scene();
const camera = new PerspectiveCamera(50, innerWidth / innerHeight, 0.5, 20000);
scene.fog = new FogExp2(new Color(L.fog), L.fogDensity);

const sunDir = new Vector3(
  Math.sin((L.azimuth * Math.PI) / 180) * Math.cos((L.elevation * Math.PI) / 180),
  Math.sin((L.elevation * Math.PI) / 180),
  Math.cos((L.azimuth * Math.PI) / 180) * Math.cos((L.elevation * Math.PI) / 180),
);

// Sky: a gradient with the sun's glow, used as the background and, once, for the image-based light.
const skyMat = new ShaderMaterial({
  side: BackSide,
  depthWrite: false,
  fog: false,
  uniforms: {
    uZenith: { value: new Color(L.zenith) },
    uHorizon: { value: new Color(L.horizon) },
    uSun: { value: new Color(L.sun) },
    uDir: { value: sunDir },
  },
  vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`,
  fragmentShader: `uniform vec3 uZenith, uHorizon, uSun, uDir; varying vec3 vDir;
    void main(){ vec3 d = normalize(vDir); float t = pow(clamp(d.y, 0.0, 1.0), 0.45);
      vec3 c = mix(uHorizon, uZenith, t); if (d.y < 0.0) c = uHorizon * 0.6;
      float s = max(dot(d, uDir), 0.0); c += uSun * (pow(s, 600.0) * 30.0 + pow(s, 12.0) * 0.35);
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
const sky = new Mesh(new SphereGeometry(10000, 48, 24), skyMat);
sky.frustumCulled = false;
scene.add(sky);
const pmrem = new PMREMGenerator(renderer);
{
  const s = new Scene();
  s.add(new Mesh(new SphereGeometry(100, 32, 16), skyMat));
  scene.environment = pmrem.fromScene(s, 0.02).texture;
}
scene.environmentIntensity = L.env;

const sun = new DirectionalLight(new Color(L.sun), L.sunIntensity);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.bias = -0.0002;
sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);

// Water: a dark mirror, or a plain dark sheet when measuring the wall alone.
const waterGeo = new PlaneGeometry(12000, 12000);
let water: Mesh;
if (mirror) {
  water = new Reflector(waterGeo, { textureWidth: 1024, textureHeight: 1024, color: new Color(L.water) });
  // A dark body with a Fresnel mirror on top, and the same haze as everything else.
  const wm = water.material as ShaderMaterial;
  wm.fog = true;
  wm.uniforms = { ...wm.uniforms, ...UniformsUtils.clone(UniformsLib.fog) };
  wm.vertexShader = `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vWorld;
    #include <fog_pars_vertex>
    void main(){ vUv = textureMatrix * vec4(position, 1.0); vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`;
  wm.fragmentShader = `uniform vec3 color; uniform sampler2D tDiffuse; varying vec4 vUv; varying vec3 vWorld;
    #include <fog_pars_fragment>
    void main(){ vec3 r = texture2DProj(tDiffuse, vUv).rgb; vec3 v = normalize(cameraPosition - vWorld);
      float f = 0.04 + 0.96 * pow(1.0 - clamp(v.y, 0.0, 1.0), 5.0);
      gl_FragColor = vec4(mix(color * 0.3, r * 0.9, clamp(0.12 + f * 0.9, 0.0, 1.0)), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`;
} else {
  water = new Mesh(waterGeo, new MeshStandardMaterial({ color: L.water, roughness: 0.05 }));
}
water.rotation.x = -Math.PI / 2;
water.position.y = WALL.water;
scene.add(water);

const loader = new KTX2Loader().setTranscoderPath('/cyberworlds/node_modules/three/examples/jsm/libs/basis/').detectSupport(renderer);
const load = (name: string) => loader.loadAsync(new URL(`./tex/${name}.ktx2`, import.meta.url).href);
const [worldTex, trimTex, historyTex] = await Promise.all([load(`world-${worldId}`), load(`trim-${world.trim}`), load('history')]);
const aniso = renderer.capabilities.getMaxAnisotropy();
for (const t of [worldTex, trimTex, historyTex] as Texture[]) {
  t.anisotropy = aniso;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.needsUpdate = true;
}

const material = createSurfaceMaterial(
  { world: worldTex as CompressedArrayTexture, trim: trimTex as CompressedArrayTexture, history: historyTex },
  world.surface,
  low,
);
(material.userData.uniforms.uLamp.value as Color).multiplyScalar(8);
const meshes = buildWall(material);
scene.add(...meshes);

/** A point on the flight, from 3 m (s = 0) to 1.5 km (s = 1), measured from the central hatch. */
function flight(s: number) {
  const d = 3 * Math.pow(500, s);
  const c = centre();
  const look = new Vector3(0, c.point.y + Math.min(90, d * 0.06) + (s < 0.2 ? 1.2 : 0), 0);
  const side = -0.32;
  const pos = new Vector3(d * side, 1.6 + d * 0.05, d);
  return { pos, look, d };
}

function setView(s: number) {
  const { pos, look, d } = flight(s);
  camera.position.copy(pos);
  camera.lookAt(look);
  camera.near = Math.max(0.2, d * 0.02);
  camera.far = 20000;
  camera.updateProjectionMatrix();
  // Fit the shadow to what the camera sees of the wall.
  const r = Math.min(2600, Math.max(30, d * 1.6));
  const sc = sun.shadow.camera;
  sc.left = sc.bottom = -r;
  sc.right = sc.top = r;
  sc.near = 1;
  sc.far = r * 6;
  sc.updateProjectionMatrix();
  sun.target.position.copy(look).setY(Math.min(look.y, 100));
  sun.position.copy(sun.target.position).addScaledVector(sunDir, r * 3);
  sun.shadow.needsUpdate = true;
  return d;
}

/** Points straight at the wall from `d` metres so it fills the screen: the cost case. */
function setFace(d: number) {
  camera.position.set(0, 60, d);
  camera.lookAt(0, 60, 0);
  camera.near = 0.5;
  camera.updateProjectionMatrix();
}

const render = () => renderer.render(scene, camera);

/** GPU milliseconds for one frame, as the GPU measures it: 20th percentile of `n`. */
async function timeGPU(n = 40, swapPlain = false) {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  if (!ext) return -1;
  const plain = new MeshStandardMaterial({ color: '#888', roughness: 0.7 });
  if (swapPlain) for (const m of meshes) m.material = plain;
  render();
  const times: number[] = [];
  for (let i = 0; i < n; i++) {
    const q = gl.createQuery()!;
    gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
    render();
    gl.endQuery(ext.TIME_ELAPSED_EXT);
    await new Promise((r) => requestAnimationFrame(r));
    let tries = 0;
    while (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE) && tries++ < 200) await new Promise((r) => setTimeout(r, 2));
    if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) times.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
    gl.deleteQuery(q);
  }
  if (swapPlain) for (const m of meshes) m.material = material;
  times.sort((a, b) => a - b);
  return times[Math.floor(times.length * 0.2)];
}

function shadows(on: boolean) {
  sun.castShadow = on;
  renderer.shadowMap.enabled = on;
  water.visible = on || !mirror;
}

setView(0.3);
render();
Object.assign(window, {
  __surface: { ready: true, setView, setFace, render, timeGPU, shadows, renderer, info: () => renderer.info.render },
});
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  render();
});
