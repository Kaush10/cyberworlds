"""Masonry built as regular grids, so baked vertex occlusion stays crisp and local.

Walls never take boolean cuts. A `Mass` skins a battered block whose outline already carries its
pilasters, corner turrets and mouldings; openings leave whole grid cells out of that skin and are
filled by separate reveal units with their own jambs, heads, backs and proud surrounds.
"""

import math

from mathutils import Vector

import cwlib as cw

FACES = ("s", "e", "n", "w")
SIGN = {"s": 1, "e": 1, "n": -1, "w": -1}
WALK = {"s": (1, 0), "e": (0, 1), "n": (-1, 0), "w": (0, -1)}
OUT = {"s": (0, -1), "e": (1, 0), "n": (0, 1), "w": (-1, 0)}
AFTER = {"s": "se", "e": "ne", "n": "nw", "w": "sw"}
BEFORE = {"s": "sw", "e": "se", "n": "ne", "w": "nw"}
PAIR = {"se": ("s", "e"), "ne": ("e", "n"), "nw": ("n", "w"), "sw": ("w", "s")}


def steps(a, b, cell, least=1):
    """Evenly spaced values from a to b, no gap wider than `cell`."""
    n = max(least, math.ceil(abs(b - a) / cell - 1e-9))
    return [a + (b - a) * k / n for k in range(n + 1)]


def merged(bands, tol=0.45):
    """Runs of bands [(z0, z1, numbers)] joined while no number moves more than `tol` from where the run began,
    each run carrying its bands' numbers averaged by height."""
    out = []
    for za, zb, n in bands:
        if out and all(abs(a - b) <= tol for a, b in zip(out[-1][3], n)):
            z0, _, total, first = out[-1]
            h0, h = total[0], zb - za
            out[-1] = (z0, zb, (h0 + h, [(a * h0 + b * h) / (h0 + h) for a, b in zip(total[1], n)]), first)
        else:
            out.append((za, zb, (zb - za, list(n)), n))
    return [(z0, z1, mean) for z0, z1, (_, mean), _ in out]


def oriented(verts, quads, mat, name):
    """Mesh whose faces are turned to agree with a wanted direction each: [(indices, want)]."""
    faces = []
    for idx, want in quads:
        pts = [verts[i] for i in idx]
        normal = Vector()
        for a, b in zip(pts, pts[1:] + pts[:1]):
            normal += a.cross(b)
        faces.append(tuple(idx) if normal.dot(want) >= 0 else tuple(reversed(idx)))
    return cw.mesh(verts, faces, mat, name, recalc=False)


