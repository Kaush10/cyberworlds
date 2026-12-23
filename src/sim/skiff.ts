import { clamp, damp, lerp, smoothstep, spring, stepSpring, wrapAngle, type Spring } from './math';
import { newHit, type Hit } from './solids';

/**
 * The small boat of the second beginning: low, close and slow enough to thread a canal quarter. A pure function
 * of its state, the pilot's hands and the water, stepped on the game's fixed clock.
 */

/** What the pilot's hands ask for this instant. */
export interface Helm {
  /** -1 left .. 1 right. */
  steer: number;
  /** -1 back water .. 1 row. A press past a half starts a stroke. */
  throttle: number;
  /** Held: leap from the water, then glide for as long as it is held. */
  leap: boolean;
  /** Held: the sail fills for a short surge. */
  surge: boolean;
}

/** The world as the hull feels it. */
export interface Waters {
  water(x: number, z: number): number;
  /** Distance from a point to the nearest stone, with the normal pointing away from it. */
  solid(x: number, y: number, z: number, out: Hit): Hit;
  /** Highest top under (x, z) the hull at height y could stand on: water, a pier, a roof. */
  floor(x: number, z: number, y: number): number;
  /** Rising air at a point, m/s. */
  lift(x: number, y: number, z: number): number;
  /** How fast the water itself flows at (x, z). */
  current(x: number, z: number, out: { x: number; z: number }): { x: number; z: number };
}

/** A feel: everything that makes calm, lively and daring different. Speeds in m/s, rates in 1/s, angles in radians. */
export interface Tuning {
  name: string;
  /** Speed with the row key held, and with strokes landed on the beat. */
  cruise: number;
  rhythmCruise: number;
  /** Peak speed of a surge, and how long the sail stays full. */
  surge: number;
  surgeSeconds: number;
  /** Seconds a stroke takes, and the share of the push that comes in strokes rather than steadily. */
  stroke: number;
  pulse: number;
  /** Turn rate of a held key at cruise, and at full lock once the edge is dug in. */
  turn: number;
  lockTurn: number;
  /** How fast the turn rate answers the helm. */
  bite: number;
  /** Lean in a held turn and at full lock. */
  lean: number;
  lockLean: number;
  /** How fast sideways slip dies, flat and with the edge in. */
  grip: number;
  edgeGrip: number;
  /** Seconds a turn must be held before the edge digs in. */
  digIn: number;
  /** Drag, so a released boat coasts and settles: per second, per metre, and a constant. */
  drag: { linear: number; quad: number; still: number };
  /** Vertical speed of a leap, sink of a glide, climb in rising air. */
  leap: number;
  sink: number;
  /** The slowest a glide ever goes: no stall. */
  glideFloor: number;
}

export interface Pilot {
  /** Weight shifted into the turn, radians of the body. */
  lean: Spring;
  /** Where the head looks, radians from the bow, positive left. */
  look: Spring;
  /** 0 standing tall, 1 crouched to brace. */
  crouch: Spring;
}

export interface Skiff {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** 0 faces -Z, positive turns left. */
  yaw: number;
  yawRate: number;
  /** Positive banks left. */
  roll: Spring;
  pitch: Spring;
  /** Eased helm. */
  steer: number;
  /** Seconds the turn has been held one way. */
  held: number;
  /** 0..1, how deep the edge is dug in. */
  edge: number;
  /** Stroke in progress: 0..1 through it, or past 1 between strokes. */
  stroke: number;
  /** Seconds since the last stroke ended. */
  wait: number;
  /** A press came early and waits for the end of this stroke. */
  queued: boolean;
  /** 0..1, how well recent strokes kept time. Never shown; felt as speed. */
  rhythm: number;
  /** Seconds of surge left, and seconds until the sail can fill again. */
  surging: number;
  cooling: number;
  /** Seconds in the air, 0 on the water. */
  air: number;
  /** 0 folded .. 1 wing open. */
  glide: Spring;
  /** 0..1 spray thrown by the hull this instant. */
  spray: number;
  /** 0..1 how strongly the current carries the boat. */
  rush: number;
  pilot: Pilot;
  /** Last hands, for presses. */
  last: { row: boolean; leap: boolean; surge: boolean };
}

export type SkiffEvent =
  | { kind: 'stroke'; power: number }
  | { kind: 'leap'; amount: number }
  | { kind: 'splash'; amount: number }
  | { kind: 'graze'; amount: number }
  | { kind: 'surge' };

