"""Four bunches of harps for the browser: how each is strung together, and its picture for the distance.

A bunch hangs from one point. What it is made of is kept, so that near the eye the real harps stand exactly where the picture
had them. The picture holds coverage, not colour: threads in red, stems in green, wells in blue. Its small copies then stay true.
"""
import numpy as np
from PIL import Image, ImageDraw

WIDE, TALL, PX, FINE = 16.0, 20.0, 512, 4
HIGH = int(PX * TALL / WIDE)
LAYER = {"thread": 0, "stem": 1, "seed": 2}
def turn(a, s=1.0):
    c, n = np.cos(a) * s, np.sin(a) * s; return np.array([[c, 0, n], [0, s, 0], [-n, 0, c]])
def bunches(read):
    harps = {n: read(f"harp_{n}") for n in ("small", "middle", "large")}
    # The well of a harp is the lowest place of its stem: from there the next one grows.
    well = {n: h["stem"][0][h["stem"][0][:, 1].argmin()] for n, h in harps.items()}
    rng = np.random.default_rng(33); out = []; sheet = Image.new("RGB", (PX * 4, HIGH))
    for cell in range(4):
        made = []
        def hang(name, at, a, s):
            made.append((name, at, a, s)); return at + turn(a, s) @ well[name]
        for x in (np.array([-3.2, .6, 3.9]) if cell % 2 else np.array([-4.0, -.9, 2.4, 4.6])) + rng.uniform(-.6, .6, 3 + (cell % 2 == 0)):
            top = np.array([x, 0., rng.uniform(-.8, .8)]); a = rng.uniform(-1.0, 1.0) + (np.pi if rng.random() < .5 else 0)
            low = hang("large" if rng.random() < .6 else "middle", top, a, rng.uniform(.62, .95))
            for name in (["middle", "small"] if rng.random() < .75 else ["small"]): low = hang(name, low, rng.uniform(-3, 3), rng.uniform(.8, 1.15))
        for _ in range(5): hang("small", np.array([rng.uniform(-5.4, 5.4), 0., rng.uniform(-.9, .9)]), rng.uniform(-3, 3), rng.uniform(.9, 1.5))
        k = PX * FINE / WIDE; layers = [Image.new("L", (PX * FINE, HIGH * FINE)) for _ in range(3)]; pens = [ImageDraw.Draw(l) for l in layers]
        for name, at, a, s in made:
            M = turn(a, s)
            for m, (V, _, _, T, _) in harps[name].items():
                P = V @ M.T + at; q = np.column_stack([(P[:, 0] + WIDE / 2) * k, -P[:, 1] * k])
                for t in T: pens[LAYER[m]].polygon([tuple(q[i]) for i in t], fill=255)
        sheet.paste(Image.merge("RGB", [l.resize((PX, HIGH), Image.BOX) for l in layers]), (cell * PX, 0))
        out.append([[f"harp_{n}", *np.round(at, 3).tolist(), round(a, 3), round(s, 3)] for n, at, a, s in made])
    return {"wide": WIDE, "tall": TALL, "made": out}, sheet