class Mass:
    """A block with a plumb inner face at `x_in`, leaning in on its other three faces as it rises.

    Faces: 's' (-Y) and 'n' (+Y) are addressed by world x; 'e' (outer, +X) and 'w' (inner) by world y.
    `profile` is [(outset, z)] of the mouldings every face shares. `flare` > 1 leans the walls hardest
    at the foot. Corners are ('chamfer', size) or ('round', r_foot, r_top, segments).
    """

    def __init__(self, x_in, out, hy, z, profile, flare=1.0, corners=None, cell=4.5, mat="alabaster", name="mass"):
        self.x_in, self.out, self.half, (self.z0, self.z1) = x_in, out, hy, z
        self.profile = sorted(profile, key=lambda p: p[1])
        self.flare, self.cell, self.mat, self.name = flare, cell, mat, name
        self.corners = {k: ("chamfer", 0.8) for k in PAIR}
        self.corners.update(corners or {})
        self.ribs = {f: [] for f in FACES}
        self.lines = {f: [] for f in FACES}
        self.holes, self.levels = [], []
        self.recesses = []  # (name, face, u0, u1, z0, z1, depth) of each opening with a back, to its spring

    # ------------------------------------------------------------ shape

    def t(self, z):
        return min(1.0, max(0.0, (z - self.z0) / (self.z1 - self.z0)))

    def lean(self, z):
        return 1.0 - (1.0 - self.t(z)) ** self.flare

    def xo(self, z):
        return self.out[0] + (self.out[1] - self.out[0]) * self.lean(z)

    def yh(self, z):
        return self.half[0] + (self.half[1] - self.half[0]) * self.lean(z)

    def outset(self, z):
        pr = self.profile
        if z <= pr[0][1]:
            return pr[0][0]
        for (o0, z0), (o1, z1) in zip(pr, pr[1:]):
            if z <= z1:
                return o0 + (o1 - o0) * (z - z0) / max(z1 - z0, 1e-9)
        return pr[-1][0]

    def at(self, face, u, z, w=0.0):
        """A point on a face plane; `w` measured inward, horizontally."""
        if face == "s":
            return Vector((u, -self.yh(z) + w, z))
        if face == "n":
            return Vector((u, self.yh(z) - w, z))
        if face == "e":
            return Vector((self.xo(z) - w, u, z))
        return Vector((self.x_in + w, u, z))

    def corner(self, key, z):
        x = self.xo(z) if key in ("se", "ne") else self.x_in
        y = self.yh(z) if key in ("ne", "nw") else -self.yh(z)
        return Vector((x, y, z))

    def radius(self, key, z):
        c = self.corners[key]
        return c[1] + (c[2] - c[1]) * self.lean(z)

    def collide(self, side=1, step=6.0, least=1.2, open_to=()):
        """Solid boxes stacked up the mass, cut at every moulding and at least every `step`, each band as wide as the
        mass is on average over it, so lean, flare, mouldings, round corners and ribs are followed band by band; a
        piece that hardly changes from one band to the next runs on through both. Openings on an end face named in
        `open_to`, wide enough for a hull and with nothing across them, are left open to their backs. `side` -1
        mirrors it across X, as a pier built east and copied west."""
        recesses = [r[1:] for r in self.recesses if r[0] in open_to and r[1] in ("e", "w")]
        bands = max(1, round((self.z1 - self.z0) / step))
        even = [self.z0 + (self.z1 - self.z0) * k / bands for k in range(bands + 1)]
        cuts = sorted({*even, *(z for _, z in self.profile if self.z0 < z < self.z1),
                       *(z for r in recesses for z in r[3:5] if self.z0 < z < self.z1)})
        heights = [cuts[0]]
        for z in cuts[1:]:
            if z - heights[-1] >= least or z == cuts[-1]:
                heights.append(z)
        runs = {}  # piece -> [(za, zb, numbers)], each piece's bands in order
        for za, zb in zip(heights, heights[1:]):
            zs = [za + (zb - za) * (i + 0.5) / 8 for i in range(8)]

            def mean(f):
                return sum(f(z) for z in zs) / len(zs)

            o = mean(self.outset)
            x0, x1, hy = self.x_in - o, mean(self.xo) + o, mean(self.yh) + o
            body = [x0, x1]
            for face, u0, u1, z0, z1, depth in recesses:
                if z0 <= za and zb <= z1:  # the body stops at the opening's back; its jambs reach the face
                    back = mean(self.xo) - depth if face == "e" else self.x_in + depth
                    body[face == "e"] = back
                    runs.setdefault(("jambs", u0, u1), []).append((za, zb, (back, x1, hy) if face == "e" else (x0, back, hy)))
            runs.setdefault("body", []).append((za, zb, (*body, hy)))
            for key, shape in self.corners.items():
                if shape[0] == "round":
                    c = self.corner(key, (za + zb) / 2)
                    runs.setdefault(key, []).append((za, zb, (c.x, c.y, mean(lambda z, key=key: self.radius(key, z)) + o)))
            for face, ribs in self.ribs.items():
                for u, width, proj, _, _ in ribs:
                    reach = mean(self._proj(proj))
                    if face in ("s", "n"):
                        box = (u, SIGN[face] * -(hy + reach / 2), width, reach)
                    else:
                        box = (x1 + reach / 2 if face == "e" else x0 - reach / 2, u, reach, width)
                    runs.setdefault((face, u), []).append((za, zb, box))
        for piece, bands in runs.items():
            for za, zb, n in merged(bands):
                zc, h = (za + zb) / 2, zb - za
                if piece == "body":
                    cw.collide_box((side * (n[0] + n[1]) / 2, 0, zc), (n[1] - n[0], 2 * n[2], h))
                elif piece[0] == "jambs":
                    for a, b in ((-n[2], piece[1]), (piece[2], n[2])):
                        cw.collide_box((side * (n[0] + n[1]) / 2, (a + b) / 2, zc), (n[1] - n[0], b - a, h))
                elif piece in self.corners:
                    cw.collide_drum((side * n[0], n[1], zc), (0, 0, 1), n[2], h / 2)
                else:
                    cw.collide_box((side * n[0], n[1], zc), (n[2], n[3], h))

    # ------------------------------------------------------------ features

    def rib(self, face, u, width, proj, flutes=0, depth=0.3):
        """A pilaster or buttress rib; `proj` is (at the foot, at the top) or a function of z."""
        self.ribs[face].append((u, width, proj, flutes, depth))

    def hole(self, face, u0, u1, z0, z1):
        self.holes.append((face, u0, u1, z0, z1))

    def line(self, face, *us):
        self.lines[face].extend(us)

    # ------------------------------------------------------------ skin

    def _ends(self, face, z, o):
        sg = SIGN[face]
        if face == "s":
            a, b = self.x_in, self.xo(z)
        elif face == "e":
            a, b = -self.yh(z), self.yh(z)
        elif face == "n":
            a, b = self.xo(z), self.x_in
        else:
            a, b = self.yh(z), -self.yh(z)
        return sg * a + self._consume(BEFORE[face], z, o), sg * b - self._consume(AFTER[face], z, o)

    def _consume(self, key, z, o):
        c = self.corners[key]
        if c[0] == "chamfer":
            return c[1]
        r = self.radius(key, z) + o
        return math.sqrt(max(r * r - o * o, 1e-6))

    def _proj(self, proj):
        if callable(proj):
            return proj
        return lambda z: proj[0] + (proj[1] - proj[0]) * self.t(z)

    def _stations(self, face):
        sg = SIGN[face]
        groups = []
        for u, width, proj, flutes, depth in self.ribs[face]:
            p = self._proj(proj)
            sc = sg * u
            a, b = sc - width / 2, sc + width / 2
            ch = min(0.35, width / 6)
            g = [(a - 0.6, None), (a, None), (a, lambda z, p=p, ch=ch: p(z) - ch)]
            n = max(1, flutes * 3)
            for i in range(n + 1):
                f = (i % 3) / 3 if flutes else 0.0
                g.append((a + ch + (b - a - 2 * ch) * i / n, lambda z, p=p, f=f, d=depth: p(z) - d * math.sin(math.pi * f)))
            g += [(b, lambda z, p=p, ch=ch: p(z) - ch), (b, None), (b + 0.6, None)]
            groups.append(g)
        singles = {sg * u for u in self.lines[face]}
        for f, u0, u1, *_ in self.holes:
            if f == face:
                singles |= {sg * u0, sg * u1}
        groups += [[(s, None)] for s in singles]
        groups.sort(key=lambda g: g[0][0])
        fixed = []
        for g in groups:
            for s, h in g:
                if fixed and h is None and fixed[-1][1] is None and abs(s - fixed[-1][0]) < 0.15:
                    continue
                assert not fixed or s >= fixed[-1][0] - 1e-6, f"{self.name}: features overlap on face {face} at {sg * s:.2f}"
                fixed.append((s, h))
        lo = max(self._ends(face, z, 0)[0] for z in (self.z0, self.z1))
        hi = min(self._ends(face, z, 0)[1] for z in (self.z0, self.z1))
        assert not fixed or (fixed[0][0] > lo and fixed[-1][0] < hi), f"{self.name}: feature off face {face}"

        def fix(s):
            return lambda z, o: s

        raw = [(lambda z, o, f=face: self._ends(f, z, o)[0], None, None)]
        raw += [(fix(s), h, s) for s, h in fixed]
        raw += [(lambda z, o, f=face: self._ends(f, z, o)[1], None, None)]
        out = []
        for (sa, ha, fa), (sb, hb, fb) in zip(raw, raw[1:]):
            out.append({"face": face, "s": sa, "h": ha, "fixed": fa})
            if ha is None and hb is None:
                span = max(abs(sb(z, 0) - sa(z, 0)) for z in (self.z0, self.z1))
                n = max(1, math.ceil(span / self.cell - 1e-9))
                for k in range(1, n):
                    fk = fa + (fb - fa) * k / n if fa is not None and fb is not None else None
                    out.append({"face": face, "s": lambda z, o, sa=sa, sb=sb, k=k, n=n: sa(z, o) + (sb(z, o) - sa(z, o)) * k / n,
                                "h": None, "fixed": fk})
        sb, hb, fb = raw[-1]
        out.append({"face": face, "s": sb, "h": hb, "fixed": fb})
        return out

    def _arc(self, key):
        c = self.corners[key]
        if c[0] == "chamfer":
            return []
        return [{"corner": key, "k": k, "segs": c[3]} for k in range(1, c[3])]

    def _point(self, e, z, o):
        if "corner" in e:
            key = e["corner"]
            a, b = PAIR[key]
            r = self.radius(key, z) + o
            q = math.sqrt(max(r * r - o * o, 1e-6))
            da, na, db, nb = (Vector((*v, 0)) for v in (WALK[a], OUT[a], WALK[b], OUT[b]))
            v0, v1 = na * o - da * q, nb * o + db * q
            p0, p1 = math.atan2(v0.y, v0.x), math.atan2(v1.y, v1.x)
            while p1 <= p0:
                p1 += math.tau
            phi = p0 + (p1 - p0) * e["k"] / e["segs"]
            return self.corner(key, z) + Vector((r * math.cos(phi), r * math.sin(phi), 0))
        h = e["h"](z) if e["h"] else 0.0
        return self.at(e["face"], SIGN[e["face"]] * e["s"](z, o), z, -(o + h))

    def rows(self):
        zs = {self.z0, self.z1, *(z for _, z in self.profile if self.z0 <= z <= self.z1), *self.levels}
        for _, _, _, z0, z1 in self.holes:
            zs |= {z0, z1}
        zs = sorted(zs)
        merged = [zs[0]]
        for z in zs[1:]:
            if z - merged[-1] > 0.05:
                merged.append(z)
        out = [merged[0]]
        for a, b in zip(merged, merged[1:]):
            out += steps(a, b, self.cell)[1:]
        return out

    def ring(self, z, extra=0.0):
        """The outline at height z, pushed out by `extra` beyond the mouldings."""
        template = [e for f in FACES for e in self._stations(f) + self._arc(AFTER[f])]
        return [self._point(e, z, self.outset(z) + extra) for e in template]

    def build(self, cap=True):
        template = [e for f in FACES for e in self._stations(f) + self._arc(AFTER[f])]
        rows, n = self.rows(), len(template)
        verts = [self._point(e, z, self.outset(z)) for z in rows for e in template]
        faces = []
        for r in range(len(rows) - 1):
            for i in range(n):
                j = (i + 1) % n
                if not self._open(template[i], template[j], rows[r], rows[r + 1]):
                    faces.append((r * n + i, r * n + j, (r + 1) * n + j, (r + 1) * n + i))
        if cap:
            faces.append(tuple((len(rows) - 1) * n + i for i in range(n)))
        return cw.mesh(verts, faces, self.mat, self.name, recalc=False)

    def _open(self, a, b, z0, z1):
        if "face" not in a or "face" not in b or a["face"] != b["face"] or a["h"] or b["h"]:
            return False
        if a["fixed"] is None or b["fixed"] is None:
            return False
        sg = SIGN[a["face"]]
        u0, u1 = sorted((sg * a["fixed"], sg * b["fixed"]))
        return any(f == a["face"] and u0 >= h0 - 1e-4 and u1 <= h1 + 1e-4 and z0 >= g0 - 1e-4 and z1 <= g1 + 1e-4
                   for f, h0, h1, g0, g1 in self.holes)


