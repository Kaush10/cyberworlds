"""What stands near the eye in each scene: decks, kerbs, fires, the skin of the ball, the tally wall, and the people who are not in a file."""
import math

import numpy as np

from bowl import house
from kit import REC, STATE, beams, boxes, cable, lamps, light, person, place, polar, raw, revolve, steam
from plan import GAP, HAMMERS, HO, HP, HT, HY, Z_, fbm, rng, skin_at, skin_n


def kerb(p0, p1, h=1.2, w=0.95):
    """what holds an edge: the kit's worn kerb, 14 m at a time, straight from p0 to p1"""
    p0, p1 = np.asarray(p0, float), np.asarray(p1, float)
    d = p1 - p0
    long = float(np.linalg.norm(d))
    n = max(1, round(long / 14))
    for i in range(n):
        place('kerb', p0 + d * (i + 0.5) / n, math.atan2(d[1], d[0]), (long / n / 14, w / 0.95, h / 1.2))


def kerb_over(P, h=0.9, w=0.8):
    """the same kerb laid along a line that bends upward, worn hollow every 2.8 m where a limb comes down on it"""
    P = np.asarray(P, float)
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
    q = np.linspace(0, L[-1], int(L[-1] / 0.35) + 1)
    C = np.stack([np.interp(q, L, P[:, i]) for i in range(3)], -1)
    D = np.gradient(C, axis=0)
    S = np.stack([D[:, 1], -D[:, 0], 0 * q], -1)
    S /= np.linalg.norm(S, axis=1)[:, None]
    k = np.floor(q / 2.8).astype(int)
    own = np.random.default_rng(5)
    deep = own.uniform(0.35, 1.0, k.max() + 1)[k]
    c = np.clip(1 - ((q / 2.8 - k - 0.5) * 2.8 / 0.9) ** 2, 0, 1) ** 1.3
    worn = c * deep > 0.6
    z, t = (h * (1 - 0.4 * c * deep))[:, None], (w * (0.36 + 0.1 * c))[:, None]
    up = np.array([0, 0, 1.0])
    R = [C + S * w * 0.5, C + S * t + up * (z - 0.12), C + S * t * 0.7 + up * z, C - S * t * 0.7 + up * z, C - S * t + up * (z - 0.12), C - S * w * 0.5]
    for j, (A, B) in enumerate(zip(R[:-1], R[1:])):
        V = np.stack([A[:-1], A[1:], B[1:], B[:-1]], 1)
        UV = np.stack([np.stack([q[a:len(q) - 1 + a], np.full(len(q) - 1, (j + b) * 0.9)], -1) for a, b in ((0, 0), (1, 0), (1, 1), (0, 1))], 1)
        m = (worn[:-1] | worn[1:]) & (0 < j < 4)
        for mat, s in (('iron', ~m), ('steel', m)):
            if s.any():
                raw(mat, V[s], np.arange(4 * s.sum()).reshape(-1, 4), UV[s], np.full(s.sum(), 0.5))


def loft(mat, rings, closed=True):
    """a skin over rings of points, each (n, 3), from the first to the last; closed: with a lid on either end"""
    R = np.asarray(rings, float)
    if closed:
        R = np.concatenate([R[:1] * 0 + R[0].mean(0), R, R[:1] * 0 + R[-1].mean(0)])
    m, n = R.shape[:2]
    a, b = R[:-1], R[1:]
    V = np.stack([a, np.roll(a, -1, 1), np.roll(b, -1, 1), b], 2).reshape(-1, 4, 3)
    along = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(R.mean(1), axis=0), axis=1))])
    round_ = np.linalg.norm(R - R.mean(1, keepdims=True), axis=2).max() * math.tau / n
    i, j = (g.ravel() for g in np.meshgrid(np.arange(m - 1), np.arange(n), indexing='ij'))
    UV = np.stack([np.stack([(j + dj) * round_, along[i + di]], -1) for di, dj in ((0, 0), (0, 1), (1, 1), (1, 0))], 1)
    raw(mat, V, np.arange(len(V) * 4).reshape(-1, 4), UV, np.full(len(V), 0.5))


