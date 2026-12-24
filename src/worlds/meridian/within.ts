import { AdditiveBlending, CylinderGeometry, DoubleSide, Mesh, type Object3D, type PerspectiveCamera, ShaderMaterial, Vector3 } from 'three';
import type { Shared } from '../../render/matter';
import type { Place } from '../../render/pipeline';
import type { Eye } from '../../sim/world/eye';
import { add, lerpV, scale, type Vec3 } from '../../sim/world/space';
import { House } from './crown';
import { Deep, UNDER } from './deep';
import { DiveEye } from './dive';
import type { MeridianPicture } from './picture';
import type { MeridianStage } from './stage';
import type { MeridianState } from './world';

/**
 * World I's two places that are closed off from it: the governor's house, and the deep under the harbour. While the eye
 * is in one of them the world outside is not drawn. They are loaded after the first view; until then the eye goes by the
 * world's own picture of them.
 */
export class Within {
  private readonly eyeBelow = new DiveEye();
  private readonly ray: Mesh<CylinderGeometry, ShaderMaterial>;

  private constructor(
    private readonly stage: MeridianStage,
    private readonly house: House,
    private readonly deep: Deep,
  ) {
    stage.scenery.group.getObjectByName('lens')!.parent!.add(house.doorway);
    // A held signal, seen from as near as one always is in here: thin, and brightest at the Voyager.
    this.ray = new Mesh(
      new CylinderGeometry(1, 1, 1, 10, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2),
      new ShaderMaterial({
        uniforms: { uPower: { value: 0 } },
        vertexShader: /* glsl */ `varying vec3 vN; varying vec3 vW; varying float vAlong;
          void main() { vAlong = position.z; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: /* glsl */ `uniform float uPower; varying vec3 vN; varying vec3 vW; varying float vAlong;
          void main() { float f = abs(dot(normalize(vN), normalize(cameraPosition - vW))); gl_FragColor = vec4(vec3(0.55, 0.95, 1.0) * uPower * f * f * f * (1.0 - 0.75 * vAlong), 1.0); }`,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        blending: AdditiveBlending,
      }),
    );
    this.ray.frustumCulled = false;
    this.ray.renderOrder = 9;
  }

  static async load(stage: MeridianStage, shared: Shared): Promise<Within> {
    const [house, deep] = await Promise.all([House.load(shared), Deep.load(shared)]);
    return new Within(stage, house, deep);
  }

  /** The eye under water, or the one above as it is; once the Voyager is well in the governor's house, never left outside it. */
  look(state: MeridianState, above: Eye, glance: { yaw: number; pitch: number }, dt: number): Eye {
    const { at, run } = state.voyager;
    const tilt = state.angles.get('ring') ?? 0;
    if (state.shot || run?.line === 'rim' || !House.holds(at, tilt) || House.holds(above.position, tilt)) return this.eyeBelow.step(state, above, glance, dt);
    let [within, out] = [0, 1];
    for (let i = 0; i < 8; i++) {
      const mid = (within + out) / 2;
      if (House.holds(lerpV(at, above.position, mid), tilt)) within = mid;
      else out = mid;
    }
    return { ...above, position: lerpV(at, above.position, within * 0.96) };
  }

  /** The place to draw instead of the world, set as it is now, if the camera is in one. `aim` is the way a held signal goes. */
  around(camera: PerspectiveCamera, state: MeridianState, p: MeridianPicture, aim: Vec3): Place | null {
    const { x, y, z } = p.voyager.at;
    const governor = p.ears.find((e) => e.id === 'governor');
    if (House.holds(camera.position, p.tilt)) {
      this.enter(this.house.place.root);
      this.house.update({ time: p.time, tilt: p.tilt, ear: governor ? Math.max(governor.lit, governor.hearing ? 0.8 + 0.2 * Math.sin(p.time * 9) : 0, governor.asks * (0.35 - 0.25 * Math.cos(p.time * 1.9)), governor.latched ? 0.7 : 0) : 0});
      this.speak(p, governor?.hearing ? governor.at : add(p.voyager.at, scale(aim, 90)));
      return this.house.place;
    }
    if (camera.position.y < UNDER) {
      this.enter(this.deep.place.root);
      const v = state.voyager;
      const call = p.waves.filter((w) => w.medium === 'water' && w.origin.y < UNDER).at(-1);
      this.deep.update({ time: p.time, lean: (-p.tilt * 180) / Math.PI, eye: camera.position, voyager: { x, y, z, speed: Math.hypot(v.vel.x, v.vel.y, v.vel.z) }, since: v.mode === 'dive' ? v.since : 60, call: call && { ...call.origin, radius: call.radius } });
      this.speak(p, add(p.voyager.at, scale(aim, 90)));
      return this.deep.place;
    }
    this.house.turn(p.tilt);
    this.enter(this.stage.scenery.group);
    return null;
  }

  private enter(root: Object3D): void {
    const { object } = this.stage.voyager;
    if (object.parent === root) return;
    root.add(object);
    if (root === this.stage.scenery.group) this.ray.removeFromParent();
    else root.add(this.ray);
  }

  private speak(p: MeridianPicture, to: Vec3): void {
    this.ray.visible = p.voyager.carrier;
    if (!p.voyager.carrier) return;
    const { at } = p.voyager;
    this.ray.position.set(at.x, at.y, at.z);
    const far = new Vector3(to.x, to.y, to.z);
    this.ray.scale.set(0.09, 0.09, Math.min(far.distanceTo(this.ray.position), 90));
    this.ray.lookAt(far);
    this.ray.material.uniforms.uPower!.value = 0.8 + 0.25 * Math.sin(p.time * 9);
  }
}