# ---------------------------------------------------------------- units set into a mass


def on_face(m, face, local, faces, mat, name="unit"):
    """A closed solid given in face coordinates (u, z, w)."""
    return cw.mesh([m.at(face, u, z, w) for u, z, w in local], faces, mat, name)


def block(m, face, u0, u1, z0, z1, w0, w1, mat="alabaster", name="block"):
    local = [(u, z, w) for w in (w0, w1) for z in (z0, z1) for u in (u0, u1)]
    faces = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    return on_face(m, face, local, faces, mat, name)


def opening(m, face, u0, u1, z0, z1, depth, head=True, back="alabaster_dark", surround=None, sill=False, key=False,
            cell=3.0, through=False, name="opening"):
    """Leave a hole in the mass skin and fill it with a reveal: jambs, head, sill, back and spandrels.

    The reveal starts at the face of whatever moulding it passes through, so mouldings return into it.
    `surround` is (band width, projection) for a proud architrave. `through` leaves the back open: the
    caller then opens the far face itself.
    """
    m.hole(face, u0, u1, z0, z1)
    uc, r = (u0 + u1) / 2, (u1 - u0) / 2
    zs = z1 - r if head else z1
    if not through:
        m.recesses.append((name, face, u0, u1, z0, zs, depth))

    def top(u):
        return zs + math.sqrt(max(r * r - (u - uc) ** 2, 0.0)) if head else z1

    jamb = sorted({z0, zs, *(z for _, z in m.profile if z0 < z < zs)})
    zl = [jamb[0]]
    for a, b in zip(jamb, jamb[1:]):
        zl += steps(a, b, cell)[1:]
    if head:
        segs = max(6, math.ceil(math.pi * r / 1.4))
        crown = [(uc + r * math.cos(math.pi * (1 - k / segs)), zs + r * math.sin(math.pi * (1 - k / segs))) for k in range(1, segs)]
    else:
        crown = [(u, z1) for u in steps(u0, u1, cell)]
    loop = [(u0, z) for z in zl] + crown + [(u1, z) for z in reversed(zl)]
    loop += [(u, z0) for u in steps(u1, u0, cell)[1:-1]]
    ws = steps(0.0, depth, cell)
    verts, quads, backs = [], [], []
    for u, z in loop:
        front = -m.outset(z)
        verts += [m.at(face, u, z, front + (w - 0.0) * (depth - front) / depth) for w in ws]
    nw, nl = len(ws), len(loop)
    for k in range(nl):
        kk = (k + 1) % nl
        u, z = (loop[k][0] + loop[kk][0]) / 2, (loop[k][1] + loop[kk][1]) / 2
        zr = min(max(z, (z0 + zs) / 2), zs)
        for i in range(nw - 1):
            idx = (k * nw + i, kk * nw + i, kk * nw + i + 1, k * nw + i + 1)
            centre = sum((verts[j] for j in idx), Vector()) / 4
            quads.append((idx, m.at(face, uc, zr, (ws[i] + ws[i + 1]) / 2) - centre))
    outward = m.at(face, uc, (z0 + z1) / 2, -1.0) - m.at(face, uc, (z0 + z1) / 2, 0.0)

    def comb(lo, hi, w_of, rows, into):
        cols = steps(u0, u1, cell, least=2)
        base = len(verts)
        for u in cols:
            for i in range(rows + 1):
                z = lo(u) + (hi(u) - lo(u)) * i / rows
                verts.append(m.at(face, u, z, w_of(z)))
        for c in range(len(cols) - 1):
            for i in range(rows):
                a, b = base + c * (rows + 1) + i, base + (c + 1) * (rows + 1) + i
                into.append(((a, b, b + 1, a + 1), outward))

    if not through:
        comb(lambda u: z0, top, lambda z: depth, max(1, math.ceil((z1 - z0) / cell)), backs)
    if head:
        comb(top, lambda u: z1, lambda z: -m.outset(z), 2, quads)
    parts = [oriented(verts, quads, m.mat, name)]
    if backs:
        parts.append(oriented(verts, backs, back, f"{name}_back"))
    if surround:
        parts.append(_surround(m, face, u0, u1, z0, zs, r if head else 0.0, z1, *surround, cell))
    if sill:
        parts.append(block(m, face, u0 - 0.35, u1 + 0.35, z0 - 0.45, z0 + 0.05, 0.1, -0.5, m.mat, "sill"))
    if key and head:
        pw = surround[1] if surround else 0.3
        parts.append(block(m, face, uc - 0.5, uc + 0.5, z1 - 0.4, z1 + 1.0, 0.05, -(pw + 0.2), m.mat, "key"))
    return parts


