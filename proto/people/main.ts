// Proof for the descendants: a dark wet quay at the west foot of the ring in World I, under its overcast sky, in the
// air pipeline's light and water. Ten of them live their day; the keeper polishes the lit lamps on the band above.
// The Voyager comes in over the water with the camera behind it. capture.mjs films the runs.
//
//   ?run=film    45 s from the water at the Voyager's height, closing from 80 m to 12 m: walking, a greeting, the
//                Voyager noticed, every lamp low at once, the turn away, one lying down in its seat, the keeper's blink
//   ?run=slide   10 s close by, the stilts sliding          ?run=swing   the same 10 s with round one's stiff legs
//   &hour=day|overcast
//
// The site has its own frame: x along the quay, z from the water (negative) toward the wall (positive), y up from the
// sea. In the world the quay faces west, its wall in front of the foot's lower face.

import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DirectionalLight, DynamicDrawUsage, Group,
  HemisphereLight, InstancedMesh, PMREMGenerator, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, Points, Quaternion, Scene,
  SphereGeometry, TorusGeometry, Vector3, WebGLRenderer, type Material,
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { Pipeline } from '../air/pipeline'
import { buildStandin } from '../air/standins'
import { lampMaterial } from '../air/surface'
import { airFor, QUALITY, WORLDS } from '../air/worlds'
import {
  initKeeper, initPeople, stepKeeper, stepPeople, type BeingPlan, type KeeperPlan, type KeeperState, type PeopleInput,
  type PeopleState, type StoryAct, type V3,
} from '../../src/sim/people'
import { Voyager } from '../../src/voyager/model'
import { pose as shellPose } from '../../src/voyager/pose'
import { AMBER, PeoplePicture, type Stilts } from './beings'
import { glowMaterial, lampUniforms, litMaterial, MAX_LAMPS } from './look'

const params = new URLSearchParams(location.search)
type Run = 'film' | 'slide' | 'swing'
const RUN = (params.get('run') ?? 'film') as Run
const DT = 1 / 120
const DECK = 1.1 // the quay stands 1.1 m above the sea
const EDGE = -10 // its edge on the water
const WALL_Z = 12 // the foot of the wall
const LEAN = 0.24 // the wall leans back as it rises

// ---------------------------------------------------------------- renderer and air

const renderer = new WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })
renderer.setPixelRatio(Number(params.get('dpr') ?? 1))
renderer.setSize(innerWidth, innerHeight)
renderer.autoClear = false
document.body.appendChild(renderer.domElement)
const pipeline = new Pipeline(renderer, QUALITY.high)
const air = airFor(WORLDS[1], params.get('hour') ?? 'overcast', null)
const standin = buildStandin(pipeline.shared, air)
pipeline.setWorld(air, standin)
pipeline.setSize(innerWidth * renderer.getPixelRatio(), innerHeight * renderer.getPixelRatio())
const shared = pipeline.shared
const lamps = lampUniforms()

const site = new Group()
site.position.set(-262.7 - WALL_Z, 0, -1421)
site.rotation.y = Math.PI / 2
site.updateMatrixWorld(true)
pipeline.mirror.add(site)
const camera = new PerspectiveCamera(32, innerWidth / innerHeight, 0.1, 9000)

// The Voyager's shell is drawn with ordinary lights: grey sky above, dark sea below, no sun through the overcast.
pipeline.scene.add(new HemisphereLight(new Color(0.62, 0.66, 0.7), new Color(0.05, 0.055, 0.06), 0.9))
const dim = new DirectionalLight(new Color(0.85, 0.82, 0.78), 0.35)
dim.position.set(-1, 2, 0.5)
pipeline.scene.add(dim)
pipeline.scene.environment = new PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture
pipeline.scene.environmentIntensity = 0.12

// ---------------------------------------------------------------- the place

const stone = litMaterial(shared, lamps, 'STONE', [0.085, 0.085, 0.082])
const wallStone = litMaterial(shared, lamps, 'STONE', [0.07, 0.072, 0.074])
const iron = litMaterial(shared, lamps, 'IRON', [0.06, 0.055, 0.05])
const rope = litMaterial(shared, lamps, 'STRAP')
const glassOn = glowMaterial(shared, [AMBER[0] * 0.012, AMBER[1] * 0.012, AMBER[2] * 0.012])
const glassDoor = glowMaterial(shared, [AMBER[0] * 0.0015, AMBER[1] * 0.0015, AMBER[2] * 0.0015])

