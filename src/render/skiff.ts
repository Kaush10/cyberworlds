import { AnimationMixer, Box3, Group, Mesh, Object3D, Quaternion, Vector3, type AnimationAction, type Material } from 'three';
import type { Craft } from '../sim/craft';
import { clamp, smoothstep, spring, stepSpring } from '../sim/math';
import type { Model } from './assets';
import { frameClock } from './clock';
import type { Piece, RenderContext } from './contract';
import { createCraftLight } from './craft-light';
import { dress } from './monuments';
import { createScarf, type Panel } from './scarf';
import type { Surfaces } from './surfaces';
import { createTrails } from './trails';

const UP = new Vector3(0, 1, 0);
const DOWN = new Vector3(0, -1, 0);
const AFT = new Vector3(0, 0, 1);
const SPAN = new Vector3(1, 0, 0);
const GRAVITY = 9.81;
/** Metres from the lantern's hanging point to its centre of mass. */
const LANTERN_ARM = 0.42;
const LANTERN_STEP = 1 / 120;
const LANTERN_SWING_LIMIT = 1.05;

/** Finds a socket by name, or plants one at the stand-in offset so an older model still works. */
function socket(root: Object3D, name: string, parent: Object3D | undefined, at: [number, number, number]): Object3D {
  const found = root.getObjectByName(name);
  if (found) return found;
  const made = new Object3D();
  made.name = name;
  made.position.set(...at);
  (parent ?? root).add(made);
  return made;
}

function slotMeshes(root: Object3D | undefined, slot: string): Mesh[] {
  const found: Mesh[] = [];
  root?.traverse((node) => {
    if (node instanceof Mesh && (node.material as Material).name.split('.')[0] === slot) found.push(node);
  });
  return found;
}

/** The node's own meshes as one box in its frame, leaving out child nodes that move on their own. */
function panel(node: Object3D | undefined, moving: ReadonlySet<Object3D | undefined>): Panel[] {
  if (!node) return [];
  const box = new Box3();
  for (const part of [node, ...node.children]) {
    if (!(part instanceof Mesh) || (part !== node && moving.has(part))) continue;
    part.geometry.computeBoundingBox();
    box.union(part.geometry.boundingBox!);
  }
  return box.isEmpty() ? [] : [{ node, box }];
}

/**
 * Gives the foil skins of the wings their own copy of the foil material, rippling in the airstream:
 * a shallow travelling wave across each panel tilts its cells in turn, so they catch the sun one after another.
 */
function rippleFoils(wings: readonly (Object3D | undefined)[], ripple: { value: number }, time: { value: number }): void {
  const skins = new Map<Material, Material>();
  for (const wing of wings) {
    for (const mesh of slotMeshes(wing, 'foil')) {
      const base = mesh.material as Material;
      // A tip hangs under its wing, so its mesh can already wear the skin.
      if ([...skins.values()].includes(base)) continue;
      let skin = skins.get(base);
      if (!skin) {
        skin = base.clone();
        // Material.copy resets defines, and the surface shader needs them.
        skin.defines = { ...base.defines };
        const key = `${base.customProgramCacheKey()}-ripple`;
        skin.customProgramCacheKey = () => key;
        skin.onBeforeCompile = (shader, renderer) => {
          base.onBeforeCompile(shader, renderer);
          Object.assign(shader.uniforms, { uRipple: ripple, uRippleTime: time });
          shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nuniform float uRipple;\nuniform float uRippleTime;')
            .replace(
              '#include <beginnormal_vertex>',
              `#include <beginnormal_vertex>
              float cwRipple = position.x * 7.0 + position.z * 2.5 - uRippleTime * 11.0;
              objectNormal = normalize(objectNormal - vec3(7.0, 0.0, 2.5) * uRipple * cos(cwRipple));`,
            )
            .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y += uRipple * sin(cwRipple);');
        };
        skins.set(base, skin);
      }
      mesh.material = skin;
    }
  }
}

