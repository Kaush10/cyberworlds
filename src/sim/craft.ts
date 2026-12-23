import type { FlowSample } from './flow';
import { clamp, damp, lerp, smoothstep, spring, stepSpring, wrapAngle, type Vec3 } from './math';
import { newHit, type Hit } from './solids';

/** What the pilot asks for, whatever device it came from. */
export interface Intent {
  /** -1 left, 1 right. */
  steer: number;
  /** -1 brake, 1 full ahead. */
  throttle: number;
  /** 0..1. */
  ascend: number;
  /** 0..1. Dives in the air, tucks low for speed on the water. */
  dive: number;
}

export interface Craft extends Vec3 {
  vx: number;
  vy: number;
  vz: number;
  /** 0 faces -Z. Positive turns left. */
  yaw: number;
  yawRate: number;
  pitch: number;
  /** Positive banks left. */
  roll: number;
  rollRate: number;
  /** 0 wings folded, 1 fully spread. */
  unfurl: number;
  unfurlRate: number;
  /** 1 while the hull rides its supporting surface, 0 in the air. Never steps. */
  skim: number;
  height: number;
  /** Seconds since leaving the surface, 0 while riding it. */
  airTime: number;
  /** Eased climb command, m/s. Keys are on or off; the hull never feels them that way. */
  climb: number;
  /** Eased steer and throttle commands. */
  steer: number;
  drive: number;
  /** Recent peak sink rate, which sizes the splash on touchdown. */
  plunge: number;
}

/** The world as the hull feels it at this instant. */
export interface Surroundings {
  /** Height of water or land. */
  support(x: number, z: number): number;
  /** Height of the land above the still sea, negative where it is under water. */
  land(x: number, z: number): number;
  flow: FlowSample;
  /** Signed distance to the nearest stone, skipping anything further than `reach`. */
  stone(x: number, y: number, z: number, reach: number, out: Hit): Hit;
}

export type CraftEvent = { kind: 'launch'; amount: number } | { kind: 'splash'; amount: number };

export const HULL_RADIUS = 2.6;
export const RIDE_HEIGHT = 0.42;
/** Lower than this above the surface, the hull is on the water. */
const AFLOAT = 1;
/** The hull's stone sphere sits above its keel, so it rests on a flat top at ride height. */
const KEEL = HULL_RADIUS - RIDE_HEIGHT;

/** `carve` is the most sideways acceleration a full turn asks of the hull, m/s², so the arc widens with speed. */
const SKIM = { cruise: 36, tuck: 50, grip: 2.7, turnSlow: 1.35, turnFast: 0.95, carve: 30 };
const SOAR = { glide: 27, cruise: 44, brake: 17, grip: 1.9, turnSlow: 1.25, turnFast: 0.85, carve: 38, climb: 15, dive: 30, sink: 1.8 };
const SUSPENSION = 62;
const FLARE = 1.75;
const HULL_REACH = 3;
/** Dry land under the keel: share of the cruising speed it costs, drag per second, and how it sheds the hull, m/s². */
const SAND = { slows: 0.5, drag: 0.8, slip: 14 };
/** 1/seconds: how briskly the hull may close on stone. */
const CUSHION = 4.5;
/** Metres of stone the hull hops without breaking its stride. Anything taller in its path is a wall. */
const HOP = 0.6;
/** The upward normal of the hull's touch on a ledge of that height. */
const LEDGE = 1 - HOP / HULL_RADIUS;
/** Metres above the keel the hull feels along its path, clear of the top it rides, and as much wider so it misses no graze. */
const FEELER = 0.15;
const GIRTH = HULL_RADIUS + 0.1;
/** The foil lifts off the water below it. Past this height only warm air climbs. */
const FOIL_CEILING = { fade: 48, end: 92 };
/** Response of the eased commands, 1/s. A released turn unwinds more gently than it bites, so the hull rolls out of it. */
const EASE = { steer: 20, drive: 6, climb: 5.5, yaw: 12, unwind: 6, roll: 12 };

const hit = newHit();
const high = newHit();
const lean = spring(0);
const dodge = { turn: 0, boxed: 0 };
const ground = { rise: 0, riseAhead: 0, slope: 0, list: 0 };

