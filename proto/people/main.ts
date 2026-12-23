// Proof for the descendants: a grey ledge at the foot of the ring with doors, seats and round lamps, black water,
// a low sun behind the wall so they stand in its shade. Eight of them live their day; the keeper polishes the lit
// lamps on the steep face above. Two scripted runs drive the Voyager and the story; capture.mjs films them.
//
//   ?run=far   40 s, seen from the water at 60 m: the day, the Voyager comes, they stop and turn away, glass falls
//   ?run=near  40 s, seen from 15 m: walking, lying down and rising, breath, the keeper, a tap and its one blink

import {
  ACESFilmicToneMapping, BoxGeometry, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, Fog,
  Group, HemisphereLight, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PCFSoftShadowMap, PerspectiveCamera,
  PlaneGeometry, PointLight, Quaternion, Scene, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector3, WebGLRenderer,
} from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import {
  initKeeper, initPeople, stepKeeper, stepPeople, type BeingPlan, type KeeperPlan, type KeeperState, type PeopleInput,
  type PeopleState, type StoryAct, type V3,
} from '../../src/sim/people'
import { PeoplePicture } from './beings'

const params = new URLSearchParams(location.search)
const RUN = (params.get('run') ?? 'far') as 'far' | 'near'
const LEDGE = 2 // the ledge stands 2 m above the sea
const WALL_Z = 11 // the foot of the wall, on the south side of the ledge
const DT = 1 / 120

// ---------------------------------------------------------------- renderer, scene, light

const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
renderer.setPixelRatio(Number(params.get('dpr') ?? 1))
renderer.setSize(innerWidth, innerHeight)
renderer.outputColorSpace = SRGBColorSpace
renderer.toneMapping = ACESFilmicToneMapping
renderer.toneMappingExposure = 1.25
renderer.shadowMap.enabled = true
renderer.shadowMap.type = PCFSoftShadowMap
document.body.appendChild(renderer.domElement)

const scene = new Scene()
scene.background = skyTexture()
scene.fog = new Fog(new Color('#8c8a86'), 120, 900)
const camera = new PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 3000)

// Low sun in the south, behind the wall: the ledge lies in the wall's shade.
const sun = new DirectionalLight(new Color('#ffd9a8'), 3.0)
sun.position.set(-60, 30, 260)
sun.target.position.set(0, 0, 0)
sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048)
Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 10, far: 600 })
sun.shadow.bias = -0.0005
scene.add(sun, sun.target)
scene.add(new HemisphereLight(new Color('#a7b0ba'), new Color('#3a3631'), 1.5))
// The open sea to the north gives back a cool light onto the shaded face.
const seaLight = new DirectionalLight(new Color('#b8c4cc'), 0.9)
seaLight.position.set(20, 25, -100)
scene.add(seaLight)

// ---------------------------------------------------------------- the place

const stone = new MeshStandardMaterial({ color: '#8d8a84', roughness: 0.85 })
const darkStone = new MeshStandardMaterial({ color: '#5f5c57', roughness: 0.9 })
const iron = new MeshStandardMaterial({ color: '#3b3732', roughness: 0.6, metalness: 0.5 })
const lampOn = new MeshStandardMaterial({ color: '#ffb35c', emissive: new Color('#ffa040'), emissiveIntensity: 1.8, roughness: 0.3 })
const lampOff = new MeshStandardMaterial({ color: '#2a2d2e', roughness: 0.2, metalness: 0.2 })

