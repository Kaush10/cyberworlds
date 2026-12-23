// Proof for the descendants: a plain stretch of the quay in the bay of ribs, at dusk, in the air pipeline's light and
// water, with all thirty-one of them living along it. capture.mjs films the runs.
//
//   ?run=film   20 s from 25 m, the camera still: one walking with a small one behind it, two greeting, one bent over
//               its work; the Voyager comes in from the left, they come up tall to it, and turn away
//   ?run=walk   10 s of the walk alone, from 14 m
//   ?run=end    10 s from 300 m out on the water: the ring stands up and the whole line lifts
//   ?run=acts   one act at a time, for silhouettes at 60 m

import {
  BufferAttribute, BufferGeometry, Color, CylinderGeometry, DirectionalLight, DynamicDrawUsage, Group, HemisphereLight,
  InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, Plane, PMREMGenerator, Points, Quaternion, Scene, Sphere,
  SphereGeometry, TorusGeometry, Vector3, WebGLRenderer, type Material,
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { Pipeline } from '../air/pipeline'
import type { Standin } from '../air/standins'
import { lampMaterial } from '../air/surface'
import { atHour, QUALITY, WORLDS, type Hour } from '../air/worlds'
import { along, BAY, bayGround, bayPlans, gapAt, onBay, onQuay, STAGE } from '../../src/sim/bay'
import { ARCH, initPeople, stepPeople, type BeingPlan, type PeopleInput, type PeopleState, type V3 } from '../../src/sim/people'
import { Voyager } from '../../src/voyager/model'
import { pose as shellPose } from '../../src/voyager/pose'
import { AMBER, PeoplePicture, seatGeometry } from './beings'
import { lampUniforms, litMaterial, MAX_LAMPS } from './look'
import quayUrl from './quay.glb?url'

const params = new URLSearchParams(location.search)
type Run = 'film' | 'walk' | 'end' | 'acts'
const RUN = (params.get('run') ?? 'film') as Run
const DT = 1 / 120

// ---------------------------------------------------------------- renderer and air

const renderer = new WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true })
renderer.setPixelRatio(Number(params.get('dpr') ?? 1))
renderer.setSize(innerWidth, innerHeight)
renderer.autoClear = false
document.body.appendChild(renderer.domElement)
const pipeline = new Pipeline(renderer, QUALITY.high)
/** Dusk over the bay: the sun just up over the sea to the north-west, under the harbour's own sky. */
const DUSK: Hour = {
  sun: { azimuth: Math.atan2(-0.71, -0.69), elevation: (7 * Math.PI) / 180, color: [1.7, 0.98, 0.54], hidden: true },
  ambient: [0.3, 0.3, 0.42],
  ground: [0.06, 0.055, 0.06],
  haze: { extinction: [2.2e-4, 2.2e-4, 2.3e-4], height: 160, albedo: [0.9, 0.8, 0.76], g: 0.7 },
  sky: { file: 'sky/w1-dusk.jpg', sunU: 0.6046, below: 2, gain: 1 },
  water: { absorb: [0.6, 0.42, 0.38], scatter: [0.0012, 0.0022, 0.003], bed: [0.05, 0.05, 0.05], ripple: 0.4, swell: { amplitude: 0.05, length: 60, heading: 1.2 } },
  weather: { falls: [], plumes: [] },
  grade: { exposure: 0.78, contrast: 0.42, saturation: 0.95 },
}
// By the time the ring stands up the sun has gone from the quay and the lamps are the brightest things on it.
if (RUN === 'end') Object.assign(DUSK, { sun: { ...DUSK.sun, color: [0.7, 0.36, 0.22] }, ambient: [0.22, 0.22, 0.32], sky: { ...DUSK.sky!, gain: 0.75 } })
const shared = pipeline.shared
const lamps = lampUniforms()
const camera = new PerspectiveCamera(32, innerWidth / innerHeight, 0.1, 9000)
const world = new Group()
pipeline.mirror.add(world)

// The Voyager's shell is drawn with ordinary lights.
pipeline.scene.add(new HemisphereLight(new Color(0.6, 0.56, 0.66), new Color(0.05, 0.05, 0.055), 0.9))
const low = new DirectionalLight(new Color(1, 0.62, 0.36), 1.3)
low.position.set(-0.69, 0.12, -0.71)
pipeline.scene.add(low)
pipeline.scene.environment = new PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture
pipeline.scene.environmentIntensity = 0.12