export function newCraft(x: number, y: number, z: number, yaw: number): Craft {
  return {
    x, y, z, yaw,
    vx: 0, vy: 0, vz: 0,
    yawRate: 0, pitch: 0, roll: 0, rollRate: 0,
    unfurl: 0, unfurlRate: 0,
    skim: 1, height: RIDE_HEIGHT, airTime: 0, climb: 0, steer: 0, drive: 0, plunge: 0,
  };
}

export function stepCraft(c: Craft, intent: Intent, world: Surroundings, dt: number, emit: (e: CraftEvent) => void): void {
  const { flow } = world;
  avoidStone(c, world, Math.hypot(c.vx, c.vz));
  c.steer = damp(c.steer, clamp(intent.steer, -1, 1), EASE.steer, dt);
  // Hemmed in by stone, the hull eases off the throttle the way a pilot would.
  c.drive = damp(c.drive, Math.min(clamp(intent.throttle, -1, 1), 1 - 2 * dodge.boxed), EASE.drive, dt);

  let fx = -Math.sin(c.yaw);
  let fz = -Math.cos(c.yaw);
  feelGround(c, world, fx, fz);
  const gap = c.height - RIDE_HEIGHT;
  // Warm air lifts spread wings, gathering as they open; a hull skimming past a thermal's foot stays on the water.
  const caught = smoothstep(0, 0.2, flow.liftStrength) * clamp(c.unfurl, 0, 1);
  stepVertical(c, intent, caught, gap, dt);

  const contact = 1 - smoothstep(0.25, 1.1, gap);
  c.skim = damp(c.skim, contact, 12, dt);
  c.plunge = Math.max(c.plunge * Math.exp(-0.9 * dt), -c.vy);
  if (c.airTime === 0 && c.skim < 0.3) {
    c.airTime = dt;
    emit({ kind: 'launch', amount: clamp(c.vy / 12, 0.2, 1) });
  } else if (c.airTime > 0 && c.skim > 0.7) {
    c.airTime = 0;
    emit({ kind: 'splash', amount: clamp(c.plunge / SOAR.dive, 0.08, 1) });
    c.plunge = 0;
  } else if (c.airTime > 0) {
    c.airTime += dt;
  }

  const speed = Math.hypot(c.vx, c.vz);
  const turn = stepHeading(c, world, speed, dt);
  fx = -Math.sin(c.yaw);
  fz = -Math.cos(c.yaw);
  const diving = clamp(-c.climb / SOAR.dive, 0, 1);
  stepSpeed(c, world, diving, fx, fz, dt);

  const riding = 1 - diving;
  if (caught > 0) c.vy += (flow.lift - c.vy) * Math.min(1, 2.2 * flow.liftStrength * dt) * riding * caught;
  if (flow.edge > 0) {
    c.vx += flow.homeX * flow.edge * 34 * dt;
    c.vz += flow.homeZ * flow.edge * 34 * dt;
  }

  cushionStone(c, world, dt);
  c.x += c.vx * dt;
  c.y += c.vy * dt;
  c.z += c.vz * dt;
  slideAlongStone(c, world, dt);

  // The hull leans for the turn it is being asked for, so the lean leads the heading into a turn, and rolls out with
  // the heading as the turn unwinds.
  const forward = Math.max(c.vx * fx + c.vz * fz, 14);
  const carving = Math.abs(turn) >= Math.abs(c.yawRate) ? turn : c.yawRate;
  const bank = clamp((carving * forward) / 42, -1, 1) * lerp(0.98, 0.5, c.skim) + ground.list;
  lean.value = c.roll;
  lean.velocity = c.rollRate;
  stepSpring(lean, bank, EASE.roll, dt);
  c.roll = lean.value;
  c.rollRate = lean.velocity;
  c.pitch = damp(c.pitch, Math.atan2(c.vy, forward) * 0.82 * (1 - c.skim) + Math.atan(ground.slope) * c.skim, 6, dt);

  const spread = c.airTime > 0.12 || (intent.ascend > 0.3 && c.airTime > 0) ? 1 : 0;
  const open = 3.4;
  c.unfurlRate += (open * open * (spread - c.unfurl) - 2 * open * c.unfurlRate) * dt;
  c.unfurl += c.unfurlRate * dt;
}