/** Height of the keel above the water when afloat. */
export const RIDE = 0.12;
/** The hull feels stone through three spheres along its keel. */
const HULL = { radius: 0.8, reach: 1.45, up: 0.7 };
const GRAVITY = 15;
/** Share of a stroke that pushes; the rest is the glide back to the catch. */
const DRIVE = 0.42;
const MEAN_PULSE = DRIVE * (2 / Math.PI);
/** A press this late in a stroke, or this soon after one, is on the beat. */
const BEAT = { late: 0.68, after: 0.32 };
/** 1/s: how briskly the hull may close on stone. */
const CUSHION = 5;

const hit = newHit();
const flow = { x: 0, z: 0 };

export function newSkiff(x: number, z: number, yaw: number, water = 0): Skiff {
  return {
    x, y: water + RIDE, z, vx: 0, vy: 0, vz: 0, yaw, yawRate: 0,
    roll: spring(0), pitch: spring(0), steer: 0, held: 0, edge: 0,
    stroke: 2, wait: 9, queued: false, rhythm: 0, surging: 0, cooling: 0,
    air: 0, glide: spring(0), spray: 0, rush: 0,
    pilot: { lean: spring(0), look: spring(0), crouch: spring(0) },
    last: { row: false, leap: false, surge: false },
  };
}

const dragOf = (t: Tuning, u: number): number => {
  const s = Math.abs(u);
  return Math.sign(u) * (t.drag.linear * s + t.drag.quad * s * s + t.drag.still * smoothstep(0, 0.6, s));
};

/** Steady push and stroke peak that hold `cruise` with the key held, and the bonus a stroke on the beat earns. */
function engine(t: Tuning): { base: number; peak: number; bonus: number } {
  const d = dragOf(t, t.cruise);
  const base = (1 - t.pulse) * d;
  const peak = (t.pulse * d) / MEAN_PULSE;
  // Strokes on the beat come a third sooner and push harder; together they hold the rhythm cruise.
  const quicker = 1 / (BEAT.late + 0.08);
  const bonus = (dragOf(t, t.rhythmCruise) - base) / (t.pulse * d * quicker) - 1;
  return { base, peak, bonus };
}
const engines = new WeakMap<Tuning, ReturnType<typeof engine>>();
const engineOf = (t: Tuning) => engines.get(t) ?? (engines.set(t, engine(t)), engines.get(t)!);

