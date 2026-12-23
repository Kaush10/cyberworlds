import {
  AdditiveBlending,
  BatchedMesh,
  BufferAttribute,
  type BufferGeometry,
  Color,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  type Object3D,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from 'three';
import { isLantern, type Waymark, type WaymarkKind } from '../realms/waymarks';
import { clamp, smoothstep } from '../sim/math';
import { named, type Model } from './assets';
import { AIR_GLSL, airUniforms } from './atmosphere';
import { LAYER, onLayer, type Piece, type RenderContext } from './contract';
import type { Slot, Surfaces } from './surfaces';

/** Seconds for the lamps of a newly opened stream to light from its start to its end. */
const LIGHT_SECONDS = 4;
/** How lanterns give way: spring rate (rad/s), damping ratio, shove (m/s²), reach (m) and the longest swing (m). */
const SWAY = { omega: 2.3, damping: 0.2, shove: 30, reach: 10, wake: 18, most: 2.4 };
/** Past this distance from the eye a lantern at rest keeps its last pose. */
const POSE_REACH = 300;
/**
 * While a lane's relay still sleeps, a slow swell of light walks its lamps from first to last, saying `this way`:
 * speed (m/s), width (m), dark water between swells (m) and how much brighter it makes a lamp.
 */
const BECKON = { speed: 55, width: 30, gap: 260, gain: 1.1 };
/** Warm lamp radiance at full brightness, linear HDR. */
const LAMP = new Color(1.0, 0.6, 0.27).multiplyScalar(3.2);

interface Part {
  slot: Slot;
  geometry: BufferGeometry;
}

interface Lantern {
  mark: Waymark;
  /** Lamp position in the lantern's own space. */
  socket: Vector3;
  instances: { batch: BatchedMesh; id: number }[];
  lamp: InstancedMesh;
  lampIndex: number;
  heading: Quaternion;
  /** Leans downstream once its current runs. */
  flowX: number;
  flowZ: number;
  /** Drift from its mooring in metres, and how fast it is drifting. */
  ox: number;
  oz: number;
  vx: number;
  vz: number;
  /** Where the lamp and the water below it were at the last pose. */
  lampAt: Vector3;
  water: number;
}

/** Each kind's geometry split by material slot, in node space, and its lamp socket if it has one. */
function partsOf(model: Model, kind: WaymarkKind): { parts: Part[]; socket: Vector3 | null } {
  const node = named(model.scene, kind);
  model.scene.updateMatrixWorld(true);
  const inverse = new Matrix4().copy(node.matrixWorld).invert();
  const parts: Part[] = [];
  let socket: Vector3 | null = null;
  node.traverse((o: Object3D) => {
    if (o.name.startsWith('socket_lamp')) socket = o.getWorldPosition(new Vector3()).applyMatrix4(inverse);
    if (!(o instanceof Mesh)) return;
    const geometry = (o.geometry as BufferGeometry).clone().applyMatrix4(new Matrix4().multiplyMatrices(inverse, o.matrixWorld));
    parts.push({ slot: (o.material as Material).name.split('.')[0] as Slot, geometry });
  });
  return { parts, socket };
}

const lampMaterial = (ctx: RenderContext) =>
  new ShaderMaterial({
    uniforms: { ...airUniforms(ctx.shared), uLamp: { value: LAMP } },
    vertexShader: /* glsl */ `
      attribute float aLit;
      varying float vLit;
      varying vec3 vWorld;
      varying vec3 vNormal;
      void main() {
        mat4 model = modelMatrix * instanceMatrix;
        vec4 world = model * vec4(position, 1.0);
        vWorld = world.xyz;
        vNormal = normalize(mat3(model) * normal);
        vLit = aLit;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uLamp;
      varying float vLit;
      varying vec3 vWorld;
      varying vec3 vNormal;
      ${AIR_GLSL}
      void main() {
        vec3 view = normalize(vWorld - cameraPosition);
        vec3 n = normalize(vNormal);
        float rim = pow(1.0 - abs(dot(n, view)), 2.0);
        // Asleep it is smoky glass holding a little sky. Awake it burns from the core out.
        vec3 dark = mix(vec3(0.03, 0.06, 0.07), skyRadiance(reflect(view, n)) * 0.7, 0.2 + 0.6 * rim);
        vec3 lit = uLamp * (0.5 + 1.3 * (1.0 - rim) * (1.0 - rim));
        gl_FragColor = vec4(throughAir(mix(dark, lit, min(vLit, 1.0)) * max(vLit, 1.0), cameraPosition, vWorld), 1.0);
      }`,
  });

/** A soft halo round each lamp and a warm smear on the water below it, both from one quad pair per lantern. */
function haloMesh(ctx: RenderContext, count: number): { mesh: Mesh; lamps: InstancedBufferAttribute; water: InstancedBufferAttribute } {
  const geometry = new InstancedBufferGeometry();
  const corners = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0, -1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1];
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(corners), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  const lamps = new InstancedBufferAttribute(new Float32Array(count * 4), 4);
  const water = new InstancedBufferAttribute(new Float32Array(count), 1);
  geometry.setAttribute('aLamp', lamps);
  geometry.setAttribute('aWater', water);
  geometry.instanceCount = count;
  const material = new ShaderMaterial({
    uniforms: { ...airUniforms(ctx.shared), uLamp: { value: LAMP }, uTime: ctx.shared.uTime },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec4 aLamp;
      attribute float aWater;
      uniform vec3 uLamp;
      varying vec4 vUv;
      varying vec3 vTint;
      ${AIR_GLSL}
      void main() {
        vec3 lamp = aLamp.xyz;
        vec3 toCamera = cameraPosition - lamp;
        float dist = length(toCamera);
        vec3 world;
        if (position.z < 0.5) {
          vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
          vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          float size = 1.4 + dist * 0.0055;
          world = lamp + toCamera / dist * 0.7 + (right * position.x + up * position.y) * size;
        } else {
          // Lights on water stretch toward whoever is looking.
          vec2 along = normalize(toCamera.xz + 1e-4);
          vec2 side = vec2(-along.y, along.x);
          float length = 1.6 + clamp(lamp.y - aWater, 0.0, 4.0) * 0.9;
          vec2 p = lamp.xz + along * (position.y + 0.55) * length + side * position.x * (0.55 + dist * 0.0015);
          world = vec3(p.x, aWater + 0.08, p.y);
        }
        vec3 clear = throughAir(vec3(1.0), cameraPosition, world) - throughAir(vec3(0.0), cameraPosition, world);
        vTint = uLamp * aLamp.w * clear * (position.z < 0.5 ? 1.0 : 0.55);
        vUv = vec4(position, fract(dot(lamp.xz, vec2(0.37, 0.61))));
        gl_Position = aLamp.w < 0.003 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(world, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec4 vUv;
      varying vec3 vTint;
      void main() {
        float glow;
        if (vUv.z < 0.5) {
          float r2 = dot(vUv.xy, vUv.xy);
          glow = 0.3 * exp(-r2 * 4.0) + 0.55 * exp(-r2 * 22.0);
        } else {
          float shimmer = 0.65 + 0.35 * sin(vUv.y * 9.0 - uTime * 2.3 + vUv.w * 40.0);
          glow = exp(-vUv.x * vUv.x * 5.0) * (1.0 - smoothstep(0.3, 1.0, abs(vUv.y))) * shimmer * 0.45;
        }
        gl_FragColor = vec4(vTint * glow, 1.0);
      }`,
  });
  const mesh = onLayer(new Mesh(geometry, material), LAYER.fx);
  mesh.frustumCulled = false;
  return { mesh, lamps, water };
}

/** The lanterns, mooring posts and drowned fragments along the currents. */
export function createWaymarks(ctx: RenderContext, surfaces: Surfaces, model: Model): Piece {
  const { game } = ctx;
  const marks = game.waymarks;
  const kinds = [...new Set(marks.map((m) => m.kind))];
  const shapes = new Map(kinds.map((k) => [k, partsOf(model, k)] as const));
  const wake = { value: game.world.awaken };
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const lean = new Quaternion();
  const axis = new Vector3();
  const spot = new Vector3();
  const one = new Vector3(1, 1, 1);

  // One batch per material slot holds every kind's geometry for that slot.
  const batches = new Map<Slot, { batch: BatchedMesh; ids: Map<WaymarkKind, number> }>();
  const slots = new Map<Slot, { kind: WaymarkKind; geometry: BufferGeometry }[]>();
  for (const [kind, shape] of shapes) {
    for (const part of shape.parts) if (part.slot !== 'glow') slots.set(part.slot, [...(slots.get(part.slot) ?? []), { kind, geometry: part.geometry }]);
  }
  for (const [slot, list] of slots) {
    const instances = list.reduce((n, p) => n + marks.filter((m) => m.kind === p.kind).length, 0);
    const vertices = list.reduce((n, p) => n + p.geometry.attributes.position!.count, 0);
    const indices = list.reduce((n, p) => n + (p.geometry.index?.count ?? 0), 0);
    const batch = new BatchedMesh(instances, vertices, indices, surfaces.get(slot, wake));
    batch.sortObjects = false;
    batch.receiveShadow = true;
    const ids = new Map(list.map((p) => [p.kind, batch.addGeometry(p.geometry)] as const));
    batches.set(slot, { batch, ids });
    ctx.scene.add(batch);
  }

  const lamps = new Map<WaymarkKind, { mesh: InstancedMesh; lit: InstancedBufferAttribute; used: number }>();
  for (const kind of kinds.filter(isLantern)) {
    const geometry = shapes.get(kind)!.parts.find((p) => p.slot === 'glow')!.geometry;
    const count = marks.filter((m) => m.kind === kind).length;
    const lit = new InstancedBufferAttribute(new Float32Array(count), 1);
    geometry.setAttribute('aLit', lit);
    const mesh = new InstancedMesh(geometry, lampMaterial(ctx), count);
    mesh.frustumCulled = false;
    lamps.set(kind, { mesh, lit, used: 0 });
    ctx.scene.add(mesh);
  }

  const lanterns: Lantern[] = [];
  for (const mark of marks) {
    matrix.compose(spot.set(mark.at.x, mark.at.y, mark.at.z), turn.setFromAxisAngle(axis.set(0, 1, 0), mark.at.yaw), one);
    const instances = [...batches.values()]
      .filter((b) => b.ids.has(mark.kind))
      .map(({ batch, ids }) => {
        const id = batch.addInstance(ids.get(mark.kind)!);
        batch.setMatrixAt(id, matrix);
        return { batch, id };
      });
    if (!isLantern(mark.kind)) continue;
    const lamp = lamps.get(mark.kind)!;
    lanterns.push({
      mark,
      socket: shapes.get(mark.kind)!.socket!,
      instances,
      lamp: lamp.mesh,
      lampIndex: lamp.used++,
      heading: turn.clone(),
      flowX: -Math.sin(mark.at.yaw),
      flowZ: -Math.cos(mark.at.yaw),
      ox: 0,
      oz: 0,
      vx: 0,
      vz: 0,
      lampAt: new Vector3(),
      water: 0,
    });
  }
  const halo = haloMesh(ctx, lanterns.length);
  ctx.scene.add(halo.mesh);

  /** Each stream's length along its course, and the relay nearest its end: the one its lamps lead to. */
  const lanes = ctx.realm.streams.map((s) => {
    let length = 0;
    for (let i = 1; i < s.path.length; i++) length += Math.hypot(s.path[i]!.x - s.path[i - 1]!.x, s.path[i]!.z - s.path[i - 1]!.z);
    const end = s.path[s.path.length - 1]!;
    const reach = ctx.realm.relays.map((r) => Math.hypot(r.at.x - end.x, r.at.z - end.z));
    return { length, leads: reach.indexOf(Math.min(...reach)) };
  });
  const beckon = (mark: Waymark, time: number): number => {
    const lane = lanes[mark.stream]!;
    if (game.world.relays[lane.leads]!.phase !== 'dormant') return 0;
    const head = (time * BECKON.speed) % (lane.length + BECKON.gap);
    return Math.exp(-(((head - mark.along * lane.length) / BECKON.width) ** 2));
  };

  /** Simulated time each stream was seen to open, -Infinity if it was open from the start, null while shut. */
  const opened = ctx.realm.streams.map((s) => (game.world.isOpen(s.opens) ? -Infinity : null));
  const lampLit = lanterns.map((l) => lamps.get(l.mark.kind)!.lit);

  const sway = (l: Lantern, dt: number) => {
    const { craft } = game;
    const { omega, damping, shove, reach, wake: trail, most } = SWAY;
    let ax = -omega * omega * l.ox - 2 * damping * omega * l.vx;
    let az = -omega * omega * l.oz - 2 * damping * omega * l.vz;
    const speed = Math.hypot(craft.vx, craft.vz);
    const afloat = 1 - smoothstep(1.5, 6, craft.height);
    if (speed > 2 && afloat > 0) {
      // The bow wave and the wake behind it: nearest point on a short segment trailing the craft.
      const ux = craft.vx / speed;
      const uz = craft.vz / speed;
      const px = l.mark.at.x + l.ox - craft.x;
      const pz = l.mark.at.z + l.oz - craft.z;
      const back = clamp(-(px * ux + pz * uz), 0, trail);
      const dx = px + ux * back;
      const dz = pz + uz * back;
      const d = Math.max(Math.hypot(dx, dz), 0.5);
      const near = 1 - smoothstep(1, reach + back * 0.35, d);
      const push = shove * near * near * Math.min(speed / 30, 1.4) * afloat * (1 - (0.6 * back) / trail);
      ax += (dx / d) * push;
      az += (dz / d) * push;
    }
    l.vx += ax * dt;
    l.vz += az * dt;
    l.ox += l.vx * dt;
    l.oz += l.vz * dt;
    const reachOut = Math.hypot(l.ox, l.oz);
    if (reachOut > most) {
      l.ox *= most / reachOut;
      l.oz *= most / reachOut;
    }
  };

  /** The float rides the surface, leans off the shove, and tips its top downstream while its current runs. */
  const pose = (l: Lantern, time: number) => {
    const x = l.mark.at.x + l.ox;
    const z = l.mark.at.z + l.oz;
    const y = game.sea.height(x, z, time);
    const flowing = (opened[l.mark.stream] ?? null) === null ? 0 : 0.06;
    let tx = l.ox * 0.15 + l.vx * 0.1 + l.flowX * flowing - (game.sea.height(x + 1.2, z, time) - y) * 0.7;
    let tz = l.oz * 0.15 + l.vz * 0.1 + l.flowZ * flowing - (game.sea.height(x, z + 1.2, time) - y) * 0.7;
    const tilt = Math.hypot(tx, tz);
    if (tilt > 0.5) {
      tx *= 0.5 / tilt;
      tz *= 0.5 / tilt;
    }
    lean.setFromAxisAngle(axis.set(tz, 0, -tx).normalize(), Math.min(tilt, 0.5));
    matrix.compose(spot.set(x, y, z), turn.multiplyQuaternions(lean, l.heading), one);
    for (const { batch, id } of l.instances) batch.setMatrixAt(id, matrix);
    l.lamp.setMatrixAt(l.lampIndex, matrix);
    l.lampAt.copy(l.socket).applyMatrix4(matrix);
    l.water = y;
  };
  for (const l of lanterns) pose(l, 0);

  return {
    update({ dt, time, craft, view }) {
      wake.value = game.world.awaken;
      ctx.realm.streams.forEach((s, i) => {
        const open = game.world.isOpen(s.opens);
        if (!open) opened[i] = null;
        else if (opened[i] === null) opened[i] = time;
      });
      const steps = Math.min(Math.ceil(dt / (1 / 60)), 6);
      const eye = view.position;
      lanterns.forEach((l, i) => {
        const moving = Math.abs(l.ox) + Math.abs(l.oz) + Math.abs(l.vx) + Math.abs(l.vz) > 1e-3;
        const near = Math.hypot(l.mark.at.x - craft.x, l.mark.at.z - craft.z) < SWAY.reach + SWAY.wake + 10;
        if (moving || near) for (let k = 0; k < steps; k++) sway(l, dt / steps);
        if (moving || near || Math.hypot(l.mark.at.x - eye.x, l.mark.at.z - eye.z) < POSE_REACH) pose(l, time);

        const since = opened[l.mark.stream] ?? null;
        const age = since === null ? -1 : time - since - l.mark.along * LIGHT_SECONDS;
        // Each lamp catches with a brief flare, then settles; it warms a little more as the craft comes close.
        const lit = smoothstep(0, 0.5, age) + 0.9 * Math.exp(-(((age - 0.3) / 0.22) ** 2));
        const { x, y, z } = l.lampAt;
        const glow = lit * (1.5 - 0.5 * smoothstep(8, 70, Math.hypot(x - craft.x, y - craft.y, z - craft.z)) + BECKON.gain * beckon(l.mark, time));
        lampLit[i]!.setX(l.lampIndex, glow);
        halo.lamps.setXYZW(i, x, y, z, glow);
        halo.water.setX(i, l.water);
      });
      for (const lamp of lamps.values()) {
        lamp.mesh.instanceMatrix.needsUpdate = true;
        lamp.lit.needsUpdate = true;
      }
      halo.lamps.needsUpdate = true;
      halo.water.needsUpdate = true;
    },
    dispose() {
      for (const { batch } of batches.values()) {
        batch.removeFromParent();
        batch.dispose();
      }
      for (const { mesh } of lamps.values()) {
        mesh.removeFromParent();
        (mesh.material as Material).dispose();
      }
      halo.mesh.removeFromParent();
      halo.mesh.geometry.dispose();
      (halo.mesh.material as Material).dispose();
      for (const shape of shapes.values()) for (const part of shape.parts) part.geometry.dispose();
    },
  };
}