const ledge = new Mesh(new BoxGeometry(120, LEDGE + 4, 24), stone)
ledge.position.set(0, LEDGE - (LEDGE + 4) / 2, 0)
ledge.receiveShadow = true
scene.add(ledge)
// The wall: the north face of the foot, steep, leaning back as it rises.
const wall = new Mesh(new BoxGeometry(160, 90, 6), stone)
wall.position.set(0, LEDGE + 6 + 45 * Math.cos(0.24), WALL_Z + 3 + 45 * Math.sin(0.24))
wall.rotation.x = 0.24
wall.castShadow = wall.receiveShadow = true
scene.add(wall)
const plinth = new Mesh(new BoxGeometry(160, 6, 6), darkStone)
plinth.position.set(0, LEDGE + 3, WALL_Z + 3)
plinth.castShadow = plinth.receiveShadow = true
scene.add(plinth)
const wallAt = (x: number, y: number) => {
  // a point on the wall's face at height y
  const z = WALL_Z + (y - LEDGE - 6) * Math.tan(0.24)
  return new Vector3(x, y, y < LEDGE + 6 ? WALL_Z : z)
}

// Water: black and still, a mirror.
const water = new Reflector(new PlaneGeometry(4000, 4000), {
  textureWidth: innerWidth * renderer.getPixelRatio() * 0.5, textureHeight: innerHeight * renderer.getPixelRatio() * 0.5,
  color: new Color('#3a3d3f'),
})
water.rotation.x = -Math.PI / 2
water.position.y = 0
scene.add(water)

const ground = (x: number, z: number) => (Math.abs(x) < 60 && z > -12 && z < WALL_Z + 0.5 ? LEDGE : 0)

const lights: PointLight[] = []
const DOORS = [-31.5, -22.5, -13.5, -4.5, 4.5, 13.5, 22.5, 31.5]
const SEATS = [-24, -17, -10, -3, 4, 11, 18, 25].map((x) => ({ x, z: -6.5 }))

// ---------------------------------------------------------------- the beings' plans

const P = (x: number, z: number) => ({ x, z })
const PLANS: BeingPlan[] = [
  { id: 0, start: P(-30, 2), heading: 0, day: [{ kind: 'walk', to: P(-8, 2.4) }, { kind: 'wait', seconds: 6 }, { kind: 'walk', to: P(-30, 2) }, { kind: 'wait', seconds: 5 }] },
  { id: 1, start: P(16, 6.5), heading: Math.PI, day: [{ kind: 'wait', seconds: 4 }, { kind: 'walk', to: P(-2, 5.5) }, { kind: 'wait', seconds: 8 }, { kind: 'walk', to: P(16, 6.5) }] },
  { id: 2, start: P(-13.5, 8.6), heading: Math.PI / 2, day: [{ kind: 'wait', seconds: 14 }, { kind: 'face', heading: Math.PI }, { kind: 'walk', to: P(-20, 4) }, { kind: 'wait', seconds: 6 }, { kind: 'walk', to: P(-13.5, 6.5) }, { kind: 'face', heading: Math.PI / 2 }, { kind: 'walk', to: P(-13.5, 8.6) }] },
  { id: 3, start: SEATS[3]!, heading: 0, seat: SEATS[3]!, day: [{ kind: 'lie', seconds: 40 }, { kind: 'wait', seconds: 6 }] },
  { id: 4, start: P(SEATS[5]!.x, -1.5), heading: Math.PI / 2 + Math.PI, seat: SEATS[5]!, day: [{ kind: 'wait', seconds: 3 }, { kind: 'walk', to: P(SEATS[5]!.x - 4.2, -6.5) }, { kind: 'walk', to: SEATS[5]! }, { kind: 'lie', seconds: 14 }, { kind: 'walk', to: P(SEATS[5]!.x, -1.5) }] },
  { id: 5, start: P(4.5, 7.5), heading: 0.3, day: [{ kind: 'wait', seconds: 30 }, { kind: 'face', heading: -0.5 }, { kind: 'wait', seconds: 20 }, { kind: 'face', heading: 0.3 }] },
  { id: 6, start: P(28, 3), heading: Math.PI, day: [{ kind: 'walk', to: P(20, 1) }, { kind: 'wait', seconds: 9 }, { kind: 'walk', to: P(28, 3) }, { kind: 'wait', seconds: 7 }] },
  { id: 7, start: SEATS[1]!, heading: Math.PI, seat: SEATS[1]!, day: [{ kind: 'lie', seconds: 300 }] },
]

