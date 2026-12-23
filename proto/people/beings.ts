// The picture of the descendants: reads PeopleState and draws it. Decides nothing about what they do; it only
// works out how a body of this build stands on the feet the state gives it.
//
// A body is drawn by two instanced meshes per level of detail: the seed-shaped body and its six legs. The body's
// height, pitch and roll come from its legs: each planted foot asks for its hip at the height a stiff leg of fixed
// length reaches, and the body takes the plane that best meets them. A foot about to lift gives up its weight first,
// so the body leans off it before the step. A swinging foot goes out wide, just far enough for a stiff leg to clear
// the ground, and the leg is drawn at its full length.

import {
  BufferGeometry, Color, DynamicDrawUsage, InstancedMesh, Matrix4, MeshStandardMaterial, Object3D, Quaternion,
  Vector3, type Scene,
} from 'three'
import { BODY, fold, sink, type BeingState, type PeopleState, type V3 } from '../../src/sim/people'

export const LEG_LEN = 0.9
/** hips in the model's own frame (x along the body, y up, z to the right) */
const HIPS = [
  [1.15, 0.9, -0.36], [1.15, 0.9, 0.36], [0.0, 0.84, -0.38], [0.0, 0.84, 0.38], [-1.15, 0.9, -0.36], [-1.15, 0.9, 0.36],
] as const
const LODS = [22, 80, Infinity]

/** Small, fixed differences that make eight of them eight: size, the colour of the shell, breath, how low it rests. */
export interface Look { scale: number; tint: Color; breath: number; phase: number; rest: number }
export function individual(id: number): Look {
  const r = (k: number) => {
    const x = Math.sin(id * 127.1 + k * 311.7) * 43758.5453
    return x - Math.floor(x)
  }
  const tints = ['#b49a7e', '#9c8a78', '#a89482', '#8f8174', '#b8a48c', '#a08470', '#958a80', '#ad9076']
  return {
    scale: 0.93 + 0.12 * r(1),
    tint: new Color(tints[id % tints.length]).multiplyScalar(0.9 + 0.2 * r(2)),
    breath: 5.2 + 2.2 * r(3),
    phase: r(4) * 10,
    rest: 0.02 * r(5),
  }
}

