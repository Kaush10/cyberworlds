// The test wall: 200 m of a few modules, instanced, on a 1.5 km radius like the Meridian's ring.
// Modules are 24 m square, local x right, y up, z out of the wall face. Hatches are 4 m tall: the measure.
import {
  BufferGeometry,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedMesh,
  type Material,
  Matrix4,
  Quaternion,
  Vector3,
} from 'three';

const M = 24;
export const HATCH = { w: 2.6, h: 4, sill: 0.6 };
export const WALL = { radius: 1500, columns: 64, base: 4, rows: 8, water: 0 };

/** Strip i of a trim sheet: v from 1 - 0.125 (i + 1) to 1 - 0.125 i; the sheet is 2 m wide. */
const strip = (i: number, sv: number) => 1 - 0.125 * (i + 1) + 0.125 * sv;

type UV = [number, number];
type Corners = [UV, UV, UV, UV];

class Builder {
  pos: number[] = [];
  nrm: number[] = [];
  uv: number[] = [];
  kind: number[] = [];

  /** A quad from origin o along u (width) and v (height), facing n. `uvs` gives the four corner uvs. */
  quad(o: Vector3, u: Vector3, v: Vector3, kind: number, uvs: Corners) {
    const n = new Vector3().crossVectors(u, v).normalize();
    const c = [o, o.clone().add(u), o.clone().add(u).add(v), o.clone().add(v)] as const;
    for (const i of [0, 1, 2, 0, 2, 3] as const) {
      this.pos.push(c[i].x, c[i].y, c[i].z);
      this.nrm.push(n.x, n.y, n.z);
      this.uv.push(uvs[i][0], uvs[i][1]);
      this.kind.push(kind);
    }
  }

  /** A body quad: box-projected in the shader, uv unused. */
  body(o: Vector3, u: Vector3, v: Vector3) {
    this.quad(o, u, v, 0, [[0, 0], [0, 0], [0, 0], [0, 0]]);
  }