function mesh(geo: BufferGeometry, mat: Material, parent: Group = world) {
  const m = new Mesh(geo, mat)
  m.frustumCulled = false
  parent.add(m)
  return m
}

// ---------------------------------------------------------------- the acts, one to a panel

const U = gapAt(STAGE)
const at = (du: number, v: number) => onBay(U + du, v)
const wait = { kind: 'wait' as const, seconds: 9999 }
const from = (du: number, v: number): V3 => ({ ...at(du, v), y: 0.5 })
interface Act { name: string; plans: Omit<BeingPlan, 'id'>[]; t: number; input?: (t: number) => Partial<PeopleInput>; seat?: boolean }
const H = along(U)
/** Each seen from the water, 60 m off, at time t. */
const ACTS: Act[] = [
  { name: 'at rest', t: 5, plans: [{ start: at(0, 12), heading: H + 0.3, day: [wait] }] },
  { name: 'walking', t: 16, plans: [{ start: at(-7, 12), heading: H, day: [{ kind: 'walk', to: at(30, 12) }] }, { start: at(-12.4, 12), heading: H, size: 0.62, lamp: 0, day: [{ kind: 'follow', id: 0, gap: 5.4, seconds: 9999 }] }] },
  { name: 'greeting', t: 30, plans: [1, -1].map((s) => ({ start: at(-s * (ARCH + 1.6), 12), heading: s > 0 ? H : H + Math.PI, day: [{ kind: 'meet' as const, at: at(-s * ARCH, 12), heading: s > 0 ? H : H + Math.PI, seconds: 99, with: s > 0 ? 1 : 0 }] })) },
  { name: 'attending', t: 16, input: (t) => ({ voyager: t > 8 ? from(24, 20) : null }), plans: [{ start: at(0, 12), heading: H + 0.2, day: [wait] }] },
  { name: 'turned away', t: 40, input: (t) => ({ voyager: t > 8 ? from(24, 16) : null }), plans: [{ start: at(0, 12), heading: H + 0.2, day: [wait] }] },
  { name: 'watching the ring', t: 14, plans: [{ start: at(0, 12), heading: H + 0.4, day: [{ ...wait, look: { ...at(60, -700), y: 1000 } }] }] },
  { name: 'lying in its seat', t: 24, seat: true, plans: [{ start: at(0, 12), heading: H + 0.25, seat: at(0, 12), seatHeading: H + 0.25, day: [{ kind: 'lie', seconds: 9999 }] }] },
  { name: 'the end', t: 30, input: (t) => ({ rise: Math.min(1, Math.max(0, (t - 8) / 10)) }), plans: [-7, 0, 6].map((du, i) => ({ start: at(du, 12 - i), heading: H + 0.4 * i - 0.2 + (i === 1 ? Math.PI : 0), day: [wait] })) },
]

// ---------------------------------------------------------------- the runs

interface Frame { voyager: V3 | null; heading: number; cam: [Vector3, Vector3]; fov: number; rise: number }
const v3 = (p: { x: number; z: number }, y: number) => new Vector3(p.x, y, p.z)
const ramp = (a: number, b: number, t: number) => Math.min(1, Math.max(0, (t - a) / (b - a)))

/** Each run as a function of its own time t, with PRE seconds of the day run before it. */
function script(t: number): Frame {
  if (RUN === 'walk') return { voyager: null, heading: 0, rise: 0, fov: 40, cam: [v3(at(-6.5, 28), 3.6), v3(at(-10.4, 14), 4.4)] }
  if (RUN === 'end') return { voyager: null, heading: 0, rise: ramp(1.2, 8.5, t), fov: 48, cam: [v3(at(0, 312), 6), v3(at(0, 12), 34)] }
  // In over the water from the west, slowing to a stop off the quay's edge.
  const e = ramp(0, 9, t)
  const du = -74 + 59.5 * e * e * (3 - 2 * e), p = at(du, 21)
  return { voyager: { ...p, y: 0 }, heading: along(U + du), rise: 0, fov: 49, cam: [v3(at(8, 35), 3.8), v3(at(-1.5, 11.5), 5.0)] }
}
const PRE = { film: 15, walk: 8, end: 21, acts: 0 }[RUN]
let act = ACTS[0]!
let plans: BeingPlan[] = bayPlans()
let people: PeopleState = initPeople(plans)
let simTime = 0

function stepTo(t: number) {
  while (simTime < t + PRE - 1e-9) {
    simTime += DT
    const f = script(Math.max(0, simTime - PRE))
    const input: PeopleInput = { time: simTime, voyager: simTime >= PRE ? f.voyager : null, glass: null, act: 'quiet', rise: f.rise, ground: onQuay }
    people = stepPeople(people, plans, RUN === 'acts' ? { ...input, voyager: null, ...act.input?.(simTime) } : input, DT)
  }
}