/**
 * Height, slope and list of whatever the hull rides on: water and land under bow, keel, stern and beam,
 * or a stone top under the keel. Sets `c.height` and fills `ground`.
 */
function feelGround(c: Craft, world: Surroundings, fx: number, fz: number): void {
  // At speed the hull planes across the chop, feeling the swell over a longer reach.
  const reach = HULL_REACH + 0.15 * Math.hypot(c.vx, c.vz);
  const bow = world.support(c.x + fx * reach, c.z + fz * reach);
  const keel = world.support(c.x, c.z);
  const stern = world.support(c.x - fx * reach, c.z - fz * reach);
  const port = world.support(c.x + fz * 1.8, c.z - fx * 1.8);
  const starboard = world.support(c.x - fz * 1.8, c.z + fx * 1.8);
  let surface = (bow + stern) / 2;
  let slope = (bow - stern) / (2 * reach);
  // Whichever is steeper, the whole hull or its forward half, so a surface rising to meet the hull is felt early.
  let ahead = Math.max(slope, (bow - keel) / reach);
  let list = Math.atan2(starboard - port, 3.6);

  // Felt from the keel and from a little below it, so a wall beside the hull never hides the top it rides on.
  const keelTop = topUnder(world, c.x, c.y + KEEL, c.z, surface, hit);
  const lowTop = topUnder(world, c.x, c.y + KEEL - 1.6, c.z, surface, high);
  const stone = Math.max(keelTop, lowTop);
  const top = lowTop > keelTop ? c.y + KEEL - 1.6 - high.distance : c.y + KEEL - hit.distance;
  if (stone > 0) {
    // Tops ride flat. Their rounded edges are not ramps, so the hull rolls over them without being flung.
    surface = lerp(surface, Math.max(surface, top), stone);
    slope *= 1 - stone;
    ahead *= 1 - stone;
    list *= 1 - stone;
  }
  c.height = c.y - surface;
  const forward = c.vx * fx + c.vz * fz;
  ground.rise = slope * forward;
  ground.riseAhead = ahead * forward;
  ground.slope = slope;
  ground.list = list * c.skim;
}

/** How surely a stone top above the water lies under a point; the top is `y - h.distance`. */
function topUnder(world: Surroundings, x: number, y: number, z: number, surface: number, h: Hit): number {
  world.stone(x, y, z, HULL_RADIUS + 8, h);
  const top = y - h.distance;
  return smoothstep(0.7, 0.92, h.ny) * (1 - smoothstep(HULL_RADIUS + 3, HULL_RADIUS + 8, h.distance)) * smoothstep(surface - 1, surface + 1, top);
}

function stepVertical(c: Craft, intent: Intent, lifted: number, gap: number, dt: number): void {
  const { rise: surfaceRise, riseAhead } = ground;
  const authority = 1 - smoothstep(FOIL_CEILING.fade, FOIL_CEILING.end, c.y);
  const rise = intent.ascend * SOAR.climb * authority;
  const sink = -SOAR.sink * (1 - lifted) * (1 - intent.ascend * 0.7);
  const wanted = intent.dive > intent.ascend ? -SOAR.dive * intent.dive : intent.ascend > 0 ? rise + sink * (1 - authority) : sink;
  c.climb = damp(c.climb, wanted, EASE.climb, dt);
  const diving = clamp(-c.climb / SOAR.dive, 0, 1);

  // Near the surface and not climbing, the hull is drawn down onto it instead of floating.
  const hug = (1 - smoothstep(2.5, 4, gap)) * (1 - smoothstep(0, 3, c.climb)) * (1 - lifted);
  const wish = lerp(c.climb, Math.min(c.climb, surfaceRise - gap * 3), hug);
  // Close to the surface the sink rate is bounded by the height left, which turns every dive into a swoop.
  // The bound takes over softly, and its own decay is fed forward so the hull follows it exactly.
  const flare = riseAhead - gap * FLARE - 0.7;
  const flaring = smoothstep(-6, 6, flare - wish);
  const target = lerp(wish, flare, flaring);
  const air = clamp((target - c.vy) * 6 - FLARE * (c.vy - riseAhead) * flaring, -15 - 22 * diving, 40);

  // Critically damped against the moving surface, so the hull settles without a bounce. A climb hands the hull
  // from the water to the wing as it builds, so lifting off is one smooth breath.
  // The catch is firm but never a slap: a hard arrival dips the hull deeper instead.
  const water = clamp(-SUSPENSION * gap - 2 * Math.sqrt(SUSPENSION) * (c.vy - surfaceRise), -25, 25);
  const buoyed = (1 - smoothstep(-0.05, 0.35, gap)) * (1 - smoothstep(0, 4, c.climb));
  c.vy += lerp(air, water, buoyed) * dt;
}

