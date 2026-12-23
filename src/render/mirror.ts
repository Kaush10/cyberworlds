import {
  Frustum,
  InstancedMesh,
  Matrix4,
  Mesh,
  type Object3D,
  PerspectiveCamera,
  Plane,
  Sphere,
  Vector3,
  Vector4,
  type WebGLRenderTarget,
} from 'three';
import { LAYER, type RenderContext } from './contract';

/**
 * Below this radius in texels of the reflection an object is not drawn into it: the ripples and the roughness blur
 * would smear it to nothing anyway.
 */
const MIN_TEXELS = 1.5;
/** The mirror sees this much wider than the eye, so ripples at the sides of the frame still have something to bend towards. */
export const OVERSCAN = 1.12;
/** Instanced meshes this heavy are culled instance by instance through a twin, not drawn whole. */
const TWIN_TRIANGLES = 20000;

/** The water's reflection camera, and the choice of what is worth drawing through it. */
export interface Mirror {
  /** Clip space of the mirror camera mapped to 0..1, for looking the reflection up. */
  readonly matrix: Matrix4;
  /** Renders the opaque layer mirrored in the waterline into `target`. */
  render(camera: PerspectiveCamera, target: WebGLRenderTarget): void;
  dispose(): void;
}

interface Twin {
  twin: InstancedMesh;
  /** World centre and radius of each instance, x y z r. */
  bounds: Float32Array;
  version: number;
}

const UP = new Vector3(0, 1, 0);
const BIAS = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

