import {
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  DoubleSide,
  DynamicDrawUsage,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
  Vector2,
} from 'three';
import type { Craft } from '../sim/craft';
import { clamp, smoothstep } from '../sim/math';
import { AIR_GLSL, airUniforms, DEPTH_GLSL } from './atmosphere';
import { LAYER, onLayer, type RenderContext } from './contract';

export const GRAVITY = -9.81;
/** The breeze thrown water drifts on, the same one the realm's low mist rides. */
export const WIND = new Vector2(1.3, 0.6);
/** Hull outline in its own frame: bow ahead of the centre, half beam, keel line. */
export const HULL = { bow: 3.3, beam: 0.78, keelFore: -1.6, keelAft: 3.6, keelY: -0.38, sternZ: 2.85 };

export interface Flight {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

/**
 * Carries a body `t` seconds along its path through the breeze: linear drag `k` toward the wind across,
 * and toward `lift / k` on the vertical (gravity for water, a slow rise for warm mist).
 */
export function fly(out: Flight, from: Flight, k: number, lift: number, t: number): Flight {
  const decay = Math.exp(-k * t);
  const reach = (1 - decay) / k;
  const fall = lift / k;
  const { x, y, z, vx, vy, vz } = from;
  out.x = x + WIND.x * t + (vx - WIND.x) * reach;
  out.y = y + fall * t + (vy - fall) * reach;
  out.z = z + WIND.y * t + (vz - WIND.y) * reach;
  out.vx = WIND.x + (vx - WIND.x) * decay;
  out.vy = fall + (vy - fall) * decay;
  out.vz = WIND.y + (vz - WIND.y) * decay;
  return out;
}

/** Air drag on a sheet of water, per second. */
export const SHEET_DRAG = 0.9;
/** A landing's wings burst up fast and hang: the air holds the torn, aerated water hard against climbing. */
export const CROWN_LIFT_DRAG = 2.3;
/** Seconds a fan carries water from the chine to the trailing edge where the last of it tears away. */
export const FAN_REACH = 0.46;
/** A fan's water keeps its run: the curl stays beside the hull that threw it instead of streaming back. */
export const FAN_RUN_DRAG = 0.3;

/** A landing: where and how hard the hull struck, and how it was moving. */
export interface Crown {
  born: number;
  x: number;
  z: number;
  water: number;
  fx: number;
  fz: number;
  vx: number;
  vz: number;
  amount: number;
  seed: number;
}

/** Seconds the hull keeps throwing water after it strikes, as it ploughs on and rises back onto the plane. */
export const crownThrow = (c: Crown) => 0.16 + 0.36 * c.amount;
/** Seconds until the last of the crown has fallen back and torn away. */
export const crownLife = (c: Crown) => crownThrow(c) + 0.5 + 0.5 * c.amount;

/**
 * One parcel of a landing's wing of water: thrown off the `side` chine `s` seconds after the strike, `v` of the way from
 * the slow water that clings to the hull (0) to the fast water that becomes the torn lip (1).
 * The strike throws the most; the hull keeps throwing as it ploughs on, and its speed carries the water with it, so the wings
 * stand up beside the hull for the chase camera to see instead of being left behind at the point of the strike.
 */
export function crownJet(c: Crown, side: number, s: number, v: number, out: Flight): Flight {
  const a = c.amount;
  const d = s / crownThrow(c);
  const strength = (0.65 + 0.35 * Math.exp(-4 * d)) * (1 - d * d * d);
  // The lip is ragged: some of it is thrown higher than the rest.
  const ragged = 1 + 0.14 * Math.sin(s * 37 + c.seed + side) + 0.08 * Math.sin(s * 91 + c.seed * 3);
  const full = (2.2 + 22 * a) * strength * ragged;
  const up = full * (0.1 + 0.9 * v);
  const outward = ((0.5 + 2.2 * a) * strength + 0.28 * full) * (0.25 + 0.75 * v);
  // The root runs on with the hull; the lip falls back a little.
  const keep = 0.9 - 0.22 * v;
  const ahead = 1.2 - 0.8 * v;
  const beam = HULL.beam + 0.1;
  out.x = c.x + c.vx * s + c.fx * ahead - c.fz * side * beam;
  out.y = c.water;
  out.z = c.z + c.vz * s + c.fz * ahead + c.fx * side * beam;
  out.vx = c.vx * keep - c.fz * side * outward;
  out.vy = up;
  out.vz = c.vz * keep + c.fx * side * outward;
  return out;
}

const thrown: Flight = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
const rising: Flight = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };

/** Like `fly`, for water the air holds differently on its run (`run`) and on its climb (`climb`). */
export function flyHeld(out: Flight, from: Flight, run: number, climb: number, t: number): Flight {
  fly(rising, from, climb, GRAVITY, t);
  fly(out, from, run, GRAVITY, t);
  out.y = rising.y;
  out.vy = rising.vy;
  return out;
}

