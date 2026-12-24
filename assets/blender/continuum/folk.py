"""Where everyone stands, their fires, their rafts, and the paths over the land.

    python assets/blender/continuum/folk.py

People: place; the way they face, size, chance, and seconds after the first light until they look up; how they stand; who
they are. Way 0 faces north, and grows anticlockwise. One who walks the lip has no place but metres along it and in from
its line, or along a path, whose number then stands for how they stand. Each scene's people lie together, `*.spans` says where."""
import numpy as np

from land import BASIN, BEACH, BLUFF, FLOOR, coast, land
from noise import sstep
from store import part

POSES = ("stand", "stride", "swing", "haul", "rest", "look", "bow")
ADULT, CHILD, ELDER = 0, 1, 2
CARRIES, FEEDS, WADES, WALKS = 4, 8, 16, 32
TAU = 2 * np.pi
EYE = 10.6                     # how high the ending is seen from
r = np.random.default_rng(12)


class Scene:
    def __init__(s, name, eye, yaw):
        s.name, s.eye, s.yaw = name, np.array(eye, float), np.radians(yaw)
        s.folk, s.fires, s.rafts = [], [], []

    def rel(s, ahead, right):
        a = s.yaw
        return s.eye[0] + ahead * np.cos(a) + right * np.sin(a), s.eye[1] + ahead * np.sin(a) - right * np.cos(a)

    def free(s, x, y, room):
        return all((x - p[0]) ** 2 + (y - p[1]) ** 2 > (room * .5 + p[9] * .5) ** 2 for p in s.folk) and all((x - f[0]) ** 2 + (y - f[1]) ** 2 > (room * .5 + f[3] * 1.3) ** 2 for f in s.fires)

    def person(s, x, y, z, yaw, pose, size=1.0, who=ADULT, flags=0, room=2.6):
        s.folk.append([x, y, z, yaw, size, r.random(), 0.0, POSES.index(pose), who | flags, room])

    def walkers(s, u, end):
        """The people going over on the lip, in families: close together, then a gap."""
        while u < end:
            for _ in range(int(r.integers(2, 9))):
                who = r.choice((ADULT, CHILD, ELDER), p=(.68, .2, .12))
                s.person(u, r.uniform(-6.5, 3.5), -.22, 0, "stride", r.uniform(.45, .68) if who == CHILD else r.uniform(.86, 1.1), who, WALKS | (CARRIES if r.random() < .5 else 0))
                s.folk[-1][7] = 0          # the first of the ways is the lip
                u += r.uniform(1.6, 5) * (1 if u < 900 else 2.2)
            u += r.exponential(8 if u < 900 else 26)

    def around(s, fire, n, room=2.5):
        """A family about its fire: old ones lying near it, grown ones bent over it, small ones between their feet."""
        x, y, z, R = fire
        a0 = r.random() * TAU
        for i in range(n):
            a = a0 + TAU * (i + r.uniform(-.3, .3)) / max(n, 3)
            q = R * .9 + r.uniform(1.5, 2.3) + (r.random() < .25) * r.uniform(1, 2.6)
            px, py = x + q * np.cos(a), y + q * np.sin(a)
            who = r.choice((ADULT, CHILD, ELDER), p=(.62, .23, .15))
            size = {ADULT: r.uniform(.86, 1.12), CHILD: r.uniform(.42, .66), ELDER: r.uniform(.9, 1.08)}[who]
            if not s.free(px, py, room * (.6 + .4 * size)):
                continue
            pose = r.choice(("bow", "stand", "rest", "haul"), p=(.42, .28, .22, .08)) if who != ELDER else "rest"
            face = np.arctan2(y - py, x - px) - np.pi / 2 + r.normal(0, .3) + (r.random() < .12) * r.uniform(-1.5, 1.5)
            s.person(px, py, float(land(np.array([px]), np.array([py]))[0]), face, pose, size, who, (CARRIES if r.random() < .1 else 0) | (FEEDS if i == 0 else 0), room * (.6 + .4 * size))


def ground(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float)
    z = land(x, y)
    return z, np.maximum(np.abs(land(x + 1.2, y) - z), np.abs(land(x, y + 1.2) - z))