def fire(p, yaw, k=1.0):
    """how they light a street: one thick post that leans, on one round foot, and over its top one cradle with a white-hot
    billet lying in it, off its middle. Nothing in it comes in pairs: only a living body here has legs or arms"""
    p, c, s = np.asarray(p, float), math.cos(yaw), math.sin(yaw)
    at = lambda q: p + k * np.asarray(q, float) @ np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]])
    t = np.arange(14) / 14 * math.tau
    disc = lambda x, z, r: at(np.stack([x + r * np.cos(t), r * np.sin(t), 0 * t + z], -1))
    loft('slab', [disc(-1.5, z, r) for z, r in ((0, 2.75), (0.8, 2.6), (1.15, 2.2))])
    loft('iron', [disc(x, z, r) for x, z, r in ((-1.5, 1.0, 1.65), (-1.1, 2.6, 1.4), (-0.4, 5.2, 1.2), (0.25, 7.6, 1.15), (0.5, 8.5, 1.35))])
    ax, up = np.array([0.985, 0, -0.17]), np.array([0.17, 0, 0.985])
    side = np.array([0, 1.0, 0])
    m = np.array([0.55, 0, 9.55])
    u = np.linspace(-1.75, 1.75, 9)[:, None]                                       # the cradle: a gutter, open above
    lip = np.concatenate([1.4 * (np.sin(u) * side - np.cos(u) * up), (1.02 * (np.sin(u) * side - np.cos(u) * up))[::-1]])
    loft('iron', [at(m + ax * x + lip) for x in (-1.5, 1.5)], False)
    for x in (-1.5, 1.5):
        q = at(m + ax * x + lip)
        V = np.stack([q[:8], q[1:9], q[::-1][1:9], q[::-1][:8]], 1)
        raw('iron', V, np.arange(32).reshape(-1, 4), V[..., :2], np.full(8, 0.5))
    oval = np.stack([np.cos(t), np.sin(t)], -1)
    loft('ember', [at(m + ax * (x + 0.8) + oval[:, :1] * side * a + oval[:, 1:] * up * b) for x, a, b in ((-3.0, 0.6, 0.55), (-2.8, 0.92, 0.8), (0.2, 0.95, 0.84), (2.7, 0.9, 0.82), (2.95, 0.55, 0.5))])


# Who stands together: x along the street, y away from the ball, stance, turn, size. No two groups alike, and no even spacing.
CREWS = {
    'gang': [(0, 0.5, 'haul', 0, 1.06), (4.1, -0.5, 'haul', 0.08, 0.90), (8.9, 0.45, 'haul', -0.06, 1.12), (19.6, -0.3, 'shove', math.pi, 0.98)],
    'file': [(0, 0, 'cup', 0.10, 1.02), (4.0, 0.3, 'stand', -0.15, 0.93), (7.6, -0.2, 'cup', 0.05, 1.10), (16.7, 0.1, 'cup', -0.2, 0.96), (20.6, 0.5, 'bow', 0.5, 1.0)],
    'pair': [(-1.45, -0.15, 'prop', 0.10, 1.0), (1.42, 0.15, 'prop', math.pi + 0.05, 0.92)],
    'rest': [(0, 0, 'sit', 0.25, 1.05), (3.0, 0.4, 'stand', -0.6, 0.46)],
    'away': [(0, 0, 'step', math.pi + 0.55, 1.03)],
    'alone': [(0, 0, 'lean', 0.3, 0.97)],
    'bowed': [(0, 0, 'bow', -0.2, 1.08)],
    'walk': [(0, 0, 'step', 0.1, 0.95), (4.6, 0.9, 'stand', 0.25, 1.1), (8.0, -0.6, 'step', -0.2, 0.88)],
}