function mesh(geo: BufferGeometry, mat: Material, x: number, y: number, z: number, parent: Group = site) {
  const m = new Mesh(geo, mat)
  m.position.set(x, y, z)
  m.frustumCulled = false
  parent.add(m)
  return m
}
// The deck, its kerb at the water, and the wall: the face of the foot, leaning back.
mesh(new BoxGeometry(110, DECK + 4, WALL_Z - EDGE + 2), stone, 0, DECK - (DECK + 4) / 2, (EDGE + WALL_Z) / 2 + 1)
mesh(new BoxGeometry(110, 0.25, 0.5), stone, 0, DECK + 0.12, EDGE + 0.25)
const wall = mesh(new BoxGeometry(160, 60, 30), wallStone, 0, 0, 0)
wall.position.set(0, DECK + 30 * Math.cos(LEAN), WALL_Z + 15 + 30 * Math.sin(LEAN))
wall.rotation.x = LEAN
mesh(new BoxGeometry(160, 3, 1.2), wallStone, 0, DECK + 1.5, WALL_Z + 0.4)
/** A point on the wall's face at height y, at x along it. */
const wallAt = (x: number, y: number) => new Vector3(x, y, WALL_Z + Math.max(0, y - DECK - 3) * Math.tan(LEAN))
const ground = (x: number, z: number) => (Math.abs(x) < 55 && z > EDGE && z < WALL_Z + 0.5 ? DECK : 0)

const SEATS = [-26, -19, -12, 12, 19, 26].map((x) => ({ x, z: 8.4 })) // long axis toward the wall
const DOORS = [-22.5, -15.5, 15.5, 22.5, -34, 34]
/** Lamps that light the place besides the beings': world position, reach, colour. */
const fixed: { p: Vector3; reach: number; c: [number, number, number] }[] = []

// The lamp band climbing the face; the keeper's carriage rides below it. Lamps every 14 m, the lowest six lit.
const BAND0 = new Vector3(-30, 6.2, 0), BAND_DIR = new Vector3(Math.cos(0.26), Math.sin(0.26), 0)
const bandPoint = (s: number, below = 0) => {
  const p = BAND0.clone().addScaledVector(BAND_DIR, s)
  return wallAt(p.x, p.y - below).add(new Vector3(0, 0, -0.1))
}
const LIT = 6
const KEEPER_PLAN: KeeperPlan = {
  lamps: Array.from({ length: LIT }, (_, k) => 14 * k + 7),
  at: (s) => { const p = bandPoint(s, 3.6); return { x: p.x, y: p.y, z: p.z } },
}

// ---------------------------------------------------------------- the beings' plans
//
// 0 and 1, the two old ones, have been end to end since before the film and stay so for minutes. 2 and 4 come
// together and greet while we watch. 5 walks the back of the quay; 6, small, follows it. 7 stands alone at the
// edge, tipped up toward the ring, for as long as anyone looks. 3, mended and carrying its rope, goes down into its
// seat when the Voyager comes. 8 carries its tools; 9 tends a line to a moored craft.

