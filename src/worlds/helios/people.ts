import { CircleGeometry, CustomBlending, DstColorFactor, type Group, type InstancedBufferGeometry, Mesh, Quaternion, ShaderMaterial, Vector3, ZeroFactor, BoxGeometry, BufferAttribute } from 'three';
import type { Shared } from '../../render/matter';
import { brace, stroke } from './beat';
import { Copies, type Fields, type Gaze, type Kit, nearness, PLACED, unseenBy } from './kit';
import { type Forge, forgeMaterial, matter, thrownShadow } from './matter';
import type { FileOfPeople, SetName, WorldInfo } from './shape';

export const POSES = ['turn', 'stand', 'cup', 'strike', 'haul', 'bow', 'sit', 'lean', 'open', 'step', 'shove', 'prop'] as const;
type PoseName = (typeof POSES)[number];
/** Each body in three finenesses, and how far off each gives way to the next, metres. */
const DETAIL = [['', 24], ['_far', 240], ['_dot', 2600]] as const;
export const PEOPLE_FILES = POSES.flatMap((p) => DETAIL.map(([d]) => `person_${p}${d}`));

/** A body: where, its turn, its size, how far it has rolled, whether it wears its tile, its own number, and the hot load near it. */
const BODY: Fields = { iAt: 3, iQuat: 4, iBody: 4, iWarm: 4, iFoot: 1 };

const LIMB = 1.62;                       // core to the middle of a pad
const SOLE = 0.34;                       // that middle above the ground when the pad stands flat
const deg = Math.PI / 180;
const HALF = LIMB * Math.sin(60 * deg);  // what one turn, a sixth of a circle, carries a body: a stride a beat

/** What the blow does to those who work where they stand: degrees they tip back about their feet, metres they are thrown forward, metres they sink. */
const HEAVES: Partial<Record<PoseName, { tip: number; on: number; sink: number }>> = {
  haul: { tip: 25, on: -0.8, sink: 0.25 },
  shove: { tip: -19, on: 0.8, sink: 0.2 },
  strike: { tip: -26, on: 0.3, sink: 0.1 },
  step: { tip: -9, on: 0.3, sink: 0.12 },
  cup: { tip: 8, on: 0, sink: 0.16 },
  stand: { tip: 7, on: 0, sink: 0.16 },
};
const ACROSS = new Vector3(0, 0, 1);

/** A file that goes all the way round a terrace is thousands long: only this many are worked out, about where the eye is. */
const ROUND = 110;
const goesRound = (f: FileOfPeople) => f.arc > 0 && (f.p1 as number) > 6.28;
const mod = (x: number, n: number) => ((x % n) + n) % n;
const clamp = (x: number) => Math.min(1, Math.max(0, x));

/**
 * How far through its sixth of a turn a body is, `f` of the way through the beat. It waits, then goes. Rising on to one
 * foot it eases to the balance; going over it falls, and what falls lands on the blow with the hammers.
 */
function going(f: number, rising: boolean): number {
  const u = clamp((f - 0.2) / 0.8);
  return rising ? u * u * (3 - 2 * u) : u ** 2.7;
}

/** Where the core stands over a body's foot after so many sixths of a turn: metres gone, height, the angle rolled. */
export function rolled(sixths: number): { gone: number; up: number; turn: number } {
  const pairs = Math.floor(sixths / 2);
  const d = (60 - (sixths - pairs * 2) * 60) * deg;             // the planted limb, from straight down
  return { gone: pairs * 2 * HALF + HALF - LIMB * Math.sin(d), up: SOLE + LIMB * Math.cos(d), turn: -sixths * 60 * deg };
}