def crew(name, at, yaw, flip=False, late=0.0):
    """one of the groups, with what it carries or hauls. at(x, y) gives a place, x along, y away from the ball. late: beats behind everybody else"""
    s = -1 if flip else 1
    to = lambda x, y, z=0.0: np.asarray(at(s * x, s * y)) + (0, 0, z)
    for (x, y, pose, turn, k) in CREWS[name]:
        person(pose, to(x, y), yaw + turn + (math.pi if flip else 0), k, late=late)
    if name == 'file':                                                      # hand to hand; where somebody is missing the load lies on the ground
        for (x, y, z, mat, turn) in ((0, 0, 3.0, 'hot', 0.4), (7.6, -0.2, 3.25, 'spill', 0.4), (16.7, 0.1, 2.85, 'hot', 0.2), (12.6, 1.2, 0.42, 'spill', 0.7)):
            boxes(mat, to(x, y, z), (1.9, 0.95, 0.85), yaw + turn)
    if name == 'gang':                                                      # a sled with a hot billet on it, which the page jolts as they pull, and its cable
        REC.sleds.append((STATE.set, tuple(map(float, to(14.5, 0))), float(yaw + (math.pi if flip else 0)), float(late)))
        P = np.array([to(x, 0, z) for x, z in ((12.3, 0.9), (10.2, 1.5), (6, 1.55), (1.5, 1.6), (-1.6, 0.7), (-4, 0.12))])
        beams('iron', P[:-1], P[1:], 0.17, 0.17)
        light(to(12.8, 1.6, 4.6), 3200, (1, 0.88, 0.72), 0.8)


def deck(p0, p1, w, t=1.2):
    beams('tread', p0, p1, w, 0.3)
    (p0, p1) = (np.array(p0, float), np.array(p1, float))
    d = p1 - p0
    L = np.linalg.norm(d)
    d /= L
    s = np.array([-d[1], d[0], 0])
    q = np.arange(0, L, 4.0)[:, None]
    for k in (-1, 1):
        beams('iron', p0 + s * k * w / 2 - (0, 0, t), p1 + s * k * w / 2 - (0, 0, t), 0.5, t * 1.8)
    c = p0 + d * q - (0, 0, t)
    beams('iron', c - s * w / 2, c + s * w / 2, 0.35, 0.8)
    beams('iron', c - s * w / 2, c + s * w / 2 + d * 4, 0.25, 0.25)

def file(name, p0, p1, spacing, arc=0.0, load=0, skip=None, mark=False):
    """a file of people from p0 to p1, or over p1 radians of an arc round the bowl. Neighbours stand half a turn apart.
    load: every how many of them a billet rides. skip (n, k): of every n only the first k are there. mark: they keep the
    count on the spot, a foot at a time, and face along the file"""
    p0 = tuple(map(float, p0))
    p1 = float(p1) if arc else tuple(map(float, p1))
    REC.files.append(dict(set=STATE.set, name=name, p0=p0, p1=p1, spacing=spacing, arc=arc, load=load, skip=skip, mark=mark))