/** A spherical pendulum hung from a moving point, so the lantern answers every real acceleration of the hull. */
function createPendulum(lantern: Object3D) {
  const rest = lantern.quaternion.clone();
  const pivot = new Vector3();
  const pivotBefore = new Vector3();
  const bob = new Vector3();
  const velocity = new Vector3();
  const pivotVelocity = new Vector3();
  const at = new Vector3();
  const before = new Vector3();
  const dir = new Vector3();
  const parentQuat = new Quaternion();
  const swing = new Quaternion();
  let primed = false;
  let debt = 0;

  const settle = () => {
    bob.copy(pivot).addScaledVector(UP, -LANTERN_ARM);
    velocity.set(0, 0, 0);
    debt = 0;
  };

  return (dt: number): void => {
    pivotBefore.copy(pivot);
    lantern.getWorldPosition(pivot);
    if (!primed || pivot.distanceTo(pivotBefore) > 6 + 90 * dt) {
      primed = true;
      pivotBefore.copy(pivot);
      settle();
    }
    if (dt > 0) {
      pivotVelocity.subVectors(pivot, pivotBefore).divideScalar(dt);
      debt += dt;
      const steps = Math.floor(debt / LANTERN_STEP);
      debt -= steps * LANTERN_STEP;
      for (let i = 1; i <= steps; i++) {
        const h = LANTERN_STEP;
        at.lerpVectors(pivotBefore, pivot, i / steps);
        velocity.y -= GRAVITY * h;
        // Air streaming past drags the lantern aft; the hinge's friction calms swinging relative to the post.
        velocity.multiplyScalar(1 - 0.05 * h);
        velocity.sub(pivotVelocity).multiplyScalar(Math.exp(-1.1 * h)).add(pivotVelocity);
        before.copy(bob);
        bob.addScaledVector(velocity, h);
        bob.sub(at).setLength(LANTERN_ARM).add(at);
        velocity.subVectors(bob, before).divideScalar(h);
      }
    }
    lantern.parent!.getWorldQuaternion(parentQuat).invert();
    dir.subVectors(bob, pivot).normalize().applyQuaternion(parentQuat);
    const angle = Math.acos(clamp(-dir.y, -1, 1));
    if (angle > LANTERN_SWING_LIMIT) {
      const keep = Math.sin(LANTERN_SWING_LIMIT) / Math.max(Math.hypot(dir.x, dir.z), 1e-5);
      dir.set(dir.x * keep, -Math.cos(LANTERN_SWING_LIMIT), dir.z * keep);
    }
    swing.setFromUnitVectors(DOWN, dir);
    lantern.quaternion.copy(swing).multiply(rest);
  };
}

/** Acceleration of the craft in its own frame, from a lagged derivative that stays stable at any step. */
function createFeel() {
  const smoothed = new Vector3();
  const raw = new Vector3();
  const world = new Vector3();
  const inverse = new Quaternion();
  const local = new Vector3();
  let primed = false;
  const RATE = 7;
  return {
    local,
    update(craft: Craft, orientation: Quaternion, dt: number) {
      raw.set(craft.vx, craft.vy, craft.vz);
      if (!primed || raw.distanceTo(smoothed) > 60) {
        primed = true;
        smoothed.copy(raw);
      }
      world.subVectors(raw, smoothed).multiplyScalar(RATE).clampLength(0, 45);
      smoothed.lerp(raw, 1 - Math.exp(-RATE * dt));
      world.y += GRAVITY;
      local.copy(world).applyQuaternion(inverse.copy(orientation).invert());
    },
  };
}

