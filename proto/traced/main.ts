import {
  DirectionalLight,
  PMREMGenerator,
  CustomToneMapping,
  AdditiveBlending,
  BackSide,
  BufferGeometry,
  CircleGeometry,
  ClampToEdgeWrapping,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  HalfFloatType,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearFilter,
  LinearMipmapLinearFilter,
  type Material,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Quaternion,
  RepeatWrapping,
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
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { AIR, bakedMaterial, installTone, liveMaterial, shared, SUN_COLOR, SUN_DIR, TONE_EXPOSURE } from './materials';
import { type Caster, createWater } from './water';
import { glassMaterial, gutterLake, lens, shards } from './lens';
import { Voyager } from '../../src/voyager/model';
import { pose } from '../../src/voyager/pose';

/** What ring.py writes: the plan's numbers, the module copies and their atlas tiles, marks on the feet. */
interface RingInfo {
  R: number;
  rIn: number;
  half: number;
  cz: number;
  step: number;
  /** degrees, the crown to the north: as it lies now, and where the restart stands it */
  lean: number;
  leanRestart: number;
  grid: number;
  inset: number;
  instances: { i: number; a: number; tile: [number, number] }[];
  /** the pit the lower ring swings in */
  deep: { x: number; south: number; north: number; saddleX: number; saddleNorth: number };
  /** the lens's rows, and on each where the whole glass ends going east (the tear), or null */
  lens: { row0: number; row: number; snap: number; tear: (number | null)[] };
  /** boxes that stand for the walls in the sea's shadow, Blender axes: x0, y0, z0, x1, y1, z1 */
  casters: number[][];
  markers: { lamp?: number[][] };
}

const BASE = `${import.meta.env.BASE_URL}traced/`;
const renderer = new WebGLRenderer({ antialias: false, powerPreference: 'high-performance', reversedDepthBuffer: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
installTone();
renderer.toneMapping = CustomToneMapping;
renderer.toneMappingExposure = TONE_EXPOSURE;
renderer.outputColorSpace = SRGBColorSpace;
document.body.appendChild(renderer.domElement);

const scene = new Scene();
const camera = new PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.5, 60000);

const loadTex = (name: string): Promise<Texture> =>
  new TextureLoader().loadAsync(BASE + name).then((t) => {
    t.flipY = false;
    t.wrapS = t.wrapT = ClampToEdgeWrapping;
    t.minFilter = LinearMipmapLinearFilter;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  });

/** The photographed dusk the bake was lit by, its sunset turned into the north-west; dark sea below the horizon. */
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
      varying vec3 vDir;
      ${AIR}
      void main() {
        vec3 d = normalize(vDir);
        vec3 col = skyAt(d);
        col = mix(col, vec3(0.012, 0.02, 0.02), smoothstep(0.0, -0.05, d.y));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new Mesh(new SphereGeometry(50000, 48, 24), m);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}

/**
 * The lamps: round glass 4 m across in a 5.2 m frame, every 14 m along the rim's north face, 10 m in from the outer
 * edge. One for each year that was left. The count began at the west foot and ran over the crown; the last 23, over
 * the east foot, are lit amber. In the ring's own frame.
 */
function lamps(info: RingInfo, metal: Material): { group: Group; lit: number; total: number } {
  const r = info.R - 10;
  const zFace = -info.half;
  const FROM = 112; // the band begins where the rim rises clear of the saddles
  const aW = Math.PI - Math.asin((FROM - info.cz) / r);
  const aE = Math.asin((FROM - info.cz) / r);
  const step = 14 / r;
  const at: number[] = [];
  for (let a = aW; a > aE; a -= step) at.push(a);
  const LIT = 23;
  const group = new Group();
  const frameGeo = new CylinderGeometry(2.6, 2.6, 1.4, 24, 1, true);
  frameGeo.rotateX(Math.PI / 2);
  const frames = new InstancedMesh(frameGeo, metal, at.length);
  const glassGeo = new CircleGeometry(2.0, 20);
  glassGeo.rotateY(Math.PI);
  const lit = new Float32Array(at.length);
  const glass = new InstancedMesh(
    glassGeo,
    new ShaderMaterial({
      uniforms: { ...shared },
      vertexShader: /* glsl */ `
        attribute float aLit;
        varying float vLit;
        varying vec3 vWorld;
        varying vec2 vUv;
        void main() {
          vLit = aLit;
          vUv = uv;
          vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vWorld = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uExposure;
        varying float vLit;
        varying vec3 vWorld;
        varying vec2 vUv;
        ${AIR}
        void main() {
          float r = length(vUv - 0.5) * 2.0;
          vec3 dark = vec3(0.02, 0.022, 0.02) + vec3(0.05) * pow(r, 3.0);
          vec3 amber = vec3(1.0, 0.55, 0.18) * (5.0 - 2.5 * r * r);
          vec3 col = mix(dark, amber, vLit) * 3.0 * uExposure;
          col = air(col, vWorld);
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    }),
    at.length,
  );
  const m = new Matrix4();
  const q = new Quaternion();
  const glow: number[] = [];
  at.forEach((a, i) => {
    const x = r * Math.cos(a);
    const y = info.cz + r * Math.sin(a);
    q.setFromAxisAngle(new Vector3(0, 0, 1), a);
    m.compose(new Vector3(x, y, zFace - 0.2), q, new Vector3(1, 1, 1));
    frames.setMatrixAt(i, m);
    m.compose(new Vector3(x, y, zFace - 0.6), q, new Vector3(1, 1, 1));
    glass.setMatrixAt(i, m);
    const on = i >= at.length - LIT ? 1 : 0;
    lit[i] = on;
    if (on) glow.push(x, y, zFace - 1.5);
  });
  glass.geometry.setAttribute('aLit', new InstancedBufferAttribute(lit, 1));
  frames.frustumCulled = glass.frustumCulled = false;
  // the lit ones keep a small glow at any distance, so the short arc reads from kilometres out
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(glow, 3));
  const halo = new Points(
    g,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: { ...shared, uScale: { value: 1 } },
      vertexShader: /* glsl */ `
        uniform float uScale;
        varying vec3 vWorld;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.0);
          vWorld = w.xyz;
          vec4 mv = viewMatrix * w;
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(9.0 * uScale / -mv.z, 4.0, 40.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uExposure;
        varying vec3 vWorld;
        ${AIR}
        void main() {
          float r = length(gl_PointCoord - 0.5) * 2.0;
          float a = exp(-r * r * 6.0);
          vec3 col = vec3(1.0, 0.55, 0.18) * a * 12.0 * uExposure * (0.3 + 0.7 * airPass(vWorld));
          gl_FragColor = vec4(max(col, 0.0), 1.0);
        }
      `,
    }),
  );
  halo.frustumCulled = false;
  halo.renderOrder = 30;
  group.add(frames, glass, halo);
  return { group, lit: LIT, total: at.length };
}

/**
 * The small lamps along the cradle's ledges, by the hundred: each keeps a point of amber at any distance, so the
 * ledges give the size of everything round them.
 */
function smallLamps(info: RingInfo): Points {
  const pts = (info.markers.lamp ?? []).flatMap(([x, y, z]) => [x!, z!, -y!]);
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pts, 3));
  const p = new Points(
    g,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: { ...shared, uScale: { value: 1 } },
      vertexShader: /* glsl */ `
        uniform float uScale;
        varying vec3 vWorld;
        varying float vSize;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.0);
          vWorld = w.xyz;
          vec4 mv = viewMatrix * w;
          gl_Position = projectionMatrix * mv;
          vSize = 2.4 * uScale / -mv.z;
          gl_PointSize = clamp(vSize, 2.0, 18.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uExposure;
        varying vec3 vWorld;
        varying float vSize;
        ${AIR}
        void main() {
          float r = length(gl_PointCoord - 0.5) * 2.0;
          float a = exp(-r * r * 5.0);
          // a far lamp is smaller than a pixel: keep its light, spread over the two pixels it is drawn on
          float far = clamp(vSize / 2.0, 0.25, 1.0);
          vec3 col = vec3(1.0, 0.58, 0.24) * a * 6.6 * far * uExposure * airPass(vWorld);
          gl_FragColor = vec4(max(col, 0.0), 1.0);
        }
      `,
    }),
  );
  p.frustumCulled = false;
  p.renderOrder = 30;
  return p;
}

async function main(): Promise<void> {
  const loader = new GLTFLoader();
  const [moduleGltf, feetGltf, crownGltf, info, lmRing, lmFeet, lmCrown, lmRing10, lmFeet10, skyTex] = await Promise.all([
    loader.loadAsync(BASE + 'module.glb'),
    loader.loadAsync(BASE + 'feet.glb'),
    loader.loadAsync(BASE + 'crown.glb'),
    fetch(BASE + 'ring.json').then((r) => r.json() as Promise<RingInfo>),
    loadTex('lm-ring.webp'),
    loadTex('lm-feet.webp'),
    loadTex('lm-crown.webp'),
    loadTex('lm-ring-10.webp'),
    loadTex('lm-feet-10.webp'),
    // the sky is magnified on screen everywhere, so it needs no mipmaps, and they would draw a seam where u wraps
    new TextureLoader().loadAsync(BASE + 'sky.webp').then((t) => {
      t.flipY = false;
      t.wrapS = RepeatWrapping;
      t.wrapT = ClampToEdgeWrapping;
      t.minFilter = LinearFilter;
      t.generateMipmaps = false;
      return t;
    }),
  ]);
  shared.uSky.value = skyTex;
  // the lean is one number, the plan's; ?tilt=<degrees> overrides it for testing anywhere from the restart to now
  const asked = Number(new URLSearchParams(location.search).get('tilt'));
  const lean = Number.isFinite(asked) && asked > 0 ? asked : info.lean;
  const tilt = -(lean * Math.PI) / 180;
  shared.uRise.value = Math.min(Math.max((info.lean - lean) / (info.lean - info.leanRestart), 0), 1);
  const ALBEDO: Record<string, [number, number, number]> = {
    concrete: [0.47, 0.455, 0.415],
    stone: [0.47, 0.455, 0.415],
    old: [0.19, 0.18, 0.16],
    metal: [0.05, 0.05, 0.055],
    glow: [1.0, 0.62, 0.25],
    hollow: [0.07, 0.07, 0.065],
  };
  const opts = (name: string) => ({
    albedo: ALBEDO[name] ?? [1, 0, 1],
    sheen: name === 'metal' ? 0.25 : 0,
    emissive: name === 'glow' ? 6.6 : 0,
    weathered: name === 'stone' || name === 'concrete' || name === 'old' || name === 'hollow',
  });

  // The ring rides one parent, leaning about the axle at sea level, as the whole instrument will move: the rim, the
  // lens, the lamps and the governor house on the crown.
  const ring = new Group();
  ring.rotation.x = tilt;
  const matrices = info.instances.map((inst) => new Matrix4().makeTranslation(0, info.cz, 0).multiply(new Matrix4().makeRotationZ(inst.a)));
  const tiles = new Float32Array(info.instances.flatMap((inst) => inst.tile));
  moduleGltf.scene.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const name = ((o.material as Material).name || '').replace(/\.\d+$/, '');
    const geo = o.geometry as BufferGeometry;
    geo.setAttribute('aTile', new InstancedBufferAttribute(tiles, 2));
    const mesh = new InstancedMesh(geo, bakedMaterial(lmRing, lmRing10, { ...opts(name), tiled: { grid: info.grid, inset: info.inset, centre: info.cz, step: info.step, lean: info.lean } }), matrices.length);
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.frustumCulled = false;
    ring.add(mesh);
  });
  const blackMetal = liveMaterial([0.035, 0.035, 0.04], { sheen: 0.15 });
  const glass = glassMaterial(info.cz, info.rIn);
  glass.uniforms.uWet!.value = Math.min(Math.max((lean - 18) / 14, 0), 1); // it all runs out as the ring stands
  ring.add(gutterLake(info, liveMaterial([0.44, 0.42, 0.38], { double: true }), tilt));
  const lensParts = lens(info, glass, blackMetal, tilt);
  ring.add(lensParts.slats, lensParts.broken, lensParts.mullions, lensParts.shoes);
  const lampSet = lamps(info, blackMetal);
  ring.add(lampSet.group);
  crownGltf.scene.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const name = ((o.material as Material).name || '').replace(/\.\d+$/, '');
    o.material = bakedMaterial(lmCrown, lmCrown, opts(name));
  });
  ring.add(crownGltf.scene);
  scene.add(ring);
  feetGltf.scene.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const name = ((o.material as Material).name || '').replace(/\.\d+$/, '');
    o.material = bakedMaterial(lmFeet, lmFeet10, { ...opts(name), double: true });
  });
  scene.add(feetGltf.scene);
  scene.add(shards(glass));
  const ledgeLamps = smallLamps(info);
  scene.add(ledgeLamps);
  scene.add(sky());

  // what casts on the sea besides the rim and lens: the walls, as boxes ring.py measured
  const casters: Caster[] = info.casters.map(([x0, y0, z0, x1, y1, z1]) => ({ min: new Vector3(x0, z0, -y1!), max: new Vector3(x1, z1, -y0!) }));
  const size = new Vector2();
  renderer.getDrawingBufferSize(size);
  const water = createWater(Math.floor(size.x * 0.5), Math.floor(size.y * 0.5), { cy: info.cz, r0: info.rIn, r1: info.R, half: info.half, tilt }, info.deep, casters);
  scene.add(water.mesh);

  // the Voyager, the finished model: lit by a sun and sky of its own (everything else carries its light baked)
  const vy = await Voyager.load();
  vy.detail = 'near';
  vy.apply(pose({ water: 1 }));
  scene.add(vy.object);
  const sunLight = new DirectionalLight(SUN_COLOR.clone(), 20);
  sunLight.position.copy(SUN_DIR).multiplyScalar(100);
  scene.add(sunLight);
  {
    const pmrem = new PMREMGenerator(renderer);
    const envScene = new Scene();
    envScene.add(new Mesh(new SphereGeometry(100, 48, 24), (sky().material as ShaderMaterial).clone()));
    scene.environment = pmrem.fromScene(envScene, 0, 0.1, 400).texture;
    pmrem.dispose();
  }
  const v = { group: new Group() };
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
  composer.addPass(new UnrealBloomPass(new Vector2(size.x / 2, size.y / 2), 0.12, 0.2, 8));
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
          c *= 1.0 - dot(q, q) * 0.12;
          float g = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
          c += (g - 0.5) / 255.0;
          gl_FragColor = vec4(c, 1.0);
        }
      `,
    }),
  );

  // ---------------------------------------------------------------- the run
  // From 4 km north-north-west, low over the sea, through the Shards under the tear, to the landing in the bay of ribs.
  const slow: [number, number][] = [[400, -900], [800, -620], [1100, -420], [1270, -300], [1290, -275]];
  const craft = { x: -1500, z: -3700, yaw: 0, speed: 0, yawRate: 0 };
  craft.yaw = Math.atan2(-(slow[0]![0] - craft.x), -(slow[0]![1] - craft.z));
  const keys = new Set<string>();
  addEventListener('keydown', (e) => keys.add(e.code));
  addEventListener('keyup', (e) => keys.delete(e.code));
  let override: { pos: Vector3; look: Vector3 } | null = null;
  const camPos = new Vector3();
  const camLook = new Vector3();
  let time = 0;
  let first = true;
  const toRoute = () => {
    let best = Infinity;
    for (let k = 0; k + 1 < slow.length; k++) {
      const [ax, az] = slow[k]!;
      const [bx, bz] = slow[k + 1]!;
      const dx = bx - ax;
      const dz = bz - az;
      const t = Math.max(0, Math.min(1, ((craft.x - ax) * dx + (craft.z - az) * dz) / (dx * dx + dz * dz)));
      best = Math.min(best, Math.hypot(craft.x - ax - dx * t, craft.z - az - dz * t));
    }
    return best;
  };

  function step(dt: number): void {
    const fwd = keys.has('KeyW') ? 1 : 0;
    const back = keys.has('KeyS') ? 1 : 0;
    const turn = (keys.has('KeyA') ? 1 : 0) - (keys.has('KeyD') ? 1 : 0);
    // distance is a view, never a chore: open water lets the craft run fast, structure slows it
    const near = toRoute();
    const cruise = Math.min(300, Math.max(32, (near - 80) / 3.5));
    const target = fwd ? cruise : back ? -4 : 0;
    craft.speed += (target - craft.speed) * Math.min(1, dt);
    craft.yawRate += (turn * (0.75 - Math.min(craft.speed, 200) / 400) - craft.yawRate) * Math.min(1, dt * 5);
    craft.yaw += craft.yawRate * dt;
    craft.x += -Math.sin(craft.yaw) * craft.speed * dt;
    craft.z += -Math.cos(craft.yaw) * craft.speed * dt;
    v.group.position.set(craft.x, 0.1, craft.z);
    v.group.rotation.set(0, craft.yaw, 0);
    vy.object.position.set(craft.x, 1.45 + Math.sin(time * 1.6) * 0.04, craft.z);
    vy.object.rotation.set(-Math.min(craft.speed, 200) * 0.0004, craft.yaw, craft.yawRate * 0.35, 'YXZ');
    (water.material.uniforms.uCraft!.value as Vector3).set(craft.x, craft.yaw, craft.z);
    const fw = new Vector3(-Math.sin(craft.yaw), 0, -Math.cos(craft.yaw));
    const sp = Math.min(craft.speed, 300) / 300;
    const close = Math.max(0, 1 - near / 900);
    const far = Math.min(1, Math.max(0, (near - 1500) / 2500));
    const wantPos = new Vector3(craft.x, 2.4 + sp * 2 + close * 4, craft.z).addScaledVector(fw, -(7 + sp * 6 + close * 6));
    const wantLook = new Vector3(craft.x, 3.0 + 7 * far + 22 * close, craft.z).addScaledVector(fw, 30 + close * 40);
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
  const pxScale = (size.y * 0.5) / Math.tan((camera.fov * Math.PI) / 360);
  lampSet.group.traverse((o) => {
    if (o instanceof Points) (o.material as ShaderMaterial).uniforms.uScale!.value = pxScale;
  });
  (ledgeLamps.material as ShaderMaterial).uniforms.uScale!.value = pxScale;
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
    plan: { lean, slats: lensParts.count, lamps: lampSet.total, lit: lampSet.lit },
    read: () => ({ ...craft, time, route: toRoute() }),
    place(x: number, z: number, yaw: number) {
      Object.assign(craft, { x, z, yaw, speed: 0, yawRate: 0 });
      first = true;
    },
    camera(pos: [number, number, number] | null, look?: [number, number, number], fov = 52) {
      override = pos && look ? { pos: new Vector3(...pos), look: new Vector3(...look) } : null;
      camera.fov = fov;
      camera.updateProjectionMatrix();
      if (override) {
        camera.position.copy(override.pos);
        camera.lookAt(override.look);
      }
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
