import {
  Color,
  DirectionalLight,
  HemisphereLight,
  PMREMGenerator,
  ACESFilmicToneMapping,
  AdditiveBlending,
  BackSide,
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  ClampToEdgeWrapping,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  HalfFloatType,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearMipmapLinearFilter,
  type Material,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Quaternion,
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
import { AIR, bakedMaterial, liveMaterial, NOISE, shared, SUN_COLOR, SUN_DIR } from './materials';
import { type Caster, createWater } from './water';
import { Voyager } from '../../src/voyager/model';
import { pose } from '../../src/voyager/pose';

/** What ring.py writes: the plan's numbers, the module copies and their atlas tiles, marks on the feet. */
interface RingInfo {
  R: number;
  rIn: number;
  half: number;
  cz: number;
  step: number;
  tilt: number;
  grid: number;
  inset: number;
  instances: { i: number; a: number; tile: [number, number] }[];
  foot: { x: number; w: number; d: number; h: number };
  basin: { x: number; y: number };
  /** the cradle's height and width at the sea along |x|, every 10 m */
  cradle: { x: number[]; h: number[]; w: number[] };
  markers: { foot?: number[][]; lamp?: number[][]; ledge?: number[][] };
}

const BASE = `${import.meta.env.BASE_URL}traced/`;
const renderer = new WebGLRenderer({ antialias: false, powerPreference: 'high-performance', reversedDepthBuffer: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = ACESFilmicToneMapping;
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

const rand = (seed: number) => {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
};

/** Clear air, a low hard sun in the south-west, deep slate overhead. */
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
        vec3 zen = vec3(0.02, 0.04, 0.09);
        vec3 hor = mix(vec3(0.30, 0.36, 0.44), vec3(0.55, 0.43, 0.40), 0.35) * 0.62;
        vec3 col = mix(hor, zen, pow(h, 0.45));
        // evening: a broad peach glow along the horizon toward the sun, gold nearer it
        col += vec3(1.0, 0.54, 0.28) * pow(s, 1.8) * 0.55 * exp(-h * 3.5);
        col += vec3(1.0, 0.72, 0.45) * pow(s, 20.0) * 0.45 * exp(-h * 2.0);
        col += vec3(1.0, 0.8, 0.6) * pow(s, 60.0) * 0.6;
        col += uSunColor * smoothstep(0.99990, 0.99996, s) * 40.0;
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
 * Glass of the lens: a blade 28 m deep in a 1.6 m black frame, 31.2 m in all. Through it the far sky stands enlarged: a black disc with a few
 * stars left at its edge. Each blade sits at its own wrong angle, so its strip of the field is shifted and the strips
 * do not join; each throws the low sun its own way. Per instance: (angle, seed, length).
 */
function glassMaterial(cy: number, rIn: number): ShaderMaterial {
  return new ShaderMaterial({
    side: DoubleSide,
    transparent: true,
    depthWrite: true,
    uniforms: { ...shared, uCy: { value: cy }, uRin: { value: rIn } },
    vertexShader: /* glsl */ `
      attribute vec3 aSlat;
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying vec2 vUv;
      varying vec3 vSlat;
      void main() {
        vUv = uv;
        vSlat = aSlat;
        mat4 m = modelMatrix * instanceMatrix;
        vNormal = normalize(mat3(m) * normal);
        vec4 w = m * vec4(position, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uCy;
      uniform float uRin;
      uniform float uExposure;
      uniform vec3 uSunColor;
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying vec2 vUv;
      varying vec3 vSlat;
      ${AIR}
      ${NOISE}
      void main() {
        vec3 v = normalize(vWorld - cameraPosition);
        vec3 n = normalize(vNormal);
        float ang = vSlat.x, seed = vSlat.y, len = vSlat.z;
        vec2 e = vec2(min(vUv.x, 1.0 - vUv.x) * len, min(vUv.y, 1.0 - vUv.y) * 31.2);
        float edge = min(e.x, e.y);
        float frame = 1.0 - smoothstep(1.5, 1.6 + fwidth(edge), edge);
        // the far sky held in the glass, enlarged and seen deep inside it; each blade's wrong angle shifts its strip,
        // nearer layers more than farther ones, so the strips do not quite join and the field has depth
        vec2 sd0 = v.xy / max(abs(v.z), 0.08);
        vec2 jog = vec2((seed - 0.5) * 0.03, ang * 2.6);
        // one river of light across the whole lens: dust and crowded small stars, cut by dark lanes. It lies across
        // the lens itself and slides a little with the view, so every view through the lens holds it
        vec2 lp = vec2(vWorld.x, vWorld.y - uCy) / uRin;
        vec2 sr = lp * 0.55 + sd0 * 0.2 + jog;
        float across = dot(sr, vec2(0.62, 0.78)) - 0.03;
        float alongR = dot(sr, vec2(0.78, -0.62));
        float river = exp(-across * across / 0.007);
        float dust = fbm(sr * 7.0 + 11.0);
        float lanes = smoothstep(0.48, 0.72, fbm(vec2(alongR * 5.0, across * 26.0) + 4.0));
        vec3 field = vec3(0.0015, 0.005, 0.0035);
        field += vec3(0.26, 0.20, 0.12) * river * (0.08 + 2.2 * dust * dust * dust) * (1.0 - 0.9 * lanes);
        for (int i = 0; i < 4; i++) {
          float fi = float(i);
          float sc = 80.0 * pow(2.15, fi);
          vec2 g = (sd0 + jog * (1.0 + 0.35 * (3.0 - fi))) * sc;
          vec2 c = floor(g);
          float dens = (0.018 + 0.30 * river * (1.0 - 0.7 * lanes)) * (i == 0 ? 0.3 : 1.0);
          float star = step(1.0 - dens, hash(c + fi * 17.0)) * pow(hash(c + 7.0 + fi), 3.0);
          vec2 o = vec2(hash(c + 3.1), hash(c + 5.7)) - 0.5;
          float px = max(length(fwidth(g)), 1e-4);
          float rad = max(0.18, px * 0.7);
          star *= smoothstep(rad, 0.0, length(fract(g) - 0.5 - o * 0.6)) * min(1.0, (0.18 * 0.18) / (rad * rad));
          field += mix(vec3(1.0, 0.80, 0.55), vec3(0.8, 0.92, 1.0), hash(c + 9.3) * (1.0 - 0.7 * river)) * star * (i == 0 ? 7.0 : i == 1 ? 3.6 : i == 2 ? 2.0 : 1.2);
        }
        // the sun behind the glass: a deep green, brightest toward the sun, a little more or less per blade
        float c = max(dot(v, uSunDir), 0.0);
        float broad = c * c * c, tight = pow(c, 24.0);
        float pass = (0.7 + 0.6 * seed) * (1.0 - 4.0 * abs(ang));
        vec3 glow = (vec3(0.010, 0.036, 0.022) * (0.1 + 1.3 * broad) + vec3(0.30, 0.50, 0.38) * tight) * pass;
        // a bright thin line where each blade's long side catches the sun; spread over the pixel when it is far,
        // so it dims to a faint grain instead of flickering into bars
        float pw = max(fwidth(e.y), 1e-3);
        float lw = max(0.28, pw);
        float lip = exp(-max(e.y - 1.6, 0.0) / lw) * min(1.0, 0.28 / pw) * (1.0 - frame);
        glow += vec3(0.70, 0.95, 0.78) * lip * 3.0 * pow(c, 8.0) * pass;
        // a blade at a wrong angle throws the sun back as one glint: the sun's own disc, a spot as tall as the blade,
        // hot at its heart and dying away along the blade within a few tens of metres; a long faint tail behind it
        float ca = cos(ang * 9.0), sa = sin(ang * 9.0);
        vec3 s1 = vec3(uSunDir.x, uSunDir.y * ca - uSunDir.z * sa, uSunDir.y * sa + uSunDir.z * ca);
        float cb = cos((seed - 0.5) * 2.2), sb = sin((seed - 0.5) * 2.2);
        vec3 s2 = vec3(s1.x * cb + s1.z * sb, s1.y, -s1.x * sb + s1.z * cb);
        float spec = pow(max(dot(v, s2), 0.0), 220.0);
        float along = abs(vUv.x - (0.12 + 0.76 * fract(seed * 7.13))) * len;
        float across2 = (vUv.y - 0.5) * 31.2;
        float spot = exp(-(along * along) / (60.0 + 240.0 * seed) - across2 * across2 / 90.0);
        float flash = spec * (2.6 * spot + 0.12 * exp(-along / 45.0));
        vec3 col = field + glow + mix(uSunColor, vec3(1.0), 0.45) * flash;
        // the faces give back only a little dark green of the sky: the lens stays the darkest thing against it
        float F = pow(1.0 - abs(dot(n, v)), 5.0) * 0.16 + 0.008 + 0.025 * smoothstep(0.02, 0.075, abs(ang));
        col = mix(col, airColour(reflect(v, n)) * vec3(0.45, 0.62, 0.55), min(F, 1.0));
        col = mix(col, vec3(0.004), frame);
        col *= uExposure;
        col = air(col, vWorld);
        gl_FragColor = vec4(col, mix(0.96, 1.0, frame));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

interface Lens {
  slats: InstancedMesh;
  mullions: InstancedMesh;
  shoes: InstancedMesh;
  count: number;
}

/**
 * The lens: blades 300 x 28 m, one row every 32 m of height, in bays between vertical mullions every 300 m (the
 * central spine 14 wide). The lower east is the wound: east of M+600 and below +700 the blades are gone and M+1200
 * has snapped at +700. Built in the ring's own frame (lens plane z = 0).
 */
/** The cradle's height at |x|, or -Infinity where there is none. */
function cradleAt(info: RingInfo, x: number, key: 'h' | 'w' = 'h'): number {
  const c = info.cradle;
  const ax = Math.abs(x);
  if (ax < c.x[0]! || ax > c.x[c.x.length - 1]!) return -Infinity;
  const i = Math.min(Math.floor((ax - c.x[0]!) / 10), c.x.length - 2);
  const t = (ax - c.x[i]!) / 10;
  return c[key][i]! * (1 - t) + c[key][i + 1]! * t;
}

/** Where the slot opens the glass passes down between the cradle's walls; nearer the middle the solid lip cuts it. */
const SLOT_FROM = 1190;

function lens(info: RingInfo, glass: ShaderMaterial, metal: Material): Lens {
  const r = rand(11);
  const clipR = info.rIn - 3;
  const mullX = [-1200, -900, -600, -300, 0, 300, 600, 900, 1200];
  const halfW = (x: number) => (x === 0 ? 7 : 3);
  const slat: { x: number; y: number; len: number; ang: number; seed: number }[] = [];
  const shoe: [number, number][] = [];
  for (let y = 16; y < info.cz + clipR - 14; y += 32) {
    const w = Math.sqrt(clipR * clipR - (y - info.cz) ** 2);
    const cuts: [number, number][] = [[-w, 0]];
    for (const m of mullX) if (Math.abs(m) < w - 10 && !(m === 1200 && y < 700)) cuts.push([m, halfW(m)]);
    cuts.push([w, 0]);
    for (let k = 0; k + 1 < cuts.length; k++) {
      const a0 = cuts[k]![0] + cuts[k]![1];
      const b0 = cuts[k + 1]![0] - cuts[k + 1]![1];
      // the lowest rows stop where the solid lip of a cradle rises into them
      let xs = 650;
      while (xs < SLOT_FROM && cradleAt(info, xs) < y - 16) xs += 5;
      const pieces: [number, number][] = [];
      let segs: [number, number][] = [[a0, b0]];
      if (xs < SLOT_FROM) {
        for (const [lo, hi] of [[-SLOT_FROM, -xs], [xs, SLOT_FROM]] as [number, number][]) {
          segs = segs.flatMap(([a, b]): [number, number][] => (b <= lo || a >= hi ? [[a, b]] : ([[a, lo], [hi, b]] as [number, number][]).filter(([p, q]) => q > p)));
        }
      }
      pieces.push(...segs);
      for (const [a, b] of pieces) {
        const len = b - a;
        if (len < 30) continue;
        const x = (a + b) / 2;
        if (x > 600 && y < 700) continue; // the wound
        slat.push({ x, y, len, ang: (r() - 0.5) * 0.16, seed: r() });
        shoe.push([a + 2, y], [b - 2, y]);
      }
    }
  }
  const geo = new BoxGeometry(1, 31.2, 0.4);
  const slats = new InstancedMesh(geo, glass, slat.length);
  const attr = new Float32Array(slat.length * 3);
  const m = new Matrix4();
  const q = new Quaternion();
  slat.forEach((s, i) => {
    q.setFromAxisAngle(new Vector3(1, 0, 0), s.ang);
    m.compose(new Vector3(s.x, s.y, 0), q, new Vector3(s.len, 1, 1));
    slats.setMatrixAt(i, m);
    attr.set([s.ang, s.seed, s.len], i * 3);
  });
  slats.geometry.setAttribute('aSlat', new InstancedBufferAttribute(attr, 3));
  slats.frustumCulled = false;
  slats.renderOrder = 5;

  const mull = mullX.map((x) => {
    const h = Math.sqrt(info.rIn * info.rIn - x * x);
    const top = info.cz + h;
    const bottom = x === 1200 ? 700 : Math.max(-60, info.cz - h);
    return { x, w: halfW(x) * 2, d: x === 0 ? 10 : 6, y0: bottom, y1: top };
  });
  const mullions = new InstancedMesh(new BoxGeometry(1, 1, 1), metal, mull.length);
  mull.forEach((u, i) => {
    m.compose(new Vector3(u.x, (u.y0 + u.y1) / 2, 0), new Quaternion(), new Vector3(u.w, u.y1 - u.y0, u.d));
    mullions.setMatrixAt(i, m);
  });
  mullions.frustumCulled = false;

  const shoes = new InstancedMesh(new BoxGeometry(4, 5, 6), metal, shoe.length);
  shoe.forEach(([x, y], i) => {
    m.makeTranslation(x, y, 0);
    shoes.setMatrixAt(i, m);
  });
  shoes.frustumCulled = false;
  return { slats, mullions, shoes, count: slat.length };
}

/**
 * The lamps: round glass 4 m across in a 5.2 m frame, every 14 m along the rim's north face, 10 m in from the outer
 * edge. One for each year that was left. The count began at the west foot and ran over the crown; the last 23, over
 * the east foot, are lit amber. In the ring's own frame.
 */
function lamps(info: RingInfo, metal: Material): { group: Group; lit: number; total: number } {
  const r = info.R - 10;
  const zFace = -info.half;
  const aW = Math.PI - Math.asin((info.foot.h + 2 - info.cz) / r);
  const aE = Math.asin((info.foot.h + 2 - info.cz) / r);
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
          vec3 col = mix(dark, amber, vLit) * uExposure;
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
          vec3 col = vec3(1.0, 0.55, 0.18) * a * 4.0 * uExposure * (0.3 + 0.7 * airPass(vWorld));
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
 * A fallen blade segment, 60 x 31.2 x 0.4, one end snapped off in a jagged line. Its UVs run like a whole blade's, so
 * the glass shader draws the frame on the three whole sides and none on the break.
 */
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
          vec3 col = vec3(1.0, 0.58, 0.24) * a * 2.2 * far * uExposure * airPass(vWorld);
          gl_FragColor = vec4(max(col, 0.0), 1.0);
        }
      `,
    }),
  );
  p.frustumCulled = false;
  p.renderOrder = 30;
  return p;
}

function shardGeometry(): BufferGeometry {
  const L = 60, W = 31.2, t = 0.2;
  const r = rand(23);
  const outline: [number, number][] = [[-L / 2, -W / 2]];
  const jags = 9;
  for (let k = 0; k <= jags; k++) {
    const y = -W / 2 + (W * k) / jags;
    outline.push([L / 2 - 2 - (k % 2 ? 4 + r() * 10 : r() * 4) - (k === 0 || k === jags ? 6 : 0), y]);
  }
  outline.push([-L / 2, W / 2]);
  const pos: number[] = [], nor: number[] = [], uv: number[] = [];
  const put = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => {
    pos.push(x, y, z);
    nor.push(nx, ny, nz);
    uv.push((x + L / 2) / L, (y + W / 2) / W);
  };
  const cx = -L / 4, cy = 0;
  for (const sz of [1, -1]) {
    for (let i = 0; i < outline.length; i++) {
      const [x0, y0] = outline[i]!, [x1, y1] = outline[(i + 1) % outline.length]!;
      const tri: [number, number][] = sz > 0 ? [[cx, cy], [x0, y0], [x1, y1]] : [[cx, cy], [x1, y1], [x0, y0]];
      for (const [x, y] of tri) put(x, y, sz * t, 0, 0, sz);
    }
  }
  for (let i = 0; i < outline.length; i++) {
    const [x0, y0] = outline[i]!, [x1, y1] = outline[(i + 1) % outline.length]!;
    const nx = y0 - y1, ny = x1 - x0, nl = Math.hypot(nx, ny);
    for (const [x, y, z] of [[x0, y0, -t], [x1, y1, -t], [x1, y1, t], [x0, y0, -t], [x1, y1, t], [x0, y0, t]] as [number, number, number][]) put(x, y, z, -nx / nl, -ny / nl, 0);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  return g;
}

/**
 * The Shards: 34 fallen blade segments in the shallows north-east of the basin. Six still stand on edge, leaning;
 * more lean half under the sea; the rest lie just below it with an edge or a corner breaking the surface.
 */
function shards(glass: ShaderMaterial): InstancedMesh {
  const r = rand(5);
  const N = 34;
  const mesh = new InstancedMesh(shardGeometry(), glass, N);
  const attr = new Float32Array(N * 3);
  const m = new Matrix4();
  const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
  for (let i = 0; i < N; i++) {
    const x = 250 + r() * 930;
    const z = -(290 + r() * 350);
    const yaw = r() * Math.PI * 2;
    const kind = i < 6 ? 0 : i < 20 ? 1 : 2;
    const lean = kind === 0 ? 0.12 + r() * 0.25 : kind === 1 ? 0.55 + r() * 0.6 : 1.3 + r() * 0.2;
    const roll = (r() - 0.5) * (kind === 2 ? 0.12 : 0.5);
    const y = kind === 0 ? 15.6 * Math.cos(lean) - 5 - r() * 3 : kind === 1 ? -3 + r() * 6 : -1.2 + r() * 1.0;
    const q = new Quaternion().setFromAxisAngle(Y, yaw).multiply(new Quaternion().setFromAxisAngle(X, lean)).multiply(new Quaternion().setFromAxisAngle(Z, roll));
    m.compose(new Vector3(x, y, z), q, new Vector3(r() < 0.5 ? 1 : -1, 1, 1));
    mesh.setMatrixAt(i, m);
    attr.set([(r() - 0.5) * 0.3, r(), 60], i * 3);
  }
  mesh.geometry.setAttribute('aSlat', new InstancedBufferAttribute(attr, 3));
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return mesh;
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
    concrete: [0.5, 0.48, 0.44],
    stone: [0.46, 0.45, 0.41],
    metal: [0.05, 0.05, 0.055],
    glow: [1.0, 0.62, 0.25],
  };
  const opts = (name: string) => ({
    albedo: ALBEDO[name] ?? [1, 0, 1],
    sheen: name === 'metal' ? 0.25 : 0,
    emissive: name === 'glow' ? 2.2 : 0,
  });

  // The ring rides one parent, tilted 4 degrees back about the axle at sea level, as the whole instrument will move.
  const ring = new Group();
  ring.rotation.x = info.tilt;
  const matrices = info.instances.map((inst) => new Matrix4().makeTranslation(0, info.cz, 0).multiply(new Matrix4().makeRotationZ(inst.a)));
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
  const blackMetal = liveMaterial([0.035, 0.035, 0.04], { sheen: 0.15 });
  const glass = glassMaterial(info.cz, info.rIn);
  const lensParts = lens(info, glass, blackMetal);
  ring.add(lensParts.slats, lensParts.mullions, lensParts.shoes);
  const lampSet = lamps(info, blackMetal);
  ring.add(lampSet.group);
  scene.add(ring);
  feetGltf.scene.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const name = ((o.material as Material).name || '').replace(/\.\d+$/, '');
    o.material = bakedMaterial(lmFeet, opts(name));
  });
  scene.add(feetGltf.scene);
  scene.add(shards(glass));
  const ledgeLamps = smallLamps(info);
  scene.add(ledgeLamps);
  scene.add(sky());

  // what casts on the sea besides the rim and lens: the two feet
  const bands = [650, 850, 1000, 1120, 1240, 1350, 1450, 1540, 1620, 1700, 1760, 1850];
  const casters: Caster[] = [];
  for (const sx of [-1, 1]) {
    for (let k = 0; k + 1 < bands.length; k++) {
      const x0 = bands[k]!, x1 = bands[k + 1]!;
      const h = cradleAt(info, x0 + 0.7 * (x1 - x0));
      const hw = 0.4 * cradleAt(info, (x0 + x1) / 2, 'w');
      casters.push({ min: new Vector3(sx > 0 ? x0 : -x1, -6, -hw), max: new Vector3(sx > 0 ? x1 : -x0, h, hw) });
    }
  }
  const size = new Vector2();
  renderer.getDrawingBufferSize(size);
  const water = createWater(Math.floor(size.x * 0.5), Math.floor(size.y * 0.5), { cy: info.cz, r0: info.rIn, r1: info.R, half: info.half, tilt: info.tilt }, info.basin, casters);
  scene.add(water.mesh);

  // the Voyager, the finished model: lit by a sun and sky of its own (everything else carries its light baked)
  const vy = await Voyager.load();
  vy.detail = 'near';
  vy.apply(pose({ water: 1 }));
  scene.add(vy.object);
  const sunLight = new DirectionalLight(SUN_COLOR.clone(), 1.6);
  sunLight.position.copy(SUN_DIR).multiplyScalar(100);
  scene.add(sunLight, new HemisphereLight(new Color(0.32, 0.38, 0.46), new Color(0.02, 0.03, 0.03), 0.8));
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
  // From 4 km north-north-west, low over the sea, to the Shards, along the basin lip to the east foot's ledge.
  const slow: [number, number][] = [[600, -600], [900, -430], [1200, -340], [1390, -300], [1392, -222]];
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
    plan: { slats: lensParts.count, lamps: lampSet.total, lit: lampSet.lit },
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
