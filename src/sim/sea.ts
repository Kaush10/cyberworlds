import { lerp, smoothstep } from './math';

const GRAVITY = 9.81;

export interface Wave {
  /** Radians, direction of travel in the xz plane. */
  heading: number;
  length: number;
  amplitude: number;
  /** 0 is a sine, 1 a cusp. */
  steepness: number;
}

export interface SeaDefinition {
  waves: readonly Wave[];
  /** Waves shorter than this are drawn but not felt by the hull. */
  feltLength: number;
  /** Amplitude multiplier inside the sheltered water, and where the shelter ends. */
  calm: number;
  shelter: { x: number; z: number; inner: number; outer: number };
}

export interface WaveTerm {
  kx: number;
  kz: number;
  omega: number;
  amplitude: number;
  /** Horizontal displacement amplitude along (dx, dz). */
  push: number;
  dx: number;
  dz: number;
  felt: boolean;
}

export type Ground = (x: number, z: number) => number;

/** The one definition of the water surface. Shaders receive `terms` and the baked swell map from here. */
export class Sea {
  readonly terms: readonly WaveTerm[];

  constructor(
    readonly definition: SeaDefinition,
    readonly ground: Ground,
  ) {
    this.terms = definition.waves.map((w) => {
      const k = (2 * Math.PI) / w.length;
      const dx = Math.cos(w.heading);
      const dz = Math.sin(w.heading);
      return {
        kx: k * dx,
        kz: k * dz,
        omega: Math.sqrt(GRAVITY * k),
        amplitude: w.amplitude,
        push: w.steepness * w.amplitude,
        dx,
        dz,
        felt: w.length >= definition.feltLength,
      };
    });
  }

  /** Local wave height multiplier: sheltered in the lagoon, flattened over shallows. */
  swell(x: number, z: number): number {
    const { calm, shelter } = this.definition;
    const open = smoothstep(shelter.inner, shelter.outer, Math.hypot(x - shelter.x, z - shelter.z));
    const depth = -this.ground(x, z);
    return lerp(calm, 1, open) * smoothstep(-0.5, 9, depth);
  }

  /** Height of the felt surface at a world position. */
  height(x: number, z: number, time: number): number {
    const swell = this.swell(x, z);
    let px = x;
    let pz = z;
    // Gerstner waves displace sideways, so search for the rest point that lands here.
    for (let i = 0; i < 2; i++) {
      let ox = 0;
      let oz = 0;
      for (const t of this.terms) {
        if (!t.felt) continue;
        const c = Math.cos(t.kx * px + t.kz * pz - t.omega * time) * t.push * swell;
        ox += c * t.dx;
        oz += c * t.dz;
      }
      px = x - ox;
      pz = z - oz;
    }
    let y = 0;
    for (const t of this.terms) {
      if (t.felt) y += Math.sin(t.kx * px + t.kz * pz - t.omega * time) * t.amplitude * swell;
    }
    return y;
  }

  /** What the craft rides on: water, or land where land stands higher. */
  support(x: number, z: number, time: number): number {
    const water = this.height(x, z, time);
    const land = this.ground(x, z);
    const blend = 1.5;
    const h = Math.max(blend - Math.abs(water - land), 0) / blend;
    return Math.max(water, land) + h * h * blend * 0.25;
  }
}
