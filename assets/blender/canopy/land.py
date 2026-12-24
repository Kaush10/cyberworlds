"""World II's crater, its roof of crowns, the rifts between them, and the star's light on that roof.

    python assets/blender/canopy/land.py public/canopy

Nine great trees and some two hundred lesser ones stand in a crater that holds a black mere, and their crowns close over
it. Where two crowns meet without touching, crown shyness the size of mountains, a rift is left. Each great tree's inner
crown leans in to the star, and the nine of them cup it; under the star their boughs are woven into a floor. The boughs
grew toward the star, so the gaps in that floor point at it, and its light comes down through them in blades onto the
mere. Engine axes: x east, y up, z south, metres; the mere is y = 0. Writes:

  land.json    the star, its rings, the trees with their crowns and boughs, the grids' sizes, and the places in the
               woven floor's gaps a beam of the star's light hangs from: x, z on the floor's plane, width, way across
  land.bin.gz  each grid's rows north to south, its columns west to east, a uint16 grid's low bytes all before its
               high bytes, in this order:
               the roof's top, then its underside: uint16 of 2000 m, ROOF square;
               light on the roof's top: from the star, and from all the sky over it, uint8 pairs, ROOF square;
               the rifts: metres to the nearest rift's edge, under 0 inside, uint8 over +-40 m, and 255 where it is open, RIFT square;
               the woven floor's gaps, as the star sees them on the plane y = NEST base: metres to a gap's edge as the
               rifts, over +-16 m, and how much of each cell is open, uint8 pairs, NEST square;
               the crater's ground, the land round it, and the land out to the horizon: uint16 of 2000 m above -40,
               GROUND, MIDDLE and FAR square.
"""
import gzip, json, sys, time
from pathlib import Path
import numpy as np
from noise import fbm, sstep

OUT = Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
T0 = time.time(); rng = np.random.default_rng(23)
say = lambda *a: print(f"{time.time() - T0:6.1f}s", *a, flush=True)

ROOF = dict(half=2900.0, n=512)
RIFT = dict(half=2900.0, n=2048)
NEST = dict(half=600.0, n=512, base=1060.0)
GROUND = dict(half=2900.0, n=512)
MIDDLE = dict(half=7000.0, n=512)
FAR = dict(half=30000.0, n=512)
TALL = 2000.0
STAR = dict(at=[0.0, 1580.0, 0.0], radius=12.0, sway=30.0)
WALL = dict(foot=2560.0, rim=3180.0, height=1330.0)
# The great rift runs south from the cup's rim, along z, swaying either side of x = 0 by this much.
RIFT_FROM, RIFT_TO, RIFT_SWAY = 960.0, 2520.0, 40.0
# The cup: the inner crowns stand round the star this far out, this high; the woven floor between them.
RIM = dict(radius=760.0, top=1545.0, reach=440.0)
FLOOR = dict(top=1235.0, reach=560.0, knot=85.0, edge=470.0)

def cells(g, k=1):
    n = g["n"] * k
    c = -g["half"] + (np.arange(n) + 0.5) * (2 * g["half"] / n)
    return np.meshgrid(c, c)

