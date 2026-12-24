"""The land at the west foot of the arc: a height for every x, y. Axes x east along the arc, y north, z up, metres.
The west foot stands at the origin, the sea is z 0, the basin inside the lip z -16. Terraces that were cut once and have
been falling down since: no two steps alike, rims bitten, aprons of slump, gullies with water."""
import numpy as np

from noise import fb2, sstep

BASIN = -16.0
BLUFF = (-1500.0, 8250.0)      # the lookout over the lip
BEACH = (-1420.0, 7960.0)      # where the ending is seen from
FLOOR = (-760.0, 7420.0)       # the terrace they draw their plan on
PLACES = (BLUFF, BEACH, FLOOR)
LEVELS = np.array([-60, -34, -15.5, -10, -4, 3, 11, 20, 31, 48, 72, 104, 150, 178, 240, 300, 330, 420, 520, 560, 680, 800, 850, 1000, 1150, 1240, 1400, 1600, 1750, 2000, 2300, 2700, 3200, 4000, 6000.0])


def coast(x, y):
    """Metres inland of the shore, before the terraces are cut."""
    th = np.degrees(np.arctan2(y, x)) % 360
    r = np.hypot(x, y)
    R = np.interp(th, [0, 30, 55, 75, 92, 101, 112, 130, 180, 230, 280, 320, 360], [2700, 2900, 3700, 5400, 7600, 8450, 8500, 7900, 7200, 6000, 4300, 3200, 2700])
    return R - r + 260 * fb2(x, y, 1500, 3, 1) + 60 * fb2(x, y, 260, 3, 2)


def raw(x, y):
    c = coast(x, y)
    e = np.where(c > 0, -24 + 62 * (1 - np.exp(-np.maximum(c, 0) / 620)) + (np.maximum(c - 300, 0) / 1000) ** 1.7 * 42, -24 + c * .06)
    d = np.hypot(np.maximum(np.abs(y) - 2300, 0), x + 300)
    rg = fb2(x, y, 2100, 4, 51, .5, True)
    e = e + (420 + 1500 * np.clip(rg + .38, 0, 1.2)) * np.exp(-(d / 1350) ** 1.25) * sstep(-60, 1300, c)      # spurs and valleys, not a cone
    return np.maximum(np.minimum(e, cove(x, y)), headland(x, y))


def cove(x, y):
    """How high the ground may stand in the cove: a beach that falls away before the eye to flats a hand under water."""
    wx, wy = x + 46 * fb2(x, y, 170, 3, 61), y + 46 * fb2(x, y, 170, 3, 62)
    dx, dy = wx - BEACH[0], wy - BEACH[1]
    ahead, aside = dx * .857 - dy * .515, dx * .515 + dy * .857
    r = np.hypot(dx, dy)
    far = np.hypot(np.maximum(ahead, 0), aside * .55)
    slope = 9.5 - .10 * np.maximum(far - 4, 0) - .21 * np.maximum(far - 34, 0) - .05 * np.minimum(ahead, 0)
    bars = -15.96 + .62 * fb2(x, y, 120, 4, 63) + .42 * fb2(x, y, 34, 3, 64) - .42 * np.clip(1 - np.abs(fb2(x, y, 150, 3, 70)) / .07, 0, 1)      # and the channels the tide leaves by
    wide = 455 + 90 * fb2(x, y, 380, 3, 65)
    return np.maximum(slope, bars) + .30 * np.maximum(r - wide, 0) * sstep(0, 160, r - wide)


def headland(x, y):
    """The rock that shelters the cove from the north. It runs out from the land to the lookout over the lip."""
    ax, ay = BLUFF[0] + 5.0, BLUFF[1] - 3.0       # it goes on a few steps past the eye
    bx, by = -2350.0, 7560.0
    t = np.clip(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2), 0, 1)
    k = np.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay))
    k = k + (22 * fb2(x, y, 90, 4, 66) + 5 * fb2(x, y, 20, 3, 67)) * sstep(6, 40, k)
    return 52 + 26 * np.sin(np.pi * np.minimum(t * 1.4, 1)) * fb2(x, y, 260, 3, 68) - 14 * t - (.82 + .35 * fb2(x, y, 140, 3, 69)) * np.maximum(k - 11 - 60 * t, 0)


