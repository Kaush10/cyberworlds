import type { Vista } from '../realms/types';
import type { Craft } from './craft';
import { clamp, lerp, smoothstep, spring, stepAngleSpring, stepSpring, vec, wrapAngle, type Vec3 } from './math';
import { newHit, type Hit, type Solids } from './solids';
import { aimView, ASPECT, RAD, smootherstep, type View } from './view';

/** The realm's line from its gate to the skiff's mooring, and which way round is the outside of the skiff's first wheel (+1 or -1). */
export interface EndingLine {
  gate: Vec3;
  home: Vec3;
  outside: number;
}

/** Where the ending's eye sits about the skiff, metres: near at the crossing, far once the realm is in view. */
const ENDING_REACH = { start: 20, wheel: 60, home: 130 };
/** Seconds the ending's eye takes to swing round the skiff, under the light of the crossing. */
const ENDING_SWING = 3;
/** The ending's lens, degrees: wide through the crossing, never narrower than the realm needs. */
const ENDING_LENS = { crossing: 84, least: 44, most: 62 };
/** How near stone, metres, the ending's eye begins to lean away from it: passing through the gate, and in the open. */
const ENDING_BERTH = { gate: 5, open: 60 };
/** The ending's eye keeps at least about this high above the sea, metres. */
const ENDING_FLOOR = 20;

/**
 * The ending, shot about the skiff while the game flies it home. The eye swings out round the outside of the skiff's
 * wheel and falls back behind and below it as it comes about, so the gate, the astrolabe and the arch swing into view
 * over its shoulder; the gaze is composed every step to hold the skiff and as much of the woken realm as fits.
 * Everything is a spring started from the frame the chase left, so the crossing has no seam.
 */
export class Ending {
  /** The eye about the skiff: bearing, ground distance and height. */
  private readonly bearing = spring(0);
  private readonly reach = spring(20);
  private readonly rise = spring(3);
  /** The gaze, as its turn away from the skiff, so the skiff itself is never lagged behind. */
  private readonly heading = spring(0);
  private readonly elevation = spring(0);
  private readonly lens = spring(58);
  /** What is left of the bank the frame came in with. */
  private readonly roll = spring(0);
  private since = 0;
  private from = 0;
  private line: EndingLine = { gate: vec(), home: vec(), outside: 1 };
  private readonly eye = vec();
  private readonly hit: Hit = newHit();
  /** How far the eye is leaning aside from stone. */
  private readonly aside = { x: spring(0), y: spring(0), z: spring(0) };
  private readonly gaze = { lo: 0, hi: 0, low: 0, high: 0, sights: 0 };

  begin(view: View, velocity: Vec3, craft: Craft, line: EndingLine): void {
    const ox = view.position.x - craft.x;
    const oz = view.position.z - craft.z;
    const vx = velocity.x - craft.vx;
    const vz = velocity.z - craft.vz;
    const flat = Math.max(Math.hypot(ox, oz), 1);
    this.bearing.value = this.from = Math.atan2(ox, oz);
    this.bearing.velocity = (oz * vx - ox * vz) / (flat * flat);
    this.reach.value = flat;
    this.reach.velocity = (ox * vx + oz * vz) / flat;
    this.rise.value = view.position.y - craft.y;
    this.rise.velocity = velocity.y - craft.vy;
    const toSkiff = Math.atan2(-ox, -oz);
    const skiffUp = Math.atan2(craft.y - view.position.y, flat);
    const gx = view.look.x - view.position.x;
    const gy = view.look.y - view.position.y;
    const gz = view.look.z - view.position.z;
    this.heading.value = wrapAngle(Math.atan2(gx, gz) - toSkiff);
    this.heading.velocity = 0;
    this.elevation.value = Math.atan2(gy, Math.hypot(gx, gz)) - skiffUp;
    this.elevation.velocity = 0;
    this.lens.value = view.fov;
    this.lens.velocity = 0;
    this.roll.value = view.roll;
    this.roll.velocity = 0;
    this.since = 0;
    this.line = line;
    for (const a of [this.aside.x, this.aside.y, this.aside.z]) a.value = a.velocity = 0;
  }