export function seedMaterial(): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ roughness: 0.62, metalness: 0.0 })
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 age;\nvarying vec4 vAge;\nvarying vec3 vObj;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAge = age;\nvObj = position;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vAge;\nvarying vec3 vObj;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // Grained like a seed: long bands of darker and paler, fine lines between, paler where it is rubbed.
        float g = vAge.g;
        float fine = 0.5 + 0.5 * sin(vObj.y * 140.0 + vObj.z * 90.0 + sin(vObj.x * 7.0) * 3.0);
        vec3 dark = vec3(0.16, 0.115, 0.085), pale = vec3(0.52, 0.42, 0.32);
        vec3 c = mix(dark, pale, 0.35 + smoothstep(0.2, 0.9, g) * 0.4 + fine * 0.06);
        #ifdef USE_INSTANCING_COLOR
        c *= vColor.rgb * 1.25;
        #endif
        c *= 0.35 + 0.65 * vAge.r;
        c = mix(c, vec3(0.82, 0.78, 0.7), vAge.b * 0.35);
        diffuseColor.rgb = c;`,
      )
  }
  return m
}

interface Lod { body: InstancedMesh; legs: InstancedMesh }

const tmp = { m: new Matrix4(), q: new Quaternion(), v: new Vector3(), s: new Vector3(), o: new Object3D(), down: new Vector3(0, -1, 0) }

export class PeoplePicture {
  readonly lods: Lod[] = []
  readonly looks = new Map<number, Look>()
  /** attention, eased: how far each body has leaned toward what it attends to (pitch, twist) */
  private lean = new Map<number, { p: number; y: number }>()

  constructor(scene: Scene, parts: { body: BufferGeometry[]; leg: BufferGeometry[] }, max: number, private ground: (x: number, z: number) => number) {
    const mat = seedMaterial()
    for (let l = 0; l < 3; l++) {
      for (const g of [parts.body[l]!, parts.leg[l]!]) if (g.getAttribute('color')) g.setAttribute('age', g.getAttribute('color'))
      const body = new InstancedMesh(parts.body[l]!, mat, max)
      const legs = new InstancedMesh(parts.leg[l]!, mat, max * 6)
      for (const m of [body, legs]) {
        m.instanceMatrix.setUsage(DynamicDrawUsage)
        m.frustumCulled = false
        m.castShadow = l < 2
        m.receiveShadow = true
        m.count = 0
        scene.add(m)
      }
      body.setColorAt(0, new Color())
      legs.setColorAt(0, new Color())
      this.lods.push({ body, legs })
    }
  }

  /** Draw every being as the state has it. `extra` adds bodies posed elsewhere (the keeper on its carriage). */
  update(state: PeopleState, eye: Vector3, dt: number, extra: { pose: Matrix4; id: number }[] = []) {
    for (const l of this.lods) l.body.count = l.legs.count = 0
    for (const b of state.beings) this.drawBeing(b, eye, dt, state.time)
    for (const e of extra) this.drawFolded(e.pose, e.id, eye, state.time)
    for (const l of this.lods) {
      l.body.instanceMatrix.needsUpdate = l.legs.instanceMatrix.needsUpdate = true
      if (l.body.instanceColor) l.body.instanceColor.needsUpdate = true
      if (l.legs.instanceColor) l.legs.instanceColor.needsUpdate = true
    }
  }

  private look(id: number) {
    let k = this.looks.get(id)
    if (!k) this.looks.set(id, (k = individual(id)))
    return k
  }

  private lod(at: Vector3, eye: Vector3) {
    const d = at.distanceTo(eye)
    return this.lods[LODS.findIndex((x) => d < x)]!
  }

  private drawBeing(b: BeingState, eye: Vector3, dt: number, time: number) {
    const look = this.look(b.id)
    const sc = look.scale
    const g0 = this.ground(b.x, b.z)
    const c = Math.cos(b.heading), s = Math.sin(b.heading)
    const toW = (x: number, z: number) => ({ x: b.x + (x * c - z * s) * sc, z: b.z + (x * s + z * c) * sc })
    const L = LEG_LEN * sc
    const sunk = sink(b.lie), folded = fold(b.lie)

    // Weight on each foot: a foot gives its weight up over the last eighth of its stance, so the body leans off it.
    const w: number[] = []
    for (let k = 0; k < 6; k++) {
      const p = frac(b.odo / BODY.stride + BODY.order[k]!)
      const moving = b.act === 'walk' || b.act === 'turn' || b.lift.some((x) => x > 0)
      const before = moving && b.lie === 0 ? smooth(0.86, 1.0, p) : 0
      w.push(b.lift[k]! > 0 ? 0.05 : 1 - 0.8 * before)
    }
    // Each foot asks for its hip at the height a stiff leg reaches; fit the plane y = H + a x + c z through them.
    let sw = 0, sx = 0, sz = 0, sy = 0, sxx = 0, szz = 0, sxz = 0, sxy = 0, szy = 0
    let cx = 0, cz = 0
    for (let k = 0; k < 6; k++) {
      const [hx, hy, hz] = HIPS[k]!
      const hip = toW(hx, hz)
      const f = b.feet[k]!
      const horiz = Math.hypot(f.x - hip.x, f.z - hip.z)
      const want = Math.sqrt(Math.max(0.05, L * L - horiz * horiz)) - hy * sc
      const wk = w[k]!
      sw += wk; sx += wk * hx; sz += wk * hz; sy += wk * want
      sxx += wk * hx * hx; szz += wk * hz * hz; sxz += wk * hx * hz; sxy += wk * hx * want; szy += wk * hz * want
      // where the weight sits, in the body's frame
      const lx = (f.x - b.x) * c + (f.z - b.z) * s, lz = -(f.x - b.x) * s + (f.z - b.z) * c
      cx += wk * lx; cz += wk * lz
    }
    const [H, A, C] = solve3(sw, sx, sz, sx, sxx, sxz, sz, sxz, szz, sy, sxy, szy)
    cx /= sw; cz /= sw
    // Lean over the feet that carry it: a few centimetres toward the middle of its support, and roll with it.
    const shiftX = cx * 0.35, shiftZ = cz * 0.5
    let pitch = clamp(Math.atan(A) * 0.6, -0.07, 0.07), roll = clamp(-Math.atan(C) * 0.6 - shiftZ * 0.25, -0.07, 0.07)
    let y = g0 + H + look.rest * -1

    // Attention: no head, so the whole body leans toward what it attends to: a dip, and a small twist on its legs.
    const ln = this.lean.get(b.id) ?? { p: 0, y: 0 }
    const dx = b.look.x - b.x, dz = b.look.z - b.z, dy = b.look.y - (g0 + BODY.eye)
    const fwd = dx * c + dz * s, side = -dx * s + dz * c
    const elev = Math.atan2(dy, Math.max(1, Math.hypot(fwd, side)))
    const twist = Math.atan2(side, Math.abs(fwd) + 2) * Math.sign(fwd || 1)
    const k = 1 - Math.exp(-dt / 1.6) // slow, as everything about them
    ln.p += (clamp(elev * 0.25, -0.05, 0.05) - ln.p) * k
    ln.y += (clamp(twist * 0.25, -0.09, 0.09) - ln.y) * k
    this.lean.set(b.id, ln)
    pitch += ln.p
    const yaw = -(b.heading + ln.y)

    // Breath: a slow swell and a slower settling, deeper and slower when lying down.
    const per = look.breath * (1 + 0.4 * sunk)
    const br = Math.sin(((time + look.phase) / per) * Math.PI * 2)
    const swell = 1 + (0.012 + 0.01 * sunk) * br
    y += -0.012 * br * (1 - sunk)

    // Down in the seat: the body sinks onto the floor of the bowl, level with its slant.
    const seatY = g0 + 0.24 - 0.79 * sc
    y = y + (seatY - y) * sunk
    pitch *= 1 - sunk
    roll *= 1 - sunk

    const bodyPos = new Vector3(b.x + shiftX * c - shiftZ * s, y, b.z + shiftX * s + shiftZ * c)
    tmp.o.position.copy(bodyPos)
    tmp.o.rotation.set(0, 0, 0)
    tmp.o.rotation.order = 'YZX'
    tmp.o.rotation.set(roll, yaw, pitch)
    tmp.o.scale.set(sc, sc * swell, sc * (1 + (swell - 1) * 0.5))
    tmp.o.updateMatrix()
    const body = tmp.o.matrix.clone()
    const lod = this.lod(bodyPos, eye)
    lod.body.setMatrixAt(lod.body.count, body)
    lod.body.setColorAt(lod.body.count++, look.tint)

    for (let k = 0; k < 6; k++) {
      const [hx, hy, hz] = HIPS[k]!
      const hip = new Vector3(hx, hy, hz).applyMatrix4(body)
      const f = b.feet[k]!
      const lift = b.lift[k]!
      let foot = new Vector3(f.x, this.ground(f.x, f.z) + (b.lie > 0 ? 0.24 * sunk : 0), f.z)
      if (lift > 0) {
        // Out wide and up: just far enough out that a stiff leg's tip clears the ground by h.
        const h = 0.07 * Math.sin(Math.PI * Math.min(1, lift))
        const out = new Vector3(foot.x - hip.x, 0, foot.z - hip.z)
        const need = Math.sqrt(Math.max(0, L * L - (hip.y - foot.y - h) ** 2))
        const lat = new Vector3(-s, 0, c).multiplyScalar(Math.sign(hz))
        const have = out.length()
        if (have < need) out.addScaledVector(lat, need - have)
        foot = new Vector3(hip.x + out.x, foot.y + h, hip.z + out.z)
      }
      let dir = foot.clone().sub(hip)
      let len = lift > 0 ? L : Math.min(dir.length(), L * 1.04)
      if (folded > 0) {
        // Folded up into the channel along the flank, pointing to the middle of the body.
        const toward = hx > 0.3 ? -1 : hx < -0.3 ? 1 : -1
        const f2 = new Vector3(toward, 0.03, Math.sign(hz) * 0.08).normalize().transformDirection(body)
        dir = dir.normalize().lerp(f2, folded)
        len = len + (L - len) * folded
      }
      dir.normalize()
      tmp.q.setFromUnitVectors(tmp.down, dir)
      tmp.s.set(sc, len / LEG_LEN, sc)
      tmp.m.compose(hip, tmp.q, tmp.s)
      lod.legs.setMatrixAt(lod.legs.count, tmp.m)
      lod.legs.setColorAt(lod.legs.count++, look.tint)
    }
  }

  /** A body lying folded, posed by the caller: the keeper on its carriage. */
  private drawFolded(pose: Matrix4, id: number, eye: Vector3, time: number) {
    const look = this.look(id)
    const br = Math.sin(((time + look.phase) / look.breath) * Math.PI * 2)
    const m = pose.clone().multiply(new Matrix4().makeScale(1, 1 + 0.012 * br, 1))
    const at = new Vector3().setFromMatrixPosition(m)
    const lod = this.lod(at, eye)
    lod.body.setMatrixAt(lod.body.count, m)
    lod.body.setColorAt(lod.body.count++, look.tint)
    for (let k = 0; k < 6; k++) {
      const [hx, hy, hz] = HIPS[k]!
      const hip = new Vector3(hx, hy, hz).applyMatrix4(m)
      const toward = hx > 0.3 ? -1 : hx < -0.3 ? 1 : -1
      const dir = new Vector3(toward, -0.25, Math.sign(hz) * 0.5).normalize().transformDirection(m)
      tmp.q.setFromUnitVectors(tmp.down, dir)
      tmp.s.set(1, 1, 1)
      tmp.m.compose(hip, tmp.q, tmp.s)
      lod.legs.setMatrixAt(lod.legs.count, tmp.m)
      lod.legs.setColorAt(lod.legs.count++, look.tint)
    }
  }
}

const frac = (v: number) => v - Math.floor(v)
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

/** Solve a 3x3 system by Cramer's rule. */
function solve3(a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, x: number, y: number, z: number): [number, number, number] {
  const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g)
  if (Math.abs(det) < 1e-9) return [x / a, 0, 0]
  return [
    (x * (e * i - f * h) - b * (y * i - f * z) + c * (y * h - e * z)) / det,
    (a * (y * i - f * z) - x * (d * i - f * g) + c * (d * z - y * g)) / det,
    (a * (e * z - y * h) - b * (d * z - y * g) + x * (d * h - e * g)) / det,
  ]
}

export type { V3 }