/** `wet(x, z)` says whether the sea covers the ground there. */
export function createMirror(ctx: RenderContext, wet: (x: number, z: number) => boolean): Mirror {
  const { renderer, scene } = ctx;
  const camera = new PerspectiveCamera();
  const matrix = new Matrix4();
  const eye = new Vector3();
  const ahead = new Vector3();
  const waterline = new Plane();
  const plane = new Vector4();
  const corner = new Vector4();
  const frustum = new Frustum();
  const viewProjection = new Matrix4();
  const sphere = new Sphere();
  const instance = new Matrix4();
  const twins = new Map<InstancedMesh, Twin>();
  const ownTwins = new Set<Object3D>();
  const hidden: Object3D[] = [];
  const shown: InstancedMesh[] = [];
  let focal = 1;

  /** Mirrors the camera in the still waterline, then tilts its near plane onto the water so nothing below it is drawn. */
  const place = (view: PerspectiveCamera) => {
    eye.setFromMatrixPosition(view.matrixWorld);
    ahead.set(0, 0, -1).transformDirection(view.matrixWorld).add(eye);
    camera.position.set(eye.x, -eye.y, eye.z);
    camera.up.set(0, 1, 0).transformDirection(view.matrixWorld);
    camera.up.y = -camera.up.y;
    camera.lookAt(ahead.x, -ahead.y, ahead.z);
    camera.updateMatrixWorld();
    camera.projectionMatrix.copy(view.projectionMatrix);
    camera.projectionMatrix.elements[0]! /= OVERSCAN;
    matrix.multiplyMatrices(BIAS, camera.projectionMatrix).multiply(camera.matrixWorldInverse);

    // Lengyel's oblique near plane, with the water plane y = 0 taken into the mirror's view space.
    waterline.set(UP, 0).applyMatrix4(camera.matrixWorldInverse);
    plane.set(waterline.normal.x, waterline.normal.y, waterline.normal.z, waterline.constant);
    const p = camera.projectionMatrix.elements;
    corner.set((Math.sign(plane.x) + p[8]!) / p[0]!, (Math.sign(plane.y) + p[9]!) / p[5]!, -1, (1 + p[10]!) / p[14]!);
    plane.multiplyScalar(2 / plane.dot(corner));
    p[2] = plane.x;
    p[6] = plane.y;
    p[10] = plane.z + 1 - 0.003;
    p[14] = plane.w;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.layers.mask = view.layers.mask;
    viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(viewProjection);
  };

  /**
   * Whether a world sphere rises above the water, spans enough of the reflection to be read there, and has a reflection
   * that lands on open water: seen from the eye, the image of each height falls on the water where the line to its
   * mirrored point crosses y = 0. Trees on the far side of an island reflect into the island, so nobody sees them.
   */
  const readable = (x: number, y: number, z: number, r: number) => {
    if (y + r < 0) return false;
    const dx = x - eye.x;
    const dz = z - eye.z;
    const flat = Math.hypot(dx, dz);
    const away = Math.hypot(flat, y + eye.y) - r;
    if (away > 0 && (r / away) * focal < MIN_TEXELS) return false;
    if (flat <= r) return true;
    // Judge from the side facing the eye, the one whose image lies in front.
    const near = (flat - r * 0.7) / flat;
    for (let k = 1; k >= -1; k--) {
      const t = (eye.y / (eye.y + Math.max(y + k * r, 0))) * near;
      if (wet(eye.x + dx * t, eye.z + dz * t)) return true;
    }
    return false;
  };

  const twinOf = (source: InstancedMesh): Twin => {
    let entry = twins.get(source);
    if (!entry) {
      const twin = new InstancedMesh(source.geometry, source.material, source.count);
      twin.frustumCulled = false;
      twin.visible = false;
      twin.matrixAutoUpdate = false;
      twin.layers.mask = source.layers.mask;
      scene.add(twin);
      ownTwins.add(twin);
      entry = { twin, bounds: new Float32Array(source.count * 4), version: -1 };
      twins.set(source, entry);
    }
    if (entry.version !== source.instanceMatrix.version) {
      // Instances are placed once, so their bounds are measured once, in world space, each time they move.
      if (!source.geometry.boundingSphere) source.geometry.computeBoundingSphere();
      const local = source.geometry.boundingSphere!;
      for (let i = 0; i < source.count; i++) {
        source.getMatrixAt(i, instance).premultiply(source.matrixWorld);
        sphere.copy(local).applyMatrix4(instance);
        entry.bounds[i * 4] = sphere.center.x;
        entry.bounds[i * 4 + 1] = sphere.center.y;
        entry.bounds[i * 4 + 2] = sphere.center.z;
        entry.bounds[i * 4 + 3] = sphere.radius;
      }
      entry.twin.matrix.identity();
      entry.version = source.instanceMatrix.version;
    }
    return entry;
  };

  /** Copies only the instances the mirror can show into the twin. */
  const fillTwin = (source: InstancedMesh, entry: Twin) => {
    const { twin, bounds } = entry;
    let count = 0;
    for (let i = 0; i < source.count; i++) {
      const k = i * 4;
      sphere.center.set(bounds[k]!, bounds[k + 1]!, bounds[k + 2]!);
      sphere.radius = bounds[k + 3]!;
      if (!readable(bounds[k]!, bounds[k + 1]!, bounds[k + 2]!, bounds[k + 3]!) || !frustum.intersectsSphere(sphere)) continue;
      source.getMatrixAt(i, instance).premultiply(source.matrixWorld);
      twin.setMatrixAt(count++, instance);
    }
    twin.count = count;
    twin.instanceMatrix.needsUpdate = true;
    twin.instanceMatrix.clearUpdateRanges();
    if (count > 0) twin.instanceMatrix.addUpdateRange(0, count * 16);
  };

  const choose = (o: Object3D) => {
    if (!(o instanceof Mesh) || ownTwins.has(o) || !o.layers.isEnabled(LAYER.opaque)) return;
    const geometry = o.geometry;
    if (o instanceof InstancedMesh) {
      const triangles = ((geometry.index ? geometry.index.count : geometry.attributes.position!.count) / 3) * o.count;
      if (triangles < TWIN_TRIANGLES) return;
      const entry = twinOf(o);
      fillTwin(o, entry);
      o.visible = false;
      hidden.push(o);
      entry.twin.visible = true;
      shown.push(entry.twin);
      return;
    }
    // A mesh with children may be small while what hangs from it is not.
    if (!o.frustumCulled || o.children.length > 0) return;
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    sphere.copy(geometry.boundingSphere!).applyMatrix4(o.matrixWorld);
    if (readable(sphere.center.x, sphere.center.y, sphere.center.z, sphere.radius)) return;
    o.visible = false;
    hidden.push(o);
  };

  return {
    matrix,
    render(view, target) {
      place(view);
      focal = (camera.projectionMatrix.elements[5]! * target.height) / 2;
      // World matrices are current: the opaque pass has just drawn this frame.
      scene.traverseVisible(choose);
      renderer.shadowMap.needsUpdate = false;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      for (const o of hidden) o.visible = true;
      for (const o of shown) o.visible = false;
      hidden.length = 0;
      shown.length = 0;
    },
    dispose() {
      for (const { twin } of twins.values()) {
        twin.removeFromParent();
        twin.dispose();
      }
      twins.clear();
    },
  };
}
