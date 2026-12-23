/**
 * The Voyager as one drawable thing: the five parts merged into one mesh (one draw call) and again into a far mesh for
 * small sizes and reflections. `applyShell` (the movement's pose) and `apply` (the full pose) are the only ways in. It maps numbers to morph weights and uniforms and
 * decides nothing itself.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Euler,
  Float32BufferAttribute,
  Group,
  LinearFilter,
  Matrix3,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  NoColorSpace,
  PointLight,
  Quaternion,
  type Texture,
  TextureLoader,
  Vector3,
} from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  blendPoint,
  fromShell,
  morphWeights,
  PARTS,
  type Part,
  type ShellPose,
  slitAxis,
  slitDirection,
  TARGETS,
  type Vec3,
  type VoyagerPose,
} from './pose';
import * as glsl from './shader';

type PivotTable = Record<string, Record<string, Vec3>>;

interface Extras {
  targets: string[];
  pivots: PivotTable;
  coreRadius: number;
}

const WARM = new Color(1.0, 0.9, 0.76);
const EMBER = new Color(1.0, 0.42, 0.16);

export class Voyager {
  /** Holds both meshes and the slit's lamp. Move and turn this; the parts move within it. */
  readonly object = new Group();
  readonly near: Mesh;
  readonly far: Mesh;
  /** A small warm light at the slit, so the slit lights the inside of the petals. Remove it if the scene cannot afford it. */
  readonly lamp = new PointLight(WARM, 0, 3.5, 2);

  private readonly uniforms;
  private readonly pivots: PivotTable;
  private readonly weights = [0, 0, 0, 0, 0];
  private readonly coreMatrix = new Matrix4();

  private constructor(near: BufferGeometry, far: BufferGeometry, marks: Texture, extras: Extras) {
    this.pivots = extras.pivots;
    this.uniforms = {
      uPart: { value: PARTS.map(() => new Matrix4()) },
      uMarks: { value: marks },
      uHistory: { value: 0 },
      uSlitDir: { value: new Vector3(0, 0, 1) },
      uSlitAxis: { value: new Vector3(0, 1, 0) },
      uSlitSize: { value: new Vector3(0.036, 0.116) },
      uSlitLight: { value: 1 },
      uSlitColor: { value: WARM.clone() },
      uCamCore: { value: new Vector3() },
    };
    this.near = new Mesh(near, this.material(false));
    this.far = new Mesh(far, this.material(true));
    for (const mesh of [this.near, this.far]) {
      mesh.name = mesh === this.near ? 'voyager-near' : 'voyager-far';
      mesh.morphTargetInfluences = [0, 0, 0, 0, 0];
      mesh.frustumCulled = false;
      // the slit's recess is seen from wherever the camera is, in the core's own space
      mesh.onBeforeRender = (_r, _s, camera) => {
        const toCore = new Matrix4().multiplyMatrices(mesh.matrixWorld, this.coreMatrix).invert();
        this.uniforms.uCamCore.value.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(toCore);
      };
      this.object.add(mesh);
    }
    this.far.visible = false;
    this.object.add(this.lamp);
  }

  static async load(
    url = `${import.meta.env.BASE_URL}models/voyager.glb`,
    marksUrl = `${import.meta.env.BASE_URL}models/voyager-marks.png`,
  ): Promise<Voyager> {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const [gltf, marks] = await Promise.all([loader.loadAsync(url), new TextureLoader().loadAsync(marksUrl)]);
    marks.colorSpace = NoColorSpace;
    marks.minFilter = LinearFilter;
    marks.generateMipmaps = false;
    const root = gltf.scene.getObjectByName('voyager');
    if (!root) throw new Error('The Voyager model has no root named "voyager".');
    const extras = JSON.parse(String(root.userData.voyager)) as Extras;
    gltf.scene.updateMatrixWorld(true);
    const find = (name: string): Mesh => {
      const found = gltf.scene.getObjectByName(name);
      const mesh = found instanceof Mesh ? found : found?.children.find((c): c is Mesh => c instanceof Mesh);
      if (!mesh) throw new Error(`The Voyager model has no mesh named "${name}".`);
      return mesh;
    };
    const near = merge(PARTS.map((p) => find(p)));
    const far = merge(PARTS.map((p) => find(`far_${p}`)));
    return new Voyager(near, far, marks, extras);
  }

  /** Near or far mesh. The far one is about a tenth of the triangles; use it below ~60 px tall and in reflections. */
  set detail(which: 'near' | 'far') {
    this.near.visible = which === 'near';
    this.far.visible = which === 'far';
  }

  get detail(): 'near' | 'far' {
    return this.near.visible ? 'near' : 'far';
  }

  apply(pose: VoyagerPose): void {
    morphWeights(pose.form, this.weights);
    for (const mesh of [this.near, this.far]) {
      const influences = mesh.morphTargetInfluences!;
      for (let i = 0; i < 5; i++) influences[i] = this.weights[i]!;
    }
    const matrices = this.uniforms.uPart.value;
    PARTS.forEach((part, i) => partMatrix(matrices[i]!, part === 'core' ? [0, 0, 0] : this.pivot(part, pose), pose.offsets[part]));
    this.coreMatrix.copy(matrices[0]!);

    const h = Math.min(1, Math.max(0, pose.history));
    const { slit } = pose;
    const dir = slitDirection(slit);
    this.uniforms.uSlitDir.value.set(...dir);
    this.uniforms.uSlitAxis.value.set(...slitAxis(slit));
    this.uniforms.uSlitSize.value.set(Math.max(slit.width, 0.002) / 2, Math.max(slit.length, slit.width) / 2, 0);
    const glow = Math.max(0, slit.light) * (1 - 0.65 * h);
    this.uniforms.uSlitLight.value = glow;
    this.uniforms.uSlitColor.value.copy(WARM).lerp(EMBER, h);
    this.uniforms.uHistory.value = h;

    const r = 0.6 + 0.06;
    this.lamp.position.set(dir[0] * r, dir[1] * r, dir[2] * r).applyMatrix4(this.coreMatrix);
    this.lamp.color.copy(this.uniforms.uSlitColor.value);
    this.lamp.intensity = 0.35 * glow * (slit.width / 0.072);
  }

  /** Takes the movement's pose as it comes; `history` is the marks of the worlds so far, 0..1. */
  applyShell(shell: ShellPose, history = 0): void {
    this.apply(fromShell(shell, history));
  }

  private pivot(part: Exclude<Part, 'core'>, pose: VoyagerPose): Vec3 {
    const t = this.pivots[part]!;
    return blendPoint(pose.form, {
      water: t.water!,
      flight: t.flight!,
      rest: t.rest!,
      water_flight: t.water_flight!,
      flight_rest: t.flight_rest!,
      rest_water: t.rest_water!,
    });
  }

  private material(far: boolean): MeshPhysicalMaterial {
    const m = new MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.36,
      metalness: 0,
      clearcoat: 0.32,
      clearcoatRoughness: 0.16,
      sheen: 0.35,
      sheenRoughness: 0.55,
      sheenColor: new Color(0.95, 0.92, 0.86),
      iridescence: 0.12,
      iridescenceIOR: 1.35,
      envMapIntensity: 1.5,
    });
    if (far) m.defines = { VOYAGER_FAR: '' };
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${glsl.VERTEX_PARS}`)
        .replace('#include <morphnormal_vertex>', `#include <morphnormal_vertex>\n${glsl.VERTEX_NORMAL}`)
        .replace('#include <morphtarget_vertex>', `#include <morphtarget_vertex>\n${glsl.VERTEX_POSITION}`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${glsl.FRAGMENT_PARS}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\n${glsl.FRAGMENT_SURFACE}`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${glsl.FRAGMENT_ROUGHNESS}`)
        .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${glsl.FRAGMENT_METALNESS}`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${glsl.FRAGMENT_NORMAL}`)
        .replace('#include <clearcoat_normal_fragment_maps>', `#include <clearcoat_normal_fragment_maps>\n#ifdef USE_CLEARCOAT\n${glsl.FRAGMENT_CLEARCOAT_NORMAL}\n#endif`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${glsl.FRAGMENT_EMISSIVE}`)
        .replace('#include <opaque_fragment>', `${glsl.FRAGMENT_TRANSLUCENCY}\n#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => (far ? 'voyager-far' : 'voyager-near');
    return m;
  }
}

