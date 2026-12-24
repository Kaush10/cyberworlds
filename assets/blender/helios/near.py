"""What stands near the eye in each scene: decks, rails, lamps, the skin of the ball, the tally wall, and the people who are not in a file."""
import math

import numpy as np

from bowl import house
from kit import REC, STATE, beams, boxes, cable, lamps, light, person, place, polar, raw, revolve, steam
from plan import GAP, HAMMERS, HO, HP, HT, HY, Z_, fbm, rng, skin_at, skin_n


def rail(P, h=1.5, post=3.0, r=0.09, mat='iron'):
    P = np.asarray(P, float)
    for z in (h, h * 0.55):
        beams(mat, P[:-1] + (0, 0, z), P[1:] + (0, 0, z), r * 1.6, r * 1.6)
    for (a, b) in zip(P[:-1], P[1:]):
        n = max(1, int(np.linalg.norm(b - a) / post))
        q = a + (b - a) * (np.arange(n + 1) / n)[:, None]
        boxes(mat, q + (0, 0, h / 2), (r * 1.8, r * 1.8, h))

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
    rail([p - d * 20 - s * 4.2, q - s * 4.2])
    for i in range(34):
        person('mark', p + d * (7 + i * 6.6) + s * (-1.2 + 3.0 * (i % 2)), math.radians(8 + rng.normal(0, 5)), 1 + rng.normal(0, 0.05))
    for t in (14, 74, 134, 194):
        c = p + d * t + s * 4.4
        beams('iron', c, c + (0, 0, 7.5), 0.35, 0.35)
        beams('iron', c + (0, 0, 7.4), c - s * 4 + (0, 0, 7.9), 0.3, 0.3)
        boxes('bar', c - s * 4 + (0, 0, 7.6), (0.5, 3.2, 0.16))
        light(c - s * 4 + (0, 0, 7.2), 1800)
    for (x, y, z, w, h, k) in ((-420, -260, 90, 420, 260, 0.5), (380, -200, 80, 380, 220, 0.45), (0, -20, 120, 260, 190, 0.8), (-800, 500, 330, 700, 260, 0.5), (850, 520, 350, 700, 260, 0.45)):
        steam((x, y, z), w, h, k, x * 0.01)


def shift():
    """the files either side of the anvils, all on one beat: in along the lit side, out along the other"""
    at = lambda s, o: HP + HT * s + HO * o + (0, 0, 0.15)
    file('pier-in', at(-112, 37), at(808, 37), 5.4, load=6)
    file('pier-side', at(-112, 42.5), at(808, 42.5), 5.4, skip=(9, 7))
    file('pier-out', at(808, -38), at(-112, -38), 5.4)
    for i in range(0, HAMMERS, 2):
        steam(HP + HT * (i * 74 + 34) + HO * 8 + (0, 0, 60), 120, 110, 0.45, i, 0.12)


def skin():
    """high on the ball, where it curves up into the light. The riggers are the only ones who have ever seen the sun"""
    at = skin_at
    for (la, lo, ps, y, k) in ((15, 9.5, 'bow', 0.5, 1), (17.5, 6.2, 'open', 0.3, 0.45), (40, -8, 'haul', 0.5, 1), (45, -10, 'haul', 0.5, 1), (50, -12, 'haul', 0.5, 1), (46, 20, 'strike', 0.4, 1), (62, 4, 'cup', 0, 1), (70, 15, 'stand', 0, 1)):
        person(ps, at(la, lo), y, k, skin_n(la, lo))
    P = np.array([at(la, 25 - la * 0.06) for la in np.arange(-20, 130, 4.0)])
    rail(P, 1.4)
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
    rail(polar(r - 15.6, a0 + np.arange(-60, 600, 6.0) / r, z + 0.1), 1.5, 3.0, 0.08)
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

def rim():
    """the lip of the bowl from just above it: the last street, its crew, gallows that swing hot billets over the edge, a train of them along the lip, what they drop, and steam"""
    a0 = math.radians(191)
    at = lambda m, r, z=0.0: polar(r, a0 + np.asarray(m) / 3000, 900 + z)
    yaw = lambda m: -a0 - np.asarray(m) / 3000
    file('rim', at(-420, 3005.5), 2100 / 3005.5, 4.6, arc=3005.5, load=6, skip=(11, 8))
    for (m, w, l, h) in ((-150, 40, 60, 95), (-112, 26, 44, 58), (-196, 50, 70, 130), (118, 34, 60, 84), (160, 44, 66, 118), (214, 60, 70, 150), (74, 20, 34, 34)):
        house(3062 + l / 2, a0 + m / 3000, 900, [[w, l, h]])
    for m in (-90, 14, 88):
        boxes('iron', at(m, 3009, 6), (1, 1, 12), -a0)
        boxes('bar', at(m, 3007.5, 12), (0.5, 4, 0.3), -a0)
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
    rail(at(np.arange(-40, 41, 8.0), 2763.5), 1.9, 4.0, 0.1)
    place('block_shelf', at(-16, 2784), -a0 + 0.1)
    place('block_yard', at(38, 2786), -a0)
    place('spill', at(7, 2758), 0.4, 0.5)
    for (m, r, ps, y, k) in ((-7.6, 2759, 'bow', 0.35, 1), (-2.6, 2761.5, 'sit', -0.2, 1), (3.4, 2762.3, 'lean', 0.1, 1), (-4.9, 2757.4, 'bow', -0.5, 0.45), (8.4, 2757.5, 'sit', 2.7, 1), (14, 2761, 'stand', 0.5, 1), (20, 2760, 'cup', 0.3, 1)):
        person(ps, at(m, r), -a0 + y, k)
    light(at(-1, 2753.5, 7.5), 6000, (1, 0.86, 0.68), 0.5)
    boxes('bar', at(-1, 2753.5, 7.8), (4, 0.4, 0.2), -a0)
    beams('iron', at(-1, 2753.5, 7.9), at(-1, 2753.5, 40), 0.12, 0.12)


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
        rail([(L[0], y - 2.4, z), (R[0], y - 2.4, z)], 1.0, 4.0, 0.07)
        file('beat', (-74, y + 0.3, z), (74, y + 0.3, z), 4.05)
    p = np.array([-3.0, 226, 1006.6])
    beams('tread', (-80, 226, 1006.0), (80, 226, 1006.0), 9, 1.2)
    rail([(-80, 230.2, 1006.6), (80, 230.2, 1006.6)], 1.3)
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
