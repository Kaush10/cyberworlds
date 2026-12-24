"""Recorder for World VI's shape scripts. Nearly everything there is a box, so a box stays one row: centre, axes, size.
Blender axes in, metres: x east, y north, z up. export.py turns them to the engine's axes. Needs only numpy."""
import math
from types import SimpleNamespace

import numpy as np

REC = SimpleNamespace(boxes=[], meshes=[], houses=[], lamps=[], lights=[], people=[], loads=[], steam=[], trains=[], shuttles=[], struts=[], cables=[], files=[], rings=[], parts=[], sleds=[])
STATE = SimpleNamespace(set="bowl", keep=None)          # which set is being built, and which boxes it keeps, by centre and half height
rs = np.random.default_rng(6)

BF = np.array([(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7), (3, 2, 1, 0)])


def raw(mat, V, F, UV, rnd):
    """quads that are not boxes"""
    REC.meshes.append((STATE.set, mat, np.asarray(V, float).reshape(-1, 3), np.asarray(F, int).reshape(-1, 4), np.asarray(UV, float).reshape(-1, 2), np.asarray(rnd, float).reshape(-1)))


def frames(mat, C, X, Y, Z, S):
    """boxes with centre C, unit axes X Y Z, full sizes S. All (N,3)."""
    C, X, Y, Z, S = (np.asarray(a, float).reshape(-1, 3) for a in (C, X, Y, Z, S))
    n = len(C)
    if not n:
        return
    X, Y, Z, S = (np.broadcast_to(a, (n, 3)) for a in (X, Y, Z, S))
    if STATE.keep is not None:
        q = STATE.keep(C, S[:, 2] / 2)
        C, X, Y, Z, S = C[q], X[q], Y[q], Z[q], S[q]
        n = len(C)
        if not n:
            return
    REC.boxes.append((STATE.set, mat, C, X, Y, Z, S, rs.random(n)))


def boxes(mat, C, S, yaw=0.0):
    C = np.asarray(C, float).reshape(-1, 3)
    y = np.broadcast_to(np.asarray(yaw, float), (len(C),))
    z = np.zeros(len(C))
    o = z + 1
    frames(mat, C, np.stack([np.cos(y), np.sin(y), z], -1), np.stack([-np.sin(y), np.cos(y), z], -1), np.stack([z, z, o], -1), S)


def beams(mat, P0, P1, w, h, up=(0, 0, 1)):
    """box beams from P0 to P1, w wide, h deep"""
    P0, P1 = (np.asarray(a, float).reshape(-1, 3) for a in (P0, P1))
    n = max(len(P0), len(P1))
    P0, P1 = np.broadcast_to(P0, (n, 3)), np.broadcast_to(P1, (n, 3))
    d = P1 - P0
    L = np.linalg.norm(d, axis=1)
    d = d / L[:, None]
    u = np.broadcast_to(np.asarray(up, float), (n, 3)).copy()
    u[np.abs((d * u).sum(1)) > .985] = (0, 1, .01)
    s = np.cross(d, u)
    s /= np.linalg.norm(s, axis=1)[:, None]
    t = np.cross(s, d)
    frames(mat, (P0 + P1) / 2, d, s, t, np.stack([L, np.broadcast_to(w, n), np.broadcast_to(h, n)], -1))


def polar(r, a, z):
    """a in radians, clockwise from north (+y)"""
    r, a, z = np.broadcast_arrays(np.asarray(r, float), np.asarray(a, float), np.asarray(z, float))
    return np.stack([r * np.sin(a), r * np.cos(a), z], -1)


def pboxes(mat, r, a, z0, S):
    """boxes standing on z0 at a polar place, x tangential, y radial"""
    S = np.asarray(S, float).reshape(-1, 3)
    C = polar(r, a, z0).reshape(-1, 3).copy()
    C[:, 2] += S[:, 2] / 2
    boxes(mat, C, S, -np.broadcast_to(np.asarray(a, float), (len(C),)))


def revolve(mat, prof, n=720, a0=0.0, a1=math.tau):
    """prof: list of (r, z) outward, swept round the bowl from a0 to a1. The page turns the lathe"""
    REC.rings.append(dict(set=STATE.set, mat=mat, prof=[[round(float(r), 2), round(float(z), 2)] for r, z in prof], n=n, a0=round(a0, 5), a1=round(a1, 5)))


def lamps(mat, P, r, *_, **__):
    """small lights, each r metres across; the page keeps them from shrinking below a pixel"""
    P = np.asarray(P, float).reshape(-1, 3)
    if STATE.keep is not None:
        P = P[STATE.keep(P)]
    REC.lamps.append((STATE.set, mat, P, float(r)))


def light(p, watts, col=(1, .8, .56), r=.5):
    """a lamp that lights what stands near it"""
    REC.lights.append((STATE.set, tuple(map(float, p)), float(watts), col, r))


def place(name, p, yaw=0.0, scale=1.0):
    """a copy of a file of the kit: where, its turn about the upright, its scale along its own axes"""
    p = tuple(map(float, p))
    if STATE.keep is None or STATE.keep(np.array([p]))[0]:
        REC.parts.append((STATE.set, name, p, float(yaw), (scale,) * 3 if np.isscalar(scale) else tuple(map(float, scale))))


def cable(p0, p1, sag, r=1.6, n=18):
    """a rope that hangs still"""
    p0, p1 = np.array(p0, float), np.array(p1, float)
    t = np.linspace(0, 1, n + 1)[:, None]
    P = p0 + (p1 - p0) * t - np.array([0, 0, 1]) * (4 * sag * t * (1 - t))
    beams('iron', P[:-1], P[1:], r, r)


def person(pose, p, yaw=0.0, k=1.0, tilt=None, tile_=True, late=0.0):
    REC.people.append((STATE.set, pose, tuple(map(float, p)), float(yaw), float(k), tilt, tile_, float(late)))


def steam(p, w, h, k=.5, seed=0, warm=0.0):
    REC.steam.append((STATE.set, tuple(map(float, p)), w, h, k, seed, warm))