// The lamp band on the steep face: lamps every 14 m, the lowest six lit, the keeper's groove below them.
const BAND0 = new Vector3(-44, 9, 0), BAND_DIR = new Vector3(Math.cos(0.32), Math.sin(0.32), 0)
const bandPoint = (s: number, below = 0) => {
  const p = BAND0.clone().addScaledVector(BAND_DIR, s)
  return wallAt(p.x, p.y - below).add(new Vector3(0, 0, -0.1))
}
const LIT = 6
const KEEPER_PLAN: KeeperPlan = {
  lamps: Array.from({ length: LIT }, (_, k) => 14 * k + 7),
  at: (s) => { const p = bandPoint(s, 3.6); return { x: p.x, y: p.y, z: p.z } },
}

// ---------------------------------------------------------------- build the place's things

async function build() {
  const loader = new GLTFLoader()
  const [being, props] = await Promise.all([loader.loadAsync('/cyberworlds/people/being.glb'), loader.loadAsync('/cyberworlds/people/props.glb')])
  const geo = (root: Group, name: string) => {
    let g: BufferGeometry | undefined
    root.traverse((o) => { if (o.name === name && (o as Mesh).geometry) g = (o as Mesh).geometry })
    if (!g) throw new Error(`missing ${name}`)
    return g
  }
  const parts = { body: [0, 1, 2].map((l) => geo(being.scene, `body_${l}`)), leg: [0, 1, 2].map((l) => geo(being.scene, `leg_${l}`)) }
  const picture = new PeoplePicture(scene, parts, 12, ground)

  // Seats
  const seatGeo = geo(props.scene, 'seat')
  for (const s of SEATS) {
    const m = new Mesh(seatGeo, darkStone)
    m.position.set(s.x, LEDGE, s.z)
    m.castShadow = m.receiveShadow = true
    scene.add(m)
  }
  // Doors with their small lamps
  const frameGeo = geo(props.scene, 'door_frame'), leafGeo = geo(props.scene, 'door_leaf')
  const lfGeo = geo(props.scene, 'lamp_frame'), lgGeo = geo(props.scene, 'lamp_glass')
  DOORS.forEach((x, i) => {
    const g = new Group()
    g.position.set(x, LEDGE, WALL_Z - 0.2)
    g.rotation.y = Math.PI
    const fr = new Mesh(frameGeo, iron); const lf = new Mesh(leafGeo, darkStone)
    fr.position.y = 0.25
    g.add(fr, lf)
    const lamp = new Group()
    lamp.position.set(-2.8, 1.9, 0.1)
    const glass = new Mesh(lgGeo, i % 3 === 1 ? lampOff : lampOn)
    const ring = new Mesh(lfGeo, iron)
    ring.rotation.x = Math.PI / 2
    lamp.add(ring, glass)
    g.add(lamp)
    scene.add(g)
    if (i % 3 !== 1 && lights.length < 5) {
      const pl = new PointLight(new Color('#ffa24a'), 6, 14, 1.6)
      pl.position.set(x + 2.8, LEDGE + 1.9, WALL_Z - 1.0)
      scene.add(pl)
      lights.push(pl)
    }
  })
  // Rim lamps on the band: glass 4.0 in a 5.2 frame
  const rimFrame = new TorusGeometry(2.3, 0.3, 10, 40), rimGlass = new CylinderGeometry(2.0, 2.0, 0.3, 40)
  for (let k = 0; k < 9; k++) {
    const p = bandPoint(14 * k + 7)
    const g = new Group()
    g.position.copy(p)
    g.rotation.x = 0.24
    const f = new Mesh(rimFrame, iron)
    const gl = new Mesh(rimGlass, k < LIT ? lampOn : lampOff)
    gl.rotation.x = Math.PI / 2
    g.add(f, gl)
    scene.add(g)
    if (k < 3) {
      const pl = new PointLight(new Color('#ffa24a'), 30, 26, 1.5)
      pl.position.copy(p).add(new Vector3(0, 0, -2.5))
      scene.add(pl)
    }
  }
  // The groove of the band
  const groove = new Mesh(new BoxGeometry(150, 0.6, 0.6), darkStone)
  groove.position.copy(bandPoint(60, 3.9))
  groove.rotation.set(0.24, 0, 0.32, 'YXZ')
  scene.add(groove)

  return { picture }
}

