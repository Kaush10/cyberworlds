import { Color, type Group, Matrix4, Mesh, PlaneGeometry, Quaternion, ShaderMaterial, Sphere, Vector3, type WebGLRenderer } from 'three';
import type { Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import type { Scenery } from '../../render/pipeline';
import { onlyForShell } from '../../voyager/light';
import type { Pose } from '../../sim/world/space';
import { Voyager } from '../../voyager/model';
import type { VoyagerPose } from '../../voyager/pose';
import { City, type Listening, type Lit, type Lot, TOUCH } from './city';
import { CloudFloor, type CloudQuality, COVER, LEVEL, POUR } from './floor';
import { DUSK, type Haze, SUNSET, ZENITH_AIR } from './hours';
import { mantas } from './mantas';
import { Kit } from './kit';
import { World } from './world';

/** All the picture needs to know of the world at one moment. */
export interface StageState {
  time: number;
  focus?: { x: number; y: number; z: number };
  /** How far the ending has gone: 0 the long sunset, 1 the cloud open over the marsh. */
  after: number;
  /** The lot: seconds since the mouth opened over the great town, before it when under 0, or 'gone'. */
  lot: Lot;
  /** How the city lies on its thread, if not level. */
  leans?: Pose;
  /** How bright each lamp of what listens is, against a town's own. */
  lit: Lit;
  voyager: { x: number; y: number; z: number; heading: number; pitch: number; bank: number; pose: VoyagerPose };
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const blend = (a: Haze, b: Haze, t: number) => ({ cool: a.cool.map((v, i) => mix(v, b.cool[i]!, t)), warm: a.warm.map((v, i) => mix(v, b.warm[i]!, t)), k: mix(a.k, b.k, t) });
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** World III as a picture. Heights are over the marsh; the cloud's own zero stands LEVEL metres up. It decides nothing. */
export class ZenithStage {
  readonly scenery: Scenery;
  /** How far the sky has gone from the sunset to the dusk. */
  dusk = 0;
  private readonly leans = new Matrix4();
  private readonly heart = new Vector3();

  private constructor(
    group: Group,
    readonly voyager: Voyager,
    private readonly cloud: CloudFloor,
    private readonly city: City,
    private readonly shared: Shared,
    private readonly own: Own,
  ) {
    this.scenery = {
      group,
      singlePass: true,
      shell: city.shell,
      bounds: new Sphere(new Vector3(0, LEVEL + 3000, 0), 6000),
      basin: [0, 1e9, 0, 30],
      mirrorBelow: 0,
      cover: { glsl: COVER, uniforms: { uCloudColor: cloud.uniforms.uCloudColor, uCloudReach: cloud.uniforms.uCloudReach }, setSize: (w, h) => cloud.setSize(w, h), draw: (r, c) => cloud.draw(r, c) },
    };
  }

  static async load(renderer: WebGLRenderer, shared: Shared, quality: CloudQuality, listening: Listening): Promise<ZenithStage> {
    const own: Own = { uCool: { value: new Color() }, uWarm: { value: new Color() }, uHazeK: { value: 0 } };
    const all = { ...shared, ...own };
    const [voyager, cloud, world, near] = await Promise.all([Voyager.load(shared), CloudFloor.load(renderer, all, quality), World.load(), Kit.load()]);
    const lit = { ...all, ...cloud.uniforms };
    const city = new City(lit, world, near(lit), 1, listening), group = city.group;
    voyager.detail = 'near';
    group.add(voyager.object, shellCloud(shared), mantas(shared));
    return new ZenithStage(group, voyager, cloud, city, shared, own);
  }

  /** Puts the picture at the state. */
  update(state: StageState, eye: Vector3): boolean {
    const { time, after, lot, leans, lit, voyager: v } = state;
    this.dusk = smooth(0.15, 0.75, after);
    const haze = blend(SUNSET, DUSK, this.dusk);
    this.own.uCool.value.setRGB(haze.cool[0]!, haze.cool[1]!, haze.cool[2]!);
    this.own.uWarm.value.setRGB(haze.warm[0]!, haze.warm[1]!, haze.warm[2]!);
    this.own.uHazeK.value = haze.k;
    this.leans.identity();
    if (leans) this.leans.makeRotationFromQuaternion(new Quaternion(leans.q.x, leans.q.y, leans.q.z, leans.q.w)).setPosition(leans.p.x, leans.p.y, leans.p.z);
    this.heart.set(0, LEVEL + POUR, 0).applyMatrix4(this.leans);
    // What was still falling when the engine stopped goes on down.
    const focus = state.focus ?? this.heart;
    this.cloud.uniforms.uSight.value.set(focus.x, focus.y, focus.z).sub(eye).normalize();
    this.cloud.set({ time, pour: [this.heart.x, this.heart.z, 9000 * after * after], dusk: this.dusk, hole: smooth(0.2, 1, after), splash: lot === 'gone' ? [0, 0, 0, 0] : [this.city.mouth.x, this.city.mouth.z, lot - TOUCH, 1] });
    this.city.update(eye, time, lot, after, v, this.leans, lit);
    // Far out, where the five cities are first seen, the sun stands further round: it walks to its place as one comes in.
    const day = 1 - this.dusk, { sun, ambient, ground } = ZENITH_AIR;
    this.shared.uSunCol!.value.setRGB(...sun.color).multiplyScalar(0.22 + 0.78 * day);
    this.shared.uAmb!.value.setRGB(...ambient).multiplyScalar(0.75 + 0.25 * day);
    this.shared.uGround!.value.setRGB(...ground).multiplyScalar(0.75 + 0.25 * day);
    const az = (-62 + 32 * smooth(11500, 16500, Math.hypot(eye.x, eye.z))) * (Math.PI / 180), el = 4.5 * (Math.PI / 180);
    this.shared.uSunDir!.value.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
    this.shared.uPanoInfo!.value.y = az;
    this.scenery.mirrorBelow = after > 0 && eye.y < LEVEL + 1800 ? Infinity : 0;
    const o = this.voyager.object;
    o.position.set(v.x, v.y, v.z);
    o.rotation.set(v.pitch, v.heading, v.bank, 'YXZ');
    this.voyager.apply(v.pose);
    return false;
  }
}

interface Own extends Shared {
  uCool: { value: Color };
  uWarm: { value: Color };
  uHazeK: { value: number };
}

/** The cloud as the Voyager's shell sees it from above: the frame lays the real one in after everything else, so it is not in the scene. */
function shellCloud(shared: Shared): Mesh {
  const cloud = new Mesh(
    new PlaneGeometry(60000, 60000).rotateX(-Math.PI / 2),
    new ShaderMaterial({
      uniforms: { ...shared },
      vertexShader: 'varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `${AIR}
        varying vec3 vP;
        void main() {
          vec3 light = panoAt(vec3(0.0, 1.0, 0.0), 6.0) + uSunCol * max(uSunDir.y, 0.0);
          gl_FragColor = vec4(hazeTo(light * 0.7, cameraPosition, vP), 1.0);
        }`,
    }),
  );
  cloud.position.y = LEVEL;
  cloud.frustumCulled = false;
  return onlyForShell(cloud);
}