  step(craft: Craft, vistas: readonly Vista[], solids: Solids, steady: boolean, dt: number, out: View): void {
    const since = (this.since += dt);
    // Swing round the outside of the wheel to the far side of the skiff from home, under the light of the crossing; drift
    // across behind it as it comes about; then fall in low on its own track, the line it has already flown clear of stone.
    const { gate, home, outside } = this.line;
    const away = Math.atan2(gate.x - home.x, gate.z - home.z);
    const swing = this.from + wrapAngle(away + outside * 0.4 - this.from) * smootherstep(since / ENDING_SWING);
    const across = swing - outside * 0.8 * smootherstep((since - 3) / 8);
    const behind = Math.hypot(craft.vx, craft.vz) > 4 ? Math.atan2(-craft.vx, -craft.vz) : across;
    const bearing = across + wrapAngle(behind - across) * smootherstep((since - 12) / 10);
    const slow = steady ? 0.7 : 1;
    stepAngleSpring(this.bearing, bearing, 2.4 * slow, dt);
    stepSpring(this.reach, lerp(lerp(ENDING_REACH.start, ENDING_REACH.wheel, smootherstep((since - 1) / 6)), ENDING_REACH.home, smootherstep((since - 6) / 12)), slow, dt);
    // Low over the water, but never down in the spray: the height wanted is floored softly, so the eye lifts as the skiff
    // lands. A skiff leaving the sea climbs past an eye still close to the water.
    const floor = ENDING_FLOOR * smootherstep(since / 8);
    const low = craft.y + lerp(lerp(3, 9, smootherstep(since / 3)), -32, smootherstep((since - 5) / 10));
    stepSpring(this.rise, floor + 8 * Math.log1p(Math.exp((low - floor) / 8)) - craft.y, slow, dt);
    const eye = this.eye;
    eye.x = craft.x + Math.sin(this.bearing.value) * this.reach.value;
    eye.y = craft.y + this.rise.value;
    eye.z = craft.z + Math.cos(this.bearing.value) * this.reach.value;
    // Stone near the path of the eye leans it aside, early and gently, long before it could touch. The berth opens out only
    // once the gate is behind: in its mouth there is stone all round, and its sill would throw a low eye into the sky.
    const aside = this.aside;
    const berth = lerp(ENDING_BERTH.gate, ENDING_BERTH.open, smootherstep((since - 1) / 5));
    solids.nearest(eye.x + aside.x.value, eye.y + aside.y.value, eye.z + aside.z.value, berth, this.hit);
    const lean = berth - Math.min(this.hit.distance, berth);
    const hold = lean > 0 ? 1.6 : 0.5;
    stepSpring(aside.x, aside.x.value + this.hit.nx * lean, hold, dt);
    stepSpring(aside.y, aside.y.value + Math.max(this.hit.ny, 0) * lean, hold, dt);
    stepSpring(aside.z, aside.z.value + this.hit.nz * lean, hold, dt);
    if (lean === 0) {
      stepSpring(aside.x, 0, 0.35, dt);
      stepSpring(aside.y, 0, 0.35, dt);
      stepSpring(aside.z, 0, 0.35, dt);
    }
    eye.x += aside.x.value;
    eye.y += aside.y.value;
    eye.z += aside.z.value;

    const toSkiff = Math.atan2(craft.x - eye.x, craft.z - eye.z);
    const skiffUp = Math.atan2(craft.y + 1 - eye.y, Math.hypot(craft.x - eye.x, craft.z - eye.z));
    this.compose(toSkiff, skiffUp, eye, vistas);
    const g = this.gaze;
    const halfWide = Math.max((g.hi - g.lo) / 2, 0.01);
    const halfTall = Math.max((g.high - g.low) / 2, 0.01);
    const fit = Math.max(halfTall, Math.atan(Math.tan(halfWide) / ASPECT)) * 2;
    const crossing = steady ? 0 : 1 - smoothstep(0.2, 3, since);
    const fov = lerp(clamp(fit / RAD, ENDING_LENS.least, ENDING_LENS.most), ENDING_LENS.crossing, crossing);
    const rate = lerp(3, steady ? 0.9 : 1.3, smoothstep(0.5, 5, since));
    // Any width the lens has to spare goes to the left, so the realm stands right and the card's corner stays open water.
    const spare = Math.atan(Math.tan((this.lens.value * RAD) / 2) * ASPECT) * 0.94 + g.lo;
    stepSpring(this.heading, lerp((g.lo + g.hi) / 2, Math.max(spare, (g.lo + g.hi) / 2), 0.7 * g.sights), rate, dt);
    stepSpring(this.elevation, (g.low + g.high) / 2, rate, dt);
    stepSpring(this.lens, fov, 1.2, dt);
    stepSpring(this.roll, 0, 1.3, dt);
    aimView(out, eye.x, eye.y, eye.z, toSkiff + this.heading.value, skiffUp + this.elevation.value, this.lens.value);
    out.roll = this.roll.value;
  }

  /**
   * The angles the frame must span from `eye`, about the skiff: the skiff always, with a margin, and each sight on the
   * realm's line as far as it can be had with it, fading out as it falls too far round to share the frame.
   */
  private compose(toSkiff: number, skiffUp: number, eye: Vec3, vistas: readonly Vista[]): void {
    const g = this.gaze;
    const margin = 7 * RAD;
    g.lo = -margin;
    g.hi = margin;
    g.low = -margin;
    g.high = margin;
    g.sights = 0;
    const widest = Math.atan(Math.tan((ENDING_LENS.most * RAD) / 2) * ASPECT);
    for (const v of vistas) {
      const flat = Math.hypot(v.look.x - eye.x, v.look.z - eye.z);
      const turn = wrapAngle(Math.atan2(v.look.x - eye.x, v.look.z - eye.z) - toSkiff);
      const w = (1 - smoothstep(1.35 * widest, 1.7 * widest, Math.abs(turn))) * (1 - smoothstep(120, 260, this.offLine(v.look)));
      if (w <= 0) continue;
      g.lo = Math.min(g.lo, (turn - margin) * w);
      g.hi = Math.max(g.hi, (turn + margin) * w);
      const base = Math.atan2(v.look.y * 0.4 - eye.y, flat) - skiffUp;
      const top = Math.atan2((v.top ?? v.look.y) - eye.y, flat) + 4 * RAD - skiffUp;
      g.low = Math.min(g.low, base * w);
      g.high = Math.max(g.high, top * w);
      g.sights = Math.min(g.sights + w, 1);
    }
  }

  /** Ground distance of `p` from the realm's line. */
  private offLine(p: Vec3): number {
    const { gate, home } = this.line;
    const ex = home.x - gate.x;
    const ez = home.z - gate.z;
    return Math.abs((p.x - gate.x) * ez - (p.z - gate.z) * ex) / Math.max(Math.hypot(ex, ez), 1);
  }
}