def shore(s, n, d0, d1, spread, z0, z1, steep=.5):
    m = n * 14
    a = s.yaw + np.radians(r.uniform(-spread, spread, m))
    d = d0 * (d1 / d0) ** r.random(m)
    x, y = s.eye[0] + d * np.cos(a), s.eye[1] + d * np.sin(a)
    z, k = ground(x, y)
    i = np.nonzero((z > z0) & (z < z1) & (k < steep))[0][:n]
    return x[i], y[i], z[i], d[i]


def spread_of_light(s, first=(0,), pace=9.0):
    """They look up because the ones beside them have. A few saw it for themselves."""
    p = np.array([f[:2] for f in s.folk])
    n = len(p)
    t = np.full(n, np.inf)
    t[list(first)] = r.uniform(.9, 1.8, len(first))
    done = np.zeros(n, bool)
    slow = r.uniform(.5, 1.7, n)
    for _ in range(n):
        i = int(np.argmin(np.where(done, np.inf, t)))
        if not np.isfinite(t[i]):
            break
        done[i] = True
        d = np.hypot(*(p - p[i]).T)
        t = np.minimum(t, np.where((d < 60) & ~done, t[i] + (.35 + d / pace) * slow, np.inf))
    for f, v in zip(s.folk, t):
        f[6] = min(v, 60.0)


def across(s, x, y, top):
    """Whether something this high would stand before the open water, on one of the bearings kept clear for it."""
    dx, dy = x - s.eye[0], y - s.eye[1]
    b = np.degrees(s.yaw - np.arctan2(dy, dx))
    return np.hypot(dx, dy) > 22 and EYE - top < .098 * np.hypot(dx, dy) and top > -13 and np.sin(b * .33 + 1.2) + .6 * np.sin(b * .81) > .1


def ending():
    s = Scene("ending", BEACH, -31)
    g = lambda a, b: (*s.rel(a, b), float(land(*[np.array([q]) for q in s.rel(a, b)])[0]))
    look = s.yaw - np.radians(3) - np.pi / 2
    for (d, q, size, pose), face in zip(((9.5, -5.2, 1.0, "bow"), (10.6, -2.3, .92, "stand"), (12.0, 6.8, 1.08, "stand"), (14.5, 9.8, .86, "rest")), (-1.3, 1.2, .5, 2.2)):
        s.person(*g(d, q), look + face, pose, size, room=2.0)
    s.fires += [[*g(12.0, -4.0), .6], [*g(16.5, 8.2), .7]]
    s.person(*g(8.6, -7.6), look + 1.9, "rest", .5, CHILD, room=1.2)
    s.person(*g(14.0, -6.3), look - 2.6, "bow", 1.02, room=2.2)
    clear = [(*s.rel(d, .7 * k), 0, 0, 0, 0, 0, 0, 0, 5.0) for d in range(3, 26, 2) for k in (-1, 0, 1, 2)]           # the way from the eye to the Voyager
    s.folk += clear
    # Bowls of coals set afloat on the shallows behind the crowd, each with those who pushed it out.
    x, y, z, d = shore(s, 900, 190, 405, 46, -60, -16.05)
    out = 0
    for i in range(len(x)):
        if out < 52 and all(np.hypot(x[i] - f[0], y[i] - f[1]) > 9 + d[i] * .05 for f in s.fires):
            out += 1
            s.fires.append([x[i], y[i], BASIN - .12, r.uniform(1.0, 1.5)])
            for a in r.random() * TAU + np.arange(int(r.integers(0, 4)) if z[i] > -17.6 else 0) * r.uniform(1.0, 1.7):
                px, py = x[i] + 3.1 * np.cos(a), y[i] + 3.1 * np.sin(a)
                if s.free(px, py, 2.0):
                    s.person(px, py, float(land(np.array([px]), np.array([py]))[0]), a + np.pi / 2 + r.normal(0, .3), r.choice(("bow", "stand", "haul")), r.uniform(.85, 1.1), ADULT, WADES, 2.4)
    # Gaps in the row on the beach's crest, or they would stand across the water and all that floats on it.
    far = shore(s, 170, 200, 420, 48, -17.7, -16.05)
    for a, b, c in zip(*far[:3]):
        if s.free(a, b, 5):
            s.person(a, b, c, r.random() * TAU, r.choice(("stand", "stride", "bow")), r.uniform(.85, 1.12), ADULT, WADES, 3.0)
    x, y, z, d = shore(s, 700, 17, 640, 52, -16.75, 9)
    for i in np.argsort(d):
        if len(s.fires) < 165 and all(np.hypot(x[i] - f[0], y[i] - f[1]) > 7.5 + d[i] * .035 for f in s.fires) and s.free(x[i], y[i], 6) and not across(s, x[i], y[i], z[i] + 3):
            s.fires.append([x[i], y[i], z[i], r.uniform(.7, 1.15)])
            s.around(s.fires[-1], int(r.integers(3, 9)))
    # Those with no fire: some wade out to look, some only stand.
    x, y, z, d = shore(s, 620, 14, 560, 50, -17.1, 9)
    for a, b, c in zip(x, y, z):
        if s.free(a, b, 3.4) and not across(s, a, b, c + 3):
            wades = c < -15.9
            who = CHILD if r.random() < .16 else ADULT
            s.person(a, b, c, r.random() * TAU, r.choice(("stand", "stride", "swing", "bow", "rest"), p=(.36, .24, .16, .16, .08)) if not wades else r.choice(("stand", "stride", "swing")), r.uniform(.45, .65) if who == CHILD else r.uniform(.85, 1.12), who, (CARRIES if r.random() < .3 else 0) | (WADES if wades else 0), 3.0)
    s.folk = [f for f in s.folk if f not in clear]
    # Of all of them, three were not looking at a fire.
    p = np.array([f[:2] for f in s.folk])
    seers = [int(np.argmin(np.hypot(*(p - s.rel(a, b)).T))) for a, b in ((30, -9), (62, 16), (170, -30))]
    spread_of_light(s, seers)
    return s


