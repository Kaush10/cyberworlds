"""The skies of World VII, one for each hour, and the stars with the half that has none.

    python assets/blender/continuum/sky.py

Photographed skies (CC0, Poly Haven, see public/licenses.txt; put the two .hdr files in tmp/continuum/sky) are regraded.
Each is kept as its soft light, 256 wide, which is also the colour of the air, and as a picture of what differs from it."""
import subprocess

import numpy as np
from PIL import Image

from noise import fbm, sstep
from store import ROOT, WORK, part

TAU = 2 * np.pi


def yp(yaw, el):
    y, e = np.radians(yaw), np.radians(el)
    return np.array([np.cos(y) * np.cos(e), np.sin(y) * np.cos(e), np.sin(e)])


DARK = yp(38, -14)            # the middle of the dark half; the edge is the great circle 90 degrees from it
MW = np.cross(yp(-62, 30), yp(-30, 62))
MW /= np.linalg.norm(MW)      # the pole of the river of stars
DUSK, SUNSET = "qwantani_dusk_2_puresky", "qwantani_sunset_puresky"
# photo; the sun's azimuth and height; gain at the horizon and the zenith; tint low and high; how much of the river shows
HOURS = {
    "before": dict(hdr=DUSK, az=6, el=-4, lo=.075, hi=.010, tlo=(1.25, .80, .60), thi=(.40, .72, 1.7), stars=.8),
    "after": dict(hdr=DUSK, az=6, el=-3, lo=.13, hi=.013, tlo=(1.25, .80, .60), thi=(.40, .72, 1.7), stars=.5),
    "morning": dict(hdr=SUNSET, az=4, el=3.4, lo=.40, hi=.055, tlo=(1.12, .92, .78), thi=(.50, .82, 1.6), stars=.22),
    "eve": dict(hdr=DUSK, az=205, el=-2, lo=.34, hi=.040, tlo=(1.0, .82, .78), thi=(.45, .75, 1.6), stars=1.0),
    "starlit": dict(hdr=DUSK, az=-58, el=-6, lo=.105, hi=.020, tlo=(1.15, .82, .66), thi=(.42, .74, 1.6), stars=1.0),
    "night": dict(hdr=DUSK, az=100, el=-9, lo=.055, hi=.016, tlo=(.5, .8, 1.35), thi=(.45, .75, 1.5), stars=1.0),
}


def dirs(w, h):
    a = np.pi - TAU * (np.arange(w) + .5) / w
    e = ((np.arange(h) + .5) / h - .5) * np.pi
    E, A = np.meshgrid(e, a, indexing="ij")
    return np.stack([np.cos(A) * np.cos(E), np.sin(A) * np.cos(E), np.sin(E)], -1), E


def edge(d):
    """Above 0 where there are still stars. A clean edge, a little uneven only over tens of degrees."""
    return -(d @ DARK) + .035 * fbm(d * 1.6 + 5, 2)


def river(d):
    b = d @ MW
    w = .13 + .05 * fbm(d * 2.2, 3)
    core = np.exp(-(b / w) ** 2)
    dust = np.clip(1.25 - 2.6 * np.clip(fbm(d * 5 + 3, 6, .6) + .55 * np.exp(-((b - .015) / .035) ** 2) - .05, 0, 1), 0, 1)
    return core * dust * (.6 + .7 * np.clip(fbm(d * 9, 5, .6) + .4, 0, 1.4))