export function stepSkiff(s: Skiff, helm: Helm, w: Waters, t: Tuning, dt: number, emit: (e: SkiffEvent) => void): void {
  const fx = () => -Math.sin(s.yaw);
  const fz = () => -Math.cos(s.yaw);
  const row = helm.throttle > 0.5;
  const pressRow = row && !s.last.row;
  const pressLeap = helm.leap && !s.last.leap;
  const pressSurge = helm.surge && !s.last.surge;
  s.last.row = row;
  s.last.leap = helm.leap;
  s.last.surge = helm.surge;

  const floor = w.floor(s.x, s.z, s.y + 0.5);
  const afloat = s.air === 0;
  w.current(s.x, s.z, flow);
  const carried = afloat ? 1 : 0;
  const cx = flow.x * carried;
  const cz = flow.z * carried;
  s.rush = damp(s.rush, smoothstep(2, 8, Math.hypot(flow.x, flow.z)) * carried, 2, dt);

  // Strokes. A held key rows on its own; a press on the beat rows sooner and harder, and the boat remembers it.
  const eng = engineOf(t);
  if (s.stroke < 1) {
    s.stroke += dt / t.stroke;
    if (s.stroke >= 1) s.wait = 0;
  } else {
    s.wait += dt;
    if (s.wait > 0.9) s.rhythm = damp(s.rhythm, 0, 0.8, dt);
  }
  const start = (onBeat: boolean, fresh: boolean) => {
    s.rhythm = onBeat ? Math.min(1, s.rhythm + 0.25) : fresh ? s.rhythm * 0.6 : s.rhythm * 0.93;
    s.stroke = 0;
    s.queued = false;
    emit({ kind: 'stroke', power: 1 + eng.bonus * s.rhythm });
  };
  if (pressRow) {
    if (s.stroke >= 1) start(s.wait < BEAT.after, s.wait >= BEAT.after);
    else if (s.stroke >= BEAT.late) start(true, false);
    else {
      s.queued = true;
      s.rhythm = Math.max(0, s.rhythm - 0.12);
    }
  } else if (s.stroke >= 1 && (s.queued || (row && afloat))) start(false, false);

  // Speed through the water, along and across the hull.
  let rx = s.vx - cx;
  let rz = s.vz - cz;
  let u = rx * fx() + rz * fz();
  let side = rx * -fz() + rz * fx();
  let push = 0;
  if (afloat) {
    if (s.stroke < DRIVE) push += eng.peak * Math.sin((Math.PI * s.stroke) / DRIVE) * (1 + eng.bonus * s.rhythm) * (s.stroke < 1 ? 1 : 0);
    if (row || s.stroke < 1) push += eng.base * clamp(helm.throttle, 0.5, 1);
    if (helm.throttle < -0.5) push += u > 0.5 ? -7 : u > -3 ? -3 : 0;
  }
  if (pressSurge && s.cooling <= 0) {
    s.surging = t.surgeSeconds;
    s.cooling = t.surgeSeconds + 2.4;
    emit({ kind: 'surge' });
  }
  s.cooling = Math.max(0, s.cooling - dt);
  if (s.surging > 0) {
    s.surging = Math.max(0, s.surging - dt);
    push += clamp((t.surge - u) * 3, 0, 18) + Math.max(dragOf(t, u) - dragOf(t, t.cruise), 0);
  }
  const drag = afloat ? dragOf(t, u) + s.edge * 1.2 * Math.sign(u) : 0.01 * u * Math.abs(u) * 0.2;
  u += (push - drag) * dt;
  if (!afloat && s.glide.value > 0.3 && u < t.glideFloor) u += (t.glideFloor - u) * 1.6 * dt;

  // Sideways slip dies by grip; part of what it carried comes back along the hull, so a carve keeps its way.
  const grip = afloat ? lerp(t.grip, t.edgeGrip, s.edge) : 2.5;
  const kept = side * Math.exp(-grip * dt);
  if (u > 0) u = Math.sqrt(u * u + (side * side - kept * kept) * 0.55);
  side = kept;
  s.vx = cx + fx() * u - fz() * side;
  s.vz = cz + fz() * u + fx() * side;

  // Heading. The first touch bites at once; a held turn builds; a full lock held digs the edge in and turns hardest.
  const want = clamp(helm.steer, -1, 1);
  s.steer = want;
  const way = Math.sign(want);
  s.held = Math.abs(want) > 0.5 && way === Math.sign(s.held || way) ? Math.abs(s.held) * way + dt * way : 0;
  const dig = Math.abs(want) > 0.85 ? smoothstep(t.digIn * 0.6, t.digIn * 1.4, Math.abs(s.held)) : 0;
  s.edge = damp(s.edge, dig * (afloat ? 1 : 0.6), dig > s.edge ? 5 : 3, dt);
  const speed = Math.hypot(s.vx - cx, s.vz - cz);
  // A boat at rest still swings on its oar; a fast one turns a little wider.
  const pace = lerp(0.45, 1, smoothstep(0, 5, speed)) * Math.sqrt(clamp(t.cruise / Math.max(speed, t.cruise), 0.55, 1));
  const rate = -want * lerp(t.turn, t.lockTurn, s.edge) * pace * (afloat ? 1 : 0.8);
  const unwinding = Math.abs(rate) < Math.abs(s.yawRate) && rate * s.yawRate >= 0;
  s.yawRate = damp(s.yawRate, rate, unwinding ? t.bite * 0.55 : t.bite, dt);
  s.yaw = wrapAngle(s.yaw + s.yawRate * dt);

  // Up and down: afloat, a leap, a glide that opens on one press from any height, rising air, a soft landing.
  const h = s.y - Math.max(floor, -1e9);
  const lift = w.lift(s.x, s.y, s.z);
  if (afloat) {
    if (pressLeap || (helm.leap && lift > 1)) {
      s.vy = Math.max(s.vy, t.leap);
      s.air = dt;
      emit({ kind: 'leap', amount: clamp(speed / t.surge, 0.3, 1) });
      s.pilot.crouch.velocity -= 3;
    } else {
      // Afloat the keel rides the surface on a stiff, critically damped spring.
      const k = 180;
      s.vy += (-k * (h - RIDE) - 2 * Math.sqrt(k) * s.vy) * dt;
      if (floor > w.water(s.x, s.z) + 0.05 && h < RIDE + 0.3) s.vy = Math.max(s.vy, 0);
    }
  }
  if (s.air > 0) {
    s.air += dt;
    const open = (helm.leap && (s.vy < 2 || s.air > 0.3)) || lift > 1.5 || (pressLeap && s.air > 0.05) ? 1 : 0;
    stepSpring(s.glide, open, 9, dt);
    const g = clamp(s.glide.value, 0, 1);
    s.vy -= GRAVITY * (1 - g) * dt;
    // Low over the water the wing rides its own cushion of air: a held leap skims on, the way a foil does.
    const rising = lift > 0.5 ? lift : -t.sink * lerp(0.25, 1, smoothstep(0.8, 3, h));
    s.vy = lerp(s.vy, damp(s.vy, rising, 2.6, dt), g);
    // However it comes down, the last metres are bounded by the height left: every landing is a settle, never a slap.
    if (s.vy < 0) s.vy = Math.max(s.vy, -(1.4 + 3.2 * Math.max(h - RIDE, 0)) - (1 - g) * 2);
    if (h <= RIDE + 0.02 && s.vy <= 0 && s.air > 0.12) {
      emit({ kind: 'splash', amount: clamp(-s.vy / 6 + speed / 40, 0.1, 1) });
      s.pilot.crouch.velocity += clamp(-s.vy, 1, 6) * 1.1;
      s.air = 0;
      s.vy = 0;
      s.y = floor + RIDE;
      s.vx = cx + (s.vx - cx) * 0.98;
      s.vz = cz + (s.vz - cz) * 0.98;
    }
  } else {
    stepSpring(s.glide, 0, 7, dt);
  }

  cushion(s, w, dt);
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.z += s.vz * dt;
  const grazed = slide(s, w, dt);
  if (grazed > 0.5) emit({ kind: 'graze', amount: clamp(grazed / 8, 0.1, 1) });
  const top = w.floor(s.x, s.z, s.y + 0.5);
  if (s.y < top + RIDE - 0.02 && s.air > 0) s.y = top + RIDE;
  if (s.air === 0 && s.y - top > RIDE + 0.6 && s.vy <= 0) s.air = dt;
  if (s.y < top) {
    s.y = top;
    s.vy = Math.max(s.vy, 0);
  }

  // The hull leans into the turn it is asked for and the one it makes, deeper with the edge in.
  const leanFor = clamp((s.yawRate * Math.max(speed, 4)) / (t.turn * t.cruise), -1.4, 1.4) * t.lean;
  const anticipate = -want * t.lean * 0.35;
  const bank = clamp(leanFor + anticipate + Math.sign(s.yawRate) * s.edge * (t.lockLean - t.lean), -t.lockLean, t.lockLean) * (s.air > 0 ? 1.3 : 1);
  stepSpring(s.roll, bank, 11, dt);
  const strokePush = s.stroke < DRIVE ? Math.sin((Math.PI * s.stroke) / DRIVE) : 0;
  const bow = afloat ? strokePush * 0.035 + (s.surging > 0 ? 0.07 : 0) - s.edge * 0.02 : Math.atan2(s.vy, Math.max(speed, 6)) * 0.6;
  stepSpring(s.pitch, bow, 7, dt);
  s.spray = clamp(s.edge * smoothstep(4, 14, speed) + (s.surging > 0 ? 0.6 : 0) + s.rush * 0.5, 0, 1) * (afloat ? 1 : 0);

  // The pilot: weight into the turn, eyes into it before the hull, a crouch for the push, a brace for the landing.
  const p = s.pilot;
  stepSpring(p.lean, clamp(s.yawRate * speed * 0.03, -0.45, 0.45) + Math.sign(s.yawRate) * s.edge * 0.15, 9, dt);
  stepSpring(p.look, clamp(-want * 0.55 + s.yawRate * 0.25, -0.8, 0.8), 14, dt);
  stepSpring(p.crouch, (s.surging > 0 ? 0.55 : 0) + strokePush * 0.25 + s.edge * 0.25 + (s.air > 0 ? 0.15 * (1 - s.glide.value) : 0), 8, dt);
}

