/**
 * Proves the Voyager model: black mirror water under a dark green dusk, a game camera 8 m behind, the forms, the
 * moods and the change between them. Driven from the address bar or from window.__voyager by the shoot script.
 *
 *   ?pose=water|flight|rest|<mood>|w,f,r  &view=game|flight|hero|studio|side|top  &history=0..1  &film=<seconds>
 * A frame of recorded movement (body, shell pose and camera, water at y 0) plays through window.__voyager.motion.
 */
import {
  ACESFilmicToneMapping,
  BackSide,
  Color,
  DirectionalLight,
  HemisphereLight,
  FogExp2,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { Voyager } from '../../src/voyager/model';
import { pose, type ShellPose, type VoyagerPose } from '../../src/voyager/pose';
import { POSES } from './poses';

const params = new URLSearchParams(location.search);
const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = SRGBColorSpace;
document.body.appendChild(renderer.domElement);

const scene = new Scene();
const camera = new PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 6000);
const SUN = new Vector3(-0.62, 0.06, -0.78).normalize();
const WATER_Y = -1.45;

// ---- the dusk ------------------------------------------------------------------------------------------------
const skyMaterial = new ShaderMaterial({
  side: BackSide,
  depthWrite: false,
  uniforms: { uSun: { value: SUN } },
  vertexShader: /* glsl */ `
    varying vec3 vDir;
    void main() {
      vDir = position;
      vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      gl_Position = p.xyww;
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 uSun;
    varying vec3 vDir;
    float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y); }
    float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 6; i++) { s += a * noise(p); p = p * 2.02 + 11.7; a *= 0.5; } return s; }
    void main() {
      vec3 d = normalize(vDir);
      float h = d.y;
      vec3 zen = vec3(0.006, 0.013, 0.011);
      vec3 mid = vec3(0.028, 0.050, 0.042);
      vec3 hor = vec3(0.075, 0.095, 0.078);
      vec3 col = mix(hor, mid, smoothstep(0.0, 0.16, h));
      col = mix(col, zen, smoothstep(0.16, 0.75, h));
      float s = max(dot(d, uSun), 0.0);
      col += vec3(0.42, 0.33, 0.18) * pow(s, 60.0) * smoothstep(-0.01, 0.04, h);
      col += vec3(0.05, 0.045, 0.03) * pow(s, 6.0) * smoothstep(0.35, 0.0, h);
      if (h > 0.0) {
        vec2 p = d.xz / (h + 0.06);
        float c = fbm(p * vec2(0.55, 1.5) + vec2(3.0, 1.0));
        float band = smoothstep(0.42, 0.7, c) * smoothstep(0.0, 0.05, h);
        vec3 dark = col * 0.42;
        vec3 lit = col * 1.3 + vec3(0.10, 0.085, 0.05) * pow(s, 2.0);
        col = mix(col, mix(dark, lit, smoothstep(0.62, 0.9, c) * 0.7), band);
      }
      col = mix(col, vec3(0.006, 0.009, 0.008), smoothstep(0.0, -0.05, h));
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
const sky = new Mesh(new SphereGeometry(5000, 48, 24), skyMaterial);
sky.renderOrder = -1;
sky.frustumCulled = false;
scene.add(sky);
scene.fog = new FogExp2(new Color(0.05, 0.075, 0.065), 0.00042);

// the ring of the Glass Meridian, far off: only for scale and mood
const ring = new Mesh(
  new TorusGeometry(620, 34, 24, 180),
  new MeshStandardMaterial({ color: new Color(0.05, 0.045, 0.034), roughness: 0.55, metalness: 0.75 }),
);
ring.position.set(-380, 260, -1100);
ring.rotation.y = 0.35;
scene.add(ring);
const lamp = new Mesh(new SphereGeometry(1.6, 8, 6), new MeshBasicMaterial({ color: new Color(6, 3, 0.9) }));
lamp.position.set(-760, WATER_Y + 6, -870);
scene.add(lamp);

const KEY = new Vector3(-0.55, 0.5, 0.45).normalize();
const hemi = new HemisphereLight(new Color(0.34, 0.44, 0.40), new Color(0.02, 0.03, 0.025), 0.9);
scene.add(hemi);
const sun = new DirectionalLight(new Color(1.0, 0.86, 0.66), 1.6);
sun.position.copy(SUN).multiplyScalar(100);
scene.add(sun);

const pmrem = new PMREMGenerator(renderer);
const envScene = new Scene();
envScene.add(new Mesh(new SphereGeometry(100, 48, 24), skyMaterial));
const duskEnv = pmrem.fromScene(envScene, 0, 0.1, 400).texture;
const studioEnv = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;

// ---- the water ------------------------------------------------------------------------------------------------
const waterShader = {
  name: 'VoyagerWater',
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    uCraft: { value: new Vector3() },
    uHeading: { value: new Vector2(0, -1) },
    uWake: { value: 1 },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec3 vWorld;
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec3 uCraft;
    uniform vec2 uHeading;
    uniform float uWake;
    varying vec4 vUv;
    varying vec3 vWorld;
    void main() {
      vec3 V = normalize(cameraPosition - vWorld);
      vec2 p = vWorld.xz;
      vec2 n = 0.0008 * vec2(sin(p.x * 0.31 + sin(p.y * 0.17) * 2.0), cos(p.y * 0.27 + sin(p.x * 0.13) * 2.0));
      n += 0.0004 * vec2(sin(p.x * 1.7 + p.y * 0.9), cos(p.y * 1.9 - p.x * 0.7));
      vec2 rel = p - uCraft.xz;
      vec2 fwd = uHeading;
      vec2 side = vec2(-fwd.y, fwd.x);
      float behind = -dot(rel, fwd);
      float lat = dot(rel, side);
      if (behind > -1.0) {
        float b = max(behind, 0.0);
        float arm = abs(lat) - b * 0.34 - 0.9;
        float env = exp(-arm * arm / (0.06 + b * 0.012)) * exp(-b / 55.0) * smoothstep(-1.0, 1.5, behind);
        float wave = sin(arm * 7.0 - b * 0.35);
        n += side * sign(lat) * env * wave * 0.016 * uWake;
        // the hull's own trace straight behind
        float trace = exp(-lat * lat / 0.35) * exp(-b / 18.0) * smoothstep(0.0, 2.0, behind);
        n += side * sin(lat * 9.0) * trace * 0.004 * uWake;
      }
      vec4 uv = vUv;
      uv.xy += n * 4.0 * uv.w;
      vec3 refl = texture2DProj(tDiffuse, uv).rgb;
      float cosT = clamp(V.y, 0.0, 1.0);
      float fres = 0.02 + 0.98 * pow(1.0 - cosT, 5.0);
      vec3 col = refl * mix(0.42, 1.0, fres) + vec3(0.0015, 0.0028, 0.0022);
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};
const water = new Reflector(new PlaneGeometry(8000, 8000), {
  textureWidth: 1024,
  textureHeight: 1024,
  clipBias: 0.002,
  shader: waterShader,
  multisample: 4,
});
water.rotation.x = -Math.PI / 2;
water.position.y = WATER_Y;
scene.add(water);
const waterUniforms = (water.material as ShaderMaterial).uniforms;

// ---- the Voyager ----------------------------------------------------------------------------------------------
const voyager = await Voyager.load();
scene.add(voyager.object);
// the reflection draws the far mesh: one draw call, a tenth of the triangles
const reflect = water.onBeforeRender.bind(water);
water.onBeforeRender = (...args) => {
  voyager.detail = 'far';
  reflect(...args);
  voyager.detail = 'near';
};

function parsePose(spec: string | null): VoyagerPose {
  if (!spec) return POSES.water!;
  if (POSES[spec]) return POSES[spec]!;
  const [w, f, r] = spec.split(',').map(Number);
  return pose({ water: w ?? 1, flight: f ?? 0, rest: r ?? 0 });
}

interface Shot {
  pose?: string | VoyagerPose;
  view?: string;
  history?: number;
  /** craft height above its water line, metres */
  lift?: number;
  orbit?: number;
}

const views: Record<string, (lift: number, orbit: number) => void> = {
  game: (lift, orbit) => chase(8, 2.6, lift, orbit),
  flight: (lift, orbit) => chase(8, 1.6, lift, orbit),
  hero: (lift) => {
    camera.fov = 38;
    camera.position.set(1.2, 1.4 + lift, 15.5);
    camera.lookAt(0, 0.1 + lift, -6);
  },
  studio: () => {
    camera.fov = 30;
    camera.position.set(3.2, 3.0, 11.5);
    camera.lookAt(0.15, 0.05, 0);
  },
  close: () => {
    camera.fov = 40;
    camera.position.set(-2.5, 0.75, 0.15);
    camera.lookAt(-1.35, 0.3, -0.85);
  },
  side: () => {
    camera.fov = 30;
    camera.position.set(14, 0.6, 0);
    camera.lookAt(0, -0.1, 0);
  },
  top: () => {
    camera.fov = 30;
    camera.position.set(0, 16, 0.01);
    camera.lookAt(0, 0, 0);
  },
  back: () => {
    camera.fov = 30;
    camera.position.set(0, 1.2, 14);
    camera.lookAt(0, -0.1, 0);
  },
};

function chase(distance: number, height: number, lift: number, orbit: number): void {
  camera.fov = 55;
  camera.position.set(Math.sin(orbit) * distance, height + lift, Math.cos(orbit) * distance);
  camera.lookAt(-Math.sin(orbit) * 3, lift + 0.55, -3 * Math.cos(orbit));
}

function show(shot: Shot): void {
  const studio = ['studio', 'side', 'top', 'back', 'close'].includes(shot.view ?? 'game');
  const p = typeof shot.pose === 'string' || shot.pose === undefined ? parsePose(shot.pose ?? null) : shot.pose;
  const view = shot.view ?? 'game';
  const lift = shot.lift ?? (!studio && p.form.flight > p.form.water + p.form.rest ? 7 : 0);
  voyager.apply({ ...p, history: shot.history ?? p.history });
  voyager.object.position.set(0, lift, 0);
  sky.visible = water.visible = ring.visible = lamp.visible = !studio;
  scene.background = studio ? new Color(0.016, 0.02, 0.028) : null;
  scene.environment = studio ? studioEnv : duskEnv;
  scene.environmentIntensity = studio ? 0.12 : 1.0;
  scene.fog = studio ? null : (scene.fog ?? new FogExp2(new Color(0.05, 0.075, 0.065), 0.00042));
  sun.color.set(studio ? new Color(1.0, 0.92, 0.82) : new Color(1.0, 0.86, 0.66));
  sun.position.copy(studio ? new Vector3(-0.8, 0.55, -0.35) : KEY).multiplyScalar(100);
  sun.intensity = studio ? 2.6 : 2.0;
  hemi.intensity = studio ? 0.25 : 0.9;
  views[view]!(lift, shot.orbit ?? 0);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  waterUniforms.uCraft!.value.set(0, 0, 0);
  waterUniforms.uWake!.value = lift > 1 ? 0 : p.form.water + 0.4 * p.form.rest;
  renderer.render(scene, camera);
}

// ---- recorded movement: the shell pose exactly as the simulation wrote it ---------------------------------------
interface Recorded {
  body: { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; support: number };
  shell: ShellPose;
  view: { position: { x: number; y: number; z: number }; look: { x: number; y: number; z: number }; fov: number };
}

const spin = new Vector3();
/**
 * Draws one recorded frame in the craft's own heading, so the wake trails it; the camera keeps its place relative to the
 * body. Given one of the studio views instead, it shows the same shell pose up close with the body level.
 */
function showMotion({ body, shell, view }: Recorded, studio?: string): void {
  show({ view: studio ?? 'game' });
  voyager.applyShell(shell);
  if (studio) {
    renderer.render(scene, camera);
    return;
  }
  voyager.object.position.set(0, body.y + WATER_Y, 0);
  voyager.object.rotation.set(body.pitch, 0, body.roll, 'YXZ');
  const place = (p: { x: number; y: number; z: number }, out: Vector3) =>
    out.set(p.x - body.x, p.y + WATER_Y, p.z - body.z).applyAxisAngle(spin.set(0, 1, 0), -body.yaw);
  place(view.position, camera.position);
  camera.lookAt(place(view.look, new Vector3()));
  camera.fov = view.fov;
  camera.updateProjectionMatrix();
  const low = body.y < 2.2 && body.support > 0.5 ? 1 : 0;
  waterUniforms.uWake!.value = low * (shell.form.water + 0.4 * shell.form.rest);
  renderer.render(scene, camera);
  voyager.object.rotation.set(0, 0, 0);
}

// ---- the film: water, flight, rest ------------------------------------------------------------------------------
const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
function filmShot(t: number): Shot {
  const up = ease((t - 1.5) / 4.5);
  const down = ease((t - 8) / 4.5);
  const form = { water: 1 - up, flight: up * (1 - down), rest: down };
  const lift = 6.5 * up * (1 - down) + 0.35 * down;
  const p = pose(form, {
    offsets: {
      core: { y: 0.04 * Math.sin(t * 1.3) },
      portPetal: { roll: 0.05 * Math.sin(t * 0.9) * (1 - down) },
      starboardPetal: { roll: -0.05 * Math.sin(t * 0.9 + 0.4) * (1 - down) },
    },
    slit: { pitch: -0.22 - 0.25 * down, light: 1 - 0.55 * down, width: 0.072 - 0.025 * down, length: 0.232 - 0.06 * down },
  });
  return { pose: p, view: 'game', lift, orbit: 0.55 * ease(t / 14) };
}

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  show(current);
});

let current: Shot = {
  pose: params.get('pose') ?? 'water',
  view: params.get('view') ?? 'game',
  history: Number(params.get('history') ?? 0),
};
const film = params.get('film');
if (film) {
  const start = performance.now();
  const loop = () => {
    show(filmShot(((performance.now() - start) / 1000) % Number(film)));
    requestAnimationFrame(loop);
  };
  loop();
} else show(current);

declare global {
  interface Window {
    __voyager: {
      ready: boolean;
      show: (s: Shot) => void;
      film: (t: number) => void;
      motion: (f: Recorded, studio?: string) => void;
      info: () => unknown;
    };
  }
}
window.__voyager = {
  ready: true,
  show: (s) => show((current = s)),
  film: (t) => show(filmShot(t)),
  motion: showMotion,
  info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
};
