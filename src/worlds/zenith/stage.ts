import { Color, DirectionalLight, type Group, HemisphereLight, Sphere, Vector3, type WebGLRenderer } from 'three';
import type { Shared } from '../../render/matter';
import type { Scenery } from '../../render/pipeline';
import { Voyager } from '../../voyager/model';
import type { VoyagerPose } from '../../voyager/pose';
import { City, type Lot, TOUCH } from './city';
import { CloudFloor, type CloudQuality, COVER, LEVEL } from './floor';
import { DUSK, type Haze, STRENGTH, SUNSET, ZENITH_AIR } from './hours';
import { Kit } from './kit';
import { World } from './world';

/** All the picture needs to know of the world at one moment. */
export interface StageState {
  time: number;
  /** How far the ending has gone: 0 the long sunset, 1 the cloud open over the marsh. */
  after: number;
  /** The lot: seconds since the mouth opened over the great town, before it when under 0, or 'gone'. */
  lot: Lot;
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
      bounds: new Sphere(new Vector3(0, LEVEL + 3000, 0), 6000),
      basin: [0, 1e9, 0, 30],
      mirrorBelow: 0,
      cover: { glsl: COVER, uniforms: { uCloudColor: cloud.uniforms.uCloudColor, uCloudReach: cloud.uniforms.uCloudReach }, setSize: (w, h) => cloud.setSize(w, h), draw: (r, c) => cloud.draw(r, c) },
    };
  }

  static async load(renderer: WebGLRenderer, shared: Shared, quality: CloudQuality): Promise<ZenithStage> {
    const own: Own = { uCool: { value: new Color() }, uWarm: { value: new Color() }, uHazeK: { value: 0 } };
    const all = { ...shared, ...own };
    const [voyager, cloud, world, near] = await Promise.all([Voyager.load(), CloudFloor.load(renderer, all, quality), World.load(), Kit.load()]);
    const lit = { ...all, ...cloud.uniforms };
    const city = new City(lit, world, near(lit), 1), group = city.group;
    voyager.detail = 'near';
    const sun = new DirectionalLight(new Color(1, 0.62, 0.36).multiplyScalar(7 * STRENGTH));
    const sky = new HemisphereLight(new Color(1, 0.92, 1.12).multiplyScalar(3.6 * STRENGTH), new Color(0.72, 0.6, 0.72).multiplyScalar(2.6 * STRENGTH));
    sun.position.set(0.468, 0.0785, -0.88);
    group.add(voyager.object, sun, sun.target, sky);
    return new ZenithStage(group, voyager, cloud, city, shared, own);
  }

  /** Puts the picture at the state. */
  update(state: StageState, eye: Vector3): boolean {
    const { time, after, lot, voyager: v } = state;
    this.dusk = smooth(0.15, 0.75, after);
    const haze = blend(SUNSET, DUSK, this.dusk);
    this.own.uCool.value.setRGB(haze.cool[0]!, haze.cool[1]!, haze.cool[2]!);
    this.own.uWarm.value.setRGB(haze.warm[0]!, haze.warm[1]!, haze.warm[2]!);
    this.own.uHazeK.value = haze.k;
    this.cloud.set({ time, dusk: this.dusk, hole: smooth(0.2, 1, after), splash: lot === 'gone' ? [0, 0, 0, 0] : [this.city.mouth.x, this.city.mouth.z, lot - TOUCH, 1] });
    this.city.update(eye, time, lot, after, v);
    // Far out, where the five cities are first seen, the sun stands further round: it walks to its place as one comes in.
    const day = 1 - this.dusk, { sun, ambient, ground } = ZENITH_AIR;
    this.shared.uSunCol!.value.setRGB(...sun.color).multiplyScalar(0.22 + 0.78 * day);
    this.shared.uAmb!.value.setRGB(...ambient).multiplyScalar(0.75 + 0.25 * day);
    this.shared.uGround!.value.setRGB(...ground).multiplyScalar(0.75 + 0.25 * day);
    const az = (-62 + 32 * smooth(11500, 16500, Math.hypot(eye.x, eye.z))) * (Math.PI / 180), el = 4.5 * (Math.PI / 180);
    this.shared.uSunDir!.value.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
    this.shared.uPanoInfo!.value.y = az;
    this.scenery.mirrorBelow = after > 0 ? Infinity : 0;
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