/** Where that parcel of a wing is `age` seconds after it was thrown. Its climb is held hard; its run along the track is not. */
export const crownAt = (c: Crown, side: number, s: number, v: number, age: number, out: Flight) =>
  flyHeld(out, crownJet(c, side, s, v, thrown), SHEET_DRAG, CROWN_LIFT_DRAG, age);

/**
 * One parcel of a chine's fan, thrown this instant: `v` of the way from the water that clings to the hull (0)
 * to the fast water that curls out and up into the torn lip (1). `load` is how hard the turn digs that chine in, 0..1.
 */
export function fanJet(c: Craft, side: number, load: number, v: number, water: number, out: Flight): Flight {
  const speed = Math.hypot(c.vx, c.vz);
  const fx = -Math.sin(c.yaw);
  const fz = -Math.cos(c.yaw);
  // Thrown from forward of amidships, where the turning hull digs in; the root leaves a little further aft.
  const ahead = 0.4 + 1.2 * v;
  const beam = HULL.beam * Math.sqrt(clamp(1 - (ahead / (HULL.bow + 0.4)) ** 2, 0.05, 1)) + 0.05;
  const outward = (2.5 + speed * 0.22) * (0.3 + 0.7 * load) * (0.2 + 0.8 * v);
  const up = (1 + speed * 0.21) * (0.2 + 0.8 * load) * (0.08 + 0.92 * v);
  const keep = 0.96 - 0.1 * v;
  out.x = c.x + fx * ahead - fz * side * beam;
  out.y = water + 0.03;
  out.z = c.z + fz * ahead + fx * side * beam;
  out.vx = c.vx * keep - fz * side * outward;
  out.vy = up;
  out.vz = c.vz * keep + fx * side * outward;
  return out;
}

/** Where the parcel of a chine's fan thrown `t` seconds ago is now, as if the hull had held its course since. */
export function fanAt(c: Craft, side: number, load: number, v: number, water: number, t: number, out: Flight): Flight {
  flyHeld(out, fanJet(c, side, load, v, water, thrown), FAN_RUN_DRAG, SHEET_DRAG, t);
  out.x -= c.vx * t;
  out.z -= c.vz * t;
  return out;
}

/** How hard a carve loads the outside chine: positive throws off the right chine, negative off the left. */
export function carveLoad(c: Craft): number {
  const speed = Math.hypot(c.vx, c.vz);
  // Turning left (positive yaw rate) loads the right side of the hull.
  const turn = clamp((c.yawRate * speed) / 28, -1, 1);
  return Math.sign(turn) * smoothstep(0.2, 0.85, Math.abs(turn)) * c.skim * smoothstep(12, 30, speed);
}

const ROWS = 9;
/** Two landings may overlap; each throws a wing off either chine. Then a fan off each chine. */
const CROWNS = 2;
const FAN = CROWNS * 2;
const SLOTS = FAN + 2;

export interface Sheets {
  /** Starts a landing; returns it so the caller can tear beads off its lip. */
  crown(x: number, z: number, water: number, fx: number, fz: number, vx: number, vz: number, amount: number, now: number): Crown;
  /** Reshapes every live sheet. `left` and `right` are how hard each chine's fan is throwing, 0..1. */
  update(craft: Craft, water: number, left: number, right: number, now: number): void;
  dispose(): void;
}

/**
 * Thin sheets of thrown water drawn as curved meshes: the wings a landing throws up off both chines, and the fan a
 * carve throws off the outside one. A sheet is a grid of parcels of water, each followed along its exact path:
 * across, parcels thrown one after another; up, parcels thrown at once but slower or faster, from the white root
 * that clings to the hull to the lip that tears into beads.
 */