def landing():
    """the south landing under the great view: a deck of people waiting for their shift, all looking at the seam"""
    p, q = np.array([11.0, -1564, 58.6]), np.array([52.0, -1300, 58.6])
    d = (q - p) / np.linalg.norm(q - p)
    s = np.array([d[1], -d[0], 0])
    deck(p - d * 20, q, 9.0)
    boxes('iron', [p + d * t - (0, 0, 32) for t in np.arange(20, 270, 60.0)], (4, 4, 60))
    kerb(p - d * 20 - s * 4.2, q - s * 4.2, 0.85, 0.8)
    # The end of a shift: some still keep the beat on the spot, some watch, some have stopped watching.
    for (t, o, ps, y, k) in ((7, -1.2, 'stand', .14, 1.0), (13.4, 1.6, 'mark', .3, .90), (17.6, -1.9, 'sit', .5, 1.08), (21.2, -1.3, 'stand', -.3, .46), (28, .2, 'prop', .1, 1.0), (28.3, 3.0, 'prop', math.pi + .1, .93), (41, -1.6, 'cup', .2, 1.1), (44.5, 1.8, 'mark', -.2, .95), (47.6, -.9, 'step', .3, 1.0), (60, 1.2, 'step', math.pi + .4, 1.04), (72, -1.8, 'bow', .2, 1.1), (76, 1.4, 'mark', .1, .9), (79, -1.1, 'cup', 0, 1.05), (83, 1.9, 'mark', .3, 1.0), (97, -1.6, 'lean', .1, 1), (101, 1.0, 'mark', 0, 1.1), (118, -.8, 'cup', .2, .95), (121, 1.7, 'step', -.2, 1), (125, -1.5, 'mark', .1, 1.08), (143, 1.2, 'mark', 0, .9), (147, -1.2, 'cup', .1, 1), (170, 0, 'step', .2, 1), (176, 1.6, 'mark', 0, 1.1), (205, -1, 'cup', 0, 1), (211, 1, 'mark', 0, .95)):
        person(ps, p + d * t + s * o, y, k)
    for t in (14, 74, 134, 194):
        c = p + d * t + s * 4.3
        fire(c, math.atan2(s[1], s[0]) + 0.5, 0.7)
        light(c - s * 4 + (0, 0, 7.2), 1800)
    for (x, y, z, w, h, k) in ((-420, -260, 90, 420, 260, 0.5), (380, -200, 80, 380, 220, 0.45), (0, -20, 120, 260, 190, 0.8), (-800, 500, 330, 700, 260, 0.5), (850, 520, 350, 700, 260, 0.45)):
        steam((x, y, z), w, h, k, x * 0.01)


def shift():
    """the files either side of the anvils, all on one beat: in along the lit side, out along the other"""
    at = lambda s, o: HP + HT * s + HO * o + (0, 0, 0.15)
    file('pier-in', at(-112, 37), at(808, 37), 5.4, load=6)
    t, i = -53.0, 0                                                         # the gangs outside them are on the same beat, but nobody is the same
    while t < 800:
        g = ('gang', 'alone', 'gang', 'pair', 'walk', 'rest', 'bowed', 'away', 'walk', 'pair')[i % 10]
        crew(g, lambda x, y: at(t + x, 43.2 - y), HY, late=0.5 if i == 2 else 0.0)                    # the second gang has slipped half a beat behind
        t += {'gang': 22, 'pair': 5, 'rest': 6, 'walk': 12}.get(g, 3) + float(rng.uniform(3, 11))
        i += 1
    file('pier-out', at(808, -38), at(-112, -38), 5.4)
    for i in range(0, HAMMERS, 2):
        steam(HP + HT * (i * 74 + 34) + HO * 8 + (0, 0, 60), 120, 110, 0.45, i, 0.12)


def skin():
    """high on the ball, where it curves up into the light. The riggers are the only ones who have ever seen the sun"""
    at = skin_at
    for (la, lo, ps, y, k) in ((15, 9.5, 'bow', 0.5, 1), (17.5, 6.2, 'open', 0.3, 0.45), (40, -8, 'haul', 0.5, 1), (45, -10, 'haul', 0.5, 1), (50, -12, 'haul', 0.5, 1), (46, 20, 'strike', 0.4, 1), (62, 4, 'cup', 0, 1), (70, 15, 'stand', 0, 1)):
        person(ps, at(la, lo), y, k, skin_n(la, lo))
    P = np.array([at(la, 25 - la * 0.06) for la in np.arange(-20, 130, 4.0)])
    kerb_over(P)
    lamps('lamp', P[::5] + skin_n(0, 0) * 1.7, 0.11, 0.0008)
    boxes('arc', at(47, 17.6, 0.3), (0.2, 0.2, 0.2))
    light(at(47, 17.6, 0.9), 900, (0.75, 0.87, 1), 0.1)
    Q = np.array([at(52 + 26 * s, -13 - 3 * s, 1.5 - 1.2 * math.sin(math.pi * s)) for s in np.linspace(0, 1, 10)])
    beams('iron', Q[:-1], Q[1:], 0.16, 0.16)