def _surround(m, face, u0, u1, z0, zs, r, z1, bw, pw, cell, segs=None, name="surround", back=True):
    uc = (u0 + u1) / 2
    path = [((u0, z), (-1, 0)) for z in steps(z0, zs, cell)]
    if r:
        segs = segs or max(6, math.ceil(math.pi * r / 1.4))
        for k in range(1, segs):
            a = math.pi * (1 - k / segs)
            path.append(((uc + r * math.cos(a), zs + r * math.sin(a)), (math.cos(a), math.sin(a))))
    else:
        path += [((u0, z1), (-1, 1))] + [((u, z1), (0, 1)) for u in steps(u0, u1, cell)[1:-1]] + [((u1, z1), (1, 1))]
    path += [((u1, z), (1, 0)) for z in reversed(steps(z0, zs, cell))]
    local, faces = [], []
    for (u, z), (nu, nz) in path:
        o = m.outset(z)
        local += [(u, z, 0.05 - o), (u + nu * bw, z + nz * bw, 0.05 - o), (u + nu * bw, z + nz * bw, -pw - o), (u, z, -pw - o)]
    for k in range(len(path) - 1):
        a, b = 4 * k, 4 * (k + 1)
        faces += [(a + i, a + (i + 1) % 4, b + (i + 1) % 4, b + i) for i in range(4 if back else 3)]
    if back:
        faces += [(0, 1, 2, 3), tuple(4 * (len(path) - 1) + i for i in (3, 2, 1, 0))]
        return on_face(m, face, local, faces, m.mat, name)
    out = m.at(face, uc, z0, -1.0) - m.at(face, uc, z0, 0.0)
    verts = [m.at(face, u, z, w) for u, z, w in local]
    centre = [m.at(face, uc, max(min(z, zs), z0), (w0 + w1) / 2) for (u, z, w0), (_, _, w1) in zip(local[::4], local[2::4])]
    quads = []
    for f in faces:
        k = f[0] // 4
        mid = sum((verts[i] for i in f), Vector()) / 4
        side = f[0] % 4
        want = out if side == 2 else (mid - centre[k]) if side == 1 else (centre[k] - mid)
        quads.append((f, want))
    return oriented(verts, quads, m.mat, name)


