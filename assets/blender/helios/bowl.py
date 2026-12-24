"""The bowl: treads, walls, shift-cities, tally walls, trains, lamps, quench water, crucible, causeway, hammer pier."""
import math

import numpy as np

from kit import REC, STATE, beams, boxes, lamps, light, pboxes, polar, raw, revolve
from plan import HA, HAMMERS, HO, HP, HT, HY, R_, STEP, Z_, fbm, rng

BLOCKS = {"block_fork": (32, 24, 80), "block_shelf": (44, 32, 47), "block_kiln": (36, 36, 60), "block_mast": (22, 22, 150), "block_yard": (50, 34, 28)}


def house(r, a, z0, S):
    """city blocks: each one of the five files, the one whose shape comes nearest to S (across, inward, up), turned any way, gently scaled"""
    S = np.asarray(S, float).reshape(-1, 3)
    n = len(S)
    r = np.broadcast_to(np.asarray(r, float), (n,))
    a = np.broadcast_to(np.asarray(a, float), (n,))
    B = np.array(list(BLOCKS.values()), float)
    T = np.concatenate([B, B[:, (1, 0, 2)]])                                # each may also stand with its long side inward
    pick = (np.abs(np.log(S[:, None] / T[None])) @ np.array([1, 0.6, 1.1]) + rng.random((n, 10)) * 0.9).argmin(1)
    turned = pick >= 5
    b = B[pick % 5]
    w = np.where(turned[:, None], S[:, (1, 0, 2)], S)
    q = np.clip(w / b, 0.7, 1.45)
    q = q * 0.5 + q.mean(1, keepdims=True) * 0.5
    yaw = -a + turned * math.pi / 2 + math.pi * rng.integers(2, size=n)
    keep = STATE.keep(polar(r, a, z0 + b[:, 2] * q[:, 2] / 2), b[:, 2] * q[:, 2] / 2) if STATE.keep is not None else np.ones(n, bool)
    REC.houses.append((polar(r, a, z0)[keep], yaw[keep], q[keep], (pick % 5)[keep]))


def hammers(n=HAMMERS, step=STEP):
    """a pier of drop hammers running straight at the ball. Its rams are the page's to move"""
    L = n * step
    m = HP + HT * (L / 2 - 60)
    boxes('tread', m - (0, 0, 0.5), (L + 120, 96, 1), HY)
    boxes('iron', [m + HO * s * 48.5 - (0, 0, 1.2) for s in (-1, 1)], (L + 120, 2, 4.4), HY)
    k = np.arange(-1, n, 0.5)[:, None]
    for s in (-40, 0, 40):
        boxes('iron', HP + HT * k * step + HO * s - (0, 0, 12), (7, 9, 22), HY)
    for s in (-46, 46):
        lamps('lamp', HP + HT * np.arange(-90, L - 60, 13.0)[:, None] + HO * s + (0, 0, 1.4), 0.22, 0.0005)
    for i in range(n):
        c = HP + HT * i * step
        y = HY
        for s in (-1, 1):
            boxes('iron', [c + HO * s * 24 + (0, 0, 62), c + HO * s * 24 + HT * 11 + (0, 0, 30), c + HO * s * 24 - HT * 11 + (0, 0, 30)], [(13, 9, 124), (9, 7, 60), (9, 7, 60)], y)
            boxes('steel', c + HO * s * 17.5 + (0, 0, 58), (6, 2.4, 100), y)
            boxes('rib', [c + HO * s * 24 + (0, 0, h) for h in (14, 44, 78, 110)], (17, 11, 3), y)
            boxes('bar', [c + HO * s * 29.4 + (0, 0, h) for h in (17, 81)], (9, 0.5, 0.7), y)
        boxes('iron', [c + (0, 0, 128), c + (0, 0, 141)], [(34, 66, 18), (20, 40, 12)], y)
        boxes('city', c + (0, 0, 153), (15, 26, 13), y)
        boxes('iron', [c + (0, 0, 3), c + (0, 0, 7)], [(34, 36, 6), (20, 26, 4)], y)
        light(c + (0, 0, 17), 32000, (1, 0.9, 0.78), 3)


def ram():
    """one ram at the bottom of its fall, its face on the metal; the page lifts it. Origin at the anvil's foot"""
    boxes('rib', (0, 0, 27.5), (22, 31, 32))
    boxes('steel', (0, 0, 12.7), (16, 22, 2.4))
    boxes('steel', (0, 0, 83.5), (5, 5, 80))
    boxes('hot', (0, 0, 10.2), (11, 5.5, 2.6))