const P = (x: number, z: number) => ({ x, z })
const RING_HIGH = { x: -520, y: 700, z: 275 } // high on the ring's arc, beyond the wall and north along the foot
const PLANS: BeingPlan[] = [
  { id: 0, start: P(5.9, 3.4), heading: 0, size: 1.05, stays: true, day: [{ kind: 'meet', at: P(5.9, 3.4), heading: 0, seconds: 900, with: 1 }] },
  { id: 1, start: P(10.0, 3.4), heading: Math.PI, stays: true, day: [{ kind: 'meet', at: P(10.0, 3.4), heading: Math.PI, seconds: 900, with: 0 }] },
  { id: 2, start: P(-12.5, -1.4), heading: 0, day: [{ kind: 'wait', seconds: 1 }, { kind: 'meet', at: P(-7.5, -1.4), heading: 0, seconds: 16, with: 4 }, { kind: 'walk', to: P(-16, 1) }, { kind: 'wait', seconds: 12 }] },
  { id: 4, start: P(1.0, -1.4), heading: Math.PI, lamp: 0, day: [{ kind: 'meet', at: P(-3.5, -1.4), heading: Math.PI, seconds: 16, with: 2 }, { kind: 'walk', to: P(2, -4) }, { kind: 'wait', seconds: 10 }] },
  { id: 3, start: P(-20, 3.2), heading: 0, seat: SEATS[2]!, seatHeading: Math.PI / 2, day: [{ kind: 'walk', to: P(-12, 4.4) }, { kind: 'face', heading: Math.PI / 2 }, { kind: 'wait', seconds: 30 }] },
  { id: 5, start: P(26, 2.6), heading: Math.PI, size: 1.12, day: [{ kind: 'walk', to: P(17, 2.4) }, { kind: 'wait', seconds: 7 }, { kind: 'walk', to: P(30, 2.8) }, { kind: 'wait', seconds: 9 }] },
  { id: 6, start: P(32, 2.8), heading: Math.PI, size: 0.72, lamp: 0, day: [{ kind: 'follow', id: 5, gap: 5.6, seconds: 999 }] },
  { id: 7, start: P(-19, -8.0), heading: 2.65, stays: true, day: [{ kind: 'wait', seconds: 999, look: RING_HIGH }] },
  { id: 8, start: P(-30, 1.5), heading: 0.1, day: [{ kind: 'wait', seconds: 5 }, { kind: 'walk', to: P(-24, 0.8) }, { kind: 'wait', seconds: 10 }, { kind: 'walk', to: P(-31, 1.6) }, { kind: 'wait', seconds: 6 }] },
  { id: 9, start: P(17, -7.6), heading: -0.5, day: [{ kind: 'wait', seconds: 999, look: { x: 19, y: 0.2, z: -13 } }] },
]
const CRAFT = new Vector3(19.5, 0, -13.5) // the moored craft

// ---------------------------------------------------------------- build

async function build() {
  const loader = new GLTFLoader()
  const base = import.meta.env.BASE_URL
  const [being, props, voyager] = await Promise.all([loader.loadAsync(`${base}people/being.glb`), loader.loadAsync(`${base}people/props.glb`), Voyager.load()])
  const geo = (root: Group, name: string) => {
    let g: BufferGeometry | undefined
    root.traverse((o) => { if (o.name === name && (o as Mesh).geometry) g = (o as Mesh).geometry })
    if (!g) throw new Error(`missing ${name}`)
    return g
  }
  const parts = { body: [0, 1, 2].map((l) => geo(being.scene, `body_${l}`)), leg: [0, 1, 2].map((l) => geo(being.scene, `leg_${l}`)) }
  const stilts: Stilts = RUN === 'swing' ? 'swing' : 'slide'
  const picture = new PeoplePicture(site, shared, lamps, parts, 16, ground, stilts)

  const seatGeo = geo(props.scene, 'seat')
  for (const s of SEATS) mesh(seatGeo, stone, s.x, DECK, s.z).rotation.y = -Math.PI / 2
  const frameGeo = geo(props.scene, 'door_frame'), leafGeo = geo(props.scene, 'door_leaf')
  const lfGeo = geo(props.scene, 'lamp_frame'), lgGeo = geo(props.scene, 'lamp_glass')
  DOORS.forEach((x, i) => {
    const g = new Group()
    g.position.set(x, DECK, WALL_Z - 0.2)
    g.rotation.y = Math.PI
    site.add(g)
    mesh(frameGeo, iron, 0, 0.25, 0, g)
    mesh(leafGeo, wallStone, 0, 0, 0, g)
    const lit = i % 3 !== 1
    mesh(lfGeo, iron, -2.8, 1.9, 0.1, g).rotation.x = Math.PI / 2
    mesh(lgGeo, lit ? glassDoor : iron, -2.8, 1.9, 0.1, g)
    if (lit) fixed.push({ p: site.localToWorld(new Vector3(x + 2.8, DECK + 1.9, WALL_Z - 0.9)), reach: 9, c: [AMBER[0] * 0.006, AMBER[1] * 0.006, AMBER[2] * 0.006] })
  })
  // Rim lamps on the band: glass 4.0 in a 5.2 frame.
  const rimFrame = new TorusGeometry(2.3, 0.3, 10, 40), rimGlass = new CylinderGeometry(2.0, 2.0, 0.3, 40)
  for (let k = 0; k < 8; k++) {
    const p = bandPoint(14 * k + 7)
    const g = new Group()
    g.position.copy(p)
    g.rotation.x = LEAN
    site.add(g)
    mesh(rimFrame, iron, 0, 0, 0, g)
    mesh(rimGlass, k < LIT ? glassOn : iron, 0, 0, 0, g).rotation.x = Math.PI / 2
    if (k < 3) fixed.push({ p: site.localToWorld(p.clone().add(new Vector3(0, 0, -2.5))), reach: 30, c: [AMBER[0] * 0.07, AMBER[1] * 0.07, AMBER[2] * 0.07] })
  }
  const groove = mesh(new BoxGeometry(170, 0.6, 0.6), wallStone, 0, 0, 0)
  groove.position.copy(bandPoint(55, 3.9))
  groove.rotation.set(LEAN, 0, 0.26, 'YXZ')

  // The moored craft: a low dark hull.
  mesh(new SphereGeometry(1, 20, 10).scale(2.2, 0.45, 0.8), iron, CRAFT.x, 0.12, CRAFT.z).rotation.y = 0.9

  // Things they carry: a coiled rope, a row of hung tools, a line to the craft.
  const coil = new InstancedMesh(new TorusGeometry(0.25, 0.032, 6, 24).rotateX(Math.PI / 2), rope, 4)
  const tools = new InstancedMesh(new CylinderGeometry(0.018, 0.026, 1, 6).translate(0, -0.5, 0), iron, 6)
  const line = new InstancedMesh(new CylinderGeometry(0.012, 0.012, 1, 5).translate(0, 0.5, 0), rope, 14)
  for (const m of [coil, tools, line]) {
    m.instanceMatrix.setUsage(DynamicDrawUsage)
    m.frustumCulled = false
    site.add(m)
  }

  // Their lamps as the air sees them from far off: points that never shrink below a pixel and a half.
  const sparkGeo = new BufferGeometry()
  sparkGeo.setAttribute('position', new BufferAttribute(new Float32Array(16 * 3), 3).setUsage(DynamicDrawUsage))
  sparkGeo.setAttribute('color', new BufferAttribute(new Float32Array(16 * 3), 3).setUsage(DynamicDrawUsage))
  sparkGeo.setAttribute('size', new BufferAttribute(new Float32Array(16), 1).setUsage(DynamicDrawUsage))
  const sparks = new Points(sparkGeo, lampMaterial(shared))
  sparks.frustumCulled = false
  site.add(sparks)

  voyager.object.rotation.order = 'YXZ'
  voyager.apply(shellPose({ water: 1 }))
  site.add(voyager.object)
  return { picture, coil, tools, line, sparks, voyager }
}