DECK = .46


def town(s, spots, n, level, folk=1.7, burning=.35, keep=lambda x, y: True, close=1.10, blaze=1.0):
    """Rafts moored close, each a coiled mat with its own trade: homes, drying racks, bare decks with a fire, and cord makers."""
    size = np.array([[q[0], q[1], q[3]] for q in s.rafts]).reshape(-1, 3)
    left = n
    for x, y in spots:
        R = r.uniform(4.8, 8.2)
        if left == 0:
            break
        if not keep(x, y) or (len(size) and (np.hypot(size[:, 0] - x, size[:, 1] - y) < close * (size[:, 2] + R)).any()):
            continue
        left -= 1
        size = np.concatenate([size, [[x, y, R]]])
        kind = int(r.choice((0, 1, 2, 3, 4), p=(.34, .18, .14, .16, .18)))
        yaw = r.random() * TAU
        s.rafts.append([x, y, level, R, yaw, kind, r.random()])
        k = R / 6
        put = lambda a, b: (x + k * (a * np.cos(yaw) - b * np.sin(yaw)), y + k * (a * np.sin(yaw) + b * np.cos(yaw)))
        fx, fy = put(1.9, .2)
        lit = kind == 2 or r.random() < burning
        if lit:
            s.fires.append([fx, fy, level + DECK * k, blaze * r.uniform(.5, .8)])
        for j in range(int(r.random() * folk * 2 + (kind in (1, 4)))):
            a = r.uniform(-1.2, 1.2)
            px, py = put(3.9 * np.cos(a), 3.9 * np.sin(a))
            if s.free(px, py, 2.0):
                who = r.choice((ADULT, CHILD, ELDER), p=(.68, .2, .12))
                pose = ("haul", "bow")[j] if j < 2 and kind in (1, 4) else r.choice(("stand", "bow", "haul", "rest"))
                face = np.arctan2(fy - py, fx - px) - np.pi / 2 if lit or j == 0 else r.random() * TAU
                s.person(px, py, level + DECK * k, face, pose, r.uniform(.45, .65) if who == CHILD else r.uniform(.84, 1.06), who, (CARRIES if r.random() < .2 else 0) | (FEEDS if j == 0 else 0), 2.0)


