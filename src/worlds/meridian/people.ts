// The picture of the descendants: reads PeopleState and draws it. Decides nothing about what they do; it only works out
// how a hard seed on three sliding legs stands on the feet the state gives it, and where its lamp is.
//
// The body leans as the state says, and rides on its legs as its weight does (sim/poise.ts). Each leg runs from its foot
// into the shell and slides there, as long as it needs to be. The two at the middle meet the belly to either side; the
// third meets it over its own foot, so when that foot goes from under one end to under the other its root runs along the
// belly with it.

import {
  BufferAttribute, BufferGeometry, type Camera, Color, CylinderGeometry, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh,
  MathUtils, Matrix4, Object3D, type Points, type ShaderMaterial, Quaternion, TorusGeometry, Vector3,
} from 'three'
import { lampGlassShape, lampShellShape } from '../../render/lamp'
import { type Lamp, type LampField, MAX_BODIES } from '../../render/lamplight'
import { lampPoints, type Shared } from '../../render/matter'
import { bayGround, CARRIED, KEEPER } from '../../sim/bay'
import { BODY, fold, full, hang, sink, tucked, type BeingState, type PeopleState } from '../../sim/people'
import { foot as footShape, limb, root, shaft } from './legs'
import { girth, lampGlass, type Matter, peopleMaterial } from './people-matter'

/** Shells by distance, metres: rings along and round. Past the last a being is a line and a light. */
const LODS = [{ to: 25, n: 44, k: 28 }, { to: 70, n: 24, k: 16 }, { to: 150, n: 12, k: 10 }, { to: Infinity, n: 6, k: 6 }]
/** the last of these: no legs, no lamp of glass, no band */
const FAR = LODS.length - 1
/** where the band and its lamp sit, over the half length: near the end it leads with */
const BAND = 0.7
/** the glass of a lamp one can carry, metres: those that stand are two and three times that */
const GLASS = 0.15
/** the same fire as the harbour's lamps: the light at a metre, and the spark it is from far off */
const LIGHT = new Color(1.9, 1.08, 0.4), SPARK = new Color(60, 33, 11)
/** How wide the glow round a lamp is from far off, metres: on any day, and once every one of them stands upright under the raised ring. */
const GLOW = { day: 0.42, all: 4.6 }

/** A point of the shell, in the body's own frame: x along it to its lamp end, y up, z right; q goes round from z. */
const shell = (u: number, q: number, off = 0) => {
  const f = full(u), y = Math.sin(q)
  return new Vector3(u * BODY.half, (BODY.deep * f + off) * y * (y > 0 ? 1 : 0.8), (BODY.wide * f + off) * Math.cos(q))
}

const HANGS = shell(BAND, -Math.PI / 2, 0.13)

/** The same, read off a table: it is asked for thousands of times a frame. */
const FULL = Float64Array.from({ length: 402 }, (_, i) => full(Math.min(1, i / 200 - 1)))
const fullAt = (u: number) => {
  const i = (clamp(u, -1, 1) + 1) * 200, k = Math.floor(i)
  return FULL[k]! + (FULL[k + 1]! - FULL[k]!) * (i - k)
}

/** The cord the lamp hangs from: one length of it, wound round the shell three times by a foot that cannot see what it
 * does, so no two turns lie alike and the last crosses the others. */