/** Turns toward the pilot's wish, bent around stone ahead. Returns the turn rate asked for. */
function stepHeading(c: Craft, world: Surroundings, speed: number, dt: number): number {
  const water = lerp(SKIM.turnSlow, SKIM.turnFast, smoothstep(8, 45, speed));
  const air = lerp(SOAR.turnSlow, SOAR.turnFast, smoothstep(26, 46, speed));
  // An open throttle washes over the rudder, so a hull stopped against stone can still swing its nose clear.
  const rudder = Math.max(smoothstep(-4, 6, speed), clamp(c.drive, 0, 1));
  const authority = Math.min(lerp(air, water, c.skim), lerp(SOAR.carve, SKIM.carve, c.skim) / Math.max(speed, 1)) * rudder;
  // The nudge around stone yields to the pilot's own steering, entirely so once the hull has slowed.
  const yielded = 1 - Math.abs(c.steer) * lerp(1, 0.6, smoothstep(3, 12, speed));
  let rate = -c.steer * authority + dodge.turn * yielded;
  const { flow } = world;
  if (flow.edge > 0) {
    const home = Math.atan2(-flow.homeX, -flow.homeZ);
    rate += clamp(wrapAngle(home - c.yaw), -1, 1) * flow.edge * 1.1;
  }
  if (flow.current > 0) {
    const along = Math.atan2(-flow.dir.x, -flow.dir.z);
    const off = wrapAngle(along - c.yaw);
    if (Math.abs(off) < 1.2) rate += off * flow.current * 0.75 * (1 - Math.abs(c.steer) * 0.7) * smoothstep(1.2, 0.8, Math.abs(off));
  }
  const unwinding = rate * c.yawRate >= 0 && Math.abs(rate) < Math.abs(c.yawRate);
  c.yawRate = damp(c.yawRate, rate, unwinding ? EASE.unwind : EASE.yaw, dt);
  c.yaw = wrapAngle(c.yaw + c.yawRate * dt);
  return rate;
}

/**
 * Feels along the arc the hull is carving, a second ahead. Where that path meets stone the nose swings toward
 * the clearer side, early and gently, so the hull arrives alongside the stone instead of into it. `boxed` says
 * there is stone on every side.
 */
function avoidStone(c: Craft, world: Surroundings, speed: number): void {
  dodge.turn = 0;
  dodge.boxed = 0;
  const reach = clamp(speed * 1.1, 10, 60);
  const y = c.y + KEEL;
  const course = speed > 3 ? Math.atan2(-c.vx, -c.vz) : c.yaw;
  const clearance = (along: number, angle: number) => {
    const a = course + (c.yawRate * along) / Math.max(speed, 6) / 2 + angle;
    world.stone(c.x - Math.sin(a) * along, y, c.z - Math.cos(a) * along, along + HULL_RADIUS, hit);
    // A flat top below is somewhere to land, not something to dodge.
    return hit.distance - HULL_RADIUS + smoothstep(0.4, 0.7, hit.ny) * 20;
  };
  let threat = 0;
  for (let k = 1; k <= 4; k++) threat = Math.max(threat, (1 - smoothstep(1, 8, clearance((reach * k) / 4, 0))) * (1.1 - k * 0.05));
  if (threat === 0) return;
  const left = clearance(reach, 0.5);
  const right = clearance(reach, -0.5);
  dodge.turn = threat * clamp((left - right) / 2 + 1, -1, 1) * 2.4;
  // Only a hull with way on needs reining in; from rest the throttle always answers, so no pocket can hold it.
  dodge.boxed = threat * (1 - smoothstep(2, 10, Math.max(left, right))) * smoothstep(4, 12, speed);
}

