"""World V for the browser: the rock as three skins on one grid, the seven falls, the jacks and the light under the roof.

    python assets/blender/mountain/bake.py [look]          (Blender's own python will do: it has numpy)

Heights are metres in the stone's own frame: zr 0 is the cut. The stump's skin is the slit's floor and then its torn face
down past the lake; the mountain's is its top and then its torn face down to its sole; the roof is the sole itself, seen on
end. Each is stored as 5 cm steps, each step told as what it differs from what its neighbours foretold, so the file is
small. With `look`, plain shaded pictures of them go to tmp/mountain to be looked at.
"""
import gzip, json, math, struct, subprocess, sys, zlib
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
import rock as K
import mountain as M
import light as L

ROOT = Path(__file__).resolve().parents[2].parent
OUT = ROOT / "public" / "mountain"
WORK = K.CACHE
X0, Y0, DX, NX, NY = -2500.0, -2050.0, 4.0, 1225, 1025
NONE = 65535
FT_N, FZ0, FZ1, FDZ = 8192, -216.0, 400.0, 2.0
LIGHT = (-2300.0, -1900.0, 4600.0, 3800.0)            # where the light under the roof is worked out: west, south, width, height


def face(t, zr):
    """The torn face as rock.py has it, but whole round: its arcs are counted from the west, where they meet, so they meet
    without a step."""
    seam = K.smooth(math.pi - .03, math.pi, np.abs(t))
    a = K.face(t, zr)
    if np.any(seam > 0):
        b = K.face(t - np.sign(t) * math.tau, zr)
        a = a + (b - a) * seam * .5
    return a


def face_table():
    f = WORK / "face.npy"
    if f.exists(): return np.load(f)
    t = np.linspace(-math.pi, math.pi, FT_N, endpoint=False)
    z = np.arange(FZ0, FZ1 + 1e-6, FDZ)
    T, Z = np.meshgrid(t, z, indexing="ij")
    with ProcessPoolExecutor(4) as pool:
        rows = list(pool.map(face, np.array_split(T, 16), np.array_split(Z, 16)))
    F = np.concatenate(rows).astype(np.float32); np.save(f, F); return F


def _peak(xy):
    return M.peak_z(xy[0], xy[1]).astype(np.float32)


def grid():
    xs, ys = X0 + DX * np.arange(NX), Y0 + DX * np.arange(NY)
    return np.meshgrid(xs, ys)


def skins():
    f = WORK / "skins.npz"
    if f.exists(): d = np.load(f); return d["T"], d["F"], d["C"], d["P"]
    X, Y = grid()
    th, R = np.arctan2(Y - K.CY, X - K.CX), None
    R = K.outline(th); d = np.hypot(X - K.CX, Y - K.CY) - R
    FT = face_table(); z = np.arange(FZ0, FZ1 + 1e-6, FDZ)
    ti = np.round((th + math.pi) / math.tau * FT_N).astype(int) % FT_N
    near = d < FT.max() + 2
    P = np.full(X.shape, -1.0, np.float32)
    idx = np.nonzero(near.ravel())[0]
    pts = np.stack([X.ravel()[idx], Y.ravel()[idx]])
    with ProcessPoolExecutor(4) as pool:
        got = list(pool.map(_peak, np.array_split(pts, 48, 1)))
    P.ravel()[idx] = np.concatenate(got)
    T = np.full(X.shape, np.nan, np.float32); F = np.full(X.shape, FZ0, np.float32); C = np.full(X.shape, np.nan, np.float32)
    z0 = int(-FZ0 / FDZ)
    inner = d < FT.min() - 1
    T[inner] = P[inner]
    band = np.nonzero(((d >= FT.min() - 1) & (d <= FT.max() + 1)).ravel())[0]
    for part in np.array_split(band, max(1, len(band) // 40000)):
        col = FT[ti.ravel()[part]]                   # the face at this angle, at every height
        dd, pp = d.ravel()[part], P.ravel()[part]
        reach = col >= dd[:, None]                   # the heights at which the stone reaches out this far
        up = reach & (z >= 0) & (z <= pp[:, None])
        top = np.where(up, z, np.nan)
        has = up.any(1)
        tt = np.full(len(part), np.nan, np.float32)
        tt[has] = np.minimum(np.nanmax(top[has], 1) + FDZ * .5, pp[has])
        T.ravel()[part] = tt
        down = reach & (z <= 0)
        F.ravel()[part] = np.where(down.any(1), np.where(down, z, FZ0).max(1), FZ0)
    floor_ = inner.copy(); floor_.ravel()[band] = d.ravel()[band] <= FT[ti.ravel()[band], z0]
    F[floor_] = (K.S(X[floor_], Y[floor_], 0) - K.STUMP).astype(np.float32)
    C[floor_] = (K.S(X[floor_], Y[floor_], 1) - K.STUMP).astype(np.float32)
    np.savez(f, T=T, F=F, C=C, P=P); return T, F, C, P


def told(a, step, base):
    """Heights as 5 cm steps (or `step`), each as what it differs from left + up - up-left; NONE where there is nothing."""
    q = np.where(np.isnan(a), NONE, np.clip(np.round((a - base) / step), 0, NONE - 1)).astype(np.int64)
    p = np.zeros_like(q); p[1:, 1:] = q[1:, :-1] + q[:-1, 1:] - q[:-1, :-1]; p[0, 1:] = q[0, :-1]; p[1:, 0] = q[:-1, 0]
    return ((q - p) & 0xffff).astype("<u2")


def png(path, rgb):
    h, w = rgb.shape[:2]; c = 1 if rgb.ndim == 2 else rgb.shape[2]
    raw = b"".join(b"\0" + rgb[i].tobytes() for i in range(h))
    chunk = lambda k, d: struct.pack(">I", len(d)) + k + d + struct.pack(">I", zlib.crc32(k + d) & 0xffffffff)
    Path(path).write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, {1: 0, 3: 2, 4: 6}[c], 0, 0, 0)) + chunk(b"IDAT", zlib.compress(raw, 6)) + chunk(b"IEND", b""))