def land(x, y, parts=False):
    e = raw(x, y)
    big = np.clip((e - 20) / 300, 0, 1)
    hi_ = sstep(260, 760, e)                                  # up there the steps have gone back to crag
    e = e + (1.6 + 70 * big) * fb2(x, y, 1100, 4, 3) + (1.1 + 5 * big) * fb2(x, y, 260, 4, 4)
    gl = fb2(x, y, 620, 4, 55, .55)
    gul = np.clip(1 - np.abs(gl) / .085, 0, 1) ** 1.5 * big     # water has cut down through the steps
    e = e - gul * (8 + .10 * np.maximum(e, 0))
    k = np.clip(np.searchsorted(LEVELS, e, "right") - 1, 0, len(LEVELS) - 2)
    lo, hi = LEVELS[k], LEVELS[k + 1]
    f = np.clip((e - lo) / (hi - lo), 0, 1)
    n1 = fb2(x, y, 700, 3, 31)
    n2 = fb2(x, y, 210, 4, 33)
    c0 = np.clip(.68 + big * .30 * n1, .42, .86)
    wide = .12 + big * .30 * np.clip(.3 + 1.8 * n2, 0, 1)
    apron = np.clip((f - (c0 - .40)) / .40, 0, 1) ** 2 * (.08 + big * .42 * np.clip(.3 + 2.4 * n2, 0, 1))
    cl = sstep(c0, np.minimum(c0 + wide, .99), f)
    t = np.maximum(.06 * f, apron * (1 - cl) + cl)
    soft = 1 - sstep(330, 520, np.hypot(x - BEACH[0], y - BEACH[1])) * 1.0
    lost = np.clip(soft + big * sstep(.02, .30, fb2(x, y, 900, 3, 35)) + hi_ * .80, 0, 1)
    t = t * (1 - lost) + f * lost      # stretches where the step has gone altogether
    h = lo + (hi - lo) * t
    # a second, smaller step inside the great ones, in places
    s2 = 21.0
    q = h + 9 * fb2(x, y, 150, 3, 37)
    fr = q / s2 - np.floor(q / s2)
    h = h + big * sstep(-.05, .2, fb2(x, y, 1100, 2, 39)) * s2 * .8 * (sstep(.55, .9, fr) - fr) * (1 - .55 * lost)
    h = h + big * (5 * fb2(x, y, 75, 5, 41, .55, True) + 2 * fb2(x, y, 22, 3, 43)) * (.3 + .7 * np.clip(apron + lost, 0, 1)) + hi_ * (110 * fb2(x, y, 420, 6, 57, .56, True))
    dry = .06 + .94 * sstep(-14.6, -12.4, e)
    step = 1.25
    near = 1 - big
    calm = 1 - .72 * (1 - sstep(40, 90, np.hypot(x - BEACH[0], y - BEACH[1])))
    q = h + dry * near * step * calm * (2.7 * fb2(x, y, 24, 4, 5) + 1.0 * fb2(x, y, 6, 3, 6))
    f = q / step
    f0 = np.floor(f)
    h2 = h * (1 - dry) + dry * (step * (f0 + sstep(.70, .93, f - f0)) + .10 * fb2(x, y, 1.6, 3, 8))
    nr = 0
    for px, py in PLACES[:2]:
        nr = np.maximum(nr, 1 - sstep(70, 190, np.hypot(x - px, y - py)))
    soil = h + dry * (3.0 * fb2(x, y, 95, 5, 5, .5) + 1.2 * fb2(x, y, 30, 3, 6))
    h = (h2 * nr + soil * (1 - nr)) * near + h * big      # further off it is worn ground
    w = 1 - sstep(140, 150, np.hypot(x - FLOOR[0], y - FLOOR[1]) + 5 * fb2(x, y, 40, 3, 13))
    h = h * (1 - w) + w * (12.0 + .05 * fb2(x, y, 6, 3, 12))
    return (h, gul) if parts else h
