/**
 * The Voyager as one drawable thing: the five parts merged into one mesh (one draw call) and again into a far mesh for
 * small sizes. `applyShell` (the movement's pose) and `apply` (the full pose) say how it holds itself; `light` lets it
 * see the world it stands in. It maps numbers to morph weights and uniforms and decides nothing itself.
 */
import {
  type BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Euler,
  Float32BufferAttribute,
  Group,
  Matrix3,
  Matrix4,
  Mesh,
  Quaternion,
  type Scene,
  ShaderMaterial,
  Vector3,
  type Vector4,
  type WebGLRenderer,
} from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { plainFirst } from '../render/arrivals';
import type { Shared } from '../render/matter';
import { ShellLight } from './light';
import {
  blendPoint,
  fromShell,
  morphWeights,
  normalise,
  PARTS,
  type Part,
  type ShellPose,
  slitAxis,
  slitDirection,
  TARGETS,
  type Vec3,
  type VoyagerPose,
} from './pose';
import { surfaceTangents } from './tangents';
import { FRAGMENT, SHADE_FRAGMENT, SHADE_VERTEX, VERTEX } from './shader';

type PivotTable = Record<string, Record<string, Vec3>>;

interface Extras {
  targets: string[];
  pivots: PivotTable;
  coreRadius: number;
}

const WARM = new Color(1.0, 0.80, 0.56);
const EMBER = new Color(1.0, 0.42, 0.16);
/** Strength of the slit's lamp at full light: what it brings to a face a metre off is about a dusk sky's. */
const LAMP = 1.5;
/** The world is dark stone where the shell is pale: it gets the same lamp, this much stronger. */
const SPILL = 24;
/** Radius of the ball that stands for its bulk when it hides the sky from the ground, metres. */
const BULK = 0.95;
/** Just outside the core, where the slit's light starts. */
const SLIT_AT = 0.62;

export class Voyager {
  /** Holds both meshes. Move and turn this; the parts move within it. */
  readonly object = new Group();
  readonly near: Mesh;
  readonly far: Mesh;
  /** The slit as a lamp for the world to be lit by: where it is, the way it faces, and its colour times its strength. */
  readonly lamp = { at: new Vector3(), way: new Vector3(0, 0, 1), light: new Color() };

  private readonly uniforms;
  private readonly weights = [0, 0, 0, 0, 0];
  private readonly coreMatrix = new Matrix4();
  private readonly toCore = new Matrix4();
  private readonly sees: ShellLight;
  private readonly shade: Mesh;
  private savedDetail: 'near' | 'far' | null = null;

  private constructor(near: BufferGeometry, far: BufferGeometry, private readonly pivots: PivotTable, private readonly shared: Shared | null) {
    const part = { value: PARTS.map(() => new Matrix4()) };
    this.shade = new Mesh(near, new ShaderMaterial({ uniforms: { uPart: part }, vertexShader: SHADE_VERTEX, fragmentShader: SHADE_FRAGMENT }));
    this.sees = new ShellLight(this.shade);
    this.uniforms = {
      uPart: part,
      uForm: { value: new Vector3(1, 0, 0) },
      uWorld: { value: this.sees.picture },
      uShade: { value: this.sees.shadow },
      uShadeMatrix: { value: this.sees.shadeMatrix },
      uShadeAt: { value: new Vector3() },
      uHistory: { value: 0 },
      uSlitDir: { value: new Vector3(0, 0, 1) },
      uSlitAxis: { value: new Vector3(0, 1, 0) },
      uSlitSize: { value: new Vector3(0.036, 0.116) },
      uSlitLight: { value: 1 },
      uSlitColor: { value: WARM.clone() },
      uSlitFrom: { value: new Vector3() },
      uSlitWay: { value: new Vector3() },
      uSlitLamp: { value: 0 },
      uCamCore: { value: new Vector3() },
      uSunDir: (shared?.uSunDir ?? { value: new Vector3(0, 1, 0) }) as { value: Vector3 },
      uSunCol: (shared?.uSunCol ?? { value: new Color(0, 0, 0) }) as { value: Color },
    };
    const material = (small: boolean) =>
      new ShaderMaterial({
        defines: { ...(small && { VOYAGER_FAR: 1 }), ...(shared && { VOYAGER_AIR: 1 }) },
        uniforms: { ...shared, ...this.uniforms },
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        side: DoubleSide,
      });
    this.near = new Mesh(near, material(false));
    this.far = new Mesh(far, material(true));
    plainFirst(this.near, this.far.material as ShaderMaterial);
    for (const mesh of [this.near, this.far, this.shade]) {
      mesh.morphTargetInfluences = this.weights;
      mesh.frustumCulled = false;
    }
    for (const mesh of [this.near, this.far]) {
      // the slit's recess is seen from wherever the camera is, in the core's own space
      mesh.onBeforeRender = (_r, _s, camera) => {
        this.toCore.multiplyMatrices(mesh.matrixWorld, this.coreMatrix).invert();
        this.uniforms.uCamCore.value.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(this.toCore);
      };
      this.object.add(mesh);
    }
    this.far.visible = false;
  }

