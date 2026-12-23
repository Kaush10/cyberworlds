"""One shell plate of the Voyager as a pure function of a handful of numbers.

A plate is a curled sheet with a rounded lip all round. Its root is a curve
S(u), u in [0, 1]. Across the root the sheet leaves along Tc and bends toward
Nc; each cross-section is a planar spiral whose curvature runs from
K(1 - c) at the root lip to K(1 + c) at the far lip. The width of a section
follows a beta envelope, so the plate comes to a point at both ends of the
root. The same topology serves every form, which is what lets the forms be
morph targets of one mesh, and a half-way form is the same function of
half-way numbers.

Units are metres. +X starboard, +Y forward, +Z up, origin at the core centre.
"""

import numpy as np

# Lip zone sample distances, in lip radii, from the lip vertex inward.
LIP_STEPS = np.array([0.04, 0.15, 0.35, 0.62, 1.0])


def envelope(u, p1, p2):
    """Beta-shaped width envelope, 1 at its peak, 0 at both ends."""
    u = np.clip(u, 0.0, 1.0)
    peak = p1 / (p1 + p2)
    return (u**p1 * (1.0 - u) ** p2) / (peak**p1 * (1.0 - peak) ** p2)


def bezier(points, u):
    p0, p1, p2, p3 = (np.asarray(p, float) for p in points)
    a = (1 - u)[:, None]
    b = u[:, None]
    pos = a**3 * p0 + 3 * a * a * b * p1 + 3 * a * b * b * p2 + b**3 * p3
    tan = 3 * a * a * (p1 - p0) + 6 * a * b * (p2 - p1) + 3 * b * b * (p3 - p2)
    return pos, tan


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def rotate_about(v, axis, angle):
    """Rodrigues rotation of rows of v about rows of axis."""
    c = np.cos(angle)[:, None]
    s = np.sin(angle)[:, None]
    return v * c + np.cross(axis, v) * s + axis * (np.sum(axis * v, axis=1, keepdims=True)) * (1 - c)