def window(m, face, uc, z0, width=1.2, height=2.4):
    """A small window set on a face, no hole cut: dark glazing deep inside a proud architrave, a sill below.

    Its parts are named trim_*, so walls can bake their occlusion without them and stay clean around it.
    """
    u0, u1, r = uc - width / 2, uc + width / 2, width / 2
    zs = z0 + height - r
    outline = [(u0, z0), (u0, zs)] + [(uc - r * math.cos(math.pi * k / 4), zs + r * math.sin(math.pi * k / 4)) for k in range(1, 4)]
    outline += [(u1, zs), (u1, z0)]
    verts = [m.at(face, u, z, -0.12 - m.outset(z)) for u, z in outline]
    outward = m.at(face, uc, z0, -1.0) - m.at(face, uc, z0, 0.0)
    return [oriented(verts, [(tuple(range(len(verts))), outward)], "basalt", "trim_pane"),
            _surround(m, face, u0, u1, z0, zs, r, z0 + height, 0.24, 0.42, 99.0, segs=4, name="trim_frame", back=False),
            block(m, face, u0 - 0.3, u1 + 0.3, z0 - 0.4, z0 + 0.04, 0.05, -0.55, m.mat, "trim_sill")]


def gallery(m, face, u0, u1, z, proj, posts=0.72, mat="alabaster"):
    """A balcony on corbels with a balustrade, standing out from a face at floor height z."""
    parts = [block(m, face, u0, u1, z - 0.55, z, 0.3, -proj, mat, "balcony")]
    n = max(2, round((u1 - u0) / 3.2))
    for u in steps(u0 + 0.8, u1 - 0.8, (u1 - u0) / n):
        parts.append(on_face(m, face, [(u + du, z - 0.55 - dz, w) for w, dz in ((0.3, 1.6), (0.3, 0.0), (-proj * 0.8, 0.0)) for du in (-0.35, 0.35)],
                             [(0, 1, 3, 2), (2, 3, 5, 4), (0, 2, 4), (1, 5, 3), (0, 4, 5, 1)], mat, "corbel"))
    rail = -proj + 0.28
    parts.append(block(m, face, u0, u1, z, z + 0.2, rail + 0.25, rail - 0.25, mat, "plinth"))
    parts.append(block(m, face, u0, u1, z + 1.05, z + 1.25, rail + 0.3, rail - 0.3, mat, "rail"))
    for a, b in ((u0, u0 + 0.3), (u1 - 0.3, u1)):
        parts.append(block(m, face, a, b, z, z + 1.25, 0.3, rail - 0.3, mat, "end"))
    us = steps(u0 + 0.5, u1 - 0.5, posts)
    for a, b in zip(us, us[1:]):
        parts.append(baluster(m.at(face, (a + b) / 2, z + 0.2, rail), 0.85))
    return parts


