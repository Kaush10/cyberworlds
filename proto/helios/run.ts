import { CatmullRomCurve3, MathUtils, type PerspectiveCamera, Vector3 } from 'three';

/** A place on the run and how fast the Voyager goes through it, m/s. */
export type Leg = readonly [at: Vector3, speed: number];

const TICK = 1 / 30;
const UP = new Vector3(0, 1, 0);

/**
 * A loop the Voyager flies for the page: where it is, and where the camera behind it is, are functions of the clock
 * alone, so any moment of it can be drawn on its own and a film of it comes out the same twice.
 */
export class Run {
  private readonly curve: CatmullRomCurve3;
  private readonly length: number;
  /** Metres gone at every tick of one round. */
  private readonly gone: number[] = [];

  constructor(legs: readonly Leg[]) {
    this.curve = new CatmullRomCurve3(legs.map(([p]) => p), true, 'centripetal');
    this.curve.arcLengthDivisions = 4000;
    this.length = this.curve.getLength();
    const lengths = this.curve.getLengths();
    const speed = (s: number) => {
      // How far round, in legs: the curve's own parameter at this length.
      const t = this.curve.getUtoTmapping(0, s) * legs.length;
      const i = Math.floor(t) % legs.length;
      return MathUtils.lerp(legs[i]![1], legs[(i + 1) % legs.length]![1], t - Math.floor(t));
    };
    for (let s = 0; s < lengths[lengths.length - 1]!; s += speed(s) * TICK) this.gone.push(s);
  }

  get seconds() {
    return this.gone.length * TICK;
  }

  private metres(time: number): number {
    const t = MathUtils.euclideanModulo(time, this.seconds) / TICK;
    const i = Math.floor(t);
    return MathUtils.lerp(this.gone[i]!, this.gone[i + 1] ?? this.length, t - i);
  }

  private point(s: number): Vector3 {
    return this.curve.getPointAt(MathUtils.euclideanModulo(s, this.length) / this.length);
  }

  private way(s: number): Vector3 {
    return this.point(s + 6).sub(this.point(s - 6)).normalize();
  }

  at(time: number) {
    const s = this.metres(time);
    const p = this.point(s);
    const d = this.way(s);
    // It leans into its turns, the more the faster it goes.
    const v = (this.metres(time + 0.1) - this.metres(time - 0.1)) / 0.2;
    const turn = new Vector3().crossVectors(this.way(s - 15), this.way(s + 15)).y / 30;
    p.y += Math.sin(time * 1.3) * 0.25;
    return { x: p.x, y: p.y, z: p.z, heading: Math.atan2(-d.x, -d.z), pitch: Math.asin(d.y) * 0.8, bank: MathUtils.clamp((turn * v * v) / 14, -0.9, 0.9) };
  }

  /** The camera rides the same line a little behind and above, and looks past the Voyager. */
  chase(camera: PerspectiveCamera, time: number) {
    const s = this.metres(time);
    const v = Math.max(0, (this.metres(time + 0.1) - this.metres(time - 0.1)) / 0.2);
    const back = 11.5 + Math.min(v, 200) * 0.02;
    camera.position.copy(this.point(s - back)).addScaledVector(UP, 3.1);
    camera.lookAt(this.point(s + 16).addScaledVector(UP, 2.4));
    camera.fov = 50 + Math.min(v, 200) * 0.06;
    camera.updateProjectionMatrix();
  }
}
