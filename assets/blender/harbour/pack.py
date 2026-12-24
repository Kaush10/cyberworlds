"""Turns the bay's baked light into shippable lightmaps, and copies the bay into public/harbour/.

python assets/blender/harbour/pack.py 50 10 albedo sky grain geometry tracks
Light is denoised inside its charts, dilated past their edges, and stored as sqrt(E / RANGE) in 8 bits (WebP);
harbour.json holds the lamps, the points the roof beams turn about, and the sun's tint.
"""

import json
import shutil
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
WORK = ROOT / "tmp" / "harbour"
OUT = ROOT / "public" / "harbour"
RANGE = 3.0
SKY_MAX = 6.0  # the sky is stored as cbrt(L / SKY_MAX)


def blur(a, sigma):
    r = int(sigma * 2.5 + 0.5)
    x = np.arange(-r, r + 1)
    k = np.exp(-(x * x) / (2 * sigma * sigma))
    k = (k / k.sum()).astype(np.float32)
    for axis in (0, 1):
        acc = np.zeros_like(a)
        for i, w in zip(x, k):
            acc += w * np.roll(a, i, axis=axis)
        a = acc
    return a


def light(name, sigma=1.0):
    """Denoised inside the charts, grown past their edges; returns (rgb irradiance, coverage)."""
    px = np.flipud(np.load(WORK / f"lm-{name}.npy"))
    rgb, m = px[..., :3], (px[..., 3:] > 0.5).astype(np.float32)
    cover = m[..., 0] > 0
    rgb = np.where(m > 0, blur(rgb * m, sigma) / np.maximum(blur(m, sigma), 1e-4), 0)
    for _ in range(4):  # grow past the chart edges so filtering never pulls in black
        grow = blur(rgb * m, 1.0) / np.maximum(blur(m, 1.0), 1e-4)
        new = (blur(m, 1.0) > 0.05).astype(np.float32)
        rgb, m = np.where(m > 0, rgb, grow * new), np.maximum(m, new)
    return rgb, cover


def lightmap(lean):
    """One map per lean of the ring: the sky and the lamps in colour, the sun as its brightness in alpha (its colour
    barely changes as it bounces, so one tint serves). All stored as sqrt(E / RANGE)."""
    sky, cover = light(f"{lean}-sky")
    sun, _ = light(f"{lean}-sun")
    y = sun.mean(-1)
    lit = cover & (y > 0.05)
    tint = (sun[lit].sum(0) / max(y[lit].sum(), 1e-6)).round(3).tolist()
    # beside a lit slit the light is many times RANGE: roll it off by its brightest channel, so that orange stays orange
    top, knee = sky.max(-1, keepdims=True), RANGE / 2
    sky = sky * np.where(top > knee, (RANGE - (RANGE - knee) * np.exp(-(top - knee) / (RANGE - knee))) / np.maximum(top, 1e-6), 1)
    enc = np.sqrt(np.clip(np.concatenate([sky, y[..., None]], -1) / RANGE, 0, 1))
    img = Image.fromarray((enc * 255 + np.random.uniform(0, 1, enc.shape)).clip(0, 255).astype(np.uint8), "RGBA")
    path = OUT / f"lm-{lean}.webp"
    img.save(path, quality=86, method=4, alpha_quality=85, exact=True)
    print(f"lm-{lean}", f"{path.stat().st_size / 1e6:.2f} MB", "sun tint", tint,
          "sky p50/p95:", np.percentile(sky[cover].mean(1), [50, 95]).round(3), "sun p95:", np.percentile(y[cover], 95).round(3))
    return tint