// ---------------------------------------------------------------- build

async function build() {
  const [quay, voyager] = await Promise.all([new GLTFLoader().loadAsync(quayUrl), Voyager.load()])
  const place = new Group(), casters = new Group()
  const kinds: Record<string, Material> = {
    wall: litMaterial(shared, lamps, 'STONE', [0.32, 0.3, 0.27]),
    hollow: litMaterial(shared, lamps, 'STONE', [0.075, 0.073, 0.068]),
    paving: litMaterial(shared, lamps, 'STONE', [0.13, 0.12, 0.11]),
    iron: litMaterial(shared, lamps, 'IRON', [0.06, 0.055, 0.05]),
    leaf: litMaterial(shared, lamps, 'IRON', [0.1, 0.075, 0.055]),
    dark: litMaterial(shared, lamps, 'IRON', [0.005, 0.005, 0.005]),
  }
  quay.scene.traverse((o) => {
    if (!(o as Mesh).isMesh) return
    const m = mesh((o as Mesh).geometry, kinds[o.name] ?? kinds.wall!, place)
    if (o.name === 'wall' || o.name === 'hollow') casters.add(m.clone())
  })
  world.add(place)
  const mid = onBay(BAY.rib0, 0)
  const standin: Standin = { group: new Group(), casters, bounds: new Sphere(new Vector3(mid.x, 60, mid.z), 190), route: [], update: () => {} }
  pipeline.setWorld(atHour({ ...WORLDS[1], hours: { dusk: DUSK } }, 'dusk'), standin)
  pipeline.setSize(innerWidth * renderer.getPixelRatio(), innerHeight * renderer.getPixelRatio())

  const picture = new PeoplePicture(world, shared, lamps, 40, bayGround)
  const seat = mesh(seatGeometry(), litMaterial(shared, lamps, 'STONE', [0.2, 0.185, 0.16]))
  seat.position.copy(v3(at(0, 12), BAY.quay))
  seat.rotation.y = -(H + 0.25)
  seat.visible = false

  // Things they carry: a coil of rope lashed on the back, a row of hung tools, a line down to a moored craft.
  const rope = litMaterial(shared, lamps, 'STRAP')
  const coil = new InstancedMesh(new TorusGeometry(0.27, 0.036, 6, 24).rotateX(Math.PI / 2), rope, 12)
  const tools = new InstancedMesh(new CylinderGeometry(0.018, 0.028, 1, 6).translate(0, -0.5, 0), kinds.iron!, 24)
  const line = new InstancedMesh(new CylinderGeometry(0.014, 0.014, 1, 5).translate(0, 0.5, 0), rope, 14)
  for (const m of [coil, tools, line]) {
    m.instanceMatrix.setUsage(DynamicDrawUsage)
    m.frustumCulled = false
    world.add(m)
  }
  const hull = mesh(new SphereGeometry(1, 24, 12).scale(3.4, 0.5, 0.95), kinds.iron!)
  hull.position.copy(v3(at(14.5, 19.5), 0.15))
  hull.rotation.y = -(H + 0.2)

  // Their lamps as the air sees them from far off: points that never shrink below a pixel and a half.
  const geo = new BufferGeometry()
  for (const [name, n] of [['position', 3], ['color', 3], ['size', 1]] as const) geo.setAttribute(name, new BufferAttribute(new Float32Array(40 * n), n).setUsage(DynamicDrawUsage))
  const sparks = new Points(geo, lampMaterial(shared))
  sparks.frustumCulled = false
  world.add(sparks)

  voyager.object.rotation.order = 'YXZ'
  voyager.apply(shellPose({ water: 1 }))
  world.add(voyager.object)
  return { place, picture, seat, coil, tools, line, hull, sparks, voyager }
}

/** The first of the stage's ids; who there carries what. */
const FIRST = plans.findIndex((p) => Math.hypot(p.start.x - at(0, 11).x, p.start.z - at(0, 11).z) < 8)
const COIL = [FIRST + 2, 3, 20], TOOLS = [FIRST + 1, 4, 22], LINE = FIRST + 4