// ---------------------------------------------------------------- keeper's carriage

function carriage() {
  const g = new Group()
  site.add(g)
  mesh(new BoxGeometry(8, 0.3, 2.4), iron, 0, 0, -1.2, g)
  mesh(new BoxGeometry(8, 0.8, 0.3), iron, 0, 0.2, 0, g)
  for (const x of [-3, 3]) mesh(new CylinderGeometry(0.35, 0.35, 0.4, 16), iron, x, 0.3, 0.2, g).rotation.x = Math.PI / 2
  const arm = mesh(new CylinderGeometry(0.06, 0.06, 1, 8), iron, 0, 0, 0, g)
  const brush = mesh(new CylinderGeometry(0.7, 0.7, 0.18, 24), rope, 0, 0, 0, g)
  const lamp = new InstancedMesh(new SphereGeometry(0.22, 16, 10), glowMaterial(shared, [AMBER[0] * 0.05, AMBER[1] * 0.05, AMBER[2] * 0.05]), 1)
  lamp.position.set(4.0, 0.4, -1.2)
  lamp.setMatrixAt(0, new Matrix4())
  lamp.setColorAt(0, new Color(1, 0, 0))
  lamp.frustumCulled = false
  g.add(lamp)
  return { g, arm, brush, lamp }
}

// ---------------------------------------------------------------- the runs

interface Frame { voyager: V3; heading: number; glass: V3 | null; act: StoryAct; tap: boolean; cam: [Vector3, Vector3]; fov: number }
const ease = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x) }
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const FAR = { x: -60, y: 0, z: -300 }

