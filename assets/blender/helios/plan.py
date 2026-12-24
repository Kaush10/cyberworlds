"""The numbers of Helios Forge that every shape script shares. Metres; origin on the quench water under the ball."""
import math

import numpy as np

BR = 600.0                                                                  # the ball
BC = np.array([0.0, 0.0, 820.0])
GAP = 150.0                                                                 # the last gap that still splits it
R_ = [1500, 1590, 1700, 1850, 1980, 2160, 2290, 2480, 2620, 2790, 3000]     # inner edge of each tread
Z_ = [30, 78, 170, 232, 372, 440, 560, 610, 748, 800, 900]                  # its height; wall k rises at R_[k] from Z_[k-1] to Z_[k]
JAW = 1150.0                                                                # where a jaw's housing begins while the gap is shut
rng = np.random.default_rng(11)

# the hammer pier: start, along it, to its right, yaw
HA = math.radians(226)
HP = np.array([1370 * math.sin(HA), 1370 * math.cos(HA), 14.0])
HT = -np.array([math.sin(HA), math.cos(HA), 0])
HO = np.array([HT[1], -HT[0], 0])
HY = math.atan2(HT[1], HT[0])
HAMMERS, STEP = 11, 74.0


def fbm(a, k, f=5):
    return sum(np.sin(a * f * m + k * 7.3 * m + p) / m for m, p in ((1, .3), (2.17, 1.9), (4.6, 4.1))) / 1.67


def skin_n(la, lo):
    la, lo = math.radians(69) + la / 600, math.radians(207) + lo / 215
    return np.array([math.cos(la) * math.sin(lo), math.cos(la) * math.cos(lo), math.sin(la)])


def skin_at(la, lo, h=0.0):
    """a place high on the ball: metres toward the top, metres round it, metres up"""
    return tuple(BC + skin_n(la, lo) * (BR + .8 + h))