/** Everyone in the forge: the files that walk on the beat with their loads, those who keep it on the spot, and those at work or at rest. */
export class Crowd {
  private readonly bodies = new Map<PoseName, Copies[]>();
  private readonly allCopies: Copies[] = [];
  private readonly thrown: Mesh[] = [];
  private readonly loads: Copies;
  private readonly shade: Copies;
  private readonly here: { pose: PoseName | 'mark'; set: SetName; at: Vector3; q: Quaternion; yaw: number; k: number; tile: number; own: number; late: number; i: number }[];
  private readonly away = new Vector3();
  private readonly q = new Quaternion();
  private readonly tip = new Quaternion();
  private readonly walkQ = new Quaternion();
  private readonly walkUp = new Vector3(0, 1, 0);
  private readonly walkO = { x: 0, y: 0, z: 0, yaw: 0 };
  private readonly walkL = { x: 0, y: 0, z: 0, yaw: 0 };
  private readonly warm: [number, number, number, number] = [0, 0, 0, 0];

  constructor(
    group: Group,
    kit: Kit,
    shared: Shared,
    forge: Forge,
    private readonly info: Pick<WorldInfo, 'people' | 'files'>,
  ) {
    const material = forgeMaterial(shared, forge, 'BODY');
    const thrown = thrownShadow(shared, forge);
    const walkers = info.files.reduce((n, f) => n + (goesRound(f) ? ROUND : count(f)), 0) + 60;
    for (const p of POSES) {
      const room = p === 'turn' ? walkers : info.people.filter((o) => o.pose === p || (p === 'open' && o.pose === 'mark')).length + 1;
      const each = DETAIL.map(([d]) => new Copies(kit.part(`person_${p}${d}`), material, room, BODY));
      this.bodies.set(p, each);
      each.forEach((c, i) => (c.mesh.renderOrder = nearness(i ? DETAIL[i - 1]![1] : 5)));
      each.forEach((c, i) => unseenBy(c.mesh, shared, 'water', ...(i === 2 ? (['floor'] as const) : [])));
      group.add(...each.map((c) => c.mesh));
      for (const c of each.slice(0, 2)) {
        const laid = new Mesh(c.mesh.geometry, thrown);
        laid.frustumCulled = false;
        laid.renderOrder = 6;
        laid.visible = false;
        this.thrown.push(laid);
        group.add(laid);
      }
    }
    const billet = new BoxGeometry(1.8, 0.8, 0.9);
    const n = billet.getAttribute('position').count;
    billet.setAttribute('aInfo', new BufferAttribute(new Uint8Array(n * 2).map((_, i) => (i % 2 ? 128 : matter('hot'))), 2));
    this.loads = new Copies(billet, forgeMaterial(shared, forge, 'PART'), 400, PLACED);
    this.shade = new Copies(new CircleGeometry(1, 20).rotateX(-Math.PI / 2), shadeMaterial(shared, forge), 900, { iAt: 3, iSize: 1 });
    this.shade.mesh.renderOrder = 5;
    for (const each of this.bodies.values()) for (const c of each) this.allCopies.push(c);
    this.allCopies.push(this.loads, this.shade);
    group.add(unseenBy(this.loads.mesh, shared, 'water'), unseenBy(this.shade.mesh, shared, 'water', 'floor'));
    const up = new Vector3(0, 1, 0);
    this.here = info.people.map((p, i) => {
      const q = new Quaternion().setFromAxisAngle(up, p.yaw);
      if (p.up) q.premultiply(new Quaternion().setFromUnitVectors(up, new Vector3(...p.up)));
      return { pose: p.pose as PoseName | 'mark', set: p.set, at: new Vector3(...p.at), q, yaw: p.yaw, k: p.k, tile: p.tile ? 1 : 0, own: (i * 0.618) % 1, late: p.late, i };
    });
  }