def at_sea(x, y, room=22):
    """Whether a raft may lie there: well out from the lip, on the sea's side of it (its line is weir.ts's own)."""
    c = np.array([[-1392.0, 8232.0], [700.0, 8120.0], [4900.0, 6300.0], [2650.0, 1700.0]])
    t = np.linspace(0, 1, 900)[:, None]
    q = (1 - t) ** 3 * c[0] + 3 * t * (1 - t) ** 2 * c[1] + 3 * t * t * (1 - t) * c[2] + t ** 3 * c[3]
    i = int(np.argmin(np.hypot(*(q - (x, y)).T)))
    along = q[min(i + 1, 899)] - q[max(i - 1, 0)]
    out = np.array([-along[1], along[0]]) / np.hypot(*along)
    return float(out @ (np.array([x, y]) - q[i])) > room


def crossing():
    s = Scene("crossing", BLUFF, -31)
    g = lambda a, b: (*s.rel(a, b), float(land(*[np.array([q]) for q in s.rel(a, b)])[0]))
    s.person(*g(10.5, 5.2), s.yaw + np.radians(5), "stand", 1.06)
    s.folk[-1][5] = 0.0          # it stands easy: the coals in it are to be seen from the ledge
    s.fires.append([*g(12.2, 8.6), .62])
    near = -8
    for ahead, left, n, wide in ((400, 80, 46, 52), (640, 150, 70, 90), (1150, 300, 80, 150), (2100, 520, 44, 230)):
        a = np.radians(near)
        x, y = s.eye[0] + ahead * np.cos(a) - left * np.sin(a), s.eye[1] + ahead * np.sin(a) + left * np.cos(a)
        town(s, zip(x + r.normal(0, wide, n * 4), y + r.normal(0, wide, n * 4)), n, 0.0, keep=at_sea, close=1.05, burning=.55, blaze=1.35)
    x, y, z, d = shore(s, 260, 60, 1500, 50, -17, 14)
    for i in np.argsort(d):
        if len(s.fires) < 190 and d[i] > 60 and all(np.hypot(x[i] - f[0], y[i] - f[1]) > 16 + d[i] * .03 for f in s.fires):
            s.fires.append([x[i], y[i], z[i], 1.1])
            s.around(s.fires[-1], int(r.integers(3, 8)))
        elif s.free(x[i], y[i], 3.4):
            s.person(x[i], y[i], z[i], r.random() * TAU, r.choice(("stand", "stride", "haul", "swing")), r.uniform(.8, 1.1), flags=CARRIES if r.random() < .3 else 0)
    s.walkers(20, 5200)
    return s


def heel():
    """The line of the arc's foot where it comes down in the basin, and the way out from it."""
    c = np.array([[1560.0, 4720.0], [2150.0, 3900.0], [2560.0, 2900.0], [2700.0, 1500.0]])
    t = np.linspace(0, 1, 520)[:, None]
    q = (1 - t) ** 3 * c[0] + 3 * t * (1 - t) ** 2 * c[1] + 3 * t * t * (1 - t) * c[2] + t ** 3 * c[3]
    d = np.gradient(q, axis=0)
    d /= np.linalg.norm(d, axis=1)[:, None]
    return q, np.stack([-d[:, 1], d[:, 0]], 1), np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))])