function carried() {
  const { picture, coil, tools, line, hull } = built
  const m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0)
  coil.count = tools.count = line.count = 0
  hull.visible = RUN !== 'acts'
  if (RUN !== 'acts') {
    for (const id of COIL) for (let i = 0; i < 3; i++) coil.setMatrixAt(coil.count++, m.makeTranslation(-0.75 + i * 0.02, 0.35 + i * 0.055, 0.02 * i).premultiply(picture.bodies.get(id)!))
    for (const id of TOOLS) for (let i = 0; i < 6; i++) { // hung along the left flank, plumb whatever the body does
      const top = new Vector3(-0.75 + i * 0.24, -0.05, -0.63).applyMatrix4(picture.bodies.get(id)!)
      tools.setMatrixAt(tools.count++, m.compose(top, q.identity(), new Vector3(1, [0.42, 0.55, 0.36, 0.6, 0.48, 0.32][i]!, 1)))
    }
    const a = new Vector3(1.85, -0.12, 0).applyMatrix4(picture.bodies.get(LINE)!), b = v3(at(11.8, 18.8), 0.62)
    let prev = a
    for (let i = 1; i <= 14; i++) {
      const t = i / 14, p = a.clone().lerp(b, t), d = p.setY(p.y - Math.sin(Math.PI * t) * 0.5).clone().sub(prev)
      line.setMatrixAt(line.count++, m.compose(prev, q.setFromUnitVectors(up, d.clone().normalize()), new Vector3(1, d.length(), 1)))
      prev = p
    }
  }
  for (const x of [coil, tools, line]) x.instanceMatrix.needsUpdate = true
}

function place(dt: number) {
  const { picture, sparks, voyager } = built
  const f = script(Math.max(0, simTime - PRE))
  voyager.object.visible = !!f.voyager && RUN === 'film'
  if (f.voyager) {
    voyager.object.position.set(f.voyager.x, 1.0, f.voyager.z)
    voyager.object.rotation.set(0, -f.heading - Math.PI / 2, 0)
  }
  picture.update(people, camera.position, dt)
  carried()
  const P = lamps.uLampP.value, C = lamps.uLampC.value
  const near = picture.lamps.filter((l) => l.away < (RUN === 'end' ? 900 : 200)).slice(0, MAX_LAMPS)
  near.forEach((l, i) => {
    P[i]!.set(l.p.x, l.p.y, l.p.z, 9)
    C[i]!.set(...AMBER).multiplyScalar(0.022 * l.glow)
  })
  lamps.uLampN.value = near.length
  const [pos, col, size] = ['position', 'color', 'size'].map((n) => sparks.geometry.getAttribute(n) as BufferAttribute) as [BufferAttribute, BufferAttribute, BufferAttribute]
  picture.lamps.forEach((l, i) => {
    // Far off, the glow round it is all there is to see, and the body never quite hides it.
    const far = ramp(60, 250, l.away), p = l.p.clone().lerp(camera.position, (far * 1.4) / l.away)
    pos.setXYZ(i, p.x, p.y, p.z)
    col.setXYZ(i, AMBER[0] * 0.6 * l.glow, AMBER[1] * 0.6 * l.glow, AMBER[2] * 0.6 * l.glow)
    size.setX(i, 0.24 + 0.75 * far)
  })
  sparks.geometry.setDrawRange(0, picture.lamps.length)
  pos.needsUpdate = col.needsUpdate = size.needsUpdate = true
}

function aim(f: Frame) {
  camera.fov = f.fov
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  camera.position.copy(f.cam[0])
  camera.lookAt(f.cam[1])
  camera.updateMatrixWorld()
}

function draw(dt: number) {
  const f = script(Math.max(0, simTime - PRE))
  aim(f)
  place(dt)
  const v = RUN === 'film' && f.voyager ? f.voyager : { x: 0, z: 9000 }
  pipeline.render(camera, simTime, dt, { x: v.x, z: v.z, heading: -f.heading - Math.PI / 2, onWater: RUN === 'film', halfLength: 1.0 })
}