  /** Puts everyone where the beat has them. `after` the end they stand and shade themselves; `shown` says which places are peopled. */
  update(beat: number, work: number, after: boolean, gaze: Gaze, shown: (set: SetName) => boolean) {
    const { away, q, tip, allCopies } = this;
    for (let i = 0; i < allCopies.length; i++) allCopies[i]!.clear();
    for (let i = 0; i < this.info.files.length; i++) {
      const f = this.info.files[i]!;
      if (shown(f.set)) this.walk(f, beat, gaze);
    }
    for (let idx = 0; idx < this.here.length; idx++) {
      const p = this.here[idx]!;
      if (!shown(p.set)) continue;
      const { x, y, z } = p.at;
      if (p.pose === 'mark' && after) this.put('open', gaze, x, y, z, 0, p.q, p.k, 0, 1, p.own);
      else if (p.pose === 'mark') {
        // Waiting, they still keep it: off one foot and on to the other.
        const n = Math.floor(beat) + p.i;
        const s0 = n % 2 ? 1 : -1;
        const s1 = (n + 1) % 2 ? 1 : -1;
        const to = 9 * deg * (s0 + (s1 - s0) * going(clamp(beat - Math.floor(beat)), true));
        const s = Math.sign(to) || 1;
        const d = -s * 60 * deg + to;
        const along = -s * HALF - LIMB * Math.sin(d);
        this.put('turn', gaze, x + Math.cos(p.yaw) * along * p.k, y, z - Math.sin(p.yaw) * along * p.k, (SOLE + LIMB * Math.cos(d)) * p.k, p.q, p.k, to, 1, p.own);
      } else {
        const heave = HEAVES[p.pose];
        if (!heave || work < 0.5) this.put(p.pose, gaze, x, y, z, 0, p.q, p.k, 0, p.tile, p.own);
        else {
          // Nobody is quite as strong, or quite as prompt, as the next.
          const phase = beat - p.late - 0.03 * p.own;
          const u = (stroke(phase) - 0.32 * brace(phase)) * (0.8 + 0.4 * p.own);
          away.set(heave.on * u * p.k, -heave.sink * u * p.k, 0).applyQuaternion(p.q);
          this.put(p.pose, gaze, x + away.x, y + away.y, z + away.z, 0, q.copy(p.q).multiply(tip.setFromAxisAngle(ACROSS, heave.tip * deg * u)), p.k, 0, p.tile, p.own);
        }
      }
    }
    for (let i = 0; i < allCopies.length; i++) allCopies[i]!.send();
    for (let i = 0; i < this.thrown.length; i++) {
      const m = this.thrown[i]!;
      m.visible = after && (m.geometry as InstancedBufferGeometry).instanceCount > 0;
    }
  }