def baluster(at, height, mat="alabaster"):
    prof = [(0, 0), (0.12, 0), (0.07, 0.2), (0.13, 0.45), (0.06, 0.72), (0.11, height), (0, height)]
    return cw.place(cw.lathe(prof, mat, segments=4, name="baluster"), at=at, rot=(0, 0, 45))


def comb_slab(cols, lo, hi, y0, y1, rows, mat, name="slab"):
    """A closed slab across Y whose profile in X-Z runs between lo(x) and hi(x), skinned in a regular grid."""
    verts, faces, n = [], [], rows + 1
    for y in (y0, y1):
        for x in cols:
            verts += [Vector((x, y, lo(x) + (hi(x) - lo(x)) * i / rows)) for i in range(n)]
    back = len(cols) * n
    for c in range(len(cols) - 1):
        for i in range(rows):
            a, b = c * n + i, (c + 1) * n + i
            faces.append((a, b, b + 1, a + 1))
            faces.append((back + a + 1, back + b + 1, back + b, back + a))
        for i in (0, rows):
            a, b = c * n + i, (c + 1) * n + i
            faces.append((a, back + a, back + b, b) if i == 0 else (a, b, back + b, back + a))
    for c in (0, len(cols) - 1):
        for i in range(rows):
            a = c * n + i
            faces.append((a, a + 1, back + a + 1, back + a))
    return cw.mesh(verts, faces, mat, name)