/** Wind rings and gusts: the wind takes the boat at least this fast along `dir`, and opens the wing. */
export function gust(s: Skiff, dx: number, dy: number, dz: number, speed: number, up: number): void {
  const l = Math.hypot(dx, dy, dz) || 1;
  const along = (s.vx * dx + s.vy * dy + s.vz * dz) / l;
  const add = Math.max(speed - along, 0);
  s.vx += (dx / l) * add;
  s.vy += (dy / l) * add;
  s.vz += (dz / l) * add;
  s.vy = Math.max(s.vy, up);
  if (s.air === 0) s.air = 1 / 120;
  s.glide.value = Math.max(s.glide.value, 0.6);
}

/**
 * The hull may close on stone no faster than it could stop in 1/CUSHION seconds, so steering into a quay becomes a
 * firm, short lean on it that starts from nothing. What it sheds against the face it keeps along it.
 */
function cushion(s: Skiff, w: Waters, dt: number): void {
  const speed = Math.hypot(s.vx, s.vz);
  if (speed < 0.5) return;
  const ux = s.vx / speed;
  const uz = s.vz / speed;
  const reach = speed / CUSHION + HULL.reach + HULL.radius;
  w.solid(s.x + ux * reach * 0.5, s.y + HULL.up, s.z + uz * reach * 0.5, hit);
  if (hit.distance > reach * 0.5 + HULL.radius || hit.ny > 0.7) return;
  const flat = Math.hypot(hit.nx, hit.nz) || 1;
  const nx = hit.nx / flat;
  const nz = hit.nz / flat;
  w.solid(s.x, s.y + HULL.up, s.z, hit);
  const room = Math.max(hit.distance - HULL.radius - HULL.reach * Math.abs(ux * nx + uz * nz), 0);
  const closing = -(s.vx * nx + s.vz * nz);
  const press = closing - CUSHION * room;
  if (press <= 0) return;
  const give = 1 - Math.exp(-30 * dt);
  s.vx += nx * press * give;
  s.vz += nz * press * give;
  keepPace(s, speed, 1 - (closing / speed) ** 2);
}