def frames(p, u):
    """Root point, section-plane normal, across direction Tc and curl direction Nc for each u.

    Sections lie in planes normal to `slice` (default +Y), not normal to the
    root: a root that curls up at its ends then still cuts the plate the way a
    seed is cut, instead of fanning its sections out.
    """
    S, _ = bezier(p["root"], u)
    Tg = np.broadcast_to(unit(np.asarray(p.get("slice", (0.0, 1.0, 0.0)), float)), S.shape)
    focus = np.asarray(p["focus"], float)
    toward = focus[None, :] - S
    Nc = unit(toward - Tg * np.sum(toward * Tg, axis=1, keepdims=True))
    Tc = unit(np.cross(Tg, Nc))
    across = np.asarray(p["across"], float)
    if np.dot(Tc[len(u) // 2], across) < 0:
        Tc = -Tc
    tilt = p.get("tilt", (0.0, 0.0))
    angle = tilt[0] + tilt[1] * (2 * u - 1)
    if np.any(angle != 0):
        Tc = rotate_about(Tc, Tg, angle)
        Nc = rotate_about(Nc, Tg, angle)
    return S, Tg, Tc, Nc


def section_widths(p, u):
    e = envelope(u, *p["env"])
    return p.get("back", 0.0) * e, p["width"] * e, e


def midsurface(p, u, s):
    """Mid-surface points X[u, s] and unit normals pointing away from the curl.

    s is either a vector shared by every row, or an array (len(u), n) with
    one row of across-parameters per u. s = 0 is the root lip, s = 1 the far lip.
    """
    M = 512
    S, Tg, Tc, Nc = frames(p, u)
    bm, bp, e = section_widths(p, u)
    W = np.maximum(bm + bp, 1e-9)
    g = p.get("g", 0.0)
    K = p["turn"] / max(p["width"], 1e-9) * np.maximum(e, 1e-4) ** (-g)
    c = p.get("spiral", 0.0)
    tau = np.linspace(0.0, 1.0, M)[None, :] * W[:, None] - bm[:, None]  # (n, M)
    sfrac = (tau + bm[:, None]) / W[:, None]
    k = K[:, None] * (1.0 + c * (2.0 * sfrac - 1.0))
    dt = W / (M - 1)
    theta = np.concatenate([np.zeros((len(u), 1)), np.cumsum(0.5 * (k[:, 1:] + k[:, :-1]), axis=1) * dt[:, None]], axis=1)
    # rebase so the angle is zero on the root curve (tau = 0)
    i0 = np.clip(np.round(bm / W * (M - 1)).astype(int), 0, M - 1)
    theta -= theta[np.arange(len(u)), i0][:, None]
    cos_t, sin_t = np.cos(theta), np.sin(theta)
    d = cos_t[..., None] * Tc[:, None, :] + sin_t[..., None] * Nc[:, None, :]  # (n, M, 3)
    P = np.concatenate([np.zeros((len(u), 1, 3)), np.cumsum(0.5 * (d[:, 1:] + d[:, :-1]), axis=1) * dt[:, None, None]], axis=1)
    P -= P[np.arange(len(u)), i0][:, None, :]
    # curl normal of each section at each sample: the sheet bends toward it
    bend = -sin_t[..., None] * Tc[:, None, :] + cos_t[..., None] * Nc[:, None, :]

    s = np.asarray(s, float)
    if s.ndim == 1:
        s = np.broadcast_to(s, (len(u), len(s)))
    idx = s * (M - 1)
    lo = np.clip(np.floor(idx).astype(int), 0, M - 2)
    f = (idx - lo)[..., None]
    rows = np.arange(len(u))[:, None]
    X = P[rows, lo] * (1 - f) + P[rows, lo + 1] * f + S[:, None, :]
    B = unit(bend[rows, lo] * (1 - f) + bend[rows, lo + 1] * f)
    t_across = idx / (M - 1) * W[:, None] - bm[:, None]
    sweep = p.get("sweep")
    if sweep:
        vec, amount = np.asarray(sweep[0], float), sweep[1]
        X = X + vec[None, None, :] * (amount * p["width"] * (t_across / p["width"]) ** 2)[..., None]
    Tacross = unit(d[rows, lo] * (1 - f) + d[rows, lo + 1] * f)
    return X, Tacross, B, W


def midsurface_normals(p, u, s):
    """Mid-surface points and true unit normals, turned to face away from the curl."""
    X, Tacross, B, W = midsurface(p, u, s)
    du = 1e-4
    Xa = midsurface(p, np.clip(u + du, 0, 1), s)[0]
    Xb = midsurface(p, np.clip(u - du, 0, 1), s)[0]
    N = unit(np.cross(Tacross, Xa - Xb))
    flip = np.sum(N * B, axis=-1, keepdims=True) > 0
    return X, np.where(flip, -N, N), W


def ring_params(p, u, W, h, lip_samples, body_samples):
    """Across-parameters s[u, j], the side (+1 outer, -1 inner) and lip distance for one closed ring."""
    lens = p.get("lens", False)
    rl = h * (0.5 if lens else 1.0)  # lip radius
    steps = LIP_STEPS if lip_samples == len(LIP_STEPS) else np.linspace(1.0, 0.0, lip_samples, endpoint=False)[::-1]
    d_lip = steps[None, :] * rl[:, None]
    x = d_lip / W[:, None]
    s_lip = x / (1.0 + x / 0.22)
    if lens:
        n = lip_samples + body_samples + lip_samples
        a = np.linspace(0, np.pi, n + 2)[1:-1]
        s_out = np.broadcast_to((1 - np.cos(a)) / 2, (len(u), n))
    else:
        a = s_lip[:, -1]
        b = 1.0 - s_lip[:, -1]
        frac = np.linspace(0.0, 1.0, body_samples + 2)[1:-1]
        body = a[:, None] + (b - a)[:, None] * frac[None, :]
        s_out = np.concatenate([s_lip, body, 1.0 - s_lip[:, ::-1]], axis=1)
    n = s_out.shape[1]
    zeros = np.zeros((len(u), 1))
    ones = np.ones((len(u), 1))
    s = np.concatenate([zeros, s_out, ones, s_out[:, ::-1]], axis=1)
    side = np.concatenate([np.zeros(1), np.ones(n), np.zeros(1), -np.ones(n)])
    return s, side, rl


def offset_profile(p, s, W, h, rl):
    """Half-thickness at each ring sample."""
    if p.get("lens", False):
        return 0.5 * h[:, None] * np.sqrt(np.clip(4 * s * (1 - s), 0, 1))
    d = np.minimum(s, 1 - s) * W[:, None]
    x = np.clip(1.0 - d / rl[:, None], 0.0, 1.0)
    return 0.5 * h[:, None] * (1.0 - x**4) ** 0.25


def build(p, rows, lip_samples, body_samples):
    """Vertices, faces, uvs and per-vertex (lip, thickness) for one plate in one form.

    rows interior u samples plus a tip vertex at each end. The topology depends
    only on (rows, lip_samples, body_samples), never on p.
    """
    i = np.arange(rows) + 1
    lin = i / (rows + 1)
    u = 0.55 * lin + 0.45 * (1 - np.cos(np.pi * lin)) / 2
    _, _, e = section_widths(p, u)
    h = p["thick"] * np.maximum(e, 1e-4) ** p.get("thick_taper", 0.3)
    W0 = np.maximum((p.get("back", 0.0) + p["width"]) * e, 1e-9)
    s, side, rl = ring_params(p, u, W0, h, lip_samples, body_samples)
    X, N, W = midsurface_normals(p, u, s)
    off = offset_profile(p, s, W, h, rl)
    V = X + N * (off * side[None, :])[..., None]
    R = s.shape[1]
    d = np.minimum(s, 1 - s) * W[:, None]
    lip = np.clip(1.0 - d / 0.035, 0.0, 1.0)
    thick = np.broadcast_to(h[:, None] / 0.03, s.shape)

    S0, _ = bezier(p["root"], np.array([0.0, 1.0]))
    verts = np.concatenate([S0[:1], V.reshape(-1, 3), S0[1:]], axis=0)
    attrs = np.concatenate([[[1.0, 0.0]], np.stack([lip, thick], -1).reshape(-1, 2), [[1.0, 0.0]]], axis=0)
    uv_u = np.concatenate([[0.0], np.repeat(u, R), [1.0]])
    uv_v = np.concatenate([[0.0], np.tile(np.arange(R) / R, rows), [0.0]])
    faces = []
    tip0, tip1 = 0, 1 + rows * R
    at = lambda r, j: 1 + r * R + (j % R)
    for j in range(R):
        faces.append((tip0, at(0, j + 1), at(0, j)))
    for r in range(rows - 1):
        for j in range(R):
            faces.append((at(r, j), at(r, j + 1), at(r + 1, j + 1), at(r + 1, j)))
    for j in range(R):
        faces.append((tip1, at(rows - 1, j), at(rows - 1, j + 1)))
    return verts, faces, np.stack([uv_u, uv_v], -1), attrs, R


def lerp_params(a, b, t):
    """The plate half way between two forms is the plate of half-way numbers."""
    out = {}
    for key in a:
        va, vb = a[key], b[key]
        if isinstance(va, bool):
            out[key] = va
        elif key == "sweep":
            out[key] = (np.asarray(va[0]) * (1 - t) + np.asarray(vb[0]) * t, va[1] * (1 - t) + vb[1] * t)
        else:
            out[key] = (np.asarray(va, float) * (1 - t) + np.asarray(vb, float) * t).tolist()
    return out


def quad_sphere(radius, n):
    """A cube-sphere: even quads everywhere, no poles to pinch the highlights."""
    verts, faces, index = [], [], {}
    g = np.tan(np.linspace(-np.pi / 4, np.pi / 4, n + 1))

    def key(v):
        return tuple(np.round(v, 6))

    axes = [(0, 1, 2, 1), (0, 1, 2, -1), (1, 2, 0, 1), (1, 2, 0, -1), (2, 0, 1, 1), (2, 0, 1, -1)]
    for a, b, c, sign in axes:
        ids = np.zeros((n + 1, n + 1), int)
        for i in range(n + 1):
            for j in range(n + 1):
                v = np.zeros(3)
                v[a], v[b], v[c] = g[i], g[j], sign
                v = v / np.linalg.norm(v) * radius
                k = key(v)
                if k not in index:
                    index[k] = len(verts)
                    verts.append(v)
                ids[i, j] = index[k]
        for i in range(n):
            for j in range(n):
                q = (ids[i, j], ids[i + 1, j], ids[i + 1, j + 1], ids[i, j + 1])
                faces.append(q if sign > 0 else q[::-1])
    return np.array(verts), faces