def shade(H):
    gy, gx = np.gradient(np.nan_to_num(H, nan=0.0), DX)
    s = np.clip((-gx * .55 + gy * .45 + .7) / np.sqrt(1 + gx ** 2 + gy ** 2), 0, 1)
    return (np.flipud(s) * 255).astype(np.uint8)


def jacks():
    """The drums that hold it up: a loose grid, wherever the gap is tall enough for one, and none in the water's way."""
    out, rng = [], np.random.default_rng(5)
    for j, y in enumerate(np.arange(-1700, 1760, 360.0)):
        for x in np.arange(-2150, 1000, 380.0) + (190 if j % 2 else 0):
            px, py = x + rng.uniform(-80, 80), y + rng.uniform(-80, 80)
            ins = float(K.inside(np.array([px]), np.array([py]))[0])
            if ins > 170 and float(K.G(np.array([px]))[0]) > 16:
                out.append((round(px, 1), round(py, 1), 30.0))
    return out


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    T, F, C, P = skins()
    print("top", np.nanmin(T), np.nanmax(T), "stump", F.min(), F.max(), "roof", np.nanmin(C), np.nanmax(C))
    if "look" in sys.argv:
        X, _ = grid(); world = np.fmax(np.nan_to_num(T, nan=-999) + K.G(X), F)
        png(WORK / "look-world.png", shade(world)); png(WORK / "look-top.png", shade(np.where(np.isnan(T), 0, T))); png(WORK / "look-stump.png", shade(F))
    # The floor and the roof are the same everywhere and the page works them out itself: here they are only marked.
    Fs = np.where(np.isnan(C), F, np.nan)
    (OUT / "rock.bin.gz").write_bytes(gzip.compress(told(T, .05, 0).tobytes() + told(Fs, .05, FZ0 - 4).tobytes(), 9, mtime=0))
    X, Y = grid(); pale, rust = K.bands(X, Y)
    png(WORK / "bands.png", np.flipud(np.stack([pale * 255, rust * 255, pale * 0], -1).round().astype(np.uint8)))
    subprocess.run(["cwebp", "-quiet", "-q", "88", "-m", "6", str(WORK / "bands.png"), "-o", str(OUT / "bands.webp")], check=True)
    falls = []
    for f in M.FALLS:
        pts, sd = M.fall(*f)
        falls.append({"pts": np.round(pts, 2).tolist(), "side": np.round(sd, 4).tolist()})
    J = jacks()
    lt = WORK / "light.npy"
    if not lt.exists(): np.save(lt, L.table(*LIGHT, J))
    tab = np.load(lt)                              # level, north to south, west to east, rgba
    png(WORK / "light.png", np.concatenate(list(tab), 1)); subprocess.run(["cwebp", "-quiet", "-lossless", str(WORK / "light.png"), "-o", str(OUT / "light.webp")], check=True)
    info = {"grid": [X0, Y0, DX, NX, NY], "steps": [.05, .05], "bases": [0, FZ0 - 4], "none": NONE, "light": [*LIGHT, L.LEVELS],
            "stump": K.STUMP, "lake": K.LAKE, "centre": [K.CX, K.CY], "peak": [*K.PEAK, K.TOP], "west": L.WEST, "jacks": J, "falls": falls}
    (OUT / "mountain.json").write_text(json.dumps(info, separators=(",", ":")))
    for f in sorted(OUT.iterdir()): print(f.name, f.stat().st_size)