def rafts():
    """The town in the basin, under the overhang of the arc's own foot."""
    s = Scene("rafts", (2040.0, 4480.0), -41)
    q, n, L = heel()
    x, y = s.rel(12.5, 6.2)
    s.rafts.append([x, y, -16.0, 6.0, .4, 5, .5])
    s.person(x - 1.6, y + 1.2, -16 + DECK, s.yaw + np.radians(100), "haul", 1.0, flags=FEEDS, room=2)
    s.person(x + 1.8, y - .5, -16 + DECK, s.yaw + np.radians(10), "bow", .95, room=2)
    s.person(x + .4, y - 3.2, -16 + DECK, s.yaw + 2, "rest", .55, CHILD, room=1.5)
    s.fires.append([*s.rel(12.0, 6.0), -16 + DECK, .55])
    x, y = s.rel(19.5, -17)
    s.rafts.append([x, y, -16.0, 6.4, 1.1, 2, .3])
    fx, fy = x + 2.0 * np.cos(1.1), y + 2.0 * np.sin(1.1)
    s.fires.append([fx, fy, -16 + DECK, .7])
    for a, pose in ((.3, "stand"), (2.0, "bow"), (4.4, "rest")):
        s.person(fx + 2.3 * np.cos(a), fy + 2.3 * np.sin(a), -16 + DECK, a + np.pi / 2, pose, r.uniform(.9, 1.05), flags=FEEDS if pose == "bow" else 0, room=2)
    m = 26000
    i = np.minimum(np.searchsorted(L, 120 + r.random(m) ** 2 * (L[-1] - 120)), len(q) - 1)
    c = q[i] + n[i] * (24 + 300 * r.random(m) ** 1.25)[:, None]
    e, v = s.eye, np.array([np.cos(s.yaw), np.sin(s.yaw)])

    def keep(x, y):
        d = np.array([x, y]) - e
        fw, sd = d @ v, d @ np.array([v[1], -v[0]])
        return not (fw < 9 or (abs(sd + 2) < 12 and fw < 330) or np.hypot(*d) < 20)

    town(s, c, 420, -16.0, 1.9, .5, keep, blaze=1.3)
    return s