  private walk(f: FileOfPeople, beat: number, gaze: Gaze) {
    const n = count(f);
    const whole = Math.floor(beat);
    const part = beat - whole;
    const long = n * f.spacing;
    let first = 0;
    let last = n;
    if (goesRound(f)) {
      const { x, y, z } = gaze.eye;
      if (Math.hypot(Math.hypot(x, z) - f.arc, y - f.p0[1]) > (ROUND / 2) * f.spacing) return;
      const s = (Math.atan2(x, -z) - Math.atan2(f.p0[0], -f.p0[2])) * f.arc;
      first = Math.round((s - whole * HALF) / f.spacing) - ROUND / 2;
      last = first + ROUND;
    }
    const [x0, y0, z0] = f.p0;
    const isArc = f.arc > 0;
    let a0 = 0, dx = 0, dz = 0, lineYaw = 0;
    if (isArc) {
      a0 = Math.atan2(x0, -z0);
    } else {
      const [x1, , z1] = f.p1 as readonly [number, number, number];
      const len = Math.hypot(x1 - x0, z1 - z0);
      dx = (x1 - x0) / len;
      dz = (z1 - z0) / len;
      lineYaw = Math.atan2(-dz, dx);
    }
    const placeInto = (s: number, out: { x: number; y: number; z: number; yaw: number }) => {
      if (isArc) {
        const a = a0 + s / f.arc;
        out.x = f.arc * Math.sin(a);
        out.y = y0;
        out.z = -f.arc * Math.cos(a);
        out.yaw = -a;
      } else {
        out.x = x0 + dx * s;
        out.y = y0;
        out.z = z0 + dz * s;
        out.yaw = lineYaw;
      }
    };
    const q = this.walkQ, up = this.walkUp, warm = this.warm, o = this.walkO, l = this.walkL;
    const loadU = clamp((part - 0.35) / 0.65);
    const loadShift = loadU * loadU * (3 - 2 * loadU);
    const loadLift = 3.42 + 1.3 * loadU * (1 - loadU) * 4 * 0.45;
    for (let j = first; j < last; j++) {
      const i = mod(j, n);
      if (f.skip && i % f.skip[0] >= f.skip[1]) continue;
      const odd = (i + whole) % 2;                                // 0 stands on two when the beat falls, 1 on one
      const sixths = whole + (i % 2) + going(part, odd === 0);
      const pairs = Math.floor(sixths / 2);
      const dAng = (60 - (sixths - pairs * 2) * 60) * deg;
      const rGone = pairs * 2 * HALF + HALF - LIMB * Math.sin(dAng);
      const rUp = SOLE + LIMB * Math.cos(dAng);
      const rTurn = -sixths * 60 * deg;
      const s = i * f.spacing + rGone - (i % 2) * HALF;
      placeInto(((s % long) + long) % long, o);
      const own = (i * 0.618 + f.p0[0]) % 1;
      const k = 1 + (own - 0.5) * 0.1;
      if (!gaze.sees(o.x, o.y + 2, o.z, 4)) continue;
      const mine = f.load ? (((i - whole) % f.load) + f.load) % f.load : -1;
      warm[3] = 0;
      if (mine === 0 || mine === 1) {
        const ls = (i - mine + loadShift) * f.spacing + whole * HALF + part * HALF;
        placeInto(((ls % long) + long) % long, l);
        l.y += loadLift;
        warm[0] = l.x; warm[1] = l.y; warm[2] = l.z; warm[3] = 1;
        if (mine === 0) this.loads.add11(l.x, l.y, l.z, 1, 1, 1, 0, Math.sin(l.yaw / 2), 0, Math.cos(l.yaw / 2), own);
      }
      this.put('turn', gaze, o.x, o.y, o.z, (rUp - 0.07 * Math.exp(-part * 9) * (odd === 0 ? 1 : 0)) * k, q.setFromAxisAngle(up, o.yaw), k, rTurn, 1, Math.abs(own), warm);
    }
  }

  private put(pose: PoseName, gaze: Gaze, x: number, y: number, z: number, core: number, q: Quaternion, k: number, turn: number, tile: number, own: number, warm: readonly number[] = NONE) {
    const d = gaze.far(x, y, z);
    const i = d < 24 ? 0 : d < 240 ? 1 : d < 2600 ? 2 : -1;
    if (i < 0 || !gaze.sees(x, y + 2, z, 4)) return;
    this.bodies.get(pose)![i]!.add16(x, y + core, z, q.x, q.y, q.z, q.w, k, turn, tile, own, warm[0]!, warm[1]!, warm[2]!, warm[3]!, y);
    if (d < 260 && q.x === 0 && q.z === 0) this.shade.add4(x, y + 0.05, z, 2.7 * k);
  }
}

const NONE = [0, 0, 0, 0] as const;

function count(f: FileOfPeople): number {
  const long = f.arc ? f.arc * (f.p1 as number) : Math.hypot(...(f.p1 as readonly number[]).map((x, i) => x - f.p0[i]!));
  return 2 * Math.floor(long / f.spacing / 2);
}

/** The dark a heavy body makes on the floor it stands on. */
function shadeMaterial(shared: Shared, forge: Forge): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...shared, ...forge },
    transparent: true,
    depthWrite: false,
    blending: CustomBlending,
    blendSrc: DstColorFactor,
    blendDst: ZeroFactor,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    vertexShader: /* glsl */ `
attribute vec3 iAt;
attribute float iSize;
varying vec2 vAt;
void main() {
  vAt = position.xz;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(iAt + position * iSize, 1.0);
}`,
    fragmentShader: /* glsl */ `
varying vec2 vAt;
void main() {
  float r = length(vAt);
  float k = 1.0 - 0.72 * pow(1.0 - min(r, 1.0), 0.8);
  gl_FragColor = vec4(vec3(k), 1.0);
}`,
  });
}