function cord(turns = 3, k = 5, thick = 0.013) {
  const n = turns * 44, at: number[] = [], uv: number[] = [], index: number[] = []
  const on = (t: number) => {
    const q = t * turns * 2 * Math.PI
    return shell(BAND + (0.034 * (t - 0.5) * turns + 0.022 * Math.sin(q * 0.43 + 1) + 0.012 * Math.sin(q * 1.7) - 0.09 * Math.max(0, t - 0.72)) / BODY.half * 1.6, q - 1.9, -thick * 0.35)
  }
  for (let i = 0; i <= n; i++) {
    const p = on(i / n), way = on((i + 0.5) / n).sub(on((i - 0.5) / n)).normalize(), out = new Vector3(0, p.y, p.z).normalize(), side = new Vector3().crossVectors(way, out)
    for (let j = 0; j <= k; j++) {
      const a = (j / k) * 2 * Math.PI
      at.push(...p.clone().addScaledVector(out, thick * Math.sin(a)).addScaledVector(side, thick * Math.cos(a)).toArray())
      uv.push((i / n) * turns, j / k)
      if (i < n && j < k) index.push(i * (k + 1) + j, i * (k + 1) + j + 1, (i + 1) * (k + 1) + j, (i + 1) * (k + 1) + j, i * (k + 1) + j + 1, (i + 1) * (k + 1) + j + 1)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3))
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

/** Below 1 inside the shell, above it outside; its slope there is the way out. */
const within = (p: Vector3) => {
  const f = Math.max(fullAt(p.x / BODY.half), 1e-3)
  return Math.hypot(p.y / (BODY.deep * f * (p.y > 0 ? 1 : 0.8)), p.z / (BODY.wide * f))
}
/** How far along from a, outside, to b, inside, the shell is met, halving the way `times`. Leaves the way out of it there in `out`. */
function meet(a: Vector3, b: Vector3, out: Vector3, times: number): number {
  let lo = 0, hi = 1
  for (let i = 0; i < times; i++) {
    const t = (lo + hi) / 2
    if (Math.abs(p3.lerpVectors(a, b, t).x) < BODY.half && within(p3) < 1) hi = t
    else lo = t
  }
  p3.lerpVectors(a, b, hi)
  const at = within(p3)
  const slope = (['x', 'y', 'z'] as const).map((k) => within(q3.copy(p3).setComponent('xyz'.indexOf(k), p3[k] + 0.01)) - at)
  out.set(slope[0]!, slope[1]!, slope[2]!).normalize()
  return hi
}

/** Fixed differences that make each one itself: the shell's banding and tone, its age (past 1.5 the keeper's, a leg bound up), its mends. */
interface Look { seed: number; old: number; tone: number; mends: number; breath: number; phase: number }
function individual(id: number): Look {
  const r = (k: number) => frac(Math.sin(id * 127.1 + k * 311.7) * 43758.5453)
  if (id === KEEPER) return { seed: 0.37, old: 2, tone: 0.9, mends: 5, breath: 9, phase: 0 }
  return { seed: r(1), old: r(2), tone: r(5), mends: id % 11 === 3 ? 1 : 0, breath: 5.2 + 2.2 * r(3), phase: r(4) * 10 }
}

const m4 = new Matrix4(), m5 = new Matrix4(), q4 = new Quaternion(), s3 = new Vector3(), up1 = new Vector3(0, 1, 0), p3 = new Vector3(), q3 = new Vector3()

/** Things drawn many times over, each with what makes it itself. */
interface Part { mesh: InstancedMesh; look: InstancedBufferAttribute }

export class PeoplePicture {
  readonly group = new Group()
  /** each body's pose, by id, and the state it was laid from: far off it is laid again only when that has changed */
  private bodies = new Map<number, Matrix4>()
  private laid = new Map<number, BeingState>()
  private pose = new Object3D()
  private lamps: Lamp[] = []
  private shown = true
  private meshes: InstancedMesh[] = []
  private sparks: Points
  private coils: InstancedMesh
  private tools: InstancedMesh
  private line: InstancedMesh
  private lods: Part[]
  /** shafts, feet and roots, each with what makes it itself (seed, age, tone, bow) */
  private legs: { shaft: Part; foot: Part; root: Part }
  private bands: InstancedMesh
  private shells: Part
  private glass: InstancedMesh
  private looks = new Map<number, Look>()
  /** the way each foot was set down: it does not turn on the ground */
  private toes = new Map<number, number[]>()

  constructor(shared: Shared, private field: LampField, max: number) {
    const add = (m: InstancedMesh) => {
      m.instanceMatrix.setUsage(DynamicDrawUsage)
      m.frustumCulled = false
      m.count = 0
      this.group.add(m)
      this.meshes.push(m)
      return m
    }
    const matter = (kind: Matter, albedo?: [number, number, number]) => peopleMaterial(shared, field, kind, albedo)
    const skin = matter('SHELL'), strap = matter('STRAP'), iron = matter('IRON', [0.12, 0.1, 0.08])
    const part = (g: BufferGeometry, m: ShaderMaterial, n: number): Part => {
      const look = new InstancedBufferAttribute(new Float32Array(n * 4), 4)
      look.setUsage(DynamicDrawUsage)
      g.setAttribute('aLook', look)
      return { mesh: add(new InstancedMesh(g, m, n)), look }
    }
    this.lods = LODS.map((l) => part(tube(l.n, (i) => -Math.cos((i / l.n) * Math.PI), l.k, () => 0), skin, max))
    this.legs = { shaft: part(shaft(), matter('HORN'), max * 3), foot: part(footShape(), matter('HOOF'), max * 3), root: part(root(), matter('FOLD'), max * 3) }
    this.bands = add(new InstancedMesh(cord(), strap, max))
    // The lamp is the one that stands on the quay, off its stilt and small enough to carry.
    this.shells = part(lampShellShape(), matter('CASE'), max)
    this.glass = add(new InstancedMesh(lampGlassShape(), lampGlass(shared), max))
    this.glass.setColorAt(0, new Color())
    // Things they carry: a coil of rope lashed on the back, a row of hung tools, a line let down into the water.
    this.coils = add(new InstancedMesh(new TorusGeometry(0.27, 0.036, 6, 24).rotateX(Math.PI / 2), strap, CARRIED.coils.length * 3))
    this.tools = add(new InstancedMesh(new CylinderGeometry(0.018, 0.028, 1, 6).translate(0, -0.5, 0), iron, CARRIED.tools.length * 6))
    this.line = add(new InstancedMesh(new CylinderGeometry(0.014, 0.014, 1, 5).translate(0, 0.5, 0), strap, 14))
    this.sparks = lampPoints(shared, new Array<number>(max * 3).fill(0), GLOW.day, SPARK)
    this.sparks.geometry.setDrawRange(0, 0)
    this.group.add(this.sparks)
  }

  update(state: PeopleState, camera: Camera) {
    const eye = camera.position
    for (const m of this.meshes) m.count = 0
    this.lamps.length = 0
    for (const b of state.beings) this.draw(b, eye, state.time)
    this.carry()
    for (const m of this.meshes) {
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
    }
    for (const p of [...this.lods, ...Object.values(this.legs), this.shells]) p.look.needsUpdate = true
    // From far off the glow round a lamp is all there is to see, and the body never quite hides it.
    const at = this.sparks.geometry.getAttribute('position'), lit = this.sparks.geometry.getAttribute('lit')
    const up = state.beings.reduce((sum, b) => sum + clamp((b.tilt - 1.05) / 0.3, 0, 1), 0) / state.beings.length
    ;(this.sparks.material as ShaderMaterial).uniforms.uGrow!.value = (GLOW.all / GLOW.day - 1) * up
    this.lamps.forEach((l, i) => {
      const away = l.at.distanceTo(eye), p = p3.copy(l.at).lerp(eye, (0.15 + 1.3 * clamp((away - 60) / 190, 0, 1)) / away)
      at.setXYZ(i, p.x, p.y, p.z)
      lit.setX(i, l.lit ** 2.5 * clamp((away - 12) / 40, 0, 1)) // close by, the lamp is its own glow
    })
    at.needsUpdate = lit.needsUpdate = true
    this.sparks.geometry.setDrawRange(0, this.lamps.length)
    // The nearest bodies stand between the sun and what is behind them.
    const near: { m: Matrix4; d: number }[] = []
    for (const m of this.bodies.values()) {
      const d = s3.setFromMatrixPosition(m).distanceTo(eye)
      if (d < 150) near.push({ m, d })
    }
    near.sort((a, b) => a.d - b.d)
    this.field.set(camera, this.lamps, near.slice(0, MAX_BODIES).map(({ m }) => m.clone().scale(s3.set(BODY.half * 0.97, BODY.deep, BODY.wide))))
    if (!this.shown) this.field.dark()
  }

  /** Takes them out of the picture, and all lamplight and shadow with them, or puts them back: to see what they cost. */
  show(on: boolean) {
    this.group.visible = on
    this.shown = on
  }

  private carry() {
    for (const id of CARRIED.coils) {
      const body = this.bodies.get(id)
      if (body) for (let i = 0; i < 3; i++) this.coils.setMatrixAt(this.coils.count++, m4.makeTranslation(-0.75 + i * 0.02, 0.35 + i * 0.055, 0.02 * i).premultiply(body))
    }
    for (const id of CARRIED.tools) { // hung along the left flank, plumb whatever the body does
      const body = this.bodies.get(id)
      if (body) for (let i = 0; i < 6; i++) this.tools.setMatrixAt(this.tools.count++, m4.compose(new Vector3(-0.75 + i * 0.24, -0.05, -0.63).applyMatrix4(body), q4.identity(), s3.set(1, [0.42, 0.55, 0.36, 0.6, 0.48, 0.32][i]!, 1)))
    }
    const holder = this.bodies.get(CARRIED.line.id)
    if (!holder) return
    // Over the edge of the stone, and straight down.
    const a = new Vector3(1.85, -0.12, 0).applyMatrix4(holder), over = new Vector3(CARRIED.line.over.x, CARRIED.line.y, CARRIED.line.over.z)
    let prev = a
    for (let i = 1; i <= 14; i++) {
      const t = i / 12, p = a.clone().lerp(over, Math.min(1, t))
      p.y = t > 1 ? over.y * (13 - i) - 0.1 * (i - 12) : p.y - Math.sin(Math.PI * t) * 0.12
      const d = p.clone().sub(prev), len = d.length()
      this.line.setMatrixAt(this.line.count++, m4.compose(prev, q4.setFromUnitVectors(up1, d.normalize()), s3.set(1, len, 1)))
      prev = p
    }
  }

  private draw(b: BeingState, eye: Vector3, time: number) {
    let look = this.looks.get(b.id)
    if (!look) this.looks.set(b.id, (look = individual(b.id)))
    const sc = b.size, away = Math.hypot(b.x - eye.x, 4 - eye.y, b.z - eye.z)
    const lod = LODS.findIndex((l) => away < l.to)
    let body = this.bodies.get(b.id)
    if (!body) this.bodies.set(b.id, (body = new Matrix4()))
    if (lod === FAR && this.laid.get(b.id) === b) {
      this.set(this.lods[lod]!, body, look.seed, look.old, look.tone, look.mends)
      this.lamp(b, body)
      return
    }
    this.laid.set(b.id, b)
    const floor = bayGround(b.x, b.z)
    const c = Math.cos(b.heading), s = Math.sin(b.heading)
    const sunk = sink(b.lie)
    // It comes down on its low end. The leg there is drawn in as that end meets the stone; the other two come together
    // under the keel and let the rest down, one short prop, and are gone into the shell before the keel is down.
    const low = tucked(b.base), down = low * (1 - MathUtils.smoothstep(b.tilt, 0.46, 0.8)), lies = fold(b.lie)

    // Its weight, on its legs: off a leg before it lifts, on over the next, and a little past where it stops.
    const w = b.poise
    const br = Math.sin(((time + look.phase) / look.breath) * Math.PI * 2)
    const tilt = b.tilt + 0.06 * w.fore + w.nod + 0.006 * br * (1 - sunk) * (1 - 0.6 * down)
    const steep = Math.sin(Math.abs(b.tilt))
    const stand = floor + sc * (b.base + BODY.half * steep + BODY.deep * 0.6 + w.dip)
    const y = stand + (floor + sc * 1.16 - stand) * sunk
    const fwd = sc * (hang(b.tilt) - 0.1 * w.fore), lat = sc * 0.2 * w.side * (1 - down)
    const o = this.pose
    o.position.set(b.x + fwd * c - lat * s, y, b.z + fwd * s + lat * c)
    o.rotation.set(0.14 * w.side * (1 - down), -b.heading - w.yaw, tilt, 'YXZ')
    o.scale.setScalar(sc)
    o.updateMatrix()
    body.copy(o.matrix)
    this.set(this.lods[lod]!, body, look.seed, look.old, look.tone, look.mends)
    const lp = this.lamp(b, body), glow = b.lamp * b.glow
    if (lod === FAR) return
    if (lod < FAR - 1) this.bands.setMatrixAt(this.bands.count++, body)
    // Its glass at the end that leads, its open side to the ground.
    m4.copy(body).multiply(m5.makeScale(-GLASS, GLASS, -GLASS)).setPosition(lp)
    this.set(this.shells, m4, glow, 0, 0, 0)
    this.glass.setMatrixAt(this.glass.count, m4)
    this.glass.setColorAt(this.glass.count++, new Color(glow, 0, 0))

    if (lies >= 1 || down >= 1) return
    let toes = this.toes.get(b.id)
    if (!toes) this.toes.set(b.id, (toes = [0, 1, 2].map(() => b.heading)))
    const inside = body.clone().invert(), along = new Vector3(1, 0, 0).transformDirection(body), across = new Vector3(0, 0, 1).transformDirection(body)
    for (let k = 0; k < 3; k++) {
      const drawn = Math.max(lies, k === 0 ? low : down)
      if (drawn >= 1) continue
      const f = b.feet[k]!, up = b.lie === 0 ? Math.sin(Math.PI * Math.min(1, b.lift[k]!)) : 0
      const foot = new Vector3(f.x, bayGround(f.x, f.z) + 0.3 * sc * up, f.z)
      if (up > 0) toes[k] = b.heading
      const ahead = ((f.x - o.position.x) * c + (f.z - o.position.z) * s) / sc / (BODY.half * Math.max(0.42, Math.cos(tilt)))
      const u = k === 0 ? clamp(ahead * 0.66, -0.5, 0.5) : MathUtils.lerp(clamp(ahead * 0.3, -0.2, 0.2), 0.12, low)
      const round = k === 0 ? -Math.PI / 2 : -Math.PI / 2 + (k === 1 ? -1 : 1) * MathUtils.lerp(0.63, 0.25, low)
      const hip = shell(u, round, -0.12).applyMatrix4(body), face = new Vector3()
      if (k > 0) foot.lerp(q3.set(o.position.x + 0.25 * c, foot.y, o.position.z + 0.25 * s).addScaledVector(across, k === 1 ? -0.17 : 0.17), low)
      foot.lerp(hip, drawn)
      // No two of its legs are the same: each its own girth and bow, the middle two bowed outward, the third along the body.
      const seed = frac(look.seed * 7.7 + k * 0.381), bow = 0.03 + 0.035 * frac(seed * 5.3)
      const out = k === 0 ? along.clone().multiplyScalar(u < 0 ? -1 : 1) : across.clone().multiplyScalar(k === 1 ? -1 : 1)
      const len = hip.distanceTo(foot) + 0.2 * sc
      this.set(this.legs.shaft, limb(m4, foot, hip, out, sc, len), seed, look.old, look.tone, bow)
      // The foot stands flat, and leans up into the shaft; in the air it hangs.
      const turn = -toes[k]! - (k === 0 ? 0.2 : k === 1 ? -0.35 : 0.5), wide = sc * (1 - drawn) * (0.88 + 0.24 * frac(seed * 5.3))
      const rise = q3.copy(hip).sub(foot).normalize().addScaledVector(out, 4 * bow)
      m4.makeBasis(new Vector3(Math.cos(turn), -0.5 * up, -Math.sin(turn)).multiplyScalar(wide), p3.copy(rise).multiplyScalar((sc * (1 - drawn)) / Math.max(0.5, rise.y)), new Vector3(Math.sin(turn), 0, Math.cos(turn)).multiplyScalar(wide)).setPosition(foot)
      this.set(this.legs.foot, m4, seed, look.old, look.tone, 0)
      if (lod === FAR - 1) continue // from there nobody sees how it goes into the shell
      // The folds lie where it comes out of the shell, wherever along it that is now, on the shaft as it bows there.
      limb(m4, foot, hip, out, sc, len)
      const t = meet(foot.clone().applyMatrix4(inside), hip.clone().applyMatrix4(inside), face, lod ? 6 : 9), at = new Vector3().lerpVectors(foot, hip, t)
      const part = (t * foot.distanceTo(hip)) / len
      at.addScaledVector(q3.setFromMatrixColumn(m4, 0), (bow * len * 4 * part * (1 - part)) / sc)
      at.addScaledVector(q3.setFromMatrixColumn(m4, 2), (bow * len * 0.5 * (frac(seed * 9.1) - 0.5) * Math.sin(2 * Math.PI * part)) / sc)
      const thick = sc * clamp(girth((part * len) / sc) / 0.1, 0.8, 1.15) * Math.min(1, 2.5 * (1 - drawn)) // the folds close over it
      // They lie as steep on it as the shell does there.
      const into = -face.transformDirection(body).dot(q3.copy(hip).sub(foot).normalize())
      const slant = Math.min(1.5, Math.sqrt(Math.max(0, 1 - into * into)) / Math.max(into, 0.05))
      this.set(this.legs.root, limb(m4, foot, hip, face, thick, thick, at, slant), seed, look.old, look.tone, 0)
    }
  }

  /** Its lamp hangs under the band: low, it lights the stone; raised, it faces what the body attends to. */
  private lamp(b: BeingState, body: Matrix4): Vector3 {
    const at = HANGS.clone().applyMatrix4(body)
    if (b.lamp > 0) this.lamps.push({ at, color: LIGHT, lit: b.lamp * b.glow, reach: 9 })
    return at
  }

  private set({ mesh, look }: Part, at: Matrix4, ...own: [number, number, number, number]) {
    look.setXYZW(mesh.count, ...own)
    mesh.setMatrixAt(mesh.count++, at)
  }
}

/** The shell's surface between rings i = 0..n at u(i), k points round, stood off by `off` metres. */
export function tube(n: number, u: (i: number) => number, k: number, off: (i: number) => number) {
  const p: number[] = [], uv: number[] = [], index: number[] = []
  for (let i = 0; i <= n; i++) for (let j = 0; j < k; j++) {
    p.push(...shell(u(i), (j / k) * Math.PI * 2, off(i)).toArray())
    uv.push(j / k, i / n)
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) {
    const a = i * k + j, b = i * k + ((j + 1) % k)
    index.push(a, a + k, b, b, a + k, b + k)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3))
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

const frac = (v: number) => v - Math.floor(v)
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