def bowl():
    prof = [(R_[0] - 6, -30), (R_[0], Z_[0])]
    for k in range(10):
        revolve('tread', [(R_[k], Z_[k]), (R_[k + 1] - 4 - (Z_[k + 1] - Z_[k]) * 0.06, Z_[k])])
    for k in range(11):
        z0 = Z_[k - 1] if k else -20
        revolve('wall', [(R_[k] - 4 - (Z_[k] - z0) * 0.06, z0), (R_[k], Z_[k] - 7)])
        revolve('iron', [(R_[k], Z_[k] - 7), (R_[k] - 5, Z_[k] - 7), (R_[k] - 5, Z_[k] + 1.6), (R_[k] - 3.5, Z_[k] + 1.6), (R_[k] - 3.5, Z_[k])])
    revolve('tread', [(3000, 900), (3300, 900), (3300, 700), (4200, 420), (9000, 60)])
    h = 1500.0
    raw('water', [(-h, -h, 0), (h, -h, 0), (h, h, 0), (-h, h, 0)], [(0, 1, 2, 3)], [(0, 0), (1, 0), (1, 1), (0, 1)], [0.5])
    for k in range(1, 11):
        (r, z0, z1) = (R_[k], Z_[k - 1], Z_[k])
        H = z1 - z0
        n = int(math.tau * r / (52 + 9 * (k % 3)))
        a = np.arange(n) / n * math.tau
        if H > 40:
            pboxes('iron', r - 8 - H * 0.03, a, z0, np.tile([[11.0, 13 + H * 0.06, H - 9]], (n, 1)))
            dens = fbm(a, k)
            t = (dens < 0.2) & (rng.random(n) < 0.95)
            at = a[t] + math.pi / n
            w = math.tau * r / n - 17
            pboxes('tile', r - 4 - H * 0.03, at, z0 + H * 0.36, np.tile([[w, 5 + H * 0.03, H * 0.5]], (t.sum(), 1)))
        m = int(math.tau * r / 34)
        a = (np.arange(m) + rng.random(m) * 0.5) / m * math.tau
        d = fbm(a, k)
        s = d > 0.22
        (a, d) = (a[s], d[s])
        q = len(a)
        dep = R_[k] - R_[k - 1]
        for j in range(4):
            w = rng.uniform(16, 44, q)
            l = rng.uniform(0.18, 0.5, q) * dep / (1 + 0.35 * j)
            hh = (H * rng.uniform(0.35, 1.25, q) + 12) * (1 + 0.5 * d) * (1.0, 0.72, 0.5, 0.28)[j]
            rr = r - 6 - l / 2 - (0, 0.16, 0.3, 0.45)[j] * dep
            keep = rng.random(q) < (0.95, 0.75, 0.6, 0.5)[j]
            house(rr[keep], (a + rng.normal(0, 0.005, q))[keep], z0, np.stack([w, l, hh], -1)[keep])
        tw = rng.random(q) < 0.1
        house((r - 14 - rng.random(q) * 30)[tw], a[tw], z0, np.stack([rng.uniform(12, 24, q), rng.uniform(12, 24, q), H + rng.uniform(40, 150, q)], -1)[tw])
        st = rng.random(q) < 0.1
        pboxes('iron', (r - 30 - rng.random(q) * 40)[st], a[st] + 0.004, z0, np.stack([(o_ := rng.uniform(5, 9, q)), o_, H + rng.uniform(60, 190, q)], -1)[st])
        nh = int(math.tau * r / 210)
        ah = (np.arange(nh) + rng.random(nh) * 0.4) / nh * math.tau
        P = polar(r - 9 - H * 0.06, ah, z0 + 7)
        boxes('bar', P, np.tile([[9.0, 1.0, 0.8]], (nh, 1)), -ah)
        pboxes('under', r - 8 - H * 0.06, ah, z0, np.tile([[12.0, 3, 5]], (nh, 1)))
    for k in range(11):
        (r, z) = (R_[k] - 3, Z_[k])
        n = int(math.tau * r / 26)
        a = np.arange(n) / n * math.tau
        s = (fbm(a, k + 0.5, 7) > -0.25) & (rng.random(n) < 0.92)
        lamps('lamp', polar(r, a[s], z + 5), 0.5)
        if k < 10:
            # Between the edge and the rail the shift goes round every terrace, on the same beat as everything else.
            REC.files.append(dict(set=STATE.set, name=f'round{k}', p0=(0.0, float(R_[k] + 7.5), float(z)), p1=math.tau, spacing=4.6, arc=float(R_[k] + 7.5), load=9 if k % 3 == 1 else 0, skip=(17, 11), mark=False))
        rr = R_[k] + 14 if k < 10 else 3240
        nT = 9
        a0 = rng.random(nT) * math.tau
        hot = rng.random(nT) < 0.22
        np_ = int(math.tau * rr / 40)
        ap = np.arange(np_) / np_ * math.tau
        pboxes('iron', rr, ap, z, np.tile([[3.0, 5, 9]], (np_, 1)))
        revolve('iron', [(rr - 4, z + 9), (rr - 4, z + 11), (rr + 4, z + 11), (rr + 4, z + 9)], 540)
        for i in range(nT):
            c = int(rng.integers(18, 60))
            REC.trains.append(dict(r=float(rr), z=float(z + 11.4), a=float(a0[i]), cars=c, hot=bool(hot[i]), way=1 if (k + i) % 2 else -1))
    revolve('iron', [(260, -5), (235, 40), (205, 40), (200, 62), (150, 66), (132, 50)], 180)
    t = np.arange(48) / 48 * math.tau
    pboxes('iron', 212, t, 0, np.tile([[9.0, 40, 74]], (48, 1)))
    lamps('lamp', polar(236, t, 46), 1.0)
    rim = polar(136, t, 47)
    raw('melt', [(0, 0, 47), *map(tuple, rim)], [(0, 1 + (i + 1) % 48, 1 + i, 0) for i in range(48)], np.zeros((48, 4, 2)), np.zeros(48))
    y = -330.0
    x = np.arange(-1440, 1441, 90.0)
    n = len(x)
    beams('iron', (-1500, y, 62), (1500, y, 62), 16, 9)
    [boxes('iron', np.stack([x + dx, x * 0 + y, x * 0 + 29], -1), (7, 12, 60)) for dx in (-9, 9)]
    boxes('iron', np.stack([x, x * 0 + y, x * 0 + 55], -1), (34, 13, 5))
    lamps('lamp', np.stack([np.arange(-1480, 1481, 30.0), np.full(99, y - 8), np.full(99, 70.0)], -1), 0.8)
    for (x0, c, h) in ((-1250, 34, 0), (-380, 22, 1), (330, 40, 0)):
        REC.shuttles.append(dict(x=float(x0), y=y, z=70.0, cars=c, hot=bool(h)))
