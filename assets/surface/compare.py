"""Puts crops of the test wall beside the matching crops of the target pictures, one sheet a view.

    python assets/surface/compare.py <targets dir> <out dir>     after `capture.mjs shots`

Crops are (left, top, right, bottom) in pixels: the wall's on its 1440x900 shot, the target's on its 1664x936 picture.
"""

import sys
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
SHOTS = ROOT / 'tmp' / 'surface' / 'shots'
W, H = 640, 400

# World I, at each distance, against the part of a picture that shows the same scale of surface.
PAIRS_I = [
    ('3m', (180, 300, 1100, 875), '1-inside.png', (0, 300, 560, 650), 'cast plate, seams, runs at 3 m'),
    ('3m', (100, 220, 900, 720), '1-cost.png', (1280, 560, 1664, 780), 'hatch rim at 3 m'),
    ('20m', (300, 250, 1440, 850), '1-cost.png', (1000, 80, 1664, 560), 'plates, runs, tide and salt at 20 m'),
    ('150m', (0, 120, 1440, 860), '1-whole.png', (150, 150, 760, 560), 'courses, ledges and ribs at 150 m'),
    ('1500m', (500, 300, 1300, 760), '1-whole.png', (1000, 240, 1500, 580), 'the whole wall at 1.5 km'),
]
# Every world at 20 m against its picture of the cost, where the surface is seen close.
PAIRS_ALL = [
    (1, (300, 250, 1440, 850), '1-cost.png', (1000, 80, 1664, 560)),
    (2, (300, 250, 1440, 850), '2-inside.png', (0, 0, 980, 690)),
    (3, (300, 250, 1440, 850), '3-inside.png', (560, 0, 1664, 400)),
    (4, (300, 250, 1440, 850), '4-inside.png', (760, 0, 1664, 700)),
    (5, (300, 250, 1440, 850), '5-cost.png', (1080, 0, 1664, 540)),
    (6, (300, 250, 1440, 850), '6-cost.png', (0, 0, 900, 700)),
    (7, (300, 250, 1440, 850), '7-inside.png', (1180, 120, 1664, 620)),
]


def fit(im, box):
    return im.crop(box).resize((W, H), Image.LANCZOS)


def pair(left, right, label):
    s = Image.new('RGB', (W * 2 + 8, H + 28), (12, 12, 12))
    s.paste(left, (0, 28))
    s.paste(right, (W + 8, 28))
    d = ImageDraw.Draw(s)
    d.text((8, 8), f'test wall: {label}', fill=(220, 220, 220))
    d.text((W + 16, 8), 'target', fill=(220, 220, 220))
    return s


if __name__ == '__main__':
    targets, out = Path(sys.argv[1]), Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    rows = []
    for i, (view, box, target, tbox, label) in enumerate(PAIRS_I):
        rows.append(pair(fit(Image.open(SHOTS / f'w1-{view}.png'), box), fit(Image.open(targets / target), tbox), label))
    sheet = Image.new('RGB', (rows[0].width, sum(r.height for r in rows)))
    y = 0
    for r in rows:
        sheet.paste(r, (0, y))
        y += r.height
    sheet.save(out / 'compare-world-1.jpg', quality=88)
    rows = [pair(fit(Image.open(SHOTS / f'w{w}-20m.png'), box), fit(Image.open(targets / t), tbox), f'world {w} at 20 m')
            for w, box, t, tbox in PAIRS_ALL]
    sheet = Image.new('RGB', (rows[0].width, sum(r.height for r in rows)))
    y = 0
    for r in rows:
        sheet.paste(r, (0, y))
        y += r.height
    sheet.save(out / 'compare-all-worlds.jpg', quality=85)
    print('wrote', out / 'compare-world-1.jpg', out / 'compare-all-worlds.jpg')
