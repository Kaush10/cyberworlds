import type { WorldEye } from '../../src/sim/world/eye';
import { cross, DEG, dist, dot, len, norm, sub, wrap, type Vec3 } from '../../src/sim/world/space';
import { type Hands, NO_HANDS } from '../../src/sim/world/voyager';
import { ribHead, bayPoint, RIBS, ROUTE_RIB } from '../../src/worlds/meridian/bay';
import { onRing } from '../../src/worlds/meridian/ring';
import { picture } from '../../src/worlds/meridian/picture';
import type { MeridianState, MeridianWorld } from '../../src/worlds/meridian/world';

/** Seconds from seeing something to doing something about it. */
const SLOW = 0.5;
/** Something breathing this near, metres, is called to. */
const CALLS = 85;
/** Seconds it goes on toward what it was shown, once that is no longer shown. */
const REMEMBERS = 5;

/**
 * Someone who has never seen the game. It knows that it can steer, push on and call, and nothing of the world: it is
 * given the picture and the frame, and goes toward what glows or moves in it, or where the Voyager's light is turned.
 */
export class Stranger {
  /** What it goes toward now, in its own words. */
  why = 'the light';
  private hands: Hands = NO_HANDS;
  private next = 0;

  private pushed = 0;
  private called?: string | undefined;
  private readonly parts: ReadonlyMap<string, string>;
  private shown?: { at: Vec3; until: number };
  /** What moves in the air: the winds, and the one up from the lit curb. */
  private readonly airs: { id: string; points: Vec3[] }[];

  constructor(private readonly world: MeridianWorld) {
    this.parts = new Map(world.plan.ears.map((e) => [e.id, e.part]));
    const climb = world.lines.get('m900')!.points.filter((q) => q.y < 1080);
    this.airs = [{ id: 'leap', points: climb.map((q) => onRing(q.x, q.y, q.z)) }, ...world.plan.winds!.map((w) => ({ id: w.id, points: w.points.map((q) => q.at) }))];
  }

  /** Its hands now. It looks again twice a second. */
  play(state: MeridianState, eye: WorldEye): Hands {
    if (state.time >= this.next) {
      this.next = state.time + SLOW;
      this.hands = this.look(state, eye);
    }
    return this.hands;
  }

  private look(state: MeridianState, { view }: WorldEye): Hands {
    const p = picture(this.world, state);
    const v = state.voyager;
    const gaze = norm(sub(view.look, view.position));
    const right = norm(cross(gaze, view.up));
    const tan = Math.tan((view.fov * DEG) / 2);
    /** Whether a place is in the frame, and nothing stands before it but its own glass. */
    const sees = (at: Vec3, part?: string): boolean => {
      const to = sub(at, view.position);
      const deep = dot(to, gaze);
      if (deep < 1 || Math.abs(dot(to, right)) > deep * tan * 1.7 || Math.abs(dot(to, cross(right, gaze))) > deep * tan) return false;
      const hit = this.world.frame.ray(view.position, at, (id) => id === part);
      return !hit || hit.t > len(to) - 12;
    };

    // What the story shows, and what carries it, it watches.
    if (state.shot || v.ride || v.run) return (this.why = 'watching'), { ...NO_HANDS, throttle: v.ride || v.run ? 1 : 0 };

    // An organ that breathes at it is answered with a held call, for as long as it takes it up.
    const breathes = p.ears.filter((e) => (e.asks > 0.5 || (e.hearing && e.id === this.called)) && dist(e.at, v.at) < CALLS).sort((a, b) => dist(a.at, v.at) - dist(b.at, v.at))[0];
    this.called = breathes?.id;
    if (breathes && (v.mode === 'seat' || sees(breathes.at, this.parts.get(breathes.id)))) return (this.why = 'it breathes'), { ...NO_HANDS, signal: true, aim: norm(sub(breathes.at, v.at)) };

    const seen = this.draws(state, p, sees);
    this.why = seen.why;
    return this.toward(state, seen.at);
  }

  /** The strongest thing in sight: where the Voyager looks, then what glows and asks, then what moves, then the sun. */
  private draws(state: MeridianState, p: ReturnType<typeof picture>, sees: (at: Vec3, part?: string) => boolean): { why: string; at: Vec3 } {
    const { at } = state.voyager;
    if (p.heed && p.heed.pull > 0.5) this.shown = { at: p.heed.at, until: p.time + REMEMBERS };
    if (this.shown && p.time < this.shown.until) return { why: 'the Voyager looks there', at: this.shown.at };
    const asks = p.ears.find((e) => e.asks > 0.3 && sees(e.at, this.parts.get(e.id)));
    if (asks) return { why: 'it glows', at: asks.at };
    if (p.ray > 0.5) {
      const lit = p.ears.find((e) => e.id === 'drive')!;
      if (sees(lit.at)) return { why: 'the sun is thrown on it', at: lit.at };
    }
    const foot = bayPoint(RIBS[ROUTE_RIB]!, 0, 20);
    if (p.people.beings.some((b) => b.tilt > 45 * DEG && dist(b.look, foot) < 1)) {
      const worn = [bayPoint(RIBS[ROUTE_RIB]!, 0, 8), ribHead(ROUTE_RIB)];
      if (worn.some((q) => sees(q))) return { why: 'the worn way they lean to', at: worn[0]! };
    }
    for (const { id, points } of this.airs) {
      if (id === 'leap' ? !p.leap : p.lulled.has(id)) continue;
      const ahead = points.filter((q) => sees(q) && dist(q, at) > 40).sort((a, b) => dist(a, at) - dist(b, at))[0];
      if (ahead) return { why: 'the wind', at: ahead };
    }
    const { sun } = this.world.plan;
    return { why: 'the light', at: { x: at.x + sun!.x * 1000, y: 0, z: at.z + sun!.z * 1000 } };
  }

  private toward({ voyager: v }: MeridianState, to: Vec3): Hands {
    const off = wrap(Math.atan2(-(to.x - v.at.x), -(to.z - v.at.z)) - v.yaw);
    const flat = Math.hypot(to.x - v.at.x, to.z - v.at.z);
    const steer = Math.abs(off) < 0.06 ? 0 : -Math.sign(off) * Math.min(1, Math.abs(off) * 1.6);
    // It slows for what it is about to reach, and for a sharp turn.
    const fast = Math.hypot(v.vel.x, v.vel.z);
    // It pushes and nothing comes of it: it jumps.
    this.pushed = fast < 1 && Math.abs(off) < 0.3 ? this.pushed + SLOW : 0;
    if (this.pushed > 2) return (this.pushed = 0), { ...NO_HANDS, steer, throttle: 1, leap: true };
    return { ...NO_HANDS, steer, throttle: flat < 45 && fast > flat * 0.6 ? -0.5 : Math.abs(off) > 1.1 ? 0.35 : 1 };
  }
}
