"""Lay unplanned frames beside the target paintings, all at one size.

    python scripts/side-by-side.py <out.jpg> <target...> -- <frame...> [--cols 4] [--tile 960x600]

Targets come first, then frames in order; each is cropped to the tile's shape from its centre.
"""
import sys
from PIL import Image, ImageDraw

args = sys.argv[1:]
cols, tile = 4, (960, 600)
if '--cols' in args:
    i = args.index('--cols'); cols = int(args[i + 1]); del args[i:i + 2]
if '--tile' in args:
    i = args.index('--tile'); tile = tuple(map(int, args[i + 1].split('x'))); del args[i:i + 2]
out = args[0]
split = args.index('--')
targets, frames = args[1:split], args[split + 1:]
items = [(p, 'target') for p in targets] + [(p, 'frame') for p in frames]
rows = (len(items) + cols - 1) // cols
gap = 6
sheet = Image.new('RGB', (cols * tile[0] + (cols + 1) * gap, rows * tile[1] + (rows + 1) * gap), (14, 14, 16))
d = ImageDraw.Draw(sheet)
for n, (p, kind) in enumerate(items):
    im = Image.open(p).convert('RGB')
    w, h = im.size
    ar = tile[0] / tile[1]
    if w / h > ar:
        nw = int(h * ar); im = im.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
    else:
        nh = int(w / ar); im = im.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))
    im = im.resize(tile, Image.LANCZOS)
    x = gap + (n % cols) * (tile[0] + gap); y = gap + (n // cols) * (tile[1] + gap)
    sheet.paste(im, (x, y))
    label = 'target' if kind == 'target' else p.replace('\\', '/').split('/')[-1].rsplit('.', 1)[0]
    d.text((x + 8, y + 6), label, fill=(235, 235, 235))
sheet.save(out, quality=88)
print(out, sheet.size)