  /** `shared` is the world's air (Pipeline.shared). Without it the Voyager has no haze and `setSun` gives it its sun. */
  static async load(shared: Shared | null = null, url = `${import.meta.env.BASE_URL}models/voyager.glb`): Promise<Voyager> {
    const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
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
    return new Voyager(near, far, extras.pivots, shared);
  }

  /** Near or far mesh. The far one is about a tenth of the triangles; use it below ~60 px tall. */
  set detail(which: 'near' | 'far') {
    this.near.visible = which === 'near';
    this.far.visible = which === 'far';
  }

  get detail(): 'near' | 'far' {
    return this.near.visible ? 'near' : 'far';
  }

  /** In a blurred water or floor mirror the far mesh carries the full silhouette at a tenth of the triangles. */
  mirrored(on: boolean): void {
    if (on) {
      if (this.savedDetail === null) this.savedDetail = this.detail;
      this.detail = 'far';
    } else if (this.savedDetail !== null) {
      this.detail = this.savedDetail;
      this.savedDetail = null;
    }
  }

  /** The sun of a world that has no shared air: the way to it, and the light it brings. */
  setSun(way: Vector3, light: Color): void {
    this.uniforms.uSunDir.value.copy(way).normalize();
    this.uniforms.uSunCol.value.copy(light);
  }

  /**
   * Looks at the world from where it stands now: call once a frame, after placing and posing it and before drawing
   * `scene`. Each call renews `sides` of the six sides of what it sees.
   */
  light(renderer: WebGLRenderer, scene: Scene, sides = 1): void {
    const { object, shade, uniforms, lamp } = this;
    object.updateWorldMatrix(true, true);
    shade.matrixWorld.copy(object.matrixWorld);
    uniforms.uShadeAt.value.setFromMatrixPosition(object.matrixWorld);
    lamp.at.copy(uniforms.uSlitFrom.value).applyMatrix4(object.matrixWorld);
    lamp.way.copy(uniforms.uSlitWay.value).transformDirection(object.matrixWorld);
    lamp.light.copy(uniforms.uSlitColor.value).multiplyScalar(uniforms.uSlitLamp.value);
    if (this.shared) {
      const { uLampAt, uLampWay, uLampCol, uBody } = this.shared as Record<string, { value: { copy(v: unknown): { multiplyScalar(k: number): void } } & Vector4 }>;
      uLampAt!.value.copy(lamp.at);
      uLampWay!.value.copy(lamp.way);
      uLampCol!.value.copy(lamp.light).multiplyScalar(SPILL);
      uBody!.value.set(uniforms.uShadeAt.value.x, uniforms.uShadeAt.value.y - 0.5, uniforms.uShadeAt.value.z, BULK);
    }
    object.visible = false;
    this.sees.draw(renderer, scene, uniforms.uShadeAt.value, uniforms.uSunDir.value, sides, this.shared);
    object.visible = true;
  }