function stepSpeed(c: Craft, world: Surroundings, diving: number, fx: number, fz: number, dt: number): void {
  const { flow } = world;
  const sand = smoothstep(0.1, 0.9, world.land(c.x, c.z)) * c.skim;
  let ahead = c.vx * fx + c.vz * fz;
  let side = c.vx * -fz + c.vz * fx;

  const drive = Math.max(c.drive, 0);
  const brake = Math.max(-c.drive, 0);
  const water = drive * lerp(SKIM.cruise, SKIM.tuck, diving) * (1 - SAND.slows * sand);
  // Climbing spends speed on height, so a long climb is a slow, deep breath.
  // A held turn bleeds speed too, which keeps a spiral tight.
  const climbing = Math.max(smoothstep(2, 16, c.vy), Math.abs(c.steer) * 0.5);
  const air = lerp(lerp(lerp(SOAR.glide, SOAR.cruise, drive), SOAR.glide, climbing), SOAR.brake, brake);
  // Only spread wings hold the hull to flying speed; a hop off a crest is still the water's business.
  const target = lerp(water, air, (1 - c.skim) * clamp(c.unfurl, 0, 1)) + flow.push * (1 - brake);
  const thrust = ahead < target ? Math.min((target - ahead) * 1.1, 21) : (target - ahead) * lerp(0.16, 0.34 + brake * 1.6 + SAND.drag * sand, c.skim);
  ahead += thrust * dt;
  // Diving trades height for speed, climbing pays a little back.
  ahead += -c.vy * (c.vy < 0 ? 0.42 : 0.16) * (1 - c.skim) * dt;

  // Carving turns sideways slip into forward speed instead of scrubbing it off.
  const kept = side * Math.exp(-lerp(SOAR.grip, SKIM.grip, c.skim) * dt);
  ahead = Math.sign(ahead) * Math.sqrt(ahead * ahead + (side * side - kept * kept) * 0.82);
  side = kept;

  c.vx = fx * ahead - fz * side;
  c.vz = fz * ahead + fx * side;
  if (sand > 0) {
    // A hull run up a beach slips back down it until it floats.
    const gx = world.land(c.x + 8, c.z) - world.land(c.x - 8, c.z);
    const gz = world.land(c.x, c.z + 8) - world.land(c.x, c.z - 8);
    const slip = (SAND.slip * sand * dt) / (Math.hypot(gx, gz) + 0.2);
    c.vx -= gx * slip;
    c.vz -= gz * slip;
  }
  if (flow.current > 0) {
    // The current takes a drifting or crossing hull along with it, up to the speed a hull running with it would have.
    const along = c.vx * flow.dir.x + c.vz * flow.dir.z;
    const pull = 10.4 * flow.current * (1 - brake) * clamp((target - along) / 12, 0, 1) * dt;
    c.vx += flow.dir.x * pull;
    c.vz += flow.dir.z * pull;
    c.vy += (flow.dir.y * Math.max(ahead, 0) - c.vy) * Math.min(1, flow.current * 1.6 * dt) * (1 - c.skim) * (1 - diving);
  }
}

/**
 * The hull may close on stone no faster than it could stop in 1/CUSHION seconds, so even a strike the pilot steers
 * into becomes a firm shove that starts from nothing instead of a one-frame jolt. The stone nearest a hull is often the
 * top it rides or the wall it slides up, which hides the step or the overhang ahead, so the hull feels along its path
 * and sheds speed against each face it meets there. A low ledge is hopped.
 */
