"""World III's stored skies: the photograph capped as the design caps it, its sun turned to the middle column.

    python assets/blender/zenith/sky.py <in.hdr> <out.jpg> <column of the sun, 0 to 1>

Radiance is stored a quarter as strong, as (x / (x + 1)) ** (1 / 2.2), from the zenith down to two degrees under the horizon.
"""
import subprocess, sys
import numpy as np
from PIL import Image

src, out, u = sys.argv[1], sys.argv[2], float(sys.argv[3]); WIDTH = 4096
size = [l for l in open(src, "rb").read(4096).split(b"\n") if l.startswith(b"-Y")][0].split(); H, W = int(size[1]), int(size[3])
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-f", "rawvideo", "-pix_fmt", "gbrpf32le", "-"], capture_output=True, check=True).stdout
g, b, r = np.frombuffer(raw, np.float32).reshape(3, H, W); rows = int(H / 2 + H * 2 / 180)
c = np.roll(np.minimum(np.stack([r, g, b], -1)[:rows], 4) / 4, round((.5 - u) * W), 1); h = round(WIDTH * rows / W)
c = np.maximum(np.stack([np.asarray(Image.fromarray(c[..., i].astype(np.float32)).resize((WIDTH, h), Image.LANCZOS)) for i in range(3)], -1), 0)
Image.fromarray(((c / (c + 1)) ** (1 / 2.2) * 255 + .5).astype(np.uint8)).save(out, quality=88, optimize=True, subsampling=0)