def albedo():
    """Colour in sRGB, roughness in alpha; dilated like the light so filtering never pulls in empty texels."""
    px = np.flipud(np.load(WORK / "albedo.npy"))
    v, m = px[..., :4], (px[..., 4:] > 0.5).astype(np.float32)
    for _ in range(6):
        grow = blur(v * m, 1.0) / np.maximum(blur(m, 1.0), 1e-4)
        new = (blur(m, 1.0) > 0.05).astype(np.float32)
        v, m = np.where(m > 0, v, grow * new), np.maximum(m, new)
    rgb = np.clip(v[..., :3], 0, 1)
    srgb = np.where(rgb <= 0.0031308, rgb * 12.92, 1.055 * np.power(rgb, 1 / 2.4) - 0.055)
    out = np.concatenate([srgb, np.clip(v[..., 3:], 0, 1)], -1)
    img = Image.fromarray((out * 255 + .5).astype(np.uint8), "RGBA")
    img.save(OUT / "albedo.webp", quality=80, method=4, alpha_quality=70, exact=True)
    print("albedo", f"{(OUT / 'albedo.webp').stat().st_size / 1e6:.2f} MB")


def grain():
    """The surface library's pale plate, for arm's length: colour detail, then the grain's slope along u and v."""
    a = np.asarray(Image.open(ROOT / "tmp" / "surface" / "layers" / "plate.png"))
    Image.fromarray(np.dstack([a[..., 0], a[..., 2], a[..., 3]])).save(OUT / "grain.webp", quality=82, method=6)


def tracks():
    """The ways worn into the quay: how far each point lies from the nearest, 0 to 3 m. Along the bay, then 0 to 64 m out."""
    at = json.loads((WORK / "points.json").read_text())
    W, H, (u0, u1) = 4096, 512, at["span"]
    u, v = np.meshgrid(u0 + (u1 - u0) * (np.arange(W) + .5) / W, 64 * (np.arange(H) + .5) / H)
    far = np.full((H, W), 3.0, np.float32)
    for way in at["tracks"]:
        for (a, b), (c, d) in zip(way[:-1], way[1:]):
            i0, i1 = (int((x - u0) / (u1 - u0) * W) for x in (min(a, c) - 3, max(a, c) + 3))
            box = np.s_[:, max(i0, 0):i1 + 1]
            x, y, L = u[box] - a, v[box] - b, (c - a) ** 2 + (d - b) ** 2
            t = np.clip((x * (c - a) + y * (d - b)) / L, 0, 1)
            far[box] = np.minimum(far[box], np.hypot(x - t * (c - a), y - t * (d - b)))
    Image.fromarray((far / 3 * 255 + .5).astype(np.uint8), "L").save(OUT / "tracks.webp", lossless=True, method=6)
    print("tracks", f"{(OUT / 'tracks.webp').stat().st_size / 1e6:.2f} MB")


def sky():
    rgb = np.load(WORK / "sky.npy")
    enc = np.cbrt(np.clip(rgb / SKY_MAX, 0, 1))
    img = Image.fromarray((enc * 255 + np.random.uniform(0, 1, enc.shape)).clip(0, 255).astype(np.uint8), "RGB")
    img.save(OUT / "sky.webp", quality=98, method=4)
    print("sky", f"{(OUT / 'sky.webp').stat().st_size / 1e6:.2f} MB")


def geometry():
    """The bay quantized and compressed; the ring's stand-in only compressed, since its glass is drawn from its positions."""
    pack = shutil.which("npx")
    for f, flags in (("bay.glb", ["-cc", "-kn", "-km", "-kv", "-vtf", "-vp", "16", "-vt", "16", "-vn", "10"]), ("standin.glb", ["-cc", "-kn", "-km", "-noq"])):
        subprocess.run([pack, "gltfpack", "-i", str(WORK / f), "-o", str(OUT / f), *flags], check=True, cwd=ROOT)
        print(f, f"{(OUT / f).stat().st_size / 1e6:.2f} MB")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    jobs = {"sky": sky, "tracks": tracks, "albedo": albedo, "geometry": geometry, "grain": grain}
    with ProcessPoolExecutor(4) as pool:
        done = {n: pool.submit(jobs[n]) if n in jobs else pool.submit(lightmap, n) for n in sys.argv[1:]}
        tints = {n: f.result() for n, f in done.items() if n not in jobs}
        for f in done.values():
            f.result()
    if tints:
        meta = OUT / "harbour.json"
        old = json.loads(meta.read_text())["sunTint"] if meta.exists() else {}
        meta.write_text(json.dumps({"range": RANGE, "sunTint": {**old, **tints}, **{k: v for k, v in json.loads((WORK / "points.json").read_text()).items() if k != "tracks"}}))
