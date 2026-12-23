import {
  Color,
  type Group,
  IcosahedronGeometry,
  type IUniform,
  InstancedMesh,
  LinearMipmapLinearFilter,
  type Material,
  Matrix4,
  type Mesh,
  ShaderMaterial,
  type Texture,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
} from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * World I's harbour: the bay of ribs under the leaning ring, x 440 to 1,390 along the north shore of the basin.
 * Engine axes: x east, y up, z south; sea level 0. Its light is traced offline (assets/blender/harbour/bake.py) in
 * two parts, the sun alone and the sky with the lamps, for the ring at its first lean (50 degrees) and risen to 10,
 * so that the open light flooding in as the ring rises is a blend of two traced states.
 */

/** Towards the sun: north-west, 46 degrees north of west, 7 up. Blender's (-0.69, 0.71, 0.12) as (x, z, -y). */
export const SUN_DIR = new Vector3(-Math.cos((46 * Math.PI) / 180), Math.tan((7 * Math.PI) / 180), -Math.sin((46 * Math.PI) / 180)).normalize();
export const SUN_COLOR = new Color(1.0, 0.72, 0.47);

/** Light shared by everything in the bay's air; a host can hand the same objects to its own materials. */
export const light = {
  uSunDir: { value: SUN_DIR } as IUniform<Vector3>,
  uSunColor: { value: SUN_COLOR } as IUniform<Color>,
  uExposure: { value: 1.0 } as IUniform<number>,
  /** How far the ring has risen: 0 at its first lean, 1 at 10 degrees. */
  uRisen: { value: 0 } as IUniform<number>,
};

/**
 * The air over the sea, as in the stills: thin haze, densest at the water and thinning with height (160 m), lit
 * by the sky all round and by the sun scattered forward. Applied to whatever is seen through it.
 */
export const HAZE = /* glsl */ `
uniform vec3 uSunDir;
uniform vec3 uSunColor;
float hazeDepth(vec3 a, vec3 b) {
  float h0 = clamp(a.y, 0.0, 420.0), h1 = clamp(b.y, 0.0, 420.0), dh = h1 - h0;
  float e0 = exp(-h0 / 160.0), e1 = exp(-h1 / 160.0);
  float mean = abs(dh) < 0.5 ? e0 : (e0 - e1) * 160.0 / dh;
  return 0.00004 * length(b - a) * mean;
}
vec3 hazeLight(vec3 dir) {
  float c = dot(dir, uSunDir);
  float hg = 0.0509 / pow(1.36 - 1.2 * c, 1.5);
  return vec3(0.85, 0.8, 0.76) * (vec3(0.16, 0.15, 0.16) + uSunColor * 6.0 * hg * 0.55);
}
vec3 haze(vec3 col, vec3 world) {
  float t = exp(-hazeDepth(cameraPosition, world));
  return col * t + hazeLight(normalize(world - cameraPosition)) * (1.0 - t);
}
`;

/**
 * The photographed sky, stored as cbrt(L / 6) in an equirectangular map: u runs with the bearing from east
 * towards north, v with height. `airEnd` is where a sight line leaves the slab of haze over the sea.
 */
export const SKY = /* glsl */ `
uniform sampler2D uSky;
vec2 skyUv(vec3 d) { return vec2(0.5 + atan(-d.z, d.x) / 6.2831853, 0.5 + asin(clamp(d.y, -1.0, 1.0)) / 3.1415927); }
vec3 skyAt(vec3 d) { vec3 t = texture2D(uSky, skyUv(d)).rgb; return t * t * t * 6.0; }
vec3 skyBlur(vec3 d, float lod) { vec3 t = textureLod(uSky, skyUv(d), lod).rgb; return t * t * t * 6.0; }
vec3 airEnd(vec3 o, vec3 d) {
  vec3 lo = vec3(-7500.0, -2.0, -9000.0), hi = vec3(10500.0, 420.0, 9000.0);
  vec3 t1 = max((lo - o) / d, (hi - o) / d);
  return o + d * max(min(min(t1.x, t1.y), t1.z), 0.0);
}
`;

/** What glows, by the material it had in the bake: the lit slits in the doors. */
const GLOW: Record<string, [number, number, number]> = { slit: [60, 30, 10.8] };

interface Meta {
  range: number;
  sunTint: Record<string, [number, number, number]>;
  /** x, y, z (engine), radius, lit */
  lamps: number[][];
}

/**
 * Stone, iron and the rest, all one shader: its own colour and roughness from the bake (the masses of stain, tide,
 * salt and green), lit by the traced sky, lamps and sun, with the sky's sheen at a slant where the sky is open.
 */