export function createSheets(ctx: RenderContext): Sheets {
  const cols = ctx.profile.name === 'low' ? 16 : 30;
  const perSlot = cols * ROWS;
  const position = new Float32Array(SLOTS * perSlot * 3);
  /** Metres along the lip, 0 root to 1 lip, opacity, how far it has torn. */
  const sheet = new Float32Array(SLOTS * perSlot * 4);
  /** Where flow lines run: noise coordinates stretched along the water's flow. */
  const flow = new Float32Array(SLOTS * perSlot * 2);
  const index: number[] = [];
  for (let slot = 0; slot < SLOTS; slot++) {
    for (let j = 0; j < cols - 1; j++) {
      for (let k = 0; k < ROWS - 1; k++) {
        const a = slot * perSlot + j * ROWS + k;
        const b = a + ROWS;
        index.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const geometry = new BufferGeometry();
  const attributes = [
    new BufferAttribute(position, 3).setUsage(DynamicDrawUsage),
    new BufferAttribute(sheet, 4).setUsage(DynamicDrawUsage),
    new BufferAttribute(flow, 2).setUsage(DynamicDrawUsage),
  ] as const;
  geometry.setAttribute('position', attributes[0]);
  geometry.setAttribute('aSheet', attributes[1]);
  geometry.setAttribute('aFlow', attributes[2]);
  geometry.setIndex(index);

  const { shared } = ctx;
  const material = new ShaderMaterial({
    uniforms: {
      ...airUniforms(shared),
      uSceneDepth: shared.uSceneDepth,
      uClip: shared.uClip,
      uResolution: shared.uResolution,
    },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */ `
      attribute vec4 aSheet;
      attribute vec2 aFlow;
      varying vec3 vWorld;
      varying vec4 vSheet;
      varying vec2 vFlow;
      varying vec3 vAir;
      varying vec3 vClear;
      varying float vDepth;
      ${AIR_GLSL}
      void main() {
        vec4 eye = viewMatrix * vec4(position, 1.0);
        vWorld = position;
        vSheet = aSheet;
        vFlow = aFlow;
        vAir = throughAir(vec3(0.0), cameraPosition, position);
        vClear = throughAir(vec3(1.0), cameraPosition, position) - vAir;
        vDepth = -eye.z;
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec2 uResolution;
      varying vec3 vWorld;
      varying vec4 vSheet;
      varying vec2 vFlow;
      varying vec3 vAir;
      varying vec3 vClear;
      varying float vDepth;
      ${AIR_GLSL}
      ${DEPTH_GLSL}
      float hash(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float hg(float mu, float g) {
        float d = 1.0 + g * g - 2.0 * g * mu;
        return (1.0 - g * g) / (d * sqrt(d));
      }
      void main() {
        float along = vSheet.x;
        float v = vSheet.y;
        float tear = vSheet.w;
        // The lip breaks into fingers, each swelling into the bead it is about to shed; tearing eats down from it.
        float fingers = noise(vec2(along * 2.4, 0.5)) * 0.65 + noise(vec2(along * 6.5, 3.5)) * 0.35;
        float tip = 1.0 - 0.16 * fingers - 0.55 * tear * (0.5 + fingers);
        float body = smoothstep(tip + 0.012, tip - 0.012, v);
        float rim = exp(-pow((v - tip + 0.04) / 0.045, 2.0));
        // Flow lines: the film is thick and white along them, thin and glassy between.
        float streak = noise(vFlow) * 0.6 + noise(vFlow * vec2(2.3, 1.7) + 7.0) * 0.4;
        float grain = noise(vec2(along * 9.0, v * 11.0));
        // Holes open as it tears, lip first, until only strands are left.
        float holes = noise(vec2(along * 1.8, v * 4.0) + 17.0) * 0.6 + grain * 0.4;
        float open = tear * 1.3 - (1.0 - v) * 0.6;
        float film = smoothstep(open - 0.06, open + 0.06, holes);
        float lace = smoothstep(0.5, 0.85, streak) * (0.6 + 0.4 * grain) * film;
        // Where it leaves the sea the water is churned white.
        float foam = smoothstep(0.35, 0.0, v) * (0.6 + 0.4 * grain) * (1.0 - 0.6 * tear);
        float white = clamp(rim * 0.95 + foam * 0.85 + lace * 0.6, 0.0, 1.0);

        vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
        vec3 view = normalize(vWorld - cameraPosition);
        if (dot(n, view) > 0.0) n = -n;
        // Clear water face on, a bright mirror where the sheet curves away: the curve draws itself.
        float fresnel = 0.02 + 0.98 * pow(1.0 - abs(dot(n, view)), 5.0);
        vec3 mirror = reflect(view, n);
        float mu = dot(view, uSunDir);
        // Against a low sun thin water glows gold and thick water goes grey; with the sun behind it is all lit white.
        vec3 through = uSunColor * (0.03 * hg(mu, 0.55) + 0.014 * hg(mu, 0.88));
        vec3 glint = uSunColor * 0.5 * pow(max(dot(mirror, uSunDir), 0.0), 200.0);
        vec3 filmLight = skyRadiance(mirror) + glint + through * 0.8;
        float lit = 0.55 + 0.45 * abs(dot(n, uSunDir));
        vec3 sky = skyRadiance(vec3(0.0, 1.0, 0.0));
        vec3 whiteLight = sky * 0.65 + uSunColor * 0.16 * lit + through * mix(1.6, 0.45, white);
        // A tearing film thins out, and close up a smooth sheet would read as a pane of glass across the lens.
        float filmAlpha = (0.05 + 0.4 * fresnel) * film * (1.0 - 0.7 * tear) * smoothstep(3.0, 10.0, vDepth);
        float alpha = 1.0 - (1.0 - filmAlpha) * (1.0 - white);
        vec3 color = filmLight * filmAlpha * (1.0 - white) + whiteLight * white;
        float fade = body * vSheet.z * smoothstep(1.5, 4.5, vDepth);
        fade *= clamp((sceneDepth(gl_FragCoord.xy / uResolution) - vDepth) / 0.25, 0.0, 1.0);
        alpha *= fade;
        if (alpha < 0.002) discard;
        gl_FragColor = vec4(color * fade * vClear + vAir * alpha, alpha);
      }`,
  });
  const mesh = onLayer(new Mesh(geometry, material), LAYER.fx);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  mesh.visible = false;
  ctx.scene.add(mesh);

  const crowns: Crown[] = Array.from({ length: CROWNS }, () => ({ born: -1e9, x: 0, z: 0, water: 0, fx: 0, fz: -1, vx: 0, vz: 0, amount: 0, seed: 0 }));
  const live = new Uint8Array(SLOTS);
  const at: Flight = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };

  const write = (slot: number, j: number, k: number, water: number, along: number, flowX: number, flowY: number, opacity: number, tear: number) => {
    const i = slot * perSlot + j * ROWS + k;
    position[i * 3] = at.x;
    position[i * 3 + 1] = Math.max(at.y, water - 0.4);
    position[i * 3 + 2] = at.z;
    sheet[i * 4] = along;
    sheet[i * 4 + 1] = k / (ROWS - 1);
    sheet[i * 4 + 2] = opacity;
    sheet[i * 4 + 3] = tear;
    flow[i * 2] = flowX;
    flow[i * 2 + 1] = flowY;
  };

  /** Collapses a slot to a point, so its triangles draw nothing. */
  const clear = (slot: number) => {
    position.fill(0, slot * perSlot * 3, (slot + 1) * perSlot * 3);
    sheet.fill(0, slot * perSlot * 4, (slot + 1) * perSlot * 4);
  };

  const shapeWing = (slot: number, c: Crown, side: number, now: number) => {
    const age = now - c.born;
    const life = crownLife(c);
    if (age < 0 || age > life) return false;
    const throwing = Math.min(age, crownThrow(c));
    const fade = 1 - smoothstep(0.6 * life, life, age);
    const tear = smoothstep(crownThrow(c) * 0.6, life, age);
    const speed = Math.hypot(c.vx, c.vz);
    for (let j = 0; j < cols; j++) {
      const s = (throwing * j) / (cols - 1);
      // The first water thrown stands as the wing's rounded back edge.
      const edge = smoothstep(0, 0.12, j / (cols - 1));
      const along = s * speed * 0.6 + c.seed;
      for (let k = 0; k < ROWS; k++) {
        crownAt(c, side, s, k / (ROWS - 1), age - s, at);
        write(slot, j, k, c.water, along, along * 2.2, (k / (ROWS - 1)) * 1.2, fade * edge, tear);
      }
    }
    return true;
  };

  const shapeFan = (slot: number, c: Craft, side: number, load: number, water: number) => {
    if (load < 0.01) return false;
    const speed = Math.hypot(c.vx, c.vz);
    for (let j = 0; j < cols; j++) {
      const t = (FAN_REACH * j) / (cols - 1);
      const trail = j / (cols - 1);
      const along = t * speed * 0.3;
      for (let k = 0; k < ROWS; k++) {
        const v = k / (ROWS - 1);
        fanAt(c, side, load, v, water, t, at);
        write(slot, j, k, water, along, along * 0.25, v * 7, smoothstep(0, 0.3, load) * (1 - smoothstep(0.35, 0.9, trail)), 0.15 + 0.7 * trail);
      }
    }
    return true;
  };

  return {
    crown(x, z, water, fx, fz, vx, vz, amount, now) {
      // Reuse whichever landing is older.
      const c = crowns[0]!.born < crowns[1]!.born ? crowns[0]! : crowns[1]!;
      Object.assign(c, { born: now, x, z, water, fx, fz, vx, vz, amount, seed: Math.random() * 100 });
      return c;
    },
    update(craft, water, left, right, now) {
      let any = false;
      for (let slot = 0; slot < SLOTS; slot++) {
        const side = slot % 2 === 0 ? -1 : 1;
        const on =
          slot < FAN ? shapeWing(slot, crowns[slot >> 1]!, side, now) : shapeFan(slot, craft, side, side < 0 ? left : right, water);
        if (!on && live[slot]) clear(slot);
        any ||= on || live[slot] === 1;
        live[slot] = on ? 1 : 0;
      }
      mesh.visible = any;
      if (!any) return;
      for (const attribute of attributes) attribute.needsUpdate = true;
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