def tally():
    """a gallery along wall 5: every tile was worn by someone. The small ones were worn by the small ones. Beyond them the pegs are already in."""
    (r, z) = (2150.0, Z_[4])
    a0 = math.radians(214)
    (px, pz) = (0.86, 0.66)
    cols = np.arange(-30, 900)
    rows = np.arange(0, 34)
    (C, R) = (v.ravel() for v in np.meshgrid(cols, rows))
    a = a0 + C * px / r
    f = fbm(C * 0.004, R * 0.02, 3)
    small = rng.random(len(C)) < np.clip(0.34 + C / 300, 0.1, 0.7)
    empty = (C > 118 + 9 * np.sin(R * 0.5) + 0.5 * R) | (rng.random(len(C)) < 0.025)
    P = polar(r, a, z + 1.1 + R * pz)
    revolve('chestwall', [(r + 0.25, z - 1), (r + 0.25, z + 26)], 700, a0 - 0.03, a0 + 0.5)
    s = ~empty
    q = np.where(small, 0.5, 1.0)
    boxes('chest', P[s], np.stack([0.66 * q, 0.12 + 0 * q, 0.48 * q], -1)[s], -a[s] + rng.normal(0, 0.02, s.sum()))
    near_ = C < 700
    e = ~s & near_
    boxes('steel', P[e] - polar(1, a[e], 0) * 0.02, (0.07, 0.3, 0.07), -a[e])
    revolve('tread', [(r - 16, z + 0.12), (r + 0.3, z + 0.12)], 500, a0 - 0.05, a0 + 0.5)
    q_ = a0 + (np.arange(-2, 24) * 26 + 9) / r
    boxes('iron', polar(r - 16, q_, z + 14), (2.2, 2.6, 28), -q_)
    E = polar(r - 15.6, a0 + np.arange(-60, 600, 28.0) / r, z + 0.1)
    for (e0, e1) in zip(E[:-1], E[1:]):
        kerb(e0, e1, 1.15)
    revolve('iron', [(r - 18, z + 27), (r - 18, z + 24.5), (r + 1, z + 25.5), (r + 1, z + 28), (r - 18, z + 27)], 500, a0 - 0.05, a0 + 0.5)
    a_ = lambda m: a0 + m / r
    c = polar(r - 2.6, a_(13.5), z + 7.6)
    boxes('bar', c, (2.6, 0.3, 0.16), -a_(13.5))
    beams('iron', c, c + (0, 0, 17), 0.1, 0.1)
    light(tuple(c - (0, 0, 0.4)), 3000, (1, 0.87, 0.7), 0.7)
    for m in range(70, 500, 45):
        boxes('bar', polar(r - 2.6, a_(m), z + 9), (2.6, 0.3, 0.16), -a_(m))
        m < 300 and light(tuple(polar(r - 2.6, a_(m), z + 8.6)), 700, (1, 0.87, 0.7), 0.7)
    person('bow', polar(r - 2.7, a_(14.2), z + 0.1), -a_(14.2) + 1.0, 1, tile_=False)
    person('cup', polar(r - 3.3, a_(10.9), z + 0.1), -a_(10.9) + 1.0, 0.45)
    boxes('chest', polar(r - 3.3, a_(10.9), z + 1.62), (0.5, 0.1, 0.36), -a_(10.9) + 1.0)
    person('stand', polar(r - 2.2, a_(9.0), z + 0.1), -a_(9.0) + 0.8, 0.42)
    for m in range(14):
        person('cup' if m % 2 else 'stand', polar(r - 11.6, a_(40 + m * 5), z + 0.1), -a_(40 + m * 5) + 1.35, 1)

OVERLOOK = 147.0