/** Speed shed against stone comes back along it as far as the touch was glancing: 0 head on, 1 along the face. */
function keepPace(s: Skiff, before: number, glancing: number): void {
  const after = Math.hypot(s.vx, s.vz);
  if (after < 0.5) return;
  const keep = 1 + (before / after - 1) * 0.9 * clamp(glancing, 0, 1);
  s.vx *= keep;
  s.vz *= keep;
}

/** Resolves stone after the move along the keel, and turns the bow along a face it slides on. Returns m/s shed. */
function slide(s: Skiff, w: Waters, dt: number): number {
  const before = Math.hypot(s.vx, s.vz);
  let shed = 0;
  let touch = 0;
  let tx = 0;
  let tz = 0;
  for (let pass = 0; pass < 2; pass++)
    for (const at of [HULL.reach, 0, -HULL.reach]) {
      const px = s.x - Math.sin(s.yaw) * at;
      const pz = s.z - Math.cos(s.yaw) * at;
      w.solid(px, s.y + HULL.up, pz, hit);
      const depth = HULL.radius - hit.distance;
      if (depth <= 0) continue;
      let { nx, ny, nz } = hit;
      if (ny > 0.7) continue;
      if (ny < -0.5) {
        // The underside of a bridge: duck under it.
        s.y -= depth;
        s.vy = Math.min(s.vy, 0);
        continue;
      }
      const flat = Math.hypot(nx, nz) || 1;
      nx /= flat;
      nz /= flat;
      ny = 0;
      s.x += nx * depth;
      s.z += nz * depth;
      const into = s.vx * nx + s.vz * nz;
      if (into < 0) {
        s.vx -= nx * into * 1.05;
        s.vz -= nz * into * 1.05;
        shed += -into;
      }
      touch = Math.max(touch, depth);
      tx = -nz;
      tz = nx;
    }
  if (touch === 0) return 0;
  const after = Math.hypot(s.vx, s.vz);
  const along = before > 0.5 && after > 0.5 ? Math.abs((s.vx * tx + s.vz * tz) / after) : 0;
  keepPace(s, before, along * along);
  // The bow comes round along the face, the way it faces now, so the slide follows the quay.
  const face = Math.atan2(-tx, -tz);
  let off = wrapAngle(face - s.yaw);
  if (Math.abs(off) > Math.PI / 2) off = wrapAngle(off + Math.PI);
  s.yaw = wrapAngle(s.yaw + off * clamp(touch * 12, 0, 1) * 3 * dt);
  return shed;
}