  /** A plain plate: uv 0..1 across it for the worn border. */
  plain(o: Vector3, u: Vector3, v: Vector3) {
    this.quad(o, u, v, 2, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  }

  /** A trim strip: u runs along the strip, v across it; `scale` 1 means the strip's true 0.25 m. */
  trim(o: Vector3, u: Vector3, v: Vector3, index: number, scale = 1) {
    const len = u.length() / (2 * scale);
    this.quad(o, u, v, 1, [[0, strip(index, 0)], [len, strip(index, 0)], [len, strip(index, 1)], [0, strip(index, 1)]]);
  }

  geometry() {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('uv', new Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aKind', new Float32BufferAttribute(this.kind, 1));
    g.computeBoundingSphere();
    return g;
  }
}

const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
const X = (l: number) => V(l, 0, 0);
const Y = (l: number) => V(0, l, 0);
const Z = (l: number) => V(0, 0, l);

function panel() {
  const b = new Builder();
  b.body(V(-M / 2, 0, 0), X(M), Y(M));
  return b.geometry();
}

function hatch() {
  const b = new Builder();
  const { w, h, sill } = HATCH;
  const x0 = -w / 2, x1 = w / 2, y0 = sill, y1 = sill + h, depth = 0.4, rim = 0.4;
  // Wall around the opening.
  b.body(V(-M / 2, 0, 0), X(M / 2 + x0), Y(M));
  b.body(V(x1, 0, 0), X(M / 2 - x1), Y(M));
  b.body(V(x0, 0, 0), X(w), Y(y0));
  b.body(V(x0, y1, 0), X(w), Y(M - y1));
  // Reveal, then the door itself, a plain plate with a worn border and a seam strip down one side.
  b.plain(V(x0, y0, 0), X(w), Z(-depth)); // sill
  b.plain(V(x0, y1, -depth), X(w), Z(depth)); // head
  b.plain(V(x0, y0, -depth), Y(h), Z(depth)); // left jamb
  b.plain(V(x1, y0, -depth), Z(depth), Y(h)); // right jamb
  b.plain(V(x0, y0, -depth), X(w), Y(h));
  b.trim(V(x0 + 0.05, y1 - 0.05, -depth + 0.01), Y(-(h - 0.1)), X(0.2), 0, 0.8);
  // Rim: four strips of the hatch-rim profile, slightly proud of the wall.
  const z = 0.02;
  b.trim(V(x0 - rim, y0 - rim, z), X(w + 2 * rim), Y(rim), 2, rim / 0.25);
  b.trim(V(x1 + rim, y1 + rim, z), X(-(w + 2 * rim)), Y(-rim), 2, rim / 0.25);
  b.trim(V(x0 - rim, y1, z), Y(-h), X(rim), 2, rim / 0.25);
  b.trim(V(x1 + rim, y0, z), Y(h), X(-rim), 2, rim / 0.25);
  // Three lamps over the door, a vent to its right, and a cable channel climbing from it.
  b.trim(V(-0.75, y1 + rim + 0.35, 0.015), X(1.5), Y(0.3), 4, 1.2);
  b.trim(V(x1 + 1.0, y0 + 1.2, 0.015), X(2.0), Y(0.5), 5, 2);
  b.trim(V(x1 + 0.6, y1 + rim, 0.015), Y(M - y1 - rim), X(-0.375), 6, 1.5);
  return b.geometry();
}

/** A cornice beam, 2.4 m deep and 1.6 m high, its top at local y 0: flange strip on the face, plain below. */
function ledge() {
  const b = new Builder();
  const d = 2.4, hh = 1.6, f = 0.5;
  b.trim(V(-M / 2, -f, d), X(M), Y(f), 1, f / 0.25);
  b.plain(V(-M / 2, -hh, d), X(M), Y(hh - f));
  b.body(V(-M / 2, 0, d), X(M), V(0, 0.04, -d)); // top, falling slightly to the face so it sheds water
  b.plain(V(-M / 2, -hh, 0), X(M), Z(d)); // soffit
  return b.geometry();
}

/** A pilaster at a column joint: 1.8 m wide, 1 m proud, one module tall. */
function rib() {
  const b = new Builder();
  const w = 0.9, d = 1.0;
  b.body(V(-w, 0, d), X(2 * w), Y(M));
  b.body(V(-w, 0, 0), Z(d), Y(M));
  b.body(V(w, 0, d), Z(-d), Y(M));
  b.trim(V(-0.19, 0, d + 0.01), Y(M), X(0.375), 0, 1.5);
  return b.geometry();
}

/** The foot at the waterline: a batter from 10 m under water to the wall base. */
function plinth() {
  const b = new Builder();
  b.body(V(-M / 2, -10, 3.5), X(M), V(0, WALL.base + 10, -3.5));
  return b.geometry();
}

/** A bearing track high on the wall: rack teeth at four times the strip's size, a metre tall. */
function track() {
  const b = new Builder();
  b.trim(V(-M / 2, 0, 0.05), X(M), Y(1.0), 7, 4);
  b.trim(V(-M / 2, 1.0, 0.05), X(M), Y(0.5), 6, 2);
  return b.geometry();
}

const hash = (a: number, b: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Places every module on the arc; returns one InstancedMesh per module, all sharing `material`. */
export function buildWall(material: Material) {
  const { radius: R, columns: N, base, rows } = WALL;
  const parts: { geo: BufferGeometry; at: { col: number; y: number; dx?: number; feat?: number[] }[] }[] = [];
  const add = (geo: BufferGeometry) => {
    const p = { geo, at: [] as { col: number; y: number; dx?: number; feat?: number[] }[] };
    parts.push(p);
    return p.at;
  };
  const panels = add(panel());
  const hatches = add(hatch());
  const ledges = add(ledge());
  const ribs = add(rib());
  const plinths = add(plinth());
  const tracks = add(track());
  const mid = N / 2;
  for (let c = 0; c < N; c++) {
    plinths.push({ col: c, y: 0 });
    for (let r = 0; r < rows; r++) {
      const y = base + r * M;
      const isHatch = r === 0 && (c - mid) % 3 === 0;
      if (isHatch) hatches.push({ col: c, y, feat: [-HATCH.w / 2 - 0.4, HATCH.w / 2 + 0.4, HATCH.sill - 0.4, 1] });
      else panels.push({ col: c, y });
      if (r % 2 === 1 || r === rows - 1) ledges.push({ col: c, y: y + M });
      if ((c - mid) % 4 === 2) ribs.push({ col: c, y, dx: -M / 2 });
    }
    tracks.push({ col: c, y: base + 5 * M + 6 });
  }
  const m = new Matrix4();
  const q = new Quaternion();
  const up = new Vector3(0, 1, 0);
  return parts.map(({ geo, at }, k) => {
    const mesh = new InstancedMesh(geo, material, at.length);
    const seeds = new Float32Array(at.length);
    const feats = new Float32Array(at.length * 4);
    at.forEach((a, i) => {
      const theta = ((a.col - mid) * M) / R;
      const dxAngle = (a.dx ?? 0) / R;
      const t = theta + dxAngle;
      q.setFromAxisAngle(up, t);
      m.compose(new Vector3(R * Math.sin(t), a.y, -R + R * Math.cos(t)), q, new Vector3(1, 1, 1));
      mesh.setMatrixAt(i, m);
      seeds[i] = hash(a.col, a.y + k * 31) * 97;
      if (a.feat) feats.set(a.feat, i * 4);
    });
    geo.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 1));
    geo.setAttribute('aFeat', new InstancedBufferAttribute(feats, 4));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  });
}

/** Where the central hatch is, in world space, and the wall's outward normal there. */
export const centre = () => ({ point: new Vector3(0, WALL.base + HATCH.sill + HATCH.h / 2, 0), normal: new Vector3(0, 0, 1) });