function cushionStone(c: Craft, world: Surroundings, dt: number): void {
  const give = 1 - Math.exp(-45 * dt);
  const speed = Math.hypot(c.vx, c.vy, c.vz);
  const ux = c.vx / Math.max(speed, 1e-6);
  const uy = c.vy / Math.max(speed, 1e-6);
  const uz = c.vz / Math.max(speed, 1e-6);
  const reach = speed / CUSHION + HULL_RADIUS;
  let metX = 0;
  let metZ = 0;
  for (let along = 0; along < reach; along += Math.max(hit.distance - GIRTH, 0.25)) {
    world.stone(c.x + ux * along, c.y + KEEL + FEELER + uy * along, c.z + uz * along, GIRTH + reach, hit);
    if (hit.distance > GIRTH) continue;
    // Felt from above the keel, a ledge is met a little later than the hull itself will meet it, and seems flatter.
    const ny = hit.ny - FEELER / HULL_RADIUS;
    if (Math.abs(ny) > LEDGE && !(ny < 0 && c.height < AFLOAT)) {
      const up = Math.sign(ny);
      c.vy += up * Math.max(-c.vy * up - CUSHION * Math.max(-uy * up * along, 0), 0) * give;
      continue;
    }
    const flat = Math.hypot(hit.nx, hit.nz);
    const nx = flat > 0.3 ? hit.nx / flat : -ux;
    const nz = flat > 0.3 ? hit.nz / flat : -uz;
    if (nx * metX + nz * metZ > 0.9) continue;
    const late = halfWidth(ny) - halfWidth(hit.ny);
    const closing = -(c.vx * nx + c.vz * nz);
    const press = closing - CUSHION * Math.max(-(ux * nx + uz * nz) * along - late, 0);
    if (press <= 0) continue;
    metX = nx;
    metZ = nz;
    const before = Math.hypot(c.vx, c.vz);
    c.vx += nx * press * give;
    c.vz += nz * press * give;
    keepPace(c, before, 1 - (closing / before) ** 2);
  }
}

/** Metres from the hull's middle out to where its round belly has this upward normal. */
const halfWidth = (ny: number): number => HULL_RADIUS * Math.sqrt(1 - clamp(ny, 0, 1) ** 2);

/** Speed lost against stone comes back along it as far as the touch was `glancing`: 0 head on, 1 along the face. */
function keepPace(c: Craft, before: number, glancing: number): void {
  const after = Math.hypot(c.vx, c.vz);
  if (after < 1) return;
  const keep = 1 + (before / after - 1) * 0.85 * glancing;
  c.vx *= keep;
  c.vz *= keep;
}

/**
 * Resolves stone after the move, a few passes so inner corners hold. Glancing contact keeps its speed. A ledge low
 * enough to hop lifts the hull over it in a breath, taking nothing from its way, instead of flinging it up.
 */
function slideAlongStone(c: Craft, world: Surroundings, dt: number): void {
  const { vx, vz } = c;
  let touched = false;
  for (let i = 0; i < 4; i++) {
    world.stone(c.x, c.y + KEEL, c.z, HULL_RADIUS + 1, hit);
    const depth = HULL_RADIUS - hit.distance;
    if (depth <= 0) break;
    if (hit.ny > LEDGE) {
      c.y += depth * (1 - Math.exp(-16 * dt));
      c.vy = Math.max(c.vy, 0);
      break;
    }
    let { nx, ny, nz } = hit;
    let out = depth;
    if (ny < 0 && c.height < AFLOAT) {
      // The water is a floor: an overhang turns a floating hull aside, or back the way it came, never under.
      const flat = Math.hypot(nx, nz);
      const speed = Math.max(Math.hypot(vx, vz), 1e-6);
      nx = flat > 0.3 ? nx / flat : -vx / speed;
      nz = flat > 0.3 ? nz / flat : -vz / speed;
      ny = 0;
      out /= Math.max(flat, 0.3);
    }
    c.x += nx * out;
    c.y += ny * out;
    c.z += nz * out;
    const into = c.vx * nx + c.vy * ny + c.vz * nz;
    if (into >= 0) continue;
    c.vx -= nx * into;
    c.vy -= ny * into;
    c.vz -= nz * into;
    touched = true;
  }
  if (!touched) return;
  const before = Math.hypot(vx, vz);
  const along = (c.vx * vx + c.vz * vz) / Math.max(before * Math.hypot(c.vx, c.vz), 1e-6);
  keepPace(c, before, along * along);
}