/** Each run as a function of its own time t, with PRE seconds of the day run before it. */
function script(t: number): Frame {
  if (RUN === 'film') {
    // From the water at the Voyager's height, closing from 80 m to 12 m. The Voyager rides 7.5 m ahead of the camera.
    // Looking in along the foot toward the arch, so the open sea and the sky under it show beyond the wall's end.
    const e = ease(t / 45) * 0.6 + 0.4 * Math.min(1, t / 45)
    const cam = new Vector3(lerp(48, -1, e), 2.3, lerp(-64, -14.5, e))
    const look = new Vector3(lerp(-16, -12.5, e), lerp(3.2, 3.6, e), lerp(6, 5, e))
    const fwd = look.clone().sub(cam).setY(0).normalize()
    const right = new Vector3(-fwd.z, 0, fwd.x) // to the right on screen, out over the open water
    const vp = cam.clone().addScaledVector(fwd, lerp(16, 10, e)).addScaledVector(right, lerp(7, 3, e))
    vp.z = Math.min(vp.z, EDGE - 4.5)
    const v = { x: vp.x, y: 0, z: vp.z }
    return { voyager: v, heading: Math.atan2(fwd.z, fwd.x), glass: null, act: 'quiet', tap: Math.abs(t - 41) < DT / 2, cam: [cam, look], fov: lerp(40, 46, e) }
  }
  // The close comparison: the greeting forming, the one at the edge, from 18 m.
  return { voyager: FAR, heading: 0, glass: null, act: 'quiet', tap: false, cam: [new Vector3(-11, 2.6, -18), new Vector3(-10, 1.6, 1)], fov: 40 }
}
const PRE = RUN === 'film' ? 9 : 6

let built: Awaited<ReturnType<typeof build>>
let cart: ReturnType<typeof carriage>
let people: PeopleState = initPeople(PLANS)
let keeper: KeeperState = initKeeper(KEEPER_PLAN)
let simTime = 0

function stepTo(t: number) {
  while (simTime < t + PRE - 1e-9) {
    simTime += DT
    const ft = simTime - PRE
    const f = script(Math.max(0, ft))
    const input: PeopleInput = { time: simTime, voyager: ft >= 0 ? f.voyager : FAR, glass: f.glass, act: f.act }
    people = stepPeople(people, PLANS, input, DT)
    keeper = stepKeeper(keeper, KEEPER_PLAN, { time: simTime, voyager: site.localToWorld(new Vector3(input.voyager!.x, input.voyager!.y, input.voyager!.z)), tap: f.tap }, DT)
  }
}

const keeperBody = new Matrix4()
function aim(f: Frame) {
  camera.fov = f.fov
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  camera.position.copy(site.localToWorld(f.cam[0].clone()))
  camera.lookAt(site.localToWorld(f.cam[1].clone()))
  camera.updateMatrixWorld()
}