def photo(name):
    f = WORK / "sky" / (name + ".hdr")
    head = f.read_bytes()[:4096]
    size = [l for l in head.split(b"\n") if l.startswith(b"-Y")][0].split()
    H, W = int(size[1]), int(size[3])
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(f), "-f", "rawvideo", "-pix_fmt", "gbrpf32le", "-"], capture_output=True, check=True).stdout
    g, b, r = np.frombuffer(raw, np.float32).reshape(3, H, W)
    px = np.stack([r, g, b], -1)[::-1]
    k = W // 2048
    return px[:H // k * k, :W // k * k].reshape(H // k, k, W // k, k, 3).mean((1, 3))


def sky(c, px, milk, d, E):
    h, w = px.shape[:2]
    L = px[h // 2:].sum(2)
    L = L.sum(0) if c["el"] < 0 else L.max(0)
    k = int(np.argmax(np.convolve(np.r_[L, L], np.ones(41), "same")[w // 2: w // 2 + w]) + w // 2) % w
    want = int(((np.pi - np.radians(c["az"])) / TAU) * w) % w
    px = np.roll(px, want - k, 1)
    el = np.degrees(E)
    t = np.clip(el / 60, 0, 1) ** .55
    k = np.exp(np.log(c["lo"]) * (1 - t) + np.log(c["hi"]) * t)[..., None]
    px = np.minimum(px, 6.0) * k * (np.array(c["tlo"]) * (1 - t[..., None]) + np.array(c["thi"]) * t[..., None])
    hor = px[int(h * .5) + 4: int(h * .5) + 9].mean(0)
    px = np.where((E < np.radians(.25))[..., None], hor[None], px)
    a = np.minimum(px, 3.0).reshape(h // 8, 8, w // 8, 8, 3).mean((1, 3))
    for _ in range(3):
        a = (np.roll(a, 1, 1) + np.roll(a, -1, 1) + np.roll(a, 2, 1) + np.roll(a, -2, 1) + a) / 5
    return px + milk[..., None] * np.array([.80, .86, 1.0]) * .030 * c["stars"], a


def light(px, d, E):
    """The sky's light on a surface, by the way it faces: nine numbers a colour. What lies below gives back a quarter."""
    x, y, z = np.moveaxis(d, -1, 0)
    Y = np.stack([0 * x + .282095, .488603 * y, .488603 * z, .488603 * x, 1.092548 * x * y, 1.092548 * y * z, .315392 * (3 * z * z - 1), 1.092548 * x * z, .546274 * (x * x - y * y)])
    w = np.cos(E) * (np.pi / E.shape[0]) * (TAU / E.shape[1]) * np.where(E < 0, .25, 1)
    A = np.array([1, 2 / 3, 2 / 3, 2 / 3, .25, .25, .25, .25, .25])
    return np.einsum("khw,hwc,hw->kc", Y, px, w) * A[:, None]


def main():
    d, E = dirs(2048, 1024)
    up = E[:, 0] > -.002
    milk = np.zeros(E.shape)
    milk[up] = river(d[up]) * sstep(-.045, .045, edge(d[up])) * sstep(2, 26, np.degrees(E[up]))
    px = {n: photo(n) for n in (DUSK, SUNSET)}
    airs, sh = [], []
    for name, c in HOURS.items():
        s, a = sky(c, px[c["hdr"]], milk, d, E)
        rows = 64 - 2                                        # of the soft light, from just under the horizon up
        a = a[rows:].astype(np.float16)
        airs.append(np.concatenate([a, np.ones((*a.shape[:2], 1), np.float16)], -1))
        # What the graphics card reads between the soft picture's own points, and what is left over from it.
        yy = np.clip((np.arange(1024)[rows * 8:] + .5) / 8 - .5 - rows, 0, len(a) - 1)
        xx = (np.arange(2048) + .5) / 8 - .5
        y0, x0 = np.floor(yy).astype(int), np.floor(xx).astype(int)
        fy, fx = (yy - y0)[:, None, None], (xx - x0)[None, :, None]
        y1 = np.minimum(y0 + 1, len(a) - 1)
        A = a.astype(float)
        soft = (A[y0][:, x0 % 256] * (1 - fx) + A[y0][:, (x0 + 1) % 256] * fx) * (1 - fy) + (A[y1][:, x0 % 256] * (1 - fx) + A[y1][:, (x0 + 1) % 256] * fx) * fy
        rest = np.clip(np.log2(np.maximum(s[rows * 8:], 1e-5) / np.maximum(soft, 1e-5)) / 2 + .5, 0, 1)
        rest = rest * 255 + np.random.default_rng(1).random(rest.shape)
        Image.fromarray(np.uint8(np.clip(rest, 0, 255))[::-1]).save(ROOT / "public" / "continuum" / ("sky-%s.webp" % name), quality=94, method=6)
        sh.append(light(s, d, E).astype(np.float32))
        print(name, "%.4f" % s.mean(), sh[-1][0].round(4))
    part("sky", air=np.stack(airs), light=np.stack(sh))
    # Every star: where it stands, how bright, how near its end, and its warmth.
    r = np.random.default_rng(21)
    n = 34000
    q = r.normal(size=(n * 3, 3))
    q /= np.linalg.norm(q, axis=1)[:, None]
    q = q[r.random(len(q)) < .20 + .80 * np.clip(river(q) * 1.4, 0, 1)][:n]
    f = np.minimum((r.random(len(q)) + 1e-4) ** (-1 / 1.25), 140) / 140
    x = edge(q)
    live = (r.random(len(q)) < sstep(-.045, .045, x)) & (q[:, 2] > .0105)
    q, f, dying = q[live], f[live], 1 - sstep(0, .16, x[live])
    part("stars", at=np.int16(np.round(q * 32767)), own=np.uint8(np.round(np.stack([f ** .5, dying, r.random(len(q)), r.random(len(q))], 1) * 255)))


if __name__ == "__main__":
    main()