down = lambda a, k: a.reshape(a.shape[0] // k, k, a.shape[1] // k, k).mean((1, 3))

def sample(grid, g, x, z):
    n, cell = grid.shape[0], 2 * g["half"] / grid.shape[0]
    fx, fz = np.clip((x + g["half"]) / cell - 0.5, 0, n - 1.001), np.clip((z + g["half"]) / cell - 0.5, 0, n - 1.001)
    j, k = fx.astype(int), fz.astype(int); u, v = fx - j, fz - k
    return (grid[k, j] * (1 - u) + grid[k, j + 1] * u) * (1 - v) + (grid[k + 1, j] * (1 - u) + grid[k + 1, j + 1] * u) * v

# ---------------------------------------------------------------- the trees
ANGLES = [30, 70, 110, 150, 190, 230, 270, 310, 350]
great = []
for i, deg in enumerate(ANGLES):
    rift = deg in (70, 110)
    a = np.radians(deg + (0 if rift else rng.uniform(-5, 5)))
    r = 1500.0 if rift else rng.uniform(1420, 1620)
    out = np.array([np.cos(a), np.sin(a)])
    great.append(dict(at=(out * r).round(1).tolist(), angle=float(a), radius=float(rng.uniform(100, 124)),
                      fork=float(rng.uniform(770, 830)), lean=(out * rng.uniform(25, 55)).round(1).tolist(),
                      twist=float(rng.uniform(0.16, 0.3) * rng.choice([-1, 1])),
                      buttresses=sorted(rng.uniform(0, 2 * np.pi, 8).round(3).tolist()), seed=int(rng.integers(1 << 16))))

INNER, GREAT, LESSER, EDGE, WOVEN = range(5)
crowns = []  # x, z, top, radius, thick, kind, owner: each crown a cluster of domes, owned by its tree

def cluster(x, z, top, rad, thick, kind, owner, n):
    """A crown as one broad dome and n smaller ones heaped on it, lower toward its edge."""
    crowns.append([x, z, top - rng.uniform(10, 30), rad * 0.62, thick, kind, owner])
    for _ in range(n):
        a, d = rng.uniform(0, 2 * np.pi), rad * 0.58 * np.sqrt(rng.uniform(0.15, 1))
        crowns.append([x + np.cos(a) * d, z + np.sin(a) * d, top - 0.3 * rad * (d / rad) ** 2 - rng.uniform(0, 28),
                       rad * rng.uniform(0.36, 0.56), thick, kind, owner])

crowns.append([0, 0, FLOOR["top"], FLOOR["reach"], 175, WOVEN, -1])
for i, t in enumerate(great):
    a, r = t["angle"], np.hypot(*t["at"])
    b, s = a + rng.uniform(-0.08, 0.08), RIM["radius"] + rng.uniform(-40, 40)
    cluster(np.cos(b) * s, np.sin(b) * s, RIM["top"] + rng.uniform(-25, 15), RIM["reach"] * rng.uniform(0.88, 1.12), 300, INNER, i, 6)
    for side in (-1, 1):
        b = a + side * rng.uniform(0.26, 0.34)
        cluster(np.cos(b) * (r - 60), np.sin(b) * (r - 60), 1180 + rng.uniform(-25, 25), rng.uniform(420, 520), 290, GREAT, i, 6)
    cluster(np.cos(a) * (r + 340), np.sin(a) * (r + 340), 1115 + rng.uniform(-25, 25), rng.uniform(600, 690), 300, GREAT, i, 8)
for k in range(36):
    a = k * 2 * np.pi / 36 + rng.uniform(-0.04, 0.04)
    r = rng.uniform(2620, 2900)
    cluster(np.cos(a) * r, np.sin(a) * r, 1070 + rng.uniform(-25, 25), 300, 220, EDGE, 1000 + k, 3)
lesser = []
tries = 0
while len(lesser) < 200 and tries < 40000:
    tries += 1
    a, r = rng.uniform(0, 2 * np.pi), np.sqrt(rng.uniform(650 ** 2, 2520 ** 2))
    p = np.array([np.cos(a), np.sin(a)]) * r
    if abs(p[0]) < 150 and 900 < p[1] < 2500: continue  # the great rift stays clear
    if any(np.hypot(*(p - q[:2])) < 150 for q in lesser): continue
    if any(np.hypot(*(p - np.array(t["at"]))) < t["radius"] * 3.4 for t in great): continue
    lesser.append([*p, rng.uniform(22, 46), int(rng.integers(1 << 16))])
for k, (x, z, _, _) in enumerate(lesser):
    cluster(x, z, rng.uniform(1005, 1075), rng.uniform(115, 200), 160, LESSER, 100 + k, 3)
# The understorey: wherever no crown reaches, the boughs of the nearest great tree have grown across the gap. Nothing
# in the roof is open but its rifts.
held = np.array(crowns, float)
for gx in np.arange(-WALL["foot"], WALL["foot"] + 1, 120):
    for gz in np.arange(-WALL["foot"], WALL["foot"] + 1, 120):
        p = np.array([gx, gz]) + rng.uniform(-40, 40, 2)
        if not 300 < np.hypot(*p) < WALL["foot"] + 120: continue
        if (np.hypot(held[:, 0] - p[0], held[:, 1] - p[1]) < held[:, 3] * 0.95).any(): continue
        owner = int(np.argmin([np.hypot(*(p - np.array(t["at"]))) for t in great]))
        cluster(*p, rng.uniform(950, 1020), rng.uniform(110, 160), 140, LESSER, owner, 2)
        held = np.array(crowns, float)
crowns = np.array(crowns, float)
say(len(great), "great trees,", len(lesser), "lesser,", len(crowns), "crowns")

def crown(c, x, z):
    """A crown's height over x, z and its slope: flat on top, rounding over at its shoulders; the woven floor a shallow dish."""
    cx, cz, top, rad, _, kind, _ = c
    dx, dz = x - cx, z - cz
    if kind == WOVEN:
        k = 30 / rad ** 2
        return np.where(dx * dx + dz * dz < rad * rad, top + k * (dx * dx + dz * dz), -1e9), np.stack([2 * k * dx, 2 * k * dz], -1)
    d = np.sqrt(dx * dx + dz * dz)
    v = np.where(d < 1.25 * rad, top - 0.42 * rad * (d / rad) ** 3, -1e9)
    return v, np.stack([-1.26 * d * dx / rad ** 2, -1.26 * d * dz / rad ** 2], -1)

def width(ka, oa, kb, ob, X, Z, gate):
    """How wide a rift two crowns leave between them, from what they are."""
    r = np.hypot(X, Z)
    big = lambda k: (k == INNER) | (k == GREAT)
    w = np.zeros_like(X)
    w = np.where(big(ka) & big(kb), 30 * gate, w)
    w = np.where(big(ka) ^ big(kb), 16 * gate, w)
    w = np.where((ka == LESSER) & (kb == LESSER), 10 * gate, w)
    w = np.where((ka == EDGE) | (kb == EDGE), 14 * gate, w)
    # The great rift, where the arrival comes in: between the two southern trees, all along.
    south = np.isin(oa, [1, 2]) & np.isin(ob, [1, 2]) & (oa != ob) & (r > 1000) & (r < 2380)
    w = np.where(south, 50.0, w)
    w = np.where((oa == ob) | (ka == WOVEN) | (kb == WOVEN), 0.0, w)
    return np.where(r > 2600, 0.0, w)

def great_rift(X, Z):
    """The great rift, carved: one slot from over the crater's southern wall to the rim of the cup, the way the arrival
    comes in. Metres to its edge, under 0 inside it."""
    t = np.clip((Z - RIFT_FROM) / (RIFT_TO - RIFT_FROM), 0, 1)
    x = RIFT_SWAY * np.sin(t * np.pi * 1.5)
    half = 30 * np.minimum(1, np.minimum(t, 1 - t) * 8) + 4
    inside = (Z > RIFT_FROM) & (Z < RIFT_TO)
    return np.where(inside, np.abs(X - x) - half, 1e3)

def roof(g):
    """Top, underside, the rifts and their widths, over grid g."""
    X, Z = cells(g)
    cell = 2 * g["half"] / g["n"]
    v1 = np.full(X.shape, -1e9, np.float32); v2 = v1.copy()
    i1 = np.full(X.shape, -1, np.int32); i2 = i1.copy()
    g1 = np.zeros(X.shape + (2,), np.float32); g2 = g1.copy()
    for ci, c in enumerate(crowns):
        reach = c[3] * 1.25
        j0, j1 = [int(np.clip((q + g["half"]) / cell, 0, g["n"])) for q in (c[0] - reach, c[0] + reach)]
        k0, k1 = [int(np.clip((q + g["half"]) / cell, 0, g["n"])) for q in (c[1] - reach, c[1] + reach)]
        if j1 <= j0 or k1 <= k0: continue
        sl = (slice(k0, k1), slice(j0, j1))
        v, gr = crown(c, X[sl], Z[sl])
        a, b = v > v1[sl], (v <= v1[sl]) & (v > v2[sl])
        v2[sl] = np.where(a, v1[sl], np.where(b, v, v2[sl])); i2[sl] = np.where(a, i1[sl], np.where(b, ci, i2[sl]))
        g2[sl] = np.where(a[..., None], g1[sl], np.where(b[..., None], gr, g2[sl]))
        v1[sl] = np.where(a, v, v1[sl]); i1[sl] = np.where(a, ci, i1[sl]); g1[sl] = np.where(a[..., None], gr, g1[sl])
    edge = np.where(v2 > -1e8, (v1 - v2) / np.maximum(np.linalg.norm(g1 - g2, axis=-1), 0.04), 1e3)
    gate = np.clip(fbm(X, Z, 380, 3, seed=9) * 2.6 + 0.25, 0, 1)
    ka, kb = crowns[i1, 5], crowns[np.maximum(i2, 0), 5]
    oa, ob = crowns[i1, 6], np.where(i2 >= 0, crowns[np.maximum(i2, 0), 6], -2)
    w = width(ka, oa, kb, ob, X, Z, gate)
    sdf = np.minimum(edge - w / 2, great_rift(X, Z))
    lump = np.abs(fbm(X, Z, 170, 3, seed=2)) * 34 + np.abs(fbm(X, Z, 60, 2, seed=3)) * 12
    top = v1 + lump - 18
    floor_ = 30 * np.clip(1 - w / 8, 0, 1)
    thick = crowns[i1, 4]
    thin = floor_ + (thick - floor_) * sstep(0, 150, np.maximum(sdf, 0))
    hang = np.abs(fbm(X, Z, 90, 3, seed=4)) * 46 * sstep(20, 160, np.maximum(sdf, 0)) * (ka != WOVEN)
    return top, top - thin - hang, sdf, w

say("the roof, finely")
top_f, under_f, sdf, w_f = roof(RIFT)
open_ = sdf < 0
say("open share", round(float(open_.mean()), 4))
top, under = down(top_f, 4), down(under_f, 4)

# ---------------------------------------------------------------- the woven floor's gaps
say("the woven floor")
S = np.array(STAR["at"])
X2, Z2 = cells(NEST, 2)
seeds = np.array([(x, z) for x in np.arange(-620, 621, 62.0) for z in np.arange(-620, 621, 62.0)])
seeds = seeds + rng.uniform(-22, 22, seeds.shape)
seeds = seeds[np.hypot(*seeds.T) < 680]
pair_w = rng.uniform(-6, 13, (len(seeds), len(seeds))); pair_w = np.maximum(np.triu(pair_w) + np.triu(pair_w, 1).T, 0)
gap = np.empty(X2.shape, np.float32); across = np.empty(X2.shape + (2,), np.float32)
for row in range(0, X2.shape[0], 64):
    x, z = X2[row:row + 64, :, None], Z2[row:row + 64, :, None]
    d2 = (x - seeds[:, 0]) ** 2 + (z - seeds[:, 1]) ** 2
    order = np.argsort(d2, -1)[..., :3]
    a, b = order[..., 0], order[..., 1]
    da, db, dc = [np.sqrt(np.take_along_axis(d2, order[..., k:k + 1], -1)[..., 0]) for k in range(3)]
    ab = seeds[b] - seeds[a]
    apart = np.linalg.norm(ab, axis=-1)
    e = (db ** 2 - da ** 2) / (2 * apart)
    x, z = x[..., 0], z[..., 0]
    r = np.hypot(x, z)
    w = pair_w[a, b] * np.clip(fbm(x, z, 55, 2, seed=21) * 2 + 0.55, 0, 1) * (0.55 + 0.45 * sstep(0, 26, dc - db))
    w = w * sstep(FLOOR["knot"], FLOOR["knot"] + 90, r) * sstep(FLOOR["edge"] + 70, FLOOR["edge"] - 50, r)
    gap[row:row + 64] = e - w / 2
    across[row:row + 64] = ab / apart[..., None]
lattice = down(gap, 2)
seen_open = down((gap < 0).astype(np.float32), 2)
say("woven floor open share", round(float(seen_open[np.hypot(*cells(NEST)) < FLOOR["edge"]].mean()), 4))

# Where a beam hangs: every 9 m along each gap, at its middle.
beams = []
cell = 2 * NEST["half"] / X2.shape[0]
step = int(round(9 / cell))
for k0 in range(0, X2.shape[0], step):
    for j0 in range(0, X2.shape[1], step):
        here = gap[k0:k0 + step, j0:j0 + step]
        k, j = np.unravel_index(np.argmin(here), here.shape)
        if here[k, j] > -1.5: continue
        k, j = k0 + k, j0 + j
        beams.append([X2[k, j], Z2[k, j], -2 * gap[k, j], *across[k, j]])
beams = np.array(beams, np.float32)
say(len(beams), "places a beam hangs from")

# ---------------------------------------------------------------- the light on the roof's top
say("the star's light on the roof")
X, Z = cells(ROOF)
blocks = np.where(down(open_.astype(float), 2) > 0.5, -1e4, down(top_f, 2))
G2 = dict(half=RIFT["half"])
dx, dy, dz = S[0] - X, S[1] - top, S[2] - Z
far = np.sqrt(dx * dx + dy * dy + dz * dz)
seen = np.full(X.shape, 9.0)
for k in range(64):
    # From 12 m out toward the star; past an edge the star is seen in part, as it is wide.
    t = np.minimum(12 * 1.1 ** k, far - STAR["radius"])
    f = t / far
    h = sample(blocks, G2, X + dx * f, Z + dz * f)
    seen = np.minimum(seen, (top + dy * f - h - 2) / (t * STAR["radius"] / far + 1.5))
star_seen = np.clip(seen * 0.5 + 0.5, 0, 1)
say("the sky over the roof")
sky = np.zeros_like(X)
for a in np.linspace(0, 2 * np.pi, 12, endpoint=False):
    rise = np.zeros_like(X)
    for d in (25, 60, 120, 220, 380):
        h = sample(top, ROOF, X + np.cos(a) * d, Z + np.sin(a) * d)
        rise = np.maximum(rise, (h - top) / d)
    sky += 1 - np.sin(np.arctan(np.maximum(rise, 0)))
sky /= 12

# ---------------------------------------------------------------- the ground
def ground(X, Z):
    r = np.hypot(X, Z)
    mere = -2.4 + 1.6 * fbm(X, Z, 260, 3, seed=11)
    banks = 7.5 * sstep(0.22, 0.62, fbm(X, Z, 420, 4, seed=12)) + 1.6 * fbm(X, Z, 45, 2, seed=13)
    h = mere + np.maximum(banks, 0) * sstep(2500, 2300, r)
    h = np.maximum(h, 3.2 - (r / 300) ** 2 * 5.5)  # the bare floor under the star
    for t in great:
        d = np.hypot(X - t["at"][0], Z - t["at"][1])
        h = np.maximum(h, 9 * np.exp(-((d / (t["radius"] * 2.6)) ** 2)) - 1)
    wall = WALL["height"] * sstep(WALL["foot"], WALL["rim"], r) ** 0.85
    crag = 70 * fbm(X, Z, 300, 5, seed=14, ridge=True) * sstep(WALL["foot"], WALL["foot"] + 250, r)
    out = 1080 - 380 * sstep(4200, 8500, r) - 260 * sstep(9000, 26000, r) + 150 * fbm(X, Z, 1400, 5, seed=15) + 230 * fbm(X, Z, 5200, 3, seed=16)
    rim = np.where(r < WALL["rim"], wall, np.maximum(out, WALL["height"] - 260 * sstep(WALL["rim"], 4600, r)))
    return np.where(r < WALL["foot"], h, np.maximum(h, rim + crag))

say("the ground")
earth = ground(*cells(GROUND))
middle = ground(*cells(MIDDLE))
far = ground(*cells(FAR))

# ---------------------------------------------------------------- the boughs
def boughs(i, t):
    a = t["angle"]; lean = np.array(t["lean"])
    fork = np.array([t["at"][0] + lean[0], t["fork"], t["at"][1] + lean[1]])
    out = []
    # The understorey it has grown across is held up by its neighbours, not by limbs of its own.
    for c in crowns[(crowns[:, 6] == i) & (crowns[:, 5] != LESSER)]:
        if c[5] == INNER:
            # The inner bough reaches the horizon ring and grips it.
            end = np.array([np.cos(a) * 770, S[1] - 30, np.sin(a) * 770])
        else:
            end = np.array([c[0], float(sample(under, ROOF, c[0], c[1])) * 0.5 + c[2] * 0.5, c[1]])
        mid = fork + (end - fork) * np.array([0.45, 0.8, 0.45]) + np.array([0, 60, 0])
        pts = [fork + 2 * (1 - s) * s * (mid - fork) + s * s * (end - fork) for s in np.linspace(0, 1, 14)]
        out.append(dict(points=np.round(pts, 1).tolist(), radius=[t["radius"] * 0.42, t["radius"] * (0.3 if c[5] == INNER else 0.2)]))
    return out

tilt = lambda deg: [-np.sin(np.radians(deg)), 0, np.cos(np.radians(deg))]
info = dict(
    star=STAR, wall=WALL, rim=RIM, floor=FLOOR,
    rings=[
        dict(id="horizon", radius=770, tube=15, normal=[0, 1, 0]),
        dict(id="meridian-a", radius=700, tube=12, normal=tilt(25)),
        dict(id="meridian-b", radius=700, tube=10, normal=tilt(115)),
        dict(id="inner", radius=330, tube=7, normal=[0, np.cos(np.radians(32)), np.sin(np.radians(32))]),
    ],
    great=[{**t, "boughs": boughs(i, t), "top": float(sample(under, ROOF, t["at"][0], t["at"][1]))} for i, t in enumerate(great)],
    lesser=[dict(at=[round(x, 1), round(z, 1)], radius=round(rad, 1), top=round(float(sample(under, ROOF, x, z)) + 20, 1), seed=s) for x, z, rad, s in lesser],
    beams=np.round(beams, 2).tolist(),
    grids=dict(roof=ROOF, rift=RIFT, nest=NEST, ground=GROUND, middle=MIDDLE, far=FAR, tall=TALL, low=-40.0),
)
def q16(a, low=0.0):
    b = np.clip((a - low) / TALL * 65535 + 0.5, 0, 65535).astype("<u2").ravel().view(np.uint8)
    return np.concatenate([b[0::2], b[1::2]])
q8 = lambda a: np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8)
light = np.stack([q8(star_seen), q8(sky)], -1)
rift = np.stack([q8((sdf + 40) / 80), (open_ * 255).astype(np.uint8)], -1)
woven = np.stack([q8((lattice + 16) / 32), q8(seen_open)], -1)
blob = b"".join(a.tobytes() for a in (q16(top), q16(under), light, rift, woven, q16(earth, -40), q16(middle, -40), q16(far, -40)))
(OUT / "land.bin.gz").write_bytes(gzip.compress(blob, 9, mtime=0))
(OUT / "land.json").write_text(json.dumps(info, separators=(",", ":"), default=lambda o: o.tolist() if hasattr(o, "tolist") else float(o)))
say("wrote", {p.name: p.stat().st_size for p in OUT.iterdir()})
