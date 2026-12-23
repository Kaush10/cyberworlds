// The picture of the descendants: reads PeopleState and draws it. Decides nothing about what they do; it only works
// out how a body of this build stands on the feet the state gives it, and where its lamp is.
//
// Two ways to draw the legs, to compare in film:
//   slide  each stilt is a pale rod in a dark sleeve that slides up into the body and down again. The body is free
//          to hold itself tall or sink low, to tip one end up toward what it attends to, and to rock a little as
//          each stilt takes its weight.
//   swing  round one's stiff legs of fixed length: the body's height and tilt follow from where the feet stand, and a
//          swinging leg goes out wide to clear the ground.

import {
  BufferAttribute, BufferGeometry, Color, CylinderGeometry, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh,
  Matrix4, Object3D, Quaternion, SphereGeometry, TorusGeometry, Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { BODY, fold, sink, type BeingState, type PeopleState, type V3 } from '../../src/sim/people'
import { glowMaterial, litMaterial, type Lamps, type Shared } from './look'

export type Stilts = 'slide' | 'swing'
export const LEG_LEN = 0.9
/** hips in the model's own frame (x along the body, y up, z to the right) */
const HIPS = [
  [1.15, 0.9, -0.36], [1.15, 0.9, 0.36], [0.0, 0.84, -0.38], [0.0, 0.84, 0.38], [-1.15, 0.9, -0.36], [-1.15, 0.9, 0.36],
] as const
const HIP_Y = 0.87
const LODS = [22, 80, Infinity]
/** where the band sits along the body: round the middle, or near the end it leads with */
const BAND_AT = { mid: 0.3, end: 1.22 }
export const AMBER: [number, number, number] = [60, 38, 16]

/** Fixed differences that make each one itself: the shell's banding and tone, its age, a mend, its band. */
export interface Look { seed: number; old: number; tone: number; repair: number; breath: number; phase: number; band: 'mid' | 'end'; side: 1 | -1 }
export function individual(id: number): Look {
  const r = (k: number) => {
    const x = Math.sin(id * 127.1 + k * 311.7) * 43758.5453
    return x - Math.floor(x)
  }
  return {
    seed: r(1),
    old: [0.15, 0.9, 0.35, 0.95, 0.1, 0.6, 0.25, 0.75, 0.5, 0.3][id % 10]!,
    tone: [0.1, 0.85, 0.45, 0.6, 0.0, 0.95, 0.3, 0.7, 0.2, 0.5][id % 10]!,
    repair: id === 3 ? 1 : 0,
    breath: 5.2 + 2.2 * r(3),
    phase: r(4) * 10,
    band: id % 3 === 1 ? 'mid' : 'end',
    side: id % 2 ? 1 : -1,
  }
}

interface Lod { body: InstancedMesh; look: InstancedBufferAttribute }
const tmp = { m: new Matrix4(), q: new Quaternion(), v: new Vector3(), s: new Vector3(), o: new Object3D(), down: new Vector3(0, -1, 0), up: new Vector3(0, 1, 0) }

/** A lamp as the scene needs it: where it is (in the parent's frame) and how bright, 0..1 of full. */
export interface LampOut { p: Vector3; glow: number; out: Vector3 }

export class PeoplePicture {
  readonly lods: Lod[] = []
  readonly looks = new Map<number, Look>()
  /** each body's pose this frame, in the parent's frame */
  readonly bodies = new Map<number, Matrix4>()
  readonly lamps: LampOut[] = []
  readonly meshes: InstancedMesh[] = []
  private rods: InstancedMesh
  private sleeves: InstancedMesh
  private legs: InstancedMesh
  private bands: Record<'mid' | 'end', InstancedMesh>
  private housings: InstancedMesh
  private glass: InstancedMesh
  private lampAt: Record<'mid' | 'end', { p: Vector3; n: Vector3 }>
  /** eased attention per body: tip (pitch toward what it attends to) and twist */
  private lean = new Map<number, { p: number; y: number }>()

  constructor(
    parent: Object3D, shared: Shared, lamps: Lamps, parts: { body: BufferGeometry[]; leg: BufferGeometry[] }, max: number,
    private ground: (x: number, z: number) => number, public stilts: Stilts = 'slide',
  ) {
    const shell = litMaterial(shared, lamps, 'SHELL')
    const rod = litMaterial(shared, lamps, 'ROD')
    const add = (m: InstancedMesh) => {
      m.instanceMatrix.setUsage(DynamicDrawUsage)
      m.frustumCulled = false
      m.count = 0
      parent.add(m)
      this.meshes.push(m)
      return m
    }
    for (let l = 0; l < 3; l++) {
      const g = parts.body[l]!
      if (g.getAttribute('color')) g.setAttribute('age', g.getAttribute('color'))
      const look = new InstancedBufferAttribute(new Float32Array(max * 4), 4)
      look.setUsage(DynamicDrawUsage)
      g.setAttribute('aLook', look)
      this.lods.push({ body: add(new InstancedMesh(g, shell, max)), look })
    }
    // Rod: 0.9 long from the pad up; sleeve: 1 long from its top down, drawn stretched.
    const rodGeo = mergeGeometries([
      new CylinderGeometry(0.028, 0.04, LEG_LEN, 8, 1).translate(0, LEG_LEN / 2, 0),
      new CylinderGeometry(0.06, 0.075, 0.05, 10, 1).translate(0, 0.025, 0),
    ])!
    const sleeveGeo = new CylinderGeometry(0.058, 0.066, 1, 10, 1).translate(0, -0.5, 0)
    this.rods = add(new InstancedMesh(rodGeo, rod, max * 6))
    this.sleeves = add(new InstancedMesh(sleeveGeo, rod, max * 6))
    this.legs = add(new InstancedMesh(parts.leg[0]!, rod, max * 6))
    for (const m of [this.rods, this.sleeves, this.legs]) m.setColorAt(0, new Color())

    const strap = litMaterial(shared, lamps, 'STRAP')
    const mid = bandGeometry(parts.body[0]!, BAND_AT.mid), end = bandGeometry(parts.body[0]!, BAND_AT.end)
    this.bands = { mid: add(new InstancedMesh(mid.geo, strap, max)), end: add(new InstancedMesh(end.geo, strap, max)) }
    this.lampAt = { mid: mid.lamp, end: end.lamp }
    this.housings = add(new InstancedMesh(new TorusGeometry(0.1, 0.024, 8, 20), litMaterial(shared, lamps, 'IRON', [0.12, 0.1, 0.08]), max))
    this.glass = add(new InstancedMesh(new SphereGeometry(0.085, 14, 8).scale(1, 1, 0.55), glowMaterial(shared, [AMBER[0] * 0.04, AMBER[1] * 0.04, AMBER[2] * 0.04]), max))
    this.glass.setColorAt(0, new Color())
  }

  /** Draw every being as the state has it. `extra` adds bodies posed elsewhere (the keeper on its carriage). */
  update(state: PeopleState, eye: Vector3, dt: number, extra: { pose: Matrix4; id: number }[] = []) {
    for (const m of this.meshes) m.count = 0
    this.lamps.length = 0
    this.bodies.clear()
    for (const b of state.beings) this.drawBeing(b, eye, dt, state.time)
    for (const e of extra) this.drawFolded(e.pose, e.id, eye, state.time)
    for (const m of this.meshes) {
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
    }
    for (const l of this.lods) l.look.needsUpdate = true
  }

  look(id: number) {
    let k = this.looks.get(id)
    if (!k) this.looks.set(id, (k = individual(id)))
    return k
  }

  private putBody(m: Matrix4, id: number, eye: Vector3, glow: number, lamp: number) {
    const k = this.look(id)
    const at = tmp.v.setFromMatrixPosition(m)
    const lod = this.lods[LODS.findIndex((x) => at.distanceTo(eye) < x)]!
    const i = lod.body.count++
    lod.body.setMatrixAt(i, m)
    lod.look.setXYZW(i, k.seed, k.old, k.tone, k.repair)
    const band = this.bands[k.band]
    band.setMatrixAt(band.count++, m)
    // The lamp on the band, on its right flank, looking out.
    const la = this.lampAt[k.band]
    const lp = la.p.clone().setZ(la.p.z * k.side).applyMatrix4(m)
    const ln = la.n.clone().setZ(la.n.z * k.side).transformDirection(m)
    tmp.q.setFromUnitVectors(new Vector3(0, 0, 1), ln)
    tmp.m.compose(lp, tmp.q, tmp.s.setScalar(m.getMaxScaleOnAxis()))
    this.housings.setMatrixAt(this.housings.count++, tmp.m)
    this.glass.setMatrixAt(this.glass.count, tmp.m)
    const lit = lamp * glow
    this.glass.setColorAt(this.glass.count++, new Color(lit, 0, 0))
    if (lamp > 0) this.lamps.push({ p: lp.clone().addScaledVector(ln, 0.06), glow: lit, out: ln.clone() })
    this.bodies.set(id, m.clone())
  }

  private drawBeing(b: BeingState, eye: Vector3, dt: number, time: number) {
    const look = this.look(b.id)
    const sc = b.size
    const g0 = this.ground(b.x, b.z)
    const c = Math.cos(b.heading), s = Math.sin(b.heading)
    const sunk = sink(b.lie), folded = fold(b.lie)
    const slide = this.stilts === 'slide'

    // Attention, eased: with no head, the body tips one end up toward what it attends to, and twists a little.
    const ln = this.lean.get(b.id) ?? { p: 0, y: 0 }
    const dx = b.look.x - b.x, dz = b.look.z - b.z, dy = b.look.y - (g0 + BODY.eye)
    const fwd = dx * c + dz * s, side = -dx * s + dz * c
    const elev = Math.atan2(dy, Math.max(1, Math.hypot(fwd, side)))
    const twist = Math.atan2(side, Math.abs(fwd) + 2) * Math.sign(fwd || 1)
    const k = 1 - Math.exp(-dt / 1.6) // slow, as everything about them
    const tipTo = slide ? clamp(elev * 0.9, -0.12, 0.44) * Math.sign(fwd || 1) : clamp(elev * 0.25, -0.05, 0.05)
    ln.p += (tipTo * (1 - sunk) - ln.p) * k
    ln.y += (clamp(twist * 0.25, -0.09, 0.09) - ln.y) * k
    this.lean.set(b.id, ln)

    // Weight on each foot: a foot gives its weight up over the last eighth of its stance.
    const moving = b.act === 'walk' || b.act === 'turn' || b.lift.some((x) => x > 0)
    const phase = (kk: number) => frac(b.odo / BODY.stride + BODY.order[kk]!)
    let H: number, A: number, C: number
    let cx = 0, cz = 0, sw = 0
    const toW = (x: number, z: number) => ({ x: b.x + (x * c - z * s) * sc, z: b.z + (x * s + z * c) * sc })
    {
      let sx = 0, sz = 0, sy = 0, sxx = 0, szz = 0, sxz = 0, sxy = 0, szy = 0
      for (let kk = 0; kk < 6; kk++) {
        const [hx, hy, hz] = HIPS[kk]!
        const p = phase(kk)
        const before = moving && b.lie === 0 ? smooth(0.86, 1.0, p) : 0
        let want: number, wk: number
        if (slide) {
          // Each corner sags as its stilt lets go and gives a little as the stilt takes the weight again.
          const lifting = b.lift[kk]! > 0 ? Math.sin(Math.PI * b.lift[kk]!) : 0
          const taking = moving && b.lie === 0 ? Math.exp(-Math.max(0, p - BODY.swing) * 14) * smooth(BODY.swing - 0.01, BODY.swing + 0.01, p) : 0
          want = -(0.06 * lifting + 0.035 * taking + 0.02 * before) * sc
          wk = 1
        } else {
          const hip = toW(hx, hz)
          const f = b.feet[kk]!
          const horiz = Math.hypot(f.x - hip.x, f.z - hip.z)
          const L = LEG_LEN * sc
          want = Math.sqrt(Math.max(0.05, L * L - horiz * horiz)) - hy * sc
          wk = b.lift[kk]! > 0 ? 0.05 : 1 - 0.8 * before
        }
        sw += wk; sx += wk * hx; sz += wk * hz; sy += wk * want
        sxx += wk * hx * hx; szz += wk * hz * hz; sxz += wk * hx * hz; sxy += wk * hx * want; szy += wk * hz * want
        const f = b.feet[kk]!
        cx += wk * ((f.x - b.x) * c + (f.z - b.z) * s)
        cz += wk * (-(f.x - b.x) * s + (f.z - b.z) * c)
      }
      ;[H, A, C] = solve3(sw, sx, sz, sx, sxx, sxz, sz, sxz, szz, sy, sxy, szy)
    }
    cx /= sw; cz /= sw
    const shiftX = cx * 0.35, shiftZ = cz * 0.5
    let pitch: number, roll: number, y: number
    if (slide) {
      pitch = clamp(Math.atan(A) * 1.0, -0.06, 0.06) + ln.p
      roll = clamp(-Math.atan(C) * 1.0 - shiftZ * 0.25, -0.06, 0.06)
      // Tall, level or sunk low; raised further while one end is tipped up, so the low end's stilts keep a length.
      const hipY = 0.86 + (b.tall > 0 ? 0.3 : 0.3) * b.tall + 0.55 * Math.abs(Math.sin(ln.p))
      y = g0 + (hipY - HIP_Y) * sc + H
    } else {
      pitch = clamp(Math.atan(A) * 0.6, -0.07, 0.07) + ln.p
      roll = clamp(-Math.atan(C) * 0.6 - shiftZ * 0.25, -0.07, 0.07)
      y = g0 + H
    }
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

    tmp.o.position.set(b.x + shiftX * c - shiftZ * s, y, b.z + shiftX * s + shiftZ * c)
    tmp.o.rotation.order = 'YZX'
    tmp.o.rotation.set(roll, yaw, pitch)
    tmp.o.scale.set(sc, sc * swell, sc * (1 + (swell - 1) * 0.5))
    tmp.o.updateMatrix()
    const body = tmp.o.matrix.clone()
    this.putBody(body, b.id, eye, b.glow, b.lamp)

    const inv = body.clone().invert()
    for (let kk = 0; kk < 6; kk++) {
      const [hx, hy, hz] = HIPS[kk]!
      let hip = new Vector3(hx, hy, hz).applyMatrix4(body)
      const f = b.feet[kk]!
      const lift = b.lift[kk]!
      const fy = this.ground(f.x, f.z) + (b.lie > 0 ? 0.24 * sunk : 0)
      let foot = new Vector3(f.x, fy, f.z)
      if (slide && folded <= 0) {
        // The stilt draws straight up into its sleeve and comes straight down again.
        // Its top runs in the channel along the belly: the stilt stands plumb under the body wherever its foot is,
        // and the body glides on over it.
        const local = new Vector3(f.x, fy, f.z).applyMatrix4(inv)
        hip = new Vector3(clamp(local.x, -1.75, 1.75), hy, hz).applyMatrix4(body)
        hip.x = f.x + (hip.x - f.x) * 0.15
        hip.z = f.z + (hip.z - f.z) * 0.15
        const stance = hip.y - fy
        if (lift > 0) foot.y += Math.min(0.24, Math.max(0, stance - 0.5)) * Math.sin(Math.PI * Math.min(1, lift))
        const dir = hip.clone().sub(foot)
        const L = Math.max(0.45, dir.length())
        dir.normalize()
        tmp.q.setFromUnitVectors(tmp.up, dir)
        tmp.m.compose(foot, tmp.q, tmp.s.set(sc, 1, sc))
        this.rods.setMatrixAt(this.rods.count, tmp.m)
        this.rods.setColorAt(this.rods.count++, ROD_COL)
        const vis = Math.max(0.06, L - 0.75)
        tmp.m.compose(hip.clone().addScaledVector(dir, 0.22), tmp.q, tmp.s.set(sc, vis + 0.22, sc))
        this.sleeves.setMatrixAt(this.sleeves.count, tmp.m)
        this.sleeves.setColorAt(this.sleeves.count++, SLEEVE_COL)
        continue
      }
      const L = LEG_LEN * sc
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
      tmp.m.compose(hip, tmp.q, tmp.s.set(sc, len / LEG_LEN, sc))
      this.legs.setMatrixAt(this.legs.count, tmp.m)
      this.legs.setColorAt(this.legs.count++, slide ? ROD_COL : LEG_COL)
      void hy
    }
  }

  /** A body lying folded, posed by the caller: the keeper on its carriage. */
  private drawFolded(pose: Matrix4, id: number, eye: Vector3, time: number) {
    const look = this.look(id)
    const br = Math.sin(((time + look.phase) / look.breath) * Math.PI * 2)
    const m = pose.clone().multiply(new Matrix4().makeScale(1, 1 + 0.012 * br, 1))
    this.putBody(m, id, eye, 0.7, 1)
    for (let kk = 0; kk < 6; kk++) {
      const [hx, hy, hz] = HIPS[kk]!
      const hip = new Vector3(hx, hy, hz).applyMatrix4(m)
      const toward = hx > 0.3 ? -1 : hx < -0.3 ? 1 : -1
      const dir = new Vector3(toward, -0.25, Math.sign(hz) * 0.5).normalize().transformDirection(m)
      tmp.q.setFromUnitVectors(tmp.down, dir)
      tmp.m.compose(hip, tmp.q, tmp.s.set(1, 1, 1))
      this.legs.setMatrixAt(this.legs.count, tmp.m)
      this.legs.setColorAt(this.legs.count++, ROD_COL)
    }
  }
}

const ROD_COL = new Color(0.4, 0.36, 0.3)
const SLEEVE_COL = new Color(0.08, 0.062, 0.046)
const LEG_COL = new Color(0.3, 0.25, 0.2)

/**
 * A strap round the body at x, laid just over the shell's own section there, and the place on its right flank where
 * the lamp sits (with the way it faces).
 */
function bandGeometry(body: BufferGeometry, x: number) {
  const pos = body.getAttribute('position')
  const pts: { y: number; z: number }[] = []
  let width = Infinity
  for (let i = 0; i < pos.count; i++) width = Math.min(width, Math.abs(pos.getX(i) - x) || Infinity)
  for (let i = 0; i < pos.count; i++) if (Math.abs(Math.abs(pos.getX(i) - x) - width) < 1e-4) pts.push({ y: pos.getY(i), z: pos.getZ(i) })
  const cy = pts.reduce((a, p) => a + p.y, 0) / pts.length
  const cz = pts.reduce((a, p) => a + p.z, 0) / pts.length
  const polar = pts.map((p) => ({ a: Math.atan2(p.z - cz, p.y - cy), r: Math.hypot(p.z - cz, p.y - cy) })).sort((a, b) => a.a - b.a)
  const radius = (a: number) => {
    // nearest two samples around a
    let best = polar[0]!, second = polar[1]!
    for (const p of polar) {
      const d = Math.abs(wrap(p.a - a))
      if (d < Math.abs(wrap(best.a - a))) { second = best; best = p } else if (d < Math.abs(wrap(second.a - a))) second = p
    }
    const da = Math.abs(wrap(best.a - a)), db = Math.abs(wrap(second.a - a))
    return (best.r * db + second.r * da) / Math.max(da + db, 1e-6)
  }
  const N = 64
  const rows = [[-0.075, 0.012], [-0.06, 0.028], [0, 0.034], [0.06, 0.028], [0.075, 0.012]] as const
  const position: number[] = [], uv: number[] = [], index: number[] = []
  for (let j = 0; j < rows.length; j++) {
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2 - Math.PI
      const r = radius(a) + rows[j]![1]
      position.push(x + rows[j]![0], cy + Math.cos(a) * r, cz + Math.sin(a) * r)
      uv.push(i / N, j / (rows.length - 1))
    }
  }
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < N; i++) {
    const a = j * (N + 1) + i, b = a + N + 1
    index.push(a, a + 1, b, a + 1, b + 1, b)
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  geo.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
  geo.setIndex(index)
  geo.computeVertexNormals()
  const la = Math.PI / 2 - 0.75 // high on the right flank, seen from the side and from above
  const lr = radius(la) + 0.04
  return {
    geo,
    lamp: { p: new Vector3(x, cy + Math.cos(la) * lr, cz + Math.sin(la) * lr), n: new Vector3(0, Math.cos(la), Math.sin(la)) },
  }
}

const frac = (v: number) => v - Math.floor(v)
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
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