// ---------------------------------------------------------------- keeper's carriage

function carriage() {
  const g = new Group()
  const deck = new Mesh(new BoxGeometry(8, 0.3, 2.4), iron)
  deck.position.set(0, 0, -1.2)
  const rails = new Mesh(new BoxGeometry(8, 0.8, 0.3), iron)
  rails.position.set(0, 0.2, 0)
  const wheels = [-3, 3].map((x) => {
    const w = new Mesh(new CylinderGeometry(0.35, 0.35, 0.4, 16), iron)
    w.rotation.x = Math.PI / 2
    w.position.set(x, 0.3, 0.2)
    return w
  })
  const arm = new Mesh(new CylinderGeometry(0.06, 0.06, 1, 8), iron)
  const brush = new Mesh(new CylinderGeometry(0.7, 0.7, 0.18, 24), new MeshStandardMaterial({ color: '#6a5a48', roughness: 1 }))
  const lampMat = new MeshStandardMaterial({ color: '#ffd08a', emissive: new Color('#ffc070'), emissiveIntensity: 4 })
  const lamp = new Mesh(new SphereGeometry(0.22, 16, 10), lampMat)
  lamp.position.set(4.0, 0.4, -1.2)
  const light = new PointLight(new Color('#ffc070'), 5, 10, 1.6)
  light.position.copy(lamp.position).add(new Vector3(0.3, 0.2, -0.3))
  g.add(deck, rails, ...wheels, arm, brush, lamp, light)
  for (const m of [deck, rails, arm, brush]) m.castShadow = true
  scene.add(g)
  return { g, arm, brush, lamp, lampMat, light }
}

// ---------------------------------------------------------------- the Voyager (stand-in: core and two plates)

function voyager() {
  const g = new Group()
  const pearl = new MeshStandardMaterial({ color: '#e9e4da', roughness: 0.35 })
  const core = new Mesh(new SphereGeometry(0.6, 24, 16), pearl)
  core.position.y = 0.6
  g.add(core)
  for (const s of [1, -1]) {
    const plate = new Mesh(new SphereGeometry(1.0, 20, 12, 0, Math.PI, 0, Math.PI), pearl)
    plate.scale.set(2.5, 0.6, 0.5)
    plate.rotation.set(0, s > 0 ? 0 : Math.PI, 0.1)
    plate.position.set(0, 0.55, s * 0.25)
    g.add(plate)
  }
  const slit = new Mesh(new BoxGeometry(0.05, 0.5, 0.05), new MeshBasicMaterial({ color: '#fff4dc' }))
  slit.position.set(0.6, 0.65, 0)
  g.add(slit)
  scene.add(g)
  return g
}

// ---------------------------------------------------------------- the two runs

interface Frame { voyager: V3; glass: V3 | null; act: StoryAct; tap: boolean; cam: [Vector3, Vector3]; fov: number }
const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.min(1, Math.max(0, t))
const ease = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x) }