def plan():
    """Their first plan, at the size it will be built. One stands as the peg, one walks the cord tight and lets a white stone
    drag. Gives the scene and the rings: place, how far round, width, where each begins and ends."""
    s = Scene("plan", (FLOOR[0] - 34, FLOOR[1] + 30), -31)
    z = 12.0
    hx, hy = s.rel(17.5, 4.2)
    circles = [(hx, hy, 5.6), (FLOOR[0] + 4, FLOOR[1] - 8, 11.0)]
    for _ in range(9000):
        a, d = r.random() * TAU, 138 * np.sqrt(r.random())
        x, y, q = FLOOR[0] + d * np.cos(a), FLOOR[1] + d * np.sin(a), r.choice((5, 6.5, 8, 11, 15))
        if d + q < 143 and np.hypot(x - s.eye[0], y - s.eye[1]) > q * .4 and all(np.hypot(x - c[0], y - c[1]) > q + c[2] + .9 for c in circles):
            circles.append((x, y, q))
    rings = [[hx, hy, 3.3, .13, s.yaw - 1.2, s.yaw + 3.55], [hx, hy, 1.5, .09, 0, TAU]]
    s.pairs = [[hx, hy, 3.3]]
    s.person(hx, hy, z, s.yaw - 1.2, "bow", 1.0)
    for i, (x, y, q) in enumerate(circles[1:]):
        whole = r.random() < .8 and i > 0
        rings.append([x, y, q, .30, .4, .4 + (TAU if whole else 4.1)])
        rings += [[x, y, q - 2.4 * k, .17, 0, TAU] for k in range(1, int(q // 3.2)) if q > 7]
        c = r.random()
        if i == 0 or c < .42:
            s.person(x, y, z, r.random() * TAU, "stand", r.uniform(.9, 1.08))
            s.pairs.append([x, y, q])
        elif c < .72:
            s.fires.append([x, y, z, r.uniform(.7, .95)])
            if c < .62:
                s.around(s.fires[-1], int(r.integers(1, 5)))
    s.fires += [[*s.rel(20.5, 1.4), z, .55], [*s.rel(30, 9), z, .7]]
    return s, np.array(rings)


def cost():
    """What it cost: two rafts, at night, by the pieces that fell."""
    s = Scene("cost", (9500.0, 15500.0), -48)
    for (a, b), R, kind in (((38, 13), 6.0, 0), ((53, 19), 5.2, 3)):
        x, y = s.rel(a, b)
        s.rafts.append([x, y, 0.0, R, s.yaw + 2.4, kind, r.random()])
        s.fires.append([x + 1.9 * np.cos(s.yaw + 2.4), y + 1.9 * np.sin(s.yaw + 2.4), DECK, .75])
        for i in range(3):
            q = s.yaw + 2.4 + (i - 1) * .75
            s.person(x + 3.9 * np.cos(q), y + 3.9 * np.sin(q), DECK, q + np.pi / 2, ("stand", "bow", "rest")[i], r.uniform(.8, 1.05), flags=FEEDS if i == 1 else 0)
    return s


def paths():
    """Ways worn along the terraces: at each bearing, the first ground that stands so high."""
    out = []
    th = np.radians(np.linspace(8, 104, 420))
    q = np.linspace(9200, 900, 1100)
    X, Y = q[:, None] * np.cos(th), q[:, None] * np.sin(th)
    Z = land(X, Y)
    for level in (14, 33, 52, 76, 108, 154, 182, 244, 304, 334, 424, 524, 684, 804):
        up = Z > level + 1.5
        i = np.argmax(up, 0)
        ok = up.any(0)
        rad = np.where(ok, q[i], np.nan)
        # A path does not leap: it is kept in pieces where the ground does.
        k = np.convolve(np.nan_to_num(rad), np.ones(5) / 5, "same")
        cut = np.nonzero(np.abs(np.diff(rad, prepend=rad[0])) > 90)[0]
        for a in np.split(np.arange(len(th)), cut):
            if len(a) > 24:
                x, y = (k[a] - 5) * np.cos(th[a]), (k[a] - 5) * np.sin(th[a])
                x, y = x[3:-3], y[3:-3]
                out.append(np.stack([x, y, land(x, y) + .3], 1))
    print("paths", len(out), sum(len(p) for p in out))
    return out


def abroad(ways, pairs):
    """The people out on the land, in every scene: families with their coals along the paths, and the fires round the coast."""
    s = Scene("abroad", (0, 0), 0)
    for k, w in enumerate(ways):
        end = np.hypot(*np.diff(w[:, :2], axis=0).T).sum()
        u = r.exponential(60)
        while u < end:
            for _ in range(int(r.integers(1, 6))):
                s.folk.append([u, r.uniform(-1.5, 1.5), 0, 0, r.uniform(.84, 1.1), r.random(), 999.0, k + 1, WALKS | CARRIES, 0])
                u += r.uniform(2.5, 9)
            u += r.exponential(150)
    # Those who are the long arm of a pair of compasses belong to the plan, and go round and round.
    for k, (x, y, q) in enumerate(pairs):
        s.folk.append([r.random() * TAU * q, 0, 0, 0, r.uniform(.9, 1.05), r.random(), 999.0, len(ways) + 1 + k, WALKS, 0])
    th = np.radians(r.uniform(-6, 112, 2600))
    q = coast(np.cos(th), np.sin(th)) + 1
    x, y = q * np.cos(th) * .985, q * np.sin(th) * .985
    z = land(x, y)
    i = np.nonzero((z > -15) & (np.hypot(x - BEACH[0], y - BEACH[1]) > 2400))[0][:420]
    return s, np.stack([x[i], y[i], z[i] + 1.2], 1)


def main():
    p = paths()
    drawn, rings = plan()
    away, coastal = abroad(p, drawn.pairs)
    scenes = [ending(), crossing(), rafts(), drawn, cost(), away]
    folk, fires, decks, spans = [], [], [], {}
    for s in scenes:
        spans[s.name] = (len(folk), len(s.folk), len(fires), len(s.fires), len(decks), len(s.rafts))
        folk += s.folk
        fires += s.fires
        decks += s.rafts
        print(s.name, "people", len(s.folk), "fires", len(s.fires), "rafts", len(s.rafts))
    f = np.array(folk, float)
    see = f[:spans["ending"][1], 6]
    print("look up by 5, 10, 13, 20, 30 s:", [round(float((see < t).mean()), 2) for t in (5, 10, 13, 20, 30)])
    part("folk", at=np.float32(f[:, :3]), how=np.float32(f[:, 3:7]), pose=np.uint8(f[:, 7]), who=np.uint8(f[:, 8]), fires=np.float32(fires), rafts=np.float32(decks), spans=np.uint32(list(spans.values())), coast=np.float32(coastal), rings=np.float32(rings), pairs=np.float32(drawn.pairs))
    part("paths", at=np.float32(np.concatenate(p)), ends=np.uint32(np.cumsum([len(q) for q in p])))


if __name__ == "__main__":
    main()
