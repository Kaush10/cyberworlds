"""Bake a sky panorama for one world from an unclipped equirectangular HDR.

    python proto/air/bake/sky.py <in.hdr> <out.jpg> [--width 6144] [--norm 0.42] [--quality 86]

Keeps the upper hemisphere and two degrees below the horizon, rows from zenith down. The sun is measured (direction,
irradiance) and capped, because the page draws the disc itself. Radiance is scaled so the sky's own light on a level
surface, divided by pi, has the luminance --norm, then stored as e = (x / (x + 1)) ** (1 / 2.2). Prints a JSON line with
the numbers the world sheet needs.
"""
import json, subprocess, sys, argparse
import numpy as np
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('out')
ap.add_argument('--width', type=int, default=6144)
ap.add_argument('--norm', type=float, default=0.42)
ap.add_argument('--quality', type=int, default=86)
ap.add_argument('--below', type=float, default=2.0)
a = ap.parse_args()

with open(a.src, 'rb') as f:
    head = f.read(4096)
size_line = [l for l in head.split(b'\n') if l.startswith(b'-Y')][0].split()
H, W = int(size_line[1]), int(size_line[3])
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', a.src, '-f', 'rawvideo', '-pix_fmt', 'gbrpf32le', '-'], capture_output=True, check=True).stdout
g, b, r = np.frombuffer(raw, np.float32).reshape(3, H, W)
rows = int(H / 2 + H * a.below / 180)
img = np.stack([r[:rows], g[:rows], b[:rows]], -1).astype(np.float64)
el = (0.5 - (np.arange(rows) + 0.5) / H) * np.pi
dO = (2 * np.pi / W) * (np.pi / H) * np.cos(el)[:, None]
lum = img @ np.array([0.2126, 0.7152, 0.0722])
up = el[:, None] > 0
med = np.median(lum[up[:, 0]])
sun = (lum > med * 60) & up
w = lum * dO * sun
cols = np.arange(W)[None, :]
# Circular mean of the column so a sun on the seam still works.
ang = cols / W * 2 * np.pi
sun_u = (np.arctan2((w * np.sin(ang)).sum(), (w * np.cos(ang)).sum()) / (2 * np.pi)) % 1
sun_el = float((w * el[:, None]).sum() / w.sum())
E_sun = (img * (dO * sun)[..., None]).reshape(-1, 3).sum(0)
cap = med * 40
capped = np.minimum(img, cap)
zen = np.sin(np.maximum(el, 0))[:, None]
E_sky = (capped * (dO * up * zen)[..., None]).reshape(-1, 3).sum(0)
amb = E_sky / np.pi
s = a.norm / float(amb @ np.array([0.2126, 0.7152, 0.0722]))
capped *= s
out_h = round(a.width * rows / W)
chan = [np.asarray(Image.fromarray(capped[..., i].astype(np.float32), 'F').resize((a.width, out_h), Image.LANCZOS)) for i in range(3)]
x = np.maximum(np.stack(chan, -1), 0)
e = (x / (x + 1)) ** (1 / 2.2)
Image.fromarray(np.clip(e * 255 + 0.5, 0, 255).astype(np.uint8)).save(a.out, quality=a.quality, optimize=True, subsampling=0 if a.quality >= 90 else 2)
print(json.dumps({
    'file': a.out, 'width': a.width, 'height': out_h, 'below': a.below,
    'sunU': round(float(sun_u), 5), 'sunElevationDeg': round(np.degrees(sun_el), 3),
    'sun': [round(float(v), 4) for v in E_sun * s / np.pi], 'ambient': [round(float(v), 4) for v in amb * s],
    'scale': s, 'horizon': [round(float(v), 4) for v in x[int(out_h * (1 - a.below / (90 + a.below))) - 3].mean(0)],
}))