/** The script of each run, as a function of its own time t (0..40) with `pre` seconds of the day run before it. */
function script(t: number): Frame {
  if (RUN === 'far') {
    // The Voyager comes in over the water, slows, waits off the ledge; at 26 s a slat falls far to the west.
    const a = ease(t / 18)
    // It comes in from the north-west and waits off the west end of the ledge, beside the camera's view.
    const v = { x: lerp(-120, -24, a), y: 0.3, z: lerp(-220, -30, a) }
    if (t > 32) v.x -= (t - 32) * 2.5
    const fall = t > 26 && t < 34.5 ? { x: -150, y: 340 - 4.9 * (t - 26) ** 2, z: 120 } : null
    const cam: [Vector3, Vector3] = [new Vector3(-4 + t * 0.1, 11, -58), new Vector3(-3 + t * 0.06, 3.0, 3)]
    return { voyager: v, glass: fall && fall.y > 0 ? fall : null, act: t > 26 ? 'fell' : 'quiet', tap: false, cam, fov: 21 }
  }
  // near: the day close up; the Voyager passes under the keeper at 22 s and taps at 30 s.
  const v = t < 18 ? { x: -150, y: 0.3, z: -300 } : { x: lerp(-60, -30, (t - 18) / 10), y: 0.3, z: lerp(-60, -16, ease((t - 18) / 10)) }
  const cam: [Vector3, Vector3] = [new Vector3(-27 + t * 0.05, 4.6, -3.2), new Vector3(-8 + t * 0.05, 4.2, 6)]
  return { voyager: v, glass: null, act: 'quiet', tap: Math.abs(t - 30) < DT / 2, cam, fov: 42 }
}

// ---------------------------------------------------------------- run

const { picture } = await build()
const cart = carriage()
const voy = voyager()
let people: PeopleState = initPeople(PLANS)
let keeper: KeeperState = initKeeper(KEEPER_PLAN)
let simTime = 0
let scriptMs = 0, scriptFrames = 0
// The day has been going on before the film starts.
const PRE = RUN === 'far' ? 25 : 70

function stepTo(t: number) {
  // t is film time; sim time is film time + PRE
  while (simTime < t + PRE - 1e-9) {
    simTime += DT
    const ft = simTime - PRE
    const f = ft >= 0 ? script(ft) : { voyager: { x: -300, y: 0, z: -600 }, glass: null, act: 'quiet' as StoryAct, tap: false }
    const input: PeopleInput = { time: simTime, voyager: f.voyager, glass: f.glass, act: f.act }
    people = stepPeople(people, PLANS, input, DT)
    keeper = stepKeeper(keeper, KEEPER_PLAN, { time: simTime, voyager: f.voyager, tap: f.tap }, DT)
  }
}

const keeperBody = new Matrix4()
function draw(dt: number) {
  const f = script(Math.max(0, simTime - PRE))
  if (camera.fov !== f.fov) {
    camera.fov = f.fov
    camera.updateProjectionMatrix()
  }
  camera.position.copy(f.cam[0])
  camera.lookAt(f.cam[1])
  voy.position.set(f.voyager.x, f.voyager.y, f.voyager.z)
  voy.rotation.y = -Math.atan2(-34 - f.voyager.z, 6 + f.voyager.x) * 0.3
  // Carriage on the band, its deck level along the band, hung out from the wall.
  const p = bandPoint(keeper.s, 3.6)
  cart.g.position.copy(p)
  cart.g.rotation.set(0, 0, 0)
  cart.g.quaternion.setFromAxisAngle(new Vector3(0, 0, 1), 0.32)
  // brush arm: from the deck's front toward the lamp, the brush on the glass when pressing
  const lampAt = bandPoint(KEEPER_PLAN.lamps[keeper.lamp]!).sub(p)
  const local = lampAt.applyQuaternion(cart.g.quaternion.clone().invert())
  const r = 1.1 * keeper.press
  const brushLocal = local.clone().add(new Vector3(Math.cos(keeper.brush) * r, Math.sin(keeper.brush) * r, -0.3 - 0.4 * (1 - keeper.press)))
  const base = new Vector3(2.5, 0.4, -1.0)
  const armV = brushLocal.clone().sub(base)
  const reach = Math.min(armV.length(), 6)
  armV.setLength(reach)
  cart.arm.position.copy(base).addScaledVector(armV, 0.5)
  cart.arm.scale.y = reach
  cart.arm.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), armV.clone().normalize())
  cart.brush.position.copy(base).add(armV)
  cart.brush.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(0, 0, 1))
  cart.brush.rotateY(keeper.brush * 3)
  cart.lampMat.emissiveIntensity = 4 * keeper.light
  cart.light.intensity = 5 * keeper.light
  // keeper lying on the deck along it
  const kq = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), 0.32)
  const kp = p.clone().add(new Vector3(0, 0.15 - 0.78, -1.2).applyQuaternion(kq))
  keeperBody.compose(kp, kq.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -0.05)), new Vector3(1, 1, 1))

  const t0 = performance.now()
  picture.update(people, camera.position, dt, [{ pose: keeperBody, id: 9 }])
  scriptMs += performance.now() - t0
  scriptFrames++
  renderer.render(scene, camera)
}