function place(dt: number) {
  const f = script(Math.max(0, simTime - PRE))
  const { picture, coil, tools, line, sparks, voyager } = built
  voyager.object.position.set(f.voyager.x, 1.0, f.voyager.z)
  voyager.object.rotation.set(0, -f.heading + Math.PI / 2, 0)
  // Carriage on the band, its deck level along the band, hung out from the wall.
  const p = bandPoint(keeper.s, 3.6)
  cart.g.position.copy(p)
  cart.g.quaternion.setFromAxisAngle(new Vector3(0, 0, 1), 0.26)
  cart.g.updateMatrix()
  const lampAt = bandPoint(KEEPER_PLAN.lamps[keeper.lamp]!).sub(p).applyQuaternion(cart.g.quaternion.clone().invert())
  const r = 1.1 * keeper.press
  const brushLocal = lampAt.clone().add(new Vector3(Math.cos(keeper.brush) * r, Math.sin(keeper.brush) * r, -0.3 - 0.4 * (1 - keeper.press)))
  const armBase = new Vector3(2.5, 0.4, -1.0)
  const armV = brushLocal.clone().sub(armBase)
  const reach = Math.min(armV.length(), 6)
  armV.setLength(reach)
  cart.arm.position.copy(armBase).addScaledVector(armV, 0.5)
  cart.arm.scale.y = reach
  cart.arm.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), armV.clone().normalize())
  cart.brush.position.copy(armBase).add(armV)
  cart.brush.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(0, 0, 1))
  cart.brush.rotateY(keeper.brush * 3)
  cart.lamp.setColorAt(0, new Color(keeper.light, 0, 0))
  cart.lamp.instanceColor!.needsUpdate = true
  const kq = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), 0.26)
  const kp = p.clone().add(new Vector3(0, 0.15 - 0.78, -1.2).applyQuaternion(kq))
  keeperBody.compose(kp, kq.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -0.05)), new Vector3(1, 1, 1))

  const eye = site.worldToLocal(camera.position.clone())
  picture.update(people, eye, dt, [{ pose: keeperBody, id: 10 }])
  carried(picture, coil, tools, line)

  // Lamps: the beings', the keeper's, the fixed ones. All in world space for the surfaces.
  let n = 0
  const P4 = lamps.uLampP.value, C3 = lamps.uLampC.value
  const pos = sparks.geometry.getAttribute('position') as BufferAttribute
  const col = sparks.geometry.getAttribute('color') as BufferAttribute
  const size = sparks.geometry.getAttribute('size') as BufferAttribute
  let s = 0
  for (const l of picture.lamps) {
    const w = site.localToWorld(l.p.clone())
    if (n < MAX_LAMPS) {
      P4[n]!.set(w.x, w.y, w.z, 7)
      C3[n++]!.set(AMBER[0], AMBER[1], AMBER[2]).multiplyScalar(0.01 * l.glow)
    }
    if (s < 16) {
      pos.setXYZ(s, l.p.x, l.p.y, l.p.z)
      col.setXYZ(s, AMBER[0] * 0.5 * l.glow, AMBER[1] * 0.5 * l.glow, AMBER[2] * 0.5 * l.glow)
      size.setX(s++, 0.18)
    }
  }
  const kl = site.localToWorld(new Vector3(4.0, 0.4, -1.2).applyMatrix4(cart.g.matrix))
  P4[n]!.set(kl.x, kl.y, kl.z, 9)
  C3[n++]!.set(AMBER[0], AMBER[1], AMBER[2]).multiplyScalar(0.006 * keeper.light)
  for (const l of fixed) {
    if (n >= MAX_LAMPS) break
    P4[n]!.set(l.p.x, l.p.y, l.p.z, l.reach)
    C3[n++]!.set(...l.c)
  }
  lamps.uLampN.value = n
  for (; s < 16; s++) col.setXYZ(s, 0, 0, 0)
  pos.needsUpdate = col.needsUpdate = size.needsUpdate = true
  return f
}

function draw(dt: number) {
  const f = script(Math.max(0, simTime - PRE))
  aim(f)
  place(dt)
  const vw = site.localToWorld(new Vector3(f.voyager.x, 0, f.voyager.z))
  pipeline.render(camera, simTime, dt, { x: vw.x, z: vw.z, heading: f.heading - Math.PI / 2, onWater: true, halfLength: 1.0 })
}

/** The rope coiled on 3's back, the tools hung from 8's band, the line from 9's band to the craft. */
function carried(picture: PeoplePicture, coil: InstancedMesh, tools: InstancedMesh, line: InstancedMesh) {
  const m = new Matrix4()
  const b3 = picture.bodies.get(3)
  coil.count = 0
  if (b3) for (let i = 0; i < 4; i++) {
    m.makeTranslation(-0.75 + i * 0.015, 1.47 + i * 0.055, 0.02 * i).premultiply(b3)
    coil.setMatrixAt(coil.count++, m)
  }
  const b8 = picture.bodies.get(8)
  tools.count = 0
  if (b8) for (let i = 0; i < 6; i++) {
    // hung from a bar along the left flank; they hang plumb whatever the body does
    const top = new Vector3(-0.9 + i * 0.22, 1.12, -0.62).applyMatrix4(b8)
    const len = [0.42, 0.55, 0.36, 0.6, 0.48, 0.32][i]!
    m.compose(top, new Quaternion(), new Vector3(1, len, 1))
    tools.setMatrixAt(tools.count++, m)
  }
  const b9 = picture.bodies.get(9)
  line.count = 0
  if (b9) {
    const a = new Vector3(1.22, 1.05, -0.55).applyMatrix4(b9)
    const bow = CRAFT.clone().add(new Vector3(Math.cos(0.9) * -1.9, 0.35, Math.sin(0.9) * 1.9))
    let prev = a
    for (let i = 1; i <= 14; i++) {
      const t = i / 14
      const q = a.clone().lerp(bow, t)
      q.y -= Math.sin(Math.PI * t) * 0.9
      const d = q.clone().sub(prev)
      m.compose(prev, new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.clone().normalize()), new Vector3(1, d.length(), 1))
      line.setMatrixAt(line.count++, m)
      prev = q
    }
  }
  for (const x of [coil, tools, line]) x.instanceMatrix.needsUpdate = true
}

