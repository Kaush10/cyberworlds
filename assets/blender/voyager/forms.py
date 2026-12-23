"""The numbers of the Voyager's three forms, and of the half-way forms between them.

Each plate is described by shell.py. Keys:
  root    four Bezier control points of the root curve (the root lip), u = 0 aft
  focus   the point the sheet curls toward
  across  which way the sheet first leaves the root
  width   section arc length at the widest point; back: arc on the other side of the root
  env     beta exponents of the width along the root (0.5 round end, 1 pointed)
  turn    total turning of the widest section, radians
  g       0: every section bends alike; 1: every section turns by the same angle
  spiral  curvature runs from (1 - spiral) at the root lip to (1 + spiral) at the far lip
  tilt    rotation of the sections about the root, (mean, aft-to-fore change)
  sweep   (direction, amount): pushes the far lip that way, growing with the square of the arc
  thick   shell thickness at the widest point; lens: blade section instead of an even shell
"""

import math

UP = (0.0, 0.0, 60.0)
FORMS = ("water", "flight", "rest")

PLATES = {
    "water": {
        "portPetal": dict(
            root=[(-0.10, -2.50, -0.80), (-0.12, -1.10, -0.90), (-0.12, 1.10, -0.90), (-0.10, 2.50, -0.80)],
            focus=UP, across=(-1, 0, 0), width=3.75, back=0.0, env=(0.62, 0.62),
            turn=3.65, g=0.45, spiral=0.30, tilt=(-0.10, 0.0), thick=0.024, thick_taper=0.3,
            sweep=((0, 0, 0), 0.0), lens=False,
        ),
        "starboardPetal": dict(
            root=[(0.09, -2.38, -0.82), (0.10, -1.05, -0.90), (0.10, 1.05, -0.90), (0.09, 2.38, -0.82)],
            focus=UP, across=(1, 0, 0), width=2.55, back=0.0, env=(0.62, 0.62),
            turn=0.92, g=0.45, spiral=0.55, tilt=(-0.12, 0.0), thick=0.022, thick_taper=0.3,
            sweep=((0, 0, 0), 0.0), lens=False,
        ),
        "upperKeel": dict(
            root=[(0.0, -1.95, -1.03), (0.0, -0.75, -1.15), (0.0, 0.75, -1.15), (0.0, 1.95, -1.03)],
            focus=UP, across=(1, 0, 0), width=1.0, back=1.0, env=(0.5, 0.5),
            turn=0.42, g=0.0, spiral=0.0, tilt=(0.0, 0.0), thick=0.07, thick_taper=0.5,
            sweep=((0, 0, 0), 0.0), lens=True,
        ),
        "lowerKeel": dict(
            root=[(0.0, -1.78, -1.34), (0.0, -0.70, -1.45), (0.0, 0.70, -1.45), (0.0, 1.78, -1.34)],
            focus=UP, across=(1, 0, 0), width=0.88, back=0.88, env=(0.5, 0.5),
            turn=0.40, g=0.0, spiral=0.0, tilt=(0.0, 0.0), thick=0.065, thick_taper=0.5,
            sweep=((0, 0, 0), 0.0), lens=True,
        ),
    },
    "flight": {
        "portPetal": dict(
            root=[(-0.10, -0.80, -0.70), (-0.12, -0.20, -0.78), (-0.12, 0.80, -0.78), (-0.10, 1.45, -0.70)],
            focus=UP, across=(-1, 0, 0), width=4.75, back=0.0, env=(0.55, 0.95),
            turn=0.88, g=0.0, spiral=0.85, tilt=(-0.05, 0.0), thick=0.024, thick_taper=0.3,
            sweep=((0, -1, 0), 0.20), lens=False,
        ),
        "starboardPetal": dict(
            root=[(0.10, -0.80, -0.72), (0.12, -0.20, -0.80), (0.12, 0.80, -0.80), (0.10, 1.47, -0.72)],
            focus=UP, across=(1, 0, 0), width=4.55, back=0.0, env=(0.55, 0.95),
            turn=0.50, g=0.0, spiral=0.85, tilt=(-0.05, 0.0), thick=0.022, thick_taper=0.3,
            sweep=((0, -1, 0), 0.20), lens=False,
        ),
        "upperKeel": dict(
            root=[(0.0, -1.44, -1.00), (0.0, -1.0, -1.06), (0.0, -0.36, -1.06), (0.0, 0.08, -1.00)],
            focus=UP, across=(1, 0, 0), width=1.05, back=1.05, env=(0.5, 0.5),
            turn=0.30, g=0.0, spiral=0.0, tilt=(0.0, 0.0), thick=0.06, thick_taper=0.5,
            sweep=((0, 0, 0), 0.0), lens=True,
        ),
        "lowerKeel": dict(
            root=[(0.0, -1.35, -1.24), (0.0, -0.98, -1.29), (0.0, -0.38, -1.29), (0.0, -0.01, -1.24)],
            focus=UP, across=(1, 0, 0), width=0.92, back=0.92, env=(0.5, 0.5),
            turn=0.28, g=0.0, spiral=0.0, tilt=(0.0, 0.0), thick=0.055, thick_taper=0.5,
            sweep=((0, 0, 0), 0.0), lens=True,
        ),
    },
    "rest": {
        "portPetal": dict(
            root=[(-0.035, -1.00, 0.02), (-0.035, -1.00, -1.10), (-0.035, 1.03, -1.10), (-0.035, 1.03, 0.02)],
            focus=(0.0, 0.0, 0.25), across=(-1, 0, 0), width=3.0, back=0.0, env=(1.0, 1.0),
            turn=2.86, g=1.0, spiral=-0.15, tilt=(-0.02, 0.10), thick=0.024, thick_taper=0.3,
            sweep=((0, 0, 0), 0.0), lens=False,
        ),
        "starboardPetal": dict(
            root=[(0.035, -1.00, 0.02), (0.035, -1.00, -1.10), (0.035, 1.03, -1.10), (0.035, 1.03, 0.02)],
            focus=(0.0, 0.0, 0.25), across=(1, 0, 0), width=2.8, back=0.0, env=(1.0, 1.0),
            turn=2.86, g=1.0, spiral=-0.15, tilt=(-0.02, 0.10), thick=0.022, thick_taper=0.3,
            sweep=((0, 0, 0), 0.0), lens=False,
        ),
        "upperKeel": dict(
            root=[(0.0, -0.82, -0.99), (0.0, -0.30, -1.06), (0.0, 0.30, -1.06), (0.0, 0.82, -0.99)],
            focus=UP, across=(1, 0, 0), width=0.715, back=0.715, env=(0.5, 0.5),
            turn=0.55, g=0.0, spiral=0.0, tilt=(0.0, 0.0), thick=0.06, thick_taper=0.5,
            sweep=((0, 0, 0), 0.0), lens=True,
        ),
        "lowerKeel": dict(
            root=[(0.0, -0.72, -1.25), (0.0, -0.27, -1.31), (0.0, 0.27, -1.31), (0.0, 0.72, -1.25)],
            focus=UP, across=(1, 0, 0), width=0.625, back=0.625, env=(0.5, 0.5),
            turn=0.52, g=0.0, spiral=0.0, tilt=(0.0, 0.0), thick=0.055, thick_taper=0.5,
            sweep=((0, 0, 0), 0.0), lens=True,
        ),
    },
}

# Half-way forms: start from the plain average of the numbers, then correct
# what the average gets wrong (a plate that would graze another, or a curl that
# would read as limp half way).
MID_FIX = {
    ("water", "flight"): {},
    ("flight", "rest"): {},
    ("rest", "water"): {},
}