/** Act i of ACTS from `dist` metres off on the water, eye height over the quay: only the beings, black on white. */
function silhouette(i: number, dist: number, fov: number) {
  act = ACTS[i]!
  plans = act.plans.map((p, id) => ({ ...p, id }))
  people = initPeople(plans)
  simTime = 0
  aim({ voyager: null, heading: 0, rise: 0, fov, cam: [v3(at(0, 12 + dist), BAY.quay + 1.7), v3(at(0, 12), BAY.quay + 2.2)] })
  while (simTime < act.t) {
    stepTo(simTime + 1 / 30)
    built.picture.update(people, camera.position, 1 / 30)
  }
  // Stand off square to the middle of them.
  const n = people.beings.length, mid = people.beings.reduce((a, b) => a.add(new Vector3(b.x / n, 0, b.z / n)), new Vector3())
  camera.position.x += mid.x - at(0, 12).x
  camera.position.z += mid.z - at(0, 12).z
  camera.updateMatrixWorld()
  const scene = new Scene()
  scene.background = new Color(1, 1, 1)
  scene.overrideMaterial = new MeshBasicMaterial({ color: 0x000000 })
  const shown = [...built.picture.meshes, ...(act.seat ? [built.seat] : [])]
  built.seat.visible = true
  for (const m of shown) scene.add(m)
  renderer.setRenderTarget(null)
  renderer.setClearColor(0xffffff, 1)
  renderer.clear()
  renderer.clippingPlanes = [new Plane(new Vector3(0, 1, 0), -BAY.quay)]
  renderer.render(scene, camera)
  renderer.clippingPlanes = []
  for (const m of shown) world.add(m)
  built.seat.visible = false
  return act.name
}

// ---------------------------------------------------------------- start, and hooks for capture.mjs

const built = await build()
stepTo(0)
draw(1 / 30)
while (!pipeline.ready) await new Promise((r) => setTimeout(r, 50))

/** GPU time of whole frames, milliseconds, taken in turn with and without the beings so that a slow moment falls on
 * both: the median of the differences. */
async function timeGPU(pairs: number) {
  const parts = [...built.picture.meshes, built.sparks, built.coil, built.tools, built.line]
  const one = async (show: boolean) => {
    for (const m of parts) m.visible = show
    const n = [lamps.uLampN.value, lamps.uShadeN.value]
    if (!show) lamps.uLampN.value = lamps.uShadeN.value = 0
    pipeline.timers.reset()
    pipeline.render(camera, simTime, 1 / 60, { x: 0, z: 9000, heading: 0, onWater: false, halfLength: 1 })
    ;[lamps.uLampN.value, lamps.uShadeN.value] = n as [number, number]
    const s = pipeline.timers.samples
    for (let k = 0; k < 60 && !s['bloom+grade'].length; k++) {
      await new Promise((r) => setTimeout(r, 1))
      pipeline.timers.poll()
    }
    return s.main.concat(s.reflection).reduce((a, v) => a + v, 0)
  }
  pipeline.timers.enabled = true
  const w: number[] = [], d: number[] = []
  for (let i = 0; i < pairs + 10; i++) {
    const [x, y] = i % 2 ? [await one(true), await one(false)] : await one(false).then(async (b) => [await one(true), b])
    if (i >= 10) { w.push(x!); d.push(x! - y!) }
  }
  pipeline.timers.enabled = false
  for (const m of parts) m.visible = true
  const mid = (a: number[], q = 0.5) => +a.sort((p, r) => p - r)[Math.floor(a.length * q)]!.toFixed(3)
  return { whole: mid(w), beings: mid(d), low: mid(d, 0.25), high: mid(d, 0.75) }
}

/** Script time per frame: two steps of the simulation at 120 Hz, and the picture's update. */
function timeScript(frames: number) {
  let sim = 0, pic = 0
  for (let i = 0; i < frames; i++) {
    const a = performance.now()
    stepTo(simTime - PRE + 1 / 60)
    const b = performance.now()
    place(1 / 60)
    pic += performance.now() - b
    sim += b - a
  }
  return { sim: +(sim / frames).toFixed(3), picture: +(pic / frames).toFixed(3) }
}

Object.assign(window, {
  __people: {
    ready: true,
    frame: (t: number, dt = 1 / 30) => { stepTo(t); draw(dt) },
    /** n frames on from t, as JPEG data */
    frames: (t: number, n: number) => Array.from({ length: n }, (_, i) => {
      stepTo(t + i / 30)
      draw(1 / 30)
      return renderer.domElement.toDataURL('image/jpeg', 0.95).slice(23)
    }),
    silhouette,
    acts: ACTS.length,
    state: () => people.beings.filter((b) => Math.hypot(b.x - at(0, 12).x, b.z - at(0, 12).z) < 45).map((b) => `${b.id} ${b.mood} ${b.act} tilt ${((b.tilt * 180) / Math.PI).toFixed(0)} base ${b.base.toFixed(2)} glow ${b.glow.toFixed(2)}`),
    near: (d: number) => people.beings.filter((b) => Math.hypot(b.x - camera.position.x, b.z - camera.position.z) < d).length,
    timeGPU,
    timeScript,
    info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
  },
})
