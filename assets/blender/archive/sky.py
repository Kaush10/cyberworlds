"""World IV's stored skies: the photograph through the design's own curve, as scripts/bake-sky.py stores one.

    python assets/blender/archive/sky.py <in.hdr> <out.jpg> [--gain 4] [--width 4096]

The design greys nothing: it caps the sky, tints it cold, deepens its dark and lifts its light. Radiance is stored times
--gain as (x / (x + 1)) ** (1 / 2.2), from the zenith down to two degrees under the horizon.
"""
import argparse, subprocess
import numpy as np
from PIL import Image

ap = argparse.ArgumentParser(); ap.add_argument("src"); ap.add_argument("out"); ap.add_argument("--gain", type=float, default=4); ap.add_argument("--width", type=int, default=4096); ap.add_argument("--k", type=float, default=.26); a = ap.parse_args()
head = open(a.src, "rb").read(4096); size = [l for l in head.split(b"\n") if l.startswith(b"-Y")][0].split(); H, W = int(size[1]), int(size[3])
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", a.src, "-f", "rawvideo", "-pix_fmt", "gbrpf32le", "-"], capture_output=True, check=True).stdout
g, b, r = np.frombuffer(raw, np.float32).reshape(3, H, W); rows = int(H / 2 + H * 2 / 180)
c = np.minimum(np.stack([r, g, b], -1)[:rows], 6) * (.55, .78, 1.15); l = c @ (.33, .33, .33); c = c * np.clip(.35 + l / .7 * 1.15, .35, 1.5)[..., None] * a.k * a.gain
h = round(a.width * rows / W); c = np.maximum(np.stack([np.asarray(Image.fromarray(c[..., i].astype(np.float32), "F").resize((a.width, h), Image.LANCZOS)) for i in range(3)], -1), 0)
Image.fromarray(np.clip((c / (c + 1)) ** (1 / 2.2) * 255 + .5, 0, 255).astype(np.uint8)).save(a.out, quality=90, optimize=True, subsampling=0); print(a.out, (a.width, h), "mean", c.mean((0, 1)) / a.gain)
