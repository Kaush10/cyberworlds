// The picture of the descendants: reads PeopleState and draws it. Decides nothing about what they do; it only works out
// how a hard seed on three sliding stilts stands on the feet the state gives it, and where its lamp is.
//
// The body leans as the state says. Each stilt is a straight rod from its foot into the shell, as long as it needs to
// be. The two at the middle meet the belly to either side; the third meets it over its own foot, so when that foot goes
// from under one end to under the other its top runs along the belly with it. As one stilt lifts, the body rocks over
// the other two: it begins to go just before the foot leaves the ground, as you do with a ladder.

import {
  BufferAttribute, BufferGeometry, Color, CylinderGeometry, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh,
  Matrix4, Object3D, type Points, Quaternion, SphereGeometry, TorusGeometry, Vector3,
} from 'three'
import type { Lamp, LampField } from '../../render/lamplight'
import { lampPoints, type Shared } from '../../render/matter'
import { bayGround, CARRIED } from '../../sim/bay'
import { BODY, fold, hang, sink, type BeingState, type PeopleState } from '../../sim/people'
import { lampGlass, type Matter, peopleMaterial } from './people-matter'

/** Shells by distance, metres: rings along and round. Past the last a being is a line and a light. */
const LODS = [{ to: 25, n: 44, k: 28 }, { to: 70, n: 24, k: 16 }, { to: 150, n: 12, k: 10 }, { to: Infinity, n: 6, k: 6 }]
/** where the band and its lamp sit, over the half length: near the end it leads with */
const BAND = 0.7
/** the same fire as the harbour's lamps: the light at a metre, the glass, and the spark it is from far off */
const LIGHT = new Color(1.9, 1.08, 0.4), GLASS = new Color(5.5, 2.9, 1.0), SPARK = new Color(60, 33, 11)
const ROD = new Color(0.34, 0.28, 0.21), COLLAR = new Color(0.07, 0.055, 0.042)

/** How full the body is at u, -1 to 1 along it. */
const full = (u: number) => Math.max(1 - Math.abs(u) ** 2.3, 0) ** 0.62 * (1 - 0.12 * u)
/** A point of the shell, in the body's own frame: x along it to its lamp end, y up, z right; q goes round from z. */
const shell = (u: number, q: number, off = 0) => {
  const f = full(u), y = Math.sin(q)
  return new Vector3(u * BODY.half, (BODY.deep * f + off) * y * (y > 0 ? 1 : 0.8), (BODY.wide * f + off) * Math.cos(q))
}

/** Fixed differences that make each one itself: the shell's banding and tone, its age, a mend. */
interface Look { seed: number; old: number; tone: number; repair: number; breath: number; phase: number }
function individual(id: number): Look {
  const r = (k: number) => frac(Math.sin(id * 127.1 + k * 311.7) * 43758.5453)
  return { seed: r(1), old: r(2), tone: r(5), repair: id % 11 === 3 ? 1 : 0, breath: 5.2 + 2.2 * r(3), phase: r(4) * 10 }
}

const m4 = new Matrix4(), q4 = new Quaternion(), s3 = new Vector3(), up = new Vector3(0, 1, 0)