function bayMaterial(glow: [number, number, number], maps: { lm: [Texture, Texture]; albedo: Texture; sky: Texture }, meta: Meta): ShaderMaterial {
  const t0 = meta.sunTint['50'] ?? [1, 1, 1];
  const t1 = meta.sunTint['10'] ?? t0;
  return new ShaderMaterial({
    uniforms: {
      ...light,
      uLm0: { value: maps.lm[0] },
      uLm1: { value: maps.lm[1] },
      uAlbedo: { value: maps.albedo },
      uSky: { value: maps.sky },
      uTint0: { value: new Color(...t0) },
      uTint1: { value: new Color(...t1) },
      uEmit: { value: new Color(...glow) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vLm;
      varying vec3 vWorld;
      varying vec3 vNormal;
      void main() {
        vLm = uv;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uLm0, uLm1, uAlbedo;
      uniform float uRisen;
      uniform float uExposure;
      uniform vec3 uTint0, uTint1;
      uniform vec3 uEmit;
      varying vec2 vLm;
      varying vec3 vWorld;
      varying vec3 vNormal;
      ${HAZE}
      ${SKY}
      void main() {
        vec4 l0 = texture2D(uLm0, vLm), l1 = texture2D(uLm1, vLm);
        l0 *= l0;
        l1 *= l1;
        vec3 sky = mix(l0.rgb, l1.rgb, uRisen) * ${meta.range.toFixed(1)};
        vec3 sun = mix(l0.a * uTint0, l1.a * uTint1, uRisen) * ${meta.range.toFixed(1)};
        vec4 a = texture2D(uAlbedo, vLm);
        vec3 n = normalize(vNormal);
        vec3 v = normalize(cameraPosition - vWorld);
        float rough = a.a;
        float F = 0.026 + 0.974 * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0);
        float open = clamp(dot(sky, vec3(0.333)) / 0.35, 0.0, 1.0);
        vec3 sheen = skyBlur(reflect(-v, n), 2.0 + rough * 7.0) * F * open * (1.0 - 0.6 * rough);
        vec3 col = (a.rgb * (sky + sun) + sheen + uEmit) * uExposure;
        gl_FragColor = vec4(haze(col, vWorld), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/** The lamps' glowing balls, one instanced draw. Every ball glows; only the lit ones throw light (baked). */
function lampBalls(lamps: number[][]): InstancedMesh {
  const material = new ShaderMaterial({
    uniforms: { ...light },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uExposure;
      varying vec3 vWorld;
      ${HAZE}
      void main() {
        vec3 col = vec3(90.0, 49.5, 18.0) * uExposure;
        gl_FragColor = vec4(col * exp(-hazeDepth(cameraPosition, vWorld)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new InstancedMesh(new IcosahedronGeometry(1, 2), material, lamps.length);
  const m = new Matrix4();
  lamps.forEach(([x, y, z, r], i) => mesh.setMatrixAt(i, m.makeScale(r!, r!, r!).setPosition(x!, y!, z!)));
  mesh.computeBoundingSphere();
  return mesh;
}

export interface Harbour {
  group: Group;
  /** How far the ring has risen, 0 at its first lean of 50 degrees, 1 at 10. */
  setRisen(r: number): void;
  lamps: number;
}

/**
 * Loads the bay from `base` (public/harbour/) and builds it with its materials. `sky` is the photographed sky
 * (sky.webp there), which the host draws too; the bay takes its sheen from it.
 */
export async function loadHarbour(base: string, sky: Texture): Promise<Harbour> {
  const tex = (name: string, srgb = false) =>
    new TextureLoader().loadAsync(base + name).then((t) => {
      t.flipY = false;
      t.minFilter = LinearMipmapLinearFilter;
      t.anisotropy = 8;
      if (srgb) t.colorSpace = SRGBColorSpace;
      return t;
    });
  const [gltf, meta, lm0, lm1, albedo] = await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(base + 'bay.glb'),
    fetch(base + 'harbour.json').then((r) => r.json() as Promise<Meta>),
    tex('lm-50.webp'),
    tex('lm-10.webp'),
    tex('albedo.webp', true),
  ]);
  const maps = { lm: [lm0, lm1] as [Texture, Texture], albedo, sky };
  const group = gltf.scene;
  const made = new Map<string, ShaderMaterial>();
  group.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    const name = (mesh.material as Material).name;
    if (!made.has(name)) made.set(name, bayMaterial(GLOW[name] ?? [0, 0, 0], maps, meta));
    mesh.material = made.get(name)!;
  });
  group.add(lampBalls(meta.lamps));
  return {
    group,
    setRisen: (r) => (light.uRisen.value = Math.min(Math.max(r, 0), 1)),
    lamps: meta.lamps.length,
  };
}
