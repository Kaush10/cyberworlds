import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  BackSide,
  BufferGeometry,
  CircleGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  HalfFloatType,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
  ClampToEdgeWrapping,
  LinearMipmapLinearFilter,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { AIR, bakedMaterial, liveMaterial, NOISE, shared } from './materials';
import { type Caster, createWater } from './water';

interface RingInfo {
  R: number;
  cz: number;
  step: number;
  grid: number;
  inset: number;
  instances: { i: number; a: number; tile: [number, number] }[];
  lampsPerModule: number;
  lampR: number;
  litArc: [number, number];
  markers: { foot?: number[][]; lamp?: number[][] };
}

const BASE = `${import.meta.env.BASE_URL}traced/`;
const renderer = new WebGLRenderer({ antialias: false, powerPreference: 'high-performance', reversedDepthBuffer: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = ACESFilmicToneMapping;
renderer.outputColorSpace = SRGBColorSpace;
document.body.appendChild(renderer.domElement);

const scene = new Scene();
const camera = new PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.5, 40000);

const loadTex = (name: string): Promise<Texture> =>
  new TextureLoader().loadAsync(BASE + name).then((t) => {
    t.flipY = false;
    t.wrapS = t.wrapT = ClampToEdgeWrapping;
    t.minFilter = LinearMipmapLinearFilter;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  });

/** Clear air, a low hard sun in the west, deep slate overhead. */
function sky(): Mesh {
  const m = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms: { ...shared },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = max(d.y, 0.0);
        float s = max(dot(d, uSunDir), 0.0);
        vec3 zen = vec3(0.025, 0.05, 0.11);
        vec3 hor = vec3(0.30, 0.36, 0.44) * 0.85;
        vec3 col = mix(hor, zen, pow(h, 0.45));
        col += vec3(0.95, 0.62, 0.35) * pow(s, 5.0) * 0.5 * exp(-h * 5.0);
        col += vec3(1.0, 0.8, 0.6) * pow(s, 60.0) * 0.6;
        col += uSunColor * smoothstep(0.99990, 0.99996, s) * 40.0;
        col = mix(col, vec3(0.012, 0.02, 0.02), smoothstep(0.0, -0.05, d.y));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new Mesh(new SphereGeometry(30000, 48, 24), m);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}

/**
 * The lens: thin glass sheets in a cradle grid, some fallen. Through it the far sky stands enormously enlarged: a field
 * of stars by daylight, with regions already dark. The stars sit at infinity, so they shift as a telescope's do.
 */
function lens(R: number, cy: number): Mesh {
  const m = new ShaderMaterial({
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
    uniforms: { ...shared, uCy: { value: cy }, uR: { value: R } },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uCy;
      uniform float uR;
      uniform float uExposure;
      uniform float uTime;
      varying vec3 vWorld;
      ${AIR}
      ${NOISE}
      void main() {
        vec2 q = vec2(vWorld.x, vWorld.y - uCy);
        // a few great sheets, set on a slant in the cradle; the lowest have fallen into the sea
        vec2 k = mat2(0.94, -0.34, 0.34, 0.94) * q;
        vec2 panel = vec2(520.0, 300.0);
        vec2 cell = floor(k / panel);
        vec2 f = fract(k / panel);
        float ph = hash(cell + 3.1);
        float lowness = smoothstep(-0.35, -0.85, q.y / uR);
        float edge = 0.08 * (noise(k * 0.02) - 0.5);
        if (ph < 0.04 + 0.7 * lowness + edge) discard;
        vec2 e = min(f, 1.0 - f) * panel;
        float frame = 1.0 - smoothstep(1.5, 4.0, min(e.x, e.y));
        vec3 v = normalize(vWorld - cameraPosition);
        // the enlarged sky: stars at infinity, magnified, a pale band across, whole regions already dark
        vec2 sd = v.xy / max(abs(v.z), 0.05);
        float band = exp(-pow((sd.y - 0.35 * sd.x - 0.25) / 0.16, 2.0));
        float dying = smoothstep(0.42, 0.62, fbm(sd * 3.0 + 2.0));
        vec3 field = vec3(0.006, 0.009, 0.018);
        for (int i = 0; i < 2; i++) {
          float sc = i == 0 ? 220.0 : 520.0;
          vec2 g = sd * sc;
          vec2 c = floor(g);
          float h = hash(c + float(i) * 17.0);
          float star = step(0.93 - band * 0.06, h) * pow(hash(c + 7.0), 4.0);
          star *= smoothstep(0.45, 0.0, length(fract(g) - 0.5));
          field += vec3(0.85, 0.9, 1.0) * star * dying * (i == 0 ? 2.4 : 1.2);
        }
        field += vec3(0.05, 0.055, 0.08) * band * fbm(sd * 14.0) * dying;
        // each sheet sits a little off true, so the sky's reflection breaks at the seams
        vec3 n = normalize(vec3((ph - 0.5) * 0.05, (hash(cell + 9.0) - 0.5) * 0.05, 1.0));
        float F = pow(1.0 - abs(dot(n, v)), 5.0);
        vec3 r = reflect(v, n * sign(-v.z));
        float glint = pow(max(dot(r, uSunDir), 0.0), 600.0) * 6.0;
        vec3 col = mix(field, airColour(r) * 0.55, F * 0.7 + 0.04) + vec3(1.0, 0.85, 0.7) * glint;
        col = mix(col, vec3(0.02), frame * 0.85);
        col *= uExposure;
        col = air(col, vWorld);
        gl_FragColor = vec4(col, 0.97);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new Mesh(new CircleGeometry(R, 160), m);
  mesh.position.set(0, cy, 0);
  mesh.renderOrder = 5;
  return mesh;
}

/** One lamp on the rim for every year left. Most are dark; one short arc is lit. Small at any distance. */
function rimLamps(info: RingInfo): Points {
  const pos: number[] = [];
  const lit: number[] = [];
  for (const inst of info.instances) {
    for (let k = 0; k < info.lampsPerModule; k++) {
      const a = inst.a - info.step / 2 + (info.step * (k + 0.5)) / info.lampsPerModule;
      const zc = info.cz + info.R * Math.sin(a);
      if (zc < 260) continue;
      pos.push(info.lampR * Math.cos(a), info.cz + info.lampR * Math.sin(a), 0);
      lit.push(a > info.litArc[0] && a < info.litArc[1] ? 1 : 0);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('aLit', new Float32BufferAttribute(lit, 1));
  const m = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { ...shared, uScale: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float aLit;
      uniform float uScale;
      varying float vLit;
      void main() {
        vLit = aLit;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aLit > 0.5 ? clamp(5.0 * uScale / -mv.z, 2.0, 18.0) * (uScale / 1000.0 * 0.0 + 1.0) : 0.0;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uExposure;
      varying float vLit;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        float a = exp(-r * r * 5.0);
        gl_FragColor = vec4(vec3(1.0, 0.78, 0.5) * a * 2.2 * uExposure, 1.0);
      }
    `,
  });
  const p = new Points(g, m);
  p.frustumCulled = false;
  p.renderOrder = 30;
  return p;
}

/** Cloud crossing the ring: a few long soft banks low over the sea, lit warm on the sun side, drifting. */
function clouds(): Mesh {
  const N = 14;
  const at: number[] = [];
  const sz: number[] = [];
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < N; i++) {
    at.push(-3000 + rnd() * 6000, 250 + rnd() * 1500, -1800 + rnd() * 5600);
    sz.push(900 + rnd() * 1300, 110 + rnd() * 120, rnd());
  }
  const g = new InstancedBufferGeometry();
  const base = new PlaneGeometry(1, 1);
  g.index = base.index;
  g.setAttribute('position', base.attributes.position!);
  g.setAttribute('uv', base.attributes.uv!);
  g.setAttribute('aAt', new InstancedBufferAttribute(new Float32Array(at), 3));
  g.setAttribute('aSize', new InstancedBufferAttribute(new Float32Array(sz), 3));
  g.instanceCount = N;
  const m = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { ...shared },
    vertexShader: /* glsl */ `
      attribute vec3 aAt;
      attribute vec3 aSize;
      uniform float uTime;
      varying vec2 vUv;
      varying float vSeed;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vSeed = aSize.z;
        vec3 c = aAt + vec3(uTime * 3.0, 0.0, uTime * 1.2);
        vec3 right = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
        vec3 p = c + right * position.x * aSize.x + vec3(0.0, 1.0, 0.0) * position.y * aSize.y;
        vWorld = p;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uExposure;
      uniform float uTime;
      uniform vec3 uSunColor;
      varying vec2 vUv;
      varying float vSeed;
      varying vec3 vWorld;
      ${AIR}
      ${NOISE}
      void main() {
        vec2 q = vUv - 0.5;
        float shape = 1.0 - smoothstep(0.15, 0.5, length(q * vec2(1.0, 1.6)));
        float n = fbm(vUv * vec2(9.0, 3.0) + vSeed * 10.0 + vec2(uTime * 0.004, 0.0));
        float a = smoothstep(0.35, 0.75, n * shape * 1.5) * 0.75;
        vec3 v = normalize(vWorld - cameraPosition);
        float toward = pow(max(dot(v, uSunDir), 0.0), 4.0);
        float top = smoothstep(0.3, 0.9, vUv.y);
        vec3 col = vec3(0.42, 0.46, 0.52) * (0.55 + 0.45 * top) + uSunColor * (0.25 * top + toward * 0.6);
        col *= uExposure * 0.75;
        col = air(col, vWorld);
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 20;
  return mesh;
}

/**
 * The Voyager: a small pale core and long shell plates floating round it with no joints. On water the plates close
 * under it into a hull with foils. One plate is a replacement from somewhere else.
 */
function voyager(): { group: Group; plates: Mesh[]; core: Mesh } {
  const group = new Group();
  const shell = liveMaterial([0.78, 0.76, 0.72], { sheen: 0.5, scorch: 1 });
  const odd = liveMaterial([0.22, 0.16, 0.12], { sheen: 0.9 });
  const core = new Mesh(new SphereGeometry(0.42, 24, 16), liveMaterial([1.0, 0.92, 0.8], { emissive: 1.6, sheen: 0.4 }));
  core.position.y = 0.85;
  group.add(core);
  const plate = new SphereGeometry(1, 28, 12);
  const plates: Mesh[] = [];
  const layout: [number, number, number, number, number, number, number, number, Material][] = [
    // x, y, z, rotZ, sx, sy, sz, rotX, material
    [-0.55, 0.35, 0.1, 0.55, 0.42, 0.09, 2.3, 0.0, shell],
    [0.55, 0.35, 0.1, -0.55, 0.42, 0.09, 2.3, 0.0, odd],
    [0.0, 0.05, 0.3, 0.0, 0.3, 0.08, 2.6, 0.02, shell],
    [0.0, 1.32, 0.55, 0.0, 0.28, 0.05, 1.5, -0.12, shell],
    [-1.25, 0.12, 0.6, 0.12, 0.7, 0.03, 0.42, 0.0, shell],
    [1.25, 0.12, 0.6, -0.12, 0.7, 0.03, 0.42, 0.0, shell],
  ];
  for (const [x, y, z, rz, sx, sy, sz, rx, mat] of layout) {
    const m = new Mesh(plate, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, 0, rz);
    m.scale.set(sx, sy, sz);
    m.userData.home = m.position.clone();
    plates.push(m);
    group.add(m);
  }
  return { group, plates, core };
}

async function main(): Promise<void> {
  const loader = new GLTFLoader();
  const [moduleGltf, feetGltf, info, lmRing, lmFeet] = await Promise.all([
    loader.loadAsync(BASE + 'module.glb'),
    loader.loadAsync(BASE + 'feet.glb'),
    fetch(BASE + 'ring.json').then((r) => r.json() as Promise<RingInfo>),
    loadTex('lm-ring.webp'),
    loadTex('lm-feet.webp'),
  ]);
  const ALBEDO: Record<string, [number, number, number]> = {
    concrete: [0.38, 0.37, 0.35],
    metal: [0.06, 0.06, 0.065],
    glass: [0.05, 0.06, 0.065],
    glow: [1.0, 0.72, 0.42],
  };
  const opts = (name: string) => ({
    albedo: ALBEDO[name] ?? [1, 0, 1],
    sheen: name === 'metal' ? 0.25 : name === 'glass' ? 1.5 : 0,
    emissive: name === 'glow' ? 1.6 : 0,
    age: name === 'concrete' ? 1 : 0,
  });

  // The ring: one module, drawn once per material for all copies, each copy reading its own tile of the baked atlas.
  const ring = new Group();
  const matrices: Matrix4[] = info.instances.map((inst) => new Matrix4().makeTranslation(0, info.cz, 0).multiply(new Matrix4().makeRotationZ(inst.a)));
  const tiles = new Float32Array(info.instances.flatMap((inst) => inst.tile));
  moduleGltf.scene.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const name = ((o.material as Material).name || '').replace(/\.\d+$/, '');
    const geo = o.geometry as BufferGeometry;
    geo.setAttribute('aTile', new InstancedBufferAttribute(tiles, 2));
    const mesh = new InstancedMesh(geo, bakedMaterial(lmRing, { ...opts(name), tiled: { grid: info.grid, inset: info.inset } }), matrices.length);
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.frustumCulled = false;
    ring.add(mesh);
  });
  scene.add(ring);
  feetGltf.scene.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const name = ((o.material as Material).name || '').replace(/\.\d+$/, '');
    o.material = bakedMaterial(lmFeet, opts(name));
  });
  scene.add(feetGltf.scene);
  scene.add(sky());
  scene.add(lens(info.R - 60, info.cz));
  const lamps = rimLamps(info);
  scene.add(lamps);
  scene.add(clouds());

  // what casts on the sea besides the band itself: the buttresses of the foot, as boxes
  const casters: Caster[] = [];
  for (let i = 84; i <= 96; i++) {
    const a = i * info.step - info.step / 2 + 3 / info.R;
    const x = 1500 * Math.cos(a);
    casters.push({ min: new Vector3(x - 5, -40, 80), max: new Vector3(x + 5, 60, 118) });
  }
  const size = new Vector2();
  renderer.getDrawingBufferSize(size);
  const water = createWater(Math.floor(size.x * 0.5), Math.floor(size.y * 0.5), { cy: info.cz, r0: 1440, r1: 1568, half: 80 }, casters);
  scene.add(water.mesh);

  const v = voyager();
  scene.add(v.group);
  const shade = new Mesh(
    new PlaneGeometry(3.4, 6.5),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv - 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 vUv; void main(){ float r = length(vUv * vec2(2.0, 2.0)); gl_FragColor = vec4(0.0, 0.0, 0.0, smoothstep(1.0, 0.2, r) * 0.35); }',
    }),
  );
  shade.rotation.x = -Math.PI / 2;
  shade.position.y = 0.03;
  shade.renderOrder = 11;
  v.group.add(shade);

  // post: a little bloom for the lamps only, filmic tone that keeps blacks deep
  const rt = new WebGLRenderTarget(size.x, size.y, { type: HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new Vector2(size.x / 2, size.y / 2), 0.12, 0.2, 2.2));
  composer.addPass(new OutputPass());
  composer.addPass(
    new ShaderPass({
      uniforms: { tDiffuse: { value: null } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse;
        varying vec2 vUv;
        void main() {
          vec3 c = texture2D(tDiffuse, vUv).rgb;
          vec2 q = vUv - 0.5;
          c *= 1.0 - dot(q, q) * 0.45;
          float g = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
          c += (g - 0.5) / 255.0;
          gl_FragColor = vec4(c, 1.0);
        }
      `,
    }),
  );

  // ---------------------------------------------------------------- the run
  // the run: from far out on the open sea to the foot, then along the wall where the band stands in the water
  const wall = { x0: -330, x1: 400, z: 172 };
  const craft = { x: -650, z: 4900, yaw: Math.atan2(-90, 4380), speed: 0, yawRate: 0 };
  const keys = new Set<string>();
  addEventListener('keydown', (e) => keys.add(e.code));
  addEventListener('keyup', (e) => keys.delete(e.code));
  let override: { pos: Vector3; look: Vector3 } | null = null;
  const camPos = new Vector3();
  const camLook = new Vector3();
  let time = 0;
  let first = true;
  const toWall = () => Math.hypot(craft.x - Math.min(wall.x1, Math.max(wall.x0, craft.x)), craft.z - wall.z);

  function step(dt: number): void {
    const fwd = keys.has('KeyW') ? 1 : 0;
    const back = keys.has('KeyS') ? 1 : 0;
    const turn = (keys.has('KeyA') ? 1 : 0) - (keys.has('KeyD') ? 1 : 0);
    // distance is a view, never a chore: open water lets the craft run fast, structure slows it to 12 m/s
    const near = toWall();
    const cruise = Math.min(300, Math.max(45, (near - 80) / 3.5));
    const target = fwd ? cruise : back ? -4 : 0;
    craft.speed += (target - craft.speed) * Math.min(1, dt);
    craft.yawRate += (turn * (0.75 - Math.min(craft.speed, 200) / 400) - craft.yawRate) * Math.min(1, dt * 5);
    craft.yaw += craft.yawRate * dt;
    craft.x += -Math.sin(craft.yaw) * craft.speed * dt;
    craft.z += -Math.cos(craft.yaw) * craft.speed * dt;
    v.group.position.set(craft.x, 0.1 + Math.sin(time * 1.6) * 0.04, craft.z);
    v.group.rotation.set(-Math.min(craft.speed, 200) * 0.0004, craft.yaw + Math.PI, craft.yawRate * 0.35);
    v.plates.forEach((p, i) => {
      const home = p.userData.home as Vector3;
      p.position.set(home.x, home.y + Math.sin(time * 1.3 + i * 1.7) * 0.03, home.z);
    });
    v.core.position.y = 0.85 + Math.sin(time * 2.1) * 0.05;
    (water.material.uniforms.uCraft!.value as Vector3).set(craft.x, craft.yaw, craft.z);
    const f = new Vector3(-Math.sin(craft.yaw), 0, -Math.cos(craft.yaw));
    const sp = Math.min(craft.speed, 300) / 300;
    const close = Math.max(0, 1 - near / 900);
    const far = Math.min(1, Math.max(0, (near - 1500) / 2500));
    // far out the eye lifts to hold the whole ring; beside the wall it rises and stands off so the wall sweeps away
    const right = new Vector3(-f.z, 0, f.x);
    const wantPos = new Vector3(craft.x, 2.2 + sp * 1.5 + close * 7, craft.z)
      .addScaledVector(f, -(6.5 + sp * 5 + close * 10))
      .addScaledVector(right, close * 16);
    const wantLook = new Vector3(craft.x, 3.0 + 5 * far + 10 * close, craft.z).addScaledVector(f, 30 + close * 70);
    if (first) {
      camPos.copy(wantPos);
      camLook.copy(wantLook);
      first = false;
    }
    const k = 1 - Math.exp(-dt * 4);
    camPos.lerp(wantPos, k);
    camLook.lerp(wantLook, k);
    camera.position.copy(override ? override.pos : camPos);
    camera.lookAt(override ? override.look : camLook);
  }

  function animate(dt: number): void {
    time += dt;
    shared.uTime.value = time;
    water.material.uniforms.uTime!.value = time;
    step(dt);
  }

  let manual = false;
  let loopMs = 0;
  const frame = () => composer.render();
  let last = performance.now();
  (lamps.material as ShaderMaterial).uniforms.uScale!.value = size.y * 0.5 / Math.tan((camera.fov * Math.PI) / 360);
  renderer.setAnimationLoop(() => {
    const now = performance.now();
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!manual) animate(dt);
    const t0 = performance.now();
    frame();
    loopMs = loopMs * 0.9 + (performance.now() - t0) * 0.1;
  });

  const view = {
    ready: true,
    read: () => ({ ...craft, time, wall: toWall() }),
    place(x: number, z: number, yaw: number) {
      Object.assign(craft, { x, z, yaw, speed: 0, yawRate: 0 });
      first = true;
    },
    camera(pos: [number, number, number] | null, look?: [number, number, number]) {
      override = pos && look ? { pos: new Vector3(...pos), look: new Vector3(...look) } : null;
    },
    /** Steps the world at a fixed tick with keys held, for capture that does not depend on the machine's pace. */
    advance(seconds: number, held: string[] = []) {
      manual = true;
      keys.clear();
      for (const k of held) keys.add(k);
      const n = Math.max(1, Math.round(seconds * 60));
      for (let i = 0; i < n; i++) animate(seconds / n);
      keys.clear();
    },
    /** GPU time per frame (each frame read back so the GPU must finish it), and one frame's draws and triangles. */
    stats(frames = 30) {
      const gl = renderer.getContext();
      const px = new Uint8Array(4);
      renderer.info.autoReset = false;
      frame();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const t0 = performance.now();
      for (let i = 0; i < frames; i++) {
        frame();
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      }
      const ms = (performance.now() - t0) / frames;
      renderer.info.reset();
      frame();
      const { calls, triangles } = renderer.info.render;
      renderer.info.autoReset = true;
      return { ms, calls, triangles, loopMs, buffer: [size.x, size.y], reversedDepth: renderer.capabilities.reversedDepthBuffer };
    },
  };
  (window as unknown as { __view: typeof view }).__view = view;
}

main().catch((e: unknown) => {
  console.error(e);
});