export class PeoplePicture {
  readonly group = new Group()
  /** each body's pose this frame, by id */
  private bodies = new Map<number, Matrix4>()
  private lamps: Lamp[] = []
  private shown = true
  private meshes: InstancedMesh[] = []
  private sparks: Points
  private coils: InstancedMesh
  private tools: InstancedMesh
  private line: InstancedMesh
  private lods: { body: InstancedMesh; look: InstancedBufferAttribute }[]
  private rods: InstancedMesh
  private pads: InstancedMesh
  private collars: InstancedMesh
  private bands: InstancedMesh
  private housings: InstancedMesh
  private glass: InstancedMesh
  private looks = new Map<number, Look>()
  /** how far each is into its rocking, eased so that it starts and ends softly */
  private rocking = new Map<number, number>()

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
    const skin = matter('SHELL'), rod = matter('ROD'), strap = matter('STRAP'), iron = matter('IRON', [0.12, 0.1, 0.08])
    this.lods = LODS.map((l) => {
      const g = tube(l.n, (i) => -Math.cos((i / l.n) * Math.PI), l.k, () => 0)
      const look = new InstancedBufferAttribute(new Float32Array(max * 4), 4)
      look.setUsage(DynamicDrawUsage)
      g.setAttribute('aLook', look)
      return { body: add(new InstancedMesh(g, skin, max)), look }
    })
    this.rods = add(new InstancedMesh(new CylinderGeometry(0.052, 0.04, 1, 8, 1, true).translate(0, 0.5, 0), rod, max * 3))
    this.pads = add(new InstancedMesh(new CylinderGeometry(0.09, 0.13, 0.06, 12).translate(0, 0.03, 0), rod, max * 3))
    this.collars = add(new InstancedMesh(new CylinderGeometry(0.07, 0.085, 0.2, 10), rod, max * 3))
    // The band: a strap laid round the shell, thick in the middle.
    const rows = [[-0.09, 0.004], [-0.07, 0.03], [0.07, 0.03], [0.09, 0.004]]
    this.bands = add(new InstancedMesh(tube(3, (i) => BAND + rows[i]![0]! / BODY.half, 40, (i) => rows[i]![1]!), strap, max))
    this.housings = add(new InstancedMesh(new TorusGeometry(0.115, 0.03, 8, 20), iron, max))
    this.glass = add(new InstancedMesh(new SphereGeometry(0.115, 16, 10), lampGlass(shared, GLASS), max))
    for (const m of [this.rods, this.pads, this.collars, this.glass]) m.setColorAt(0, new Color())
    // Things they carry: a coil of rope lashed on the back, a row of hung tools, a line let down into the water.
    this.coils = add(new InstancedMesh(new TorusGeometry(0.27, 0.036, 6, 24).rotateX(Math.PI / 2), strap, CARRIED.coils.length * 3))
    this.tools = add(new InstancedMesh(new CylinderGeometry(0.018, 0.028, 1, 6).translate(0, -0.5, 0), iron, CARRIED.tools.length * 6))
    this.line = add(new InstancedMesh(new CylinderGeometry(0.014, 0.014, 1, 5).translate(0, 0.5, 0), strap, 14))
    this.sparks = lampPoints(shared, new Array<number>(max * 3).fill(0), 0.42, SPARK)
    this.group.add(this.sparks)
  }

  update(state: PeopleState, eye: Vector3, dt: number) {
    for (const m of this.meshes) m.count = 0
    this.lamps.length = 0
    this.bodies.clear()
    for (const b of state.beings) this.draw(b, eye, dt, state.time)
    this.carry()
    for (const m of this.meshes) {
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
    }
    for (const l of this.lods) l.look.needsUpdate = true
    // From far off the glow round a lamp is all there is to see, and the body never quite hides it.
    const at = this.sparks.geometry.getAttribute('position'), lit = this.sparks.geometry.getAttribute('lit')
    this.lamps.forEach((l, i) => {
      const away = l.at.distanceTo(eye), p = l.at.clone().lerp(eye, (0.15 + 1.3 * clamp((away - 60) / 190, 0, 1)) / away)
      at.setXYZ(i, p.x, p.y, p.z)
      lit.setX(i, l.lit ** 2.5 * clamp((away - 12) / 40, 0, 1))
    })
    at.needsUpdate = lit.needsUpdate = true
    this.sparks.geometry.setDrawRange(0, this.lamps.length)
    // The nearest bodies stand between the sun and what is behind them.
    const near = [...this.bodies.values()].map((m) => ({ m, d: s3.setFromMatrixPosition(m).distanceTo(eye) })).filter((x) => x.d < 150).sort((a, b) => a.d - b.d)
    this.field.set(eye, this.lamps, near.map(({ m }) => m.clone().scale(s3.set(BODY.half * 0.97, BODY.deep, BODY.wide))))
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
      this.line.setMatrixAt(this.line.count++, m4.compose(prev, q4.setFromUnitVectors(up, d.normalize()), s3.set(1, len, 1)))
      prev = p
    }
  }

  private draw(b: BeingState, eye: Vector3, dt: number, time: number) {
    let look = this.looks.get(b.id)
    if (!look) this.looks.set(b.id, (look = individual(b.id)))
    const sc = b.size, floor = bayGround(b.x, b.z), away = Math.hypot(b.x - eye.x, floor + 2 - eye.y, b.z - eye.z)
    const lod = LODS.findIndex((l) => away < l.to)
    const c = Math.cos(b.heading), s = Math.sin(b.heading)
    const sunk = sink(b.lie), drawn = fold(b.lie)

    // Rocking over two stilts while the third swings: l is how far each one is unweighted, 0 to 1.
    const moving = b.gait !== 'stand' || b.odo < b.prepEnd - 1e-6
    let rock = this.rocking.get(b.id) ?? 0
    rock += ((moving ? 1 : 0) - rock) * (1 - Math.exp(-dt / 0.35))
    this.rocking.set(b.id, rock)
    const l = [0, 1, 2].map((k) => {
      const p = frac(b.odo / BODY.stride + BODY.order[k]! - BODY.swing / 2 + 0.5) - 0.5
      return rock * (0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, Math.abs(p) / 0.25)))
    })
    if (b.gait === 'stand' && b.propT < 1) l[0] = Math.sin(Math.PI * b.propT) // tipping over the two at the middle
    const side = l[1]! - l[2]!, low = b.tilt < 0 ? 1 : -1
    const br = Math.sin(((time + look.phase) / look.breath) * Math.PI * 2)
    // Its weight swings on as each stilt leaves the ground and is caught as the stilt lands.
    const sway = rock * Math.sin((b.odo / BODY.stride) * 3 * Math.PI * 2 - 0.9)
    const tilt = b.tilt + low * 0.06 * l[0]! + 0.04 * sway + 0.006 * br * (1 - sunk)
    const steep = Math.sin(Math.abs(b.tilt))
    const stand = floor + sc * (b.base + BODY.half * steep + BODY.deep * 0.6 + 0.05 * (l[0]! + l[1]! + l[2]!) - 0.03 * rock)
    const y = stand + (floor + sc * 1.16 - stand) * sunk
    const fwd = sc * (hang(b.tilt) - low * 0.1 * l[0]!), lat = sc * 0.2 * side
    const o = new Object3D()
    o.position.set(b.x + fwd * c - lat * s, y, b.z + fwd * s + lat * c)
    o.rotation.set(0.14 * side, -b.heading, tilt, 'YXZ')
    o.scale.setScalar(sc)
    o.updateMatrix()
    const body = o.matrix
    this.bodies.set(b.id, body.clone())

    const shape = this.lods[lod]!
    shape.look.setXYZW(shape.body.count, look.seed, look.old, look.tone, look.repair)
    shape.body.setMatrixAt(shape.body.count++, body)

    // The lamp hangs under the band: low, it lights the stone; raised, it faces what the body attends to.
    const lp = shell(BAND, -Math.PI / 2, 0.13).applyMatrix4(body)
    const glow = b.lamp * b.glow
    if (b.lamp > 0) this.lamps.push({ at: lp.clone(), color: LIGHT, lit: glow, reach: 9 })
    if (lod === 3) return
    this.bands.setMatrixAt(this.bands.count++, body)
    m4.compose(lp, q4.setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(0, -1, 0).transformDirection(body)), s3.setScalar(sc))
    this.housings.setMatrixAt(this.housings.count++, m4)
    this.glass.setMatrixAt(this.glass.count, m4)
    this.glass.setColorAt(this.glass.count++, new Color(glow, 0, 0))

    if (drawn >= 1) return
    for (let k = 0; k < 3; k++) {
      const f = b.feet[k]!
      const foot = new Vector3(f.x, bayGround(f.x, f.z), f.z)
      if (b.lie === 0 && b.lift[k]! > 0) foot.y += 0.3 * sc * Math.sin(Math.PI * Math.min(1, b.lift[k]!))
      const ahead = ((f.x - o.position.x) * c + (f.z - o.position.z) * s) / sc / (BODY.half * Math.max(0.42, Math.cos(tilt)))
      const u = k === 0 ? clamp(ahead * 0.94, -0.76, 0.76) : clamp(ahead * 0.3, -0.2, 0.2)
      const hip = shell(u, k === 0 ? -Math.PI / 2 : k === 1 ? -2.45 : -0.69, -0.04).applyMatrix4(body)
      foot.lerp(hip, drawn)
      const dir = hip.clone().sub(foot), len = Math.max(0.02, dir.length())
      q4.setFromUnitVectors(up, dir.normalize())
      this.put(this.rods, m4.compose(foot, q4, s3.set(sc, len, sc)), ROD)
      this.put(this.collars, m4.compose(hip, q4, s3.setScalar(sc)), COLLAR)
      this.put(this.pads, m4.compose(foot, q4.identity(), s3.setScalar(sc * (1 - drawn))), ROD)
    }
  }

  private put(m: InstancedMesh, at: Matrix4, c: Color) {
    m.setMatrixAt(m.count, at)
    m.setColorAt(m.count++, c)
  }
}

/** The shell's surface between rings i = 0..n at u(i), k points round, stood off by `off` metres. */
function tube(n: number, u: (i: number) => number, k: number, off: (i: number) => number) {
  const p: number[] = [], uv: number[] = [], index: number[] = []
  for (let i = 0; i <= n; i++) for (let j = 0; j < k; j++) {
    p.push(...shell(u(i), (j / k) * Math.PI * 2, off(i)).toArray())
    uv.push(j / k, i / n)
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) {
    const a = i * k + j, b = i * k + ((j + 1) % k)
    index.push(a, b, a + k, b, b + k, a + k)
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