const euler = new Euler(0, 0, 0, 'YXZ');
const quat = new Quaternion();
const shift = new Matrix4();

function partMatrix(out: Matrix4, pivot: Vec3, off: Partial<VoyagerPose['offsets'][Part]> | undefined): void {
  if (!off) {
    out.identity();
    return;
  }
  euler.set(off.pitch ?? 0, off.yaw ?? 0, off.roll ?? 0);
  quat.setFromEuler(euler);
  out.makeRotationFromQuaternion(quat);
  out.setPosition(pivot[0] + (off.x ?? 0), pivot[1] + (off.y ?? 0), pivot[2] + (off.z ?? 0));
  out.multiply(shift.makeTranslation(-pivot[0], -pivot[1], -pivot[2]));
}

/** One geometry from the five parts, each vertex tagged with its part, every morph target carried along. */
function merge(meshes: Mesh[]): BufferGeometry {
  const total = meshes.reduce((n, m) => n + m.geometry.attributes.position!.count, 0);
  const position = new Float32Array(total * 3);
  const normal = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2);
  const shell = new Float32Array(total * 2);
  const part = new Float32Array(total);
  const morphPos = TARGETS.map(() => new Float32Array(total * 3));
  const morphNor = TARGETS.map(() => new Float32Array(total * 3));
  const index: number[] = [];
  const v = new Vector3();
  let base = 0;
  meshes.forEach((mesh, partIndex) => {
    const g = mesh.geometry;
    const m = mesh.matrixWorld;
    const linear = new Matrix3().setFromMatrix4(m);
    const normalM = new Matrix3().getNormalMatrix(m);
    const pos = g.attributes.position as BufferAttribute;
    const nor = g.attributes.normal as BufferAttribute;
    const tex = g.attributes.uv as BufferAttribute | undefined;
    const col = g.attributes.color as BufferAttribute | undefined;
    const n = pos.count;
    for (let i = 0; i < n; i++) {
      const o = base + i;
      v.fromBufferAttribute(pos, i).applyMatrix4(m).toArray(position, o * 3);
      v.fromBufferAttribute(nor, i).applyMatrix3(normalM).normalize().toArray(normal, o * 3);
      uv[o * 2] = tex ? tex.getX(i) : 0;
      uv[o * 2 + 1] = tex ? tex.getY(i) : 0;
      shell[o * 2] = col ? col.getX(i) : 0;
      shell[o * 2 + 1] = col ? col.getY(i) : 1;
      part[o] = partIndex;
    }
    const dict = mesh.morphTargetDictionary;
    if (dict) {
      TARGETS.forEach((name, t) => {
        const k = dict[name];
        if (k === undefined) throw new Error(`The Voyager part "${mesh.name}" has no morph target "${name}".`);
        const dp = g.morphAttributes.position![k] as BufferAttribute;
        const dn = g.morphAttributes.normal?.[k] as BufferAttribute | undefined;
        for (let i = 0; i < n; i++) {
          v.fromBufferAttribute(dp, i).applyMatrix3(linear).toArray(morphPos[t]!, (base + i) * 3);
          if (dn) v.fromBufferAttribute(dn, i).applyMatrix3(normalM).toArray(morphNor[t]!, (base + i) * 3);
        }
      });
    }
    const idx = g.index!;
    for (let i = 0; i < idx.count; i++) index.push(base + idx.getX(i));
    base += n;
  });
  const out = new BufferGeometry();
  out.setAttribute('position', new Float32BufferAttribute(position, 3));
  out.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  out.setAttribute('aUv', new Float32BufferAttribute(uv, 2));
  out.setAttribute('aShell', new Float32BufferAttribute(shell, 2));
  out.setAttribute('aPart', new Float32BufferAttribute(part, 1));
  out.setIndex(index);
  out.morphAttributes.position = morphPos.map((a) => new Float32BufferAttribute(a, 3));
  out.morphAttributes.normal = morphNor.map((a) => new Float32BufferAttribute(a, 3));
  out.morphTargetsRelative = true;
  return out;
}