// ---------------------------------------------------------------- silhouettes

/** Draws only the beings (and what they carry), black, on white, from wherever the camera is. */
function silhouette() {
  const scene = new Scene()
  scene.background = new Color(1, 1, 1)
  const holder = new Group()
  holder.matrixAutoUpdate = false
  holder.matrix.copy(site.matrixWorld)
  scene.add(holder)
  const moved = [...built.picture.meshes, built.coil, built.tools, built.line]
  scene.overrideMaterial = new MeshBasicMaterial({ color: 0x000000 })
  for (const m of moved) holder.add(m)
  renderer.setRenderTarget(null)
  renderer.setClearColor(0xffffff, 1)
  renderer.clear()
  renderer.render(scene, camera)
  for (const m of moved) site.add(m)
}

// ---------------------------------------------------------------- start, and hooks for capture.mjs

built = await build()
cart = carriage()
stepTo(0)
draw(1 / 30)
while (!pipeline.ready) await new Promise((r) => setTimeout(r, 50))

function inView() {
  const v = new Vector3()
  return people.beings.filter((b) => {
    v.set(b.x, DECK + 1, b.z)
    site.localToWorld(v).project(camera)
    return Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1
  }).length
}

/** Median GPU time of the whole frame over n frames, with or without the beings. */
async function timeGPU(n: number, hide: boolean) {
  pipeline.timers.enabled = true
  const parts = [...built.picture.meshes, built.sparks, built.coil, built.tools, built.line]
  for (const m of parts) m.visible = !hide
  const totals: number[] = []
  for (let i = 0; i < n; i++) {
    pipeline.timers.reset()
    draw(1 / 60)
    for (let k = 0; k < 6; k++) {
      await new Promise((r) => requestAnimationFrame(r))
      pipeline.timers.poll()
    }
    totals.push(Object.values(pipeline.timers.samples).reduce((a, v) => a + (v.length ? v[v.length - 1]! : 0), 0))
  }
  for (const m of parts) m.visible = true
  pipeline.timers.enabled = false
  totals.sort((a, b) => a - b)
  return totals[Math.floor(totals.length / 2)]!
}

/** Script cost per frame: the sim at 120 Hz for one 60 Hz frame, plus the picture's update and the lamp list. */
function timeScript(frames: number) {
  let sim = 0, pic = 0
  for (let i = 0; i < frames; i++) {
    const a = performance.now()
    for (let k = 0; k < 2; k++) {
      simTime += DT
      const f = script(Math.max(0, simTime - PRE))
      people = stepPeople(people, PLANS, { time: simTime, voyager: f.voyager, glass: f.glass, act: f.act }, DT)
      keeper = stepKeeper(keeper, KEEPER_PLAN, { time: simTime, voyager: null, tap: false }, DT)
    }
    const b = performance.now()
    place(1 / 60)
    pic += performance.now() - b
    sim += b - a
  }
  return { sim: sim / frames, picture: pic / frames }
}

Object.assign(window, {
  __people: {
    ready: true,
    frame: (t: number, dt = 1 / 30) => { stepTo(t); draw(dt) },
    /** A silhouette of the state at film time t, seen from `dist` metres off toward the water from (x, z). */
    sil: (t: number, x: number, z: number, dist: number, fov: number, side = 0) => {
      stepTo(t)
      camera.fov = fov
      camera.aspect = innerWidth / innerHeight
      camera.updateProjectionMatrix()
      camera.position.copy(site.localToWorld(new Vector3(x + side, 2.3, z - dist)))
      camera.lookAt(site.localToWorld(new Vector3(x, DECK + 0.9, z)))
      camera.updateMatrixWorld()
      place(1 / 30)
      silhouette()
    },
    state: () => ({
      time: simTime,
      beings: people.beings.map((b) => ({ id: b.id, x: +b.x.toFixed(2), z: +b.z.toFixed(2), h: +b.heading.toFixed(2), act: b.act, mood: b.mood, task: b.task, lie: +b.lie.toFixed(2), glow: +b.glow.toFixed(2), tall: +b.tall.toFixed(2), met: b.metAt })),
      keeper: { act: keeper.act, light: keeper.light, lamp: keeper.lamp }, inView: inView(),
    }),
    timeGPU,
    timeScript,
    info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
  },
})