  apply(pose: VoyagerPose): void {
    const u = this.uniforms;
    morphWeights(pose.form, this.weights);
    u.uForm.value.set(...normalise(pose.form));
    partMatrix(lean, [0, 0, 0], pose.lean);
    PARTS.forEach((part, i) => partMatrix(u.uPart.value[i]!, part === 'core' ? [0, 0, 0] : this.pivot(part, pose), pose.offsets[part]).premultiply(lean));
    this.coreMatrix.copy(u.uPart.value[0]!);

    const h = Math.min(1, Math.max(0, pose.history));
    const { slit } = pose;
    const dir = slitDirection(slit);
    u.uSlitDir.value.set(...dir);
    u.uSlitAxis.value.set(...slitAxis(slit));
    u.uSlitSize.value.set(Math.max(slit.width, 0.002) / 2, Math.max(slit.length, slit.width) / 2, 0);
    u.uSlitLight.value = Math.max(0, slit.light) * (1 - 0.65 * h);
    u.uSlitColor.value.copy(WARM).lerp(EMBER, h);
    u.uHistory.value = h;
    u.uSlitWay.value.set(...dir).transformDirection(this.coreMatrix);
    u.uSlitFrom.value.set(...dir).multiplyScalar(SLIT_AT).applyMatrix4(this.coreMatrix);
    u.uSlitLamp.value = LAMP * u.uSlitLight.value * Math.min((slit.width * slit.length) / (0.072 * 0.232), 2);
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
}

const euler = new Euler(0, 0, 0, 'YXZ');
const quat = new Quaternion();
const shift = new Matrix4();
const lean = new Matrix4();

function partMatrix(out: Matrix4, pivot: Vec3, off: Partial<VoyagerPose['offsets'][Part]> | undefined): Matrix4 {
  if (!off) return out.identity();
  euler.set(off.pitch ?? 0, off.yaw ?? 0, off.roll ?? 0);
  quat.setFromEuler(euler);
  out.makeRotationFromQuaternion(quat);
  out.setPosition(pivot[0] + (off.x ?? 0), pivot[1] + (off.y ?? 0), pivot[2] + (off.z ?? 0));
  return out.multiply(shift.makeTranslation(-pivot[0], -pivot[1], -pivot[2]));
}

/** One geometry from the five parts, each vertex tagged with its part, every morph target carried along. */
function merge(meshes: Mesh[]): BufferGeometry {
  const total = meshes.reduce((n, m) => n + m.geometry.attributes.position!.count, 0);
  const position = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2);
  const shell = new Float32Array(total * 4);
  const part = new Float32Array(total);
  const deltas = TARGETS.map(() => new Float32Array(total * 3));
  const across = [position, ...deltas].map(() => new Float32Array(total * 3));
  const along = across.map(() => new Float32Array(total * 3));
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
    const normal = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const o = base + i;
      v.fromBufferAttribute(pos, i).applyMatrix4(m).toArray(position, o * 3);
      v.fromBufferAttribute(nor, i).applyMatrix3(normalM).normalize().toArray(normal, i * 3);
      uv[o * 2] = tex ? tex.getX(i) : 0;
      uv[o * 2 + 1] = tex ? tex.getY(i) : 0;
      for (let k = 0; k < 4; k++) shell[o * 4 + k] = col ? col.getComponent(i, k) : k && 1;
      part[o] = partIndex;
    }
    const dict = mesh.morphTargetDictionary;
    if (dict) {
      TARGETS.forEach((name, t) => {
        const k = dict[name];
        if (k === undefined) throw new Error(`The Voyager part "${mesh.name}" has no morph target "${name}".`);
        const dp = g.morphAttributes.position![k] as BufferAttribute;
        for (let i = 0; i < n; i++) v.fromBufferAttribute(dp, i).applyMatrix3(linear).toArray(deltas[t]!, (base + i) * 3);
      });
    }
    const faces = g.index!.array;
    const own = (a: Float32Array) => a.subarray(base * 3, (base + n) * 3);
    surfaceTangents(normal, faces, [position, ...deltas].map(own), across.map(own), along.map(own));
    for (const i of faces) index.push(base + i);
    base += n;
  });
  const vectors = (a: Float32Array) => new Float32BufferAttribute(a, 3);
  const out = new BufferGeometry();
  out.setAttribute('position', vectors(position));
  out.setAttribute('normal', vectors(across[0]!));
  out.setAttribute('color', vectors(along[0]!));
  out.setAttribute('aUv', new Float32BufferAttribute(uv, 2));
  out.setAttribute('aShell', new Float32BufferAttribute(shell, 4));
  out.setAttribute('aPart', new Float32BufferAttribute(part, 1));
  out.setIndex(index);
  // three carries three vectors a vertex through a morph: here the place, and the surface's two tangents
  out.morphAttributes.position = deltas.map(vectors);
  out.morphAttributes.normal = across.slice(1).map(vectors);
  out.morphAttributes.color = along.slice(1).map(vectors);
  out.morphTargetsRelative = true;
  return out;
}