def overlook():
    """the one stretch of the south lip from which all the hammers are seen at once, in a row on the water: a gang and a file work to them there"""
    a0 = math.radians(OVERLOOK)
    at = lambda m, r, z=0.0: polar(r, a0 + np.asarray(m) / 3000, 900 + z)
    yaw = lambda m: -a0 - np.asarray(m) / 3000
    file('rim', at(-70, 3005.5), 190 / 3005.5, 4.6, arc=3005.5, load=6, skip=(11, 9))
    for (g, m, r, flip) in (('gang', 4, 3017, False), ('walk', 44, 3013, True), ('pair', -9, 3012, False)):
        crew(g, lambda x, y: at(m + x, r + y), yaw(m), flip)
    fire(at(29, 3012), -a0 + 0.35)
    light(at(27, 3010.5, 11.4), 6000, (1, 0.86, 0.68), 0.6)


def rim():
    """the lip of the bowl from just above it: the last street, its crew, gallows that swing hot billets over the edge, a train of them along the lip, what they drop, and steam"""
    a0 = math.radians(191)
    at = lambda m, r, z=0.0: polar(r, a0 + np.asarray(m) / 3000, 900 + z)
    yaw = lambda m: -a0 - np.asarray(m) / 3000
    file('rim', at(150, 3005.5), 1500 / 3005.5, 4.6, arc=3005.5, load=6, skip=(11, 8))
    file('rim', at(-800, 3005.5), 640 / 3005.5, 4.6, arc=3005.5, load=6, skip=(11, 8))
    # Not a row: a file with somebody missing, two who hold each other up, a gang on a cable, one who has turned away.
    overlook()
    for (g, m, r, flip) in (('file', 0.6, 3005.6, False), ('rest', -4.6, 3006.4, True), ('away', -6.5, 3014.5, False), ('pair', -19.5, 3006.0, False), ('alone', -26.5, 3005.4, False), ('gang', -17.5, 3012.6, True), ('bowed', -47, 3006, False), ('walk', 27, 3012, False), ('file', 44, 3006, False), ('gang', 72, 3014, False), ('walk', -70, 3007, False), ('file', -108, 3006, False), ('rest', 100, 3007, False), ('pair', 112, 3006, False)):
        crew(g, lambda x, y: at(m + x, r + y), yaw(m), flip, 0.5 if (g, m) == ('gang', -17.5) else 0.0)                 # one gang has slipped half a beat behind
    for (m, w, l, h) in ((-150, 40, 60, 95), (-112, 26, 44, 58), (-196, 50, 70, 130), (118, 34, 60, 84), (160, 44, 66, 118), (214, 60, 70, 150), (74, 20, 34, 34)):
        house(3062 + l / 2, a0 + m / 3000, 900, [[w, l, h]])
    for m in (-90, 14, 88):
        fire(at(m, 3009), -a0 + 0.35)
        light(at(m, 3007.5, 11.4), 6000, (1, 0.86, 0.68), 0.6)
    for m in np.arange(-240, 241, 30.0):
        if abs(m) > 50:
            boxes('iron', at(m, 3036, 1.6), (8, 5, 3.2), yaw(m))
    for (m, t) in ((-104, 0.1), (-43, -0.06), (39, 0.1), (97, 0.0)):
        place('hoist', at(m, 3009.5), yaw(m) + math.pi + t)
        light(at(m, 2996.5, 4), 5000, (1, 0.88, 0.72), 1.2)
    for c in ((-104, -43), (39, 97)):
        for (o, z0, sag) in ((0, 28, 6), (1.5, 27, 9), (3, 29, 4)):
            cable(at(c[0], 3011 + o, z0), at(c[1], 3011 + o, z0), sag, 0.28)
    for (m, r, z0, z1) in ((-60, 3012, 21, 9), (-72, 3012, 20, 12), (57, 3012, 22, 8), (70, 3012, 21, 13)):
        beams('iron', at(m, r, z0), at(m, r, z1), 0.25, 0.25)
        boxes('rib', at(m, r, z1), (1.6, 1.6, 2.4), yaw(m))
        boxes('steel', at(m, r, z1 - 1.6), (0.5, 0.5, 1.2), yaw(m))
    M = np.arange(-150, 151, 6.0)                                           # the train runs on brackets just past the edge, under the gallows
    for r in (2989.4, 2992.6):
        beams('steel', at(M[:-1], r, -3.2), at(M[1:], r, -3.2), 0.5, 0.7)
    for r in (2988.6, 2993.4):
        beams('iron', at(M[:-1], r, -4.8), at(M[1:], r, -4.8), 1.0, 2.0)
    beams('iron', at(M[::2], 2996, -16), at(M[::2], 2989, -5), 1.1, 1.6)
    boxes('rib', at(M, 2991, -3.6), (1.4, 7, 0.5), yaw(M))
    for (i, m) in enumerate(np.arange(-139, 140, 18.5)):
        if -30 < m < 4:
            continue
        hot = i % 4 != 2
        place('wagon_hot' if hot else 'wagon_cold', at(m, 2991, -2.8), yaw(m))
        if hot and abs(m) < 70:
            light(at(m, 2991, 5), 5000, (1, 0.88, 0.72), 1.5)
    for (m, r, t, k) in ((-3, 3024.5, 0.3, 0.8), (17, 3028, 2.2, 1.0), (-24, 3030, 4.0, 0.7), (31, 3014, 1.0, 0.6), (-52, 3026, 5.0, 1.1), (6, 3013.5, 3.0, 0.45)):
        place('spill', at(m, r, 0.02), t, k)
    k = 260
    m, r, z = rng.normal(0, 34, k), 3019 + rng.normal(0, 6.5, k), rng.uniform(0.08, 0.5, k)
    boxes('spill', at(m, r, z * 0.4), np.stack([z * 1.4, z, z * 0.8], -1), rng.uniform(0, 6, k))
    for (m, r, w, l) in ((-8, 3022, 16, 5), (12, 3024, 22, 6), (26, 3020, 9, 9), (-30, 3024, 18, 7), (4, 3033, 26, 4)):
        p, u, v = at(m, r, 0.03), polar(1, a0 + math.pi / 2, 0), polar(1, a0, 0)
        raw('grease', [p + u * w / 2 * i + v * l / 2 * j for (i, j) in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 2, 3)], [(-l / 2, -w), (l / 2, -w), (l / 2, w), (-l / 2, w)], [0.5])
    for i in range(9):
        boxes('steel' if i % 4 == 0 else 'iron', at(23.5 + (i % 3) * 1.9, 3032.5, 0.6 + (i // 3) * 1.1), (1.7, 7, 1.0), yaw(24) + 0.04 * (i % 2))
    for (m, r) in ((-36, 3029), (21, 3009.5), (-16, 3010.5)):
        boxes('rib', at(m, r, 0.25), (6, 3, 0.5), yaw(m))
        boxes('under', at(m, r, 0.53), (5, 2.2, 0.06), yaw(m))
        steam(at(m, r - 0.5, 9), 13, 19, 0.75, m)
    for (m, r, z, w, h, k) in ((-74, 2975, 26, 90, 80, 0.5), (22, 2972, 18, 60, 50, 0.45), (60, 2975, 26, 90, 80, 0.55), (-43, 2996, 14, 24, 26, 0.8), (39, 2996, 14, 26, 28, 0.8), (-60, 3016, 9, 40, 18, 0.55), (-20, 3017, 5, 34, 10, 0.35)):
        steam(at(m, r, z), w, h, k, m + r)


def rest():
    """after the shift, on the eighth terrace: some sit, some lean, some have folded down over themselves"""
    a0 = math.radians(168)
    at = lambda m, r, z=0.0: polar(r, a0 + np.asarray(m) / 2760, Z_[8] + z)
    kerb(at(-40, 2764.2), at(40, 2764.2), 1.35, 1.2)
    place('block_shelf', at(-16, 2784), -a0 + 0.1)
    place('block_yard', at(38, 2786), -a0)
    place('spill', at(7, 2758), 0.4, 0.5)
    for (m, r, ps, y, k) in ((-7.6, 2759, 'bow', 0.35, 1), (-2.6, 2761.5, 'sit', -0.2, 1), (3.4, 2762.3, 'lean', 0.1, 1), (-4.9, 2757.4, 'bow', -0.5, 0.45), (8.4, 2757.5, 'sit', 2.7, 1), (13.1, 2760.6, 'prop', 0.1, 1), (16, 2760.9, 'prop', math.pi + 0.1, 0.92), (22, 2760, 'step', 2.6, 1)):
        person(ps, at(m, r), -a0 + y, k)
    light(at(-1, 2753.5, 7.5), 6000, (1, 0.86, 0.68), 0.5)
    boxes('ember', [at(-1 + x, 2753.5, 7.7) for x in (-1.75, 0, 1.75)], [(0.5, 0.6, 0.55), (3, 0.88, 0.84), (0.5, 0.62, 0.58)], -a0)          # a billet hung on two cables
    beams('iron', [at(-1 + e, 2753.5, 7.9) for e in (-1.2, 1.2)], at(-1, 2753.5, 40), 0.14, 0.14)


def beat():
    """inside the last gap: bridges across the white, and the shift crossing them, all turning on one beat"""
    c = np.array([0.0, 292, 1009.0])
    X = np.linspace(-GAP / 2, GAP / 2, 26)
    for (y, z, n_, ps) in ((292, 1009, 40, None), (352, 1026, 40, None), (430, 1000, 40, None), (500, 1043, 40, None)):
        (L, R) = ((-GAP / 2 - 4, y, z), (GAP / 2 + 4, y, z))
        beams('iron', (*L[:2], z - 0.5), (*R[:2], z - 0.5), 5.2, 1.0)
        zz = -9 * (1 - (X / (GAP / 2)) ** 2) * -1 - 11
        P = np.stack([X, X * 0 + y, z + zz], -1)
        beams('iron', P[:-1], P[1:], 1.6, 1.4)
        beams('iron', P, np.stack([X, X * 0 + y, X * 0 + z - 1], -1), 0.6, 0.6)
        kerb((L[0], y - 2.4, z), (R[0], y - 2.4, z), 0.5, 0.7)
        file('beat', (-74, y + 0.3, z), (74, y + 0.3, z), 4.05)
    p = np.array([-3.0, 226, 1006.6])
    beams('tread', (-80, 226, 1006.0), (80, 226, 1006.0), 9, 1.2)
    kerb((-80, 230.2, 1006.6), (80, 230.2, 1006.6), 0.6, 0.7)
    for (x, y, z, w, h) in ((-30, 330, 985, 60, 50), (34, 410, 1040, 70, 60), (10, 520, 1000, 120, 60)):
        steam((x, y, z), w, h, 0.3, x)

def lip():
    """the north lip, after. They come up to the parapet and hold two limbs up to it, to shade a third of themselves"""
    a0 = math.radians(351)
    at = lambda m, r, z=0.0: polar(r, a0 + m / 3000, 900 + z)
    for i in range(-40, 60):
        for (r, ps) in ((3006, 'open'), (3011.5, 'open'), (3017, 'open'), (3022.5, 'open')):
            if rng.random() < (0.05 if r < 3010 else 0.3):
                continue
            m = i * 4.7 + rng.normal(0, 0.5) + (r - 3006) * 0.3
            if abs(m - 6) < 6 and r > 3008:
                continue
            person(ps if rng.random() > 0.12 else 'stand', at(m, r), -a0 + rng.normal(0, 0.12), (0.45 if rng.random() < 0.14 else 1) * (1 + rng.normal(0, 0.05)))