def ruin_wall(p0, p1, thickness, z0, tops, mat="alabaster", rows_cell=3.0, gaps=(), name="ruin"):
    """A wall from p0 to p1, outer face on the right of the walk, whose top breaks along block courses.

    `tops` is one height per block. `gaps` are (block, z bottom, z top) openings straight through it,
    each with taller neighbours.
    """
    p0, p1 = Vector((p0[0], p0[1], 0)), Vector((p1[0], p1[1], 0))
    along = (p1 - p0) / len(tops)
    out = Vector((along.y, -along.x, 0)).normalized()
    inward = -out * thickness
    unit = along.normalized()
    up = Vector((0, 0, 1))
    verts, quads = [], []

    def quad(pts, want):
        i = len(verts)
        verts.extend(pts)
        quads.append(((i, i + 1, i + 2, i + 3), want))

    def at(p, z):
        return Vector((p.x, p.y, z))

    for k, top in enumerate(tops):
        a, b = p0 + along * k, p0 + along * (k + 1)
        ia, ib = a + inward, b + inward
        spans, z = [], z0
        for g0, g1 in sorted((g0, g1) for g, g0, g1 in gaps if g == k):
            spans.append((z, g0))
            quad([at(a, g0), at(ia, g0), at(ia, g1), at(a, g1)], unit)
            quad([at(b, g0), at(ib, g0), at(ib, g1), at(b, g1)], -unit)
            z = g1
        spans.append((z, top))
        for lo, hi in spans:
            zs = steps(lo, hi, rows_cell)
            for za, zb in zip(zs, zs[1:]):
                quad([at(a, za), at(b, za), at(b, zb), at(a, zb)], out)
                quad([at(ia, za), at(ib, za), at(ib, zb), at(ia, zb)], -out)
            if hi < top:
                quad([at(a, hi), at(b, hi), at(ib, hi), at(ia, hi)], up)
            if lo > z0:
                quad([at(a, lo), at(b, lo), at(ib, lo), at(ia, lo)], -up)
        quad([at(a, top), at(b, top), at(ib, top), at(ia, top)], up)
        for edge, iedge, other, want in ((a, ia, tops[k - 1] if k else z0, -unit), (b, ib, tops[k + 1] if k + 1 < len(tops) else z0, unit)):
            if other < top:
                quad([at(edge, other), at(iedge, other), at(iedge, top), at(edge, top)], want)
    return oriented(verts, quads, mat, name)