/** The craft itself: simulated pose with living motion on top, its lantern, scarf, wing-tip trails and light. */
export function createSkiff(ctx: RenderContext, surfaces: Surfaces, model: Model): Piece {
  const rig = new Group();
  rig.rotation.order = 'YXZ';
  const body = new Group();
  rig.add(body);
  const root = model.scene;
  body.add(root);
  ctx.scene.add(rig);

  const node = (name: string) => root.getObjectByName(name);
  const wings = [node('wing_L'), node('wing_R')] as const;
  const tips = [node('wingtip_L'), node('wingtip_R')] as const;
  const vanes = [node('vane_L'), node('vane_R')] as const;
  const lantern = node('lantern');
  const pilgrim = node('pilgrim');
  const pilgrimRest = { y: pilgrim?.position.y ?? 0, x: pilgrim?.rotation.x ?? 0, z: pilgrim?.rotation.z ?? 0 };
  const sockets = {
    lantern: socket(root, 'socket_lantern', lantern, [0, -0.41, 0]),
    scarf: socket(root, 'socket_scarf', pilgrim, [0, 0.72, 0.75]),
    tipL: socket(root, 'socket_tip_L', tips[0], [-2.49, -0.075, 1.17]),
    tipR: socket(root, 'socket_tip_R', tips[1], [2.49, -0.075, 1.17]),
  };

  const lanternCores = slotMeshes(lantern, 'crystal');
  const light = createCraftLight(ctx, root, sockets.lantern);
  dress(root, surfaces, light.hullGlow);
  const ripple = { value: 0 };
  rippleFoils([...wings, ...tips], ripple, ctx.shared.uTime);
  for (const core of lanternCores) {
    core.material = surfaces.get('glow', light.lanternGlow);
    core.castShadow = false;
  }

  const mixer = new AnimationMixer(root);
  // The mixer only writes a pose that changed, so each frame starts from the clip's last pose before bending on top.
  const posed = [...wings, ...tips, ...vanes].filter((n): n is Object3D => n !== undefined);
  const clipPose = posed.map((n) => n.quaternion.clone());
  const unfurl: AnimationAction[] = model.clips.filter((c) => c.name === 'unfurl').map((c) => mixer.clipAction(c).play());
  const moving = new Set<Object3D | undefined>([...wings, ...tips, ...vanes, ...Object.values(sockets)]);
  const scarf = createScarf(ctx, sockets.scarf, root, node('hull'), [...wings, ...tips, ...vanes].flatMap((n) => panel(n, moving)));
  const trails = createTrails(ctx, [sockets.tipL, sockets.tipR]);
  const swing = lantern ? createPendulum(lantern) : () => {};
  const feel = createFeel();
  const clock = frameClock();

  const lean = spring(0);
  const nod = spring(0);
  const crouch = spring(0);
  const flex = spring(0);
  const elevator = spring(0);
  const aileron = spring(0);
  const turn = new Quaternion();
  const axis = new Vector3();
  const parentInverse = new Quaternion();

  /** Turns a node about an axis given in its parent's frame, on top of whatever the clip posed. */
  const bend = (target: Object3D | undefined, along: Vector3, angle: number) => {
    target?.quaternion.premultiply(turn.setFromAxisAngle(along, angle));
  };

  const poseHull = (craft: Craft, time: number, speed: number) => {
    const rest = craft.skim * (1 - smoothstep(1.5, 9, speed));
    const chatter = craft.skim * smoothstep(30, 50, speed) + (1 - craft.skim) * smoothstep(40, 60, speed) * 0.4;
    body.position.y = rest * 0.04 * Math.sin(time * 1.3) + chatter * 0.01 * (Math.sin(time * 53) + 0.6 * Math.sin(time * 37.3));
    body.rotation.x = rest * 0.014 * Math.sin(time * 0.9 + 1.1) + chatter * 0.0035 * Math.sin(time * 41.7);
    body.rotation.z = rest * 0.022 * Math.sin(time * 0.71) + chatter * 0.004 * Math.sin(time * 47.9 + 0.7);
  };

  const poseWings = (craft: Craft, time: number, speed: number, dt: number) => {
    for (const action of unfurl) action.time = clamp(craft.unfurl, 0, 0.9999) * action.getClip().duration;
    for (let i = 0; i < posed.length; i++) posed[i]!.quaternion.copy(clipPose[i]!);
    mixer.update(0);
    for (let i = 0; i < posed.length; i++) clipPose[i]!.copy(posed[i]!.quaternion);
    const open = clamp(craft.unfurl, 0, 1);
    const load = clamp((feel.local.y - GRAVITY) * 0.008, -0.06, 0.1);
    stepSpring(flex, open * (0.035 + load + 0.04 * smoothstep(20, 48, speed) * (1 - craft.skim)), 9, dt);
    const flutterReach = open * smoothstep(14, 44, speed) * (0.004 + 0.01 * smoothstep(32, 50, speed));
    // The skin ripples harder the faster the air and the harder the wings are loaded.
    ripple.value = open * (1 - craft.skim) * (0.003 + 0.009 * smoothstep(14, 44, speed)) * (1 + 6 * Math.abs(load));
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      const phase = time * 23 + i * 1.7;
      const flutter = flutterReach * (Math.sin(phase) + 0.5 * Math.sin(phase * 1.47 + 2));
      bend(wings[i], AFT, side * flex.value);
      const wing = wings[i];
      if (!wing) continue;
      axis.copy(AFT).applyQuaternion(parentInverse.copy(wing.quaternion).invert());
      bend(tips[i], axis, side * (flex.value * 0.8 + flutter));
    }
  };

  const poseVanes = (craft: Craft, dt: number) => {
    stepSpring(elevator, clamp(craft.vy * 0.018 + (feel.local.y - GRAVITY) * 0.012, -0.4, 0.4), 10, dt);
    stepSpring(aileron, clamp(craft.yawRate * 0.42, -0.4, 0.4), 10, dt);
    for (let i = 0; i < 2; i++) {
      const vane = vanes[i];
      if (!vane) continue;
      axis.copy(SPAN).applyQuaternion(vane.quaternion);
      bend(vane, axis, -elevator.value + (i === 0 ? -1 : 1) * aileron.value);
    }
  };

  const posePilgrim = (craft: Craft, time: number, speed: number, dt: number) => {
    if (!pilgrim) return;
    const airborne = 1 - craft.skim;
    const dive = smoothstep(3, 22, -craft.vy) * airborne;
    const climb = smoothstep(2, 13, craft.vy) * airborne;
    const tuck = smoothstep(26, 48, speed) * craft.skim;
    // The felt force says how much the hull's bank leaves over; the turn rate adds the rider's own intent.
    stepSpring(lean, clamp(-feel.local.x * 0.024 + craft.yawRate * 0.1, -0.34, 0.34), 6.5, dt);
    stepSpring(nod, 0.2 * climb - 0.34 * dive - 0.12 * tuck, 5, dt);
    stepSpring(crouch, 0.08 * dive + 0.04 * tuck, 5, dt);
    const breath = Math.sin(time * 1.65);
    pilgrim.position.y = pilgrimRest.y - crouch.value + 0.006 * breath;
    pilgrim.rotation.x = pilgrimRest.x + nod.value + 0.012 * breath;
    pilgrim.rotation.z = pilgrimRest.z + lean.value;
  };

  return {
    update(frame) {
      const { craft, time } = frame;
      const dt = clock(time);
      const speed = Math.hypot(craft.vx, craft.vz);
      rig.position.set(craft.x, craft.y, craft.z);
      rig.rotation.set(craft.pitch, craft.yaw, craft.roll);
      rig.updateMatrix();
      feel.update(craft, rig.quaternion, dt);
      poseHull(craft, time, speed);
      poseWings(craft, time, speed, dt);
      poseVanes(craft, dt);
      posePilgrim(craft, time, speed, dt);
      rig.updateMatrixWorld(true);
      swing(dt);
      lantern?.updateMatrixWorld(true);
      light.update(frame, dt);
      scarf.update(frame, dt);
      trails.update(frame, dt);
    },
    event(event) {
      if (event.kind === 'pulse') light.flare();
    },
    dispose() {
      rig.removeFromParent();
      light.dispose();
      scarf.dispose();
      trails.dispose();
    },
  };
}