function skyTexture() {
  const c = document.createElement('canvas')
  c.width = 16; c.height = 256
  const g = c.getContext('2d')!
  const grad = g.createLinearGradient(0, 0, 0, 256)
  grad.addColorStop(0, '#3e4651'); grad.addColorStop(0.45, '#8e8e8c'); grad.addColorStop(0.5, '#e6c79c'); grad.addColorStop(0.53, '#9b9690'); grad.addColorStop(1, '#2e3134')
  g.fillStyle = grad; g.fillRect(0, 0, 16, 256)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return t
}

// ---------------------------------------------------------------- hooks for capture.mjs

async function timeGPU(n: number, hide: boolean) {
  const gl = renderer.getContext() as WebGL2RenderingContext
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2')
  if (!ext) return -1
  for (const l of picture.lods) l.body.visible = l.legs.visible = !hide
  const times: number[] = []
  for (let i = 0; i < n; i++) {
    const q = gl.createQuery()!
    gl.beginQuery(ext.TIME_ELAPSED_EXT, q)
    renderer.render(scene, camera)
    gl.endQuery(ext.TIME_ELAPSED_EXT)
    await new Promise((r) => requestAnimationFrame(r))
    let tries = 0
    while (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE) && tries++ < 200) await new Promise((r) => setTimeout(r, 2))
    if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) times.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6)
    gl.deleteQuery(q)
  }
  for (const l of picture.lods) l.body.visible = l.legs.visible = true
  times.sort((a, b) => a - b)
  return times[Math.floor(times.length / 2)]!
}

/** Script cost per frame: the sim at 120 Hz for one 60 Hz frame plus the picture's update. */
function timeScript(frames: number) {
  let sim = 0, pic = 0
  for (let i = 0; i < frames; i++) {
    const a = performance.now()
    for (let k = 0; k < 2; k++) {
      simTime += DT
      const f = script(Math.max(0, simTime - PRE))
      people = stepPeople(people, PLANS, { time: simTime, voyager: f.voyager, glass: f.glass, act: f.act }, DT)
      keeper = stepKeeper(keeper, KEEPER_PLAN, { time: simTime, voyager: f.voyager, tap: false }, DT)
    }
    const b = performance.now()
    picture.update(people, camera.position, 1 / 60, [{ pose: keeperBody, id: 9 }])
    pic += performance.now() - b
    sim += b - a
  }
  return { sim: sim / frames, picture: pic / frames }
}

function inView() {
  const v = new Vector3()
  return people.beings.filter((b) => {
    v.set(b.x, LEDGE + 1, b.z).project(camera)
    return Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1
  }).length
}

stepTo(0)
draw(1 / 30)
Object.assign(window, {
  __people: {
    ready: true,
    frame: (t: number, dt = 1 / 30) => { stepTo(t); draw(dt) },
    state: () => ({ time: simTime, beings: people.beings.map((b) => ({ id: b.id, act: b.act, mood: b.mood, lie: b.lie })), keeper: { act: keeper.act, light: keeper.light, lamp: keeper.lamp }, inView: inView() }),
    timeGPU,
    timeScript,
    info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
  },
})
