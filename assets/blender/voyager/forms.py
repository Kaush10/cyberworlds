"""The numbers of the Voyager's three forms, and of the half-way forms between them.

Each plate is described by shell.py. Keys:
  spine   Bezier control points of the line the leaf is laid along, u = 0 at its root
  focus   the point each section bends toward, a Bezier of its own along the spine
  width   arc length of the widest section
  share   how much of that lies on the side of tangent x focus, 0 to 1
  env     beta exponents of the width along the spine, root then tip (0.5 round, 1 pointed)
  turn    total turning of the widest section, radians
  g       0: every section bends alike; 1: every section turns by the same angle
  spiral  curvature runs from (1 - spiral) at one lip to (1 + spiral) at the other
  lean    rotation of the sections about the spine, radians, a Bezier along it
  thick   shell thickness at the widest point; lens: blade section instead of an even shell
"""

UP = [(0.0, 0.0, 60.0)] * 2
CORE = [(0.0, 0.0, 0.05)] * 2
FORMS = ("water", "flight", "rest")


def petal(**over):
    return {**dict(g=0.45, spiral=0.0, thick=0.05, thick_taper=0.45, lens=False), **over}


def keel(**over):
    return {**dict(focus=UP, share=0.5, g=0.0, spiral=0.0, lean=[0.0, 0.0], thick_taper=0.5, lens=True), **over}


PLATES = {
    # A tall crescent to port that hooks over the core, and one long blade that runs forward to starboard.
    "water": {
        "portPetal": petal(
            spine=[(-0.30, -1.95, -0.72), (-1.35, -1.65, -1.02), (-2.35, -0.50, 0.05), (-1.65, 0.50, 2.10), (0.22, 0.68, 1.68)],
            focus=CORE, width=2.10, share=0.5, env=(0.85, 0.55), turn=1.55, lean=[0.10, -0.25, -0.45],
        ),
        "starboardPetal": petal(
            spine=[(-0.22, -2.42, -0.94), (0.36, -1.50, -0.98), (1.25, -0.20, -0.98), (2.00, 1.40, -0.45), (2.20, 2.55, 0.40)],
            focus=[(0.0, 0.0, 3.0), (0.6, 1.0, 3.0)], width=1.55, share=0.5, env=(0.95, 0.5), turn=1.15, lean=[0.10, 0.1, 0.25],
        ),
        "upperKeel": keel(
            spine=[(-0.45, -2.05, -1.14), (-0.25, -0.9, -1.30), (0.35, 0.8, -1.26), (1.10, 2.00, -0.96)],
            width=0.95, env=(0.5, 1.0), turn=0.6, thick=0.10,
        ),
        "lowerKeel": keel(
            spine=[(-0.38, -1.80, -1.42), (-0.15, -0.8, -1.56), (0.45, 0.8, -1.54), (1.30, 2.30, -1.16)],
            width=0.80, env=(0.5, 1.0), turn=0.55, thick=0.11,
        ),
    },
    # Two long blades that hang from the core and turn up at their tips, the port one harder; the keels trail as a tail.
    "flight": {
        "portPetal": petal(
            spine=[(0.24, 0.40, -0.80), (-1.70, 0.55, -1.05), (-3.10, 0.30, -0.55), (-4.30, -0.15, -0.75), (-4.47, -1.05, 1.15)],
            focus=UP, width=1.35, share=0.42, env=(0.5, 0.8), turn=0.75, lean=[0.0, 0.10, 0.25],
        ),
        "starboardPetal": petal(
            spine=[(-0.12, 0.12, -0.92), (1.75, 0.35, -1.18), (3.10, 0.20, -0.80), (4.20, -0.10, -0.90), (4.45, -0.85, 0.45)],
            focus=UP, width=1.25, share=0.58, env=(0.5, 0.8), turn=0.70, lean=[0.0, -0.10, -0.20],
        ),
        "upperKeel": keel(
            spine=[(-0.10, -2.25, -0.92), (-0.04, -1.4, -1.22), (0.04, -0.3, -1.26), (0.10, 0.45, -1.16)],
            width=0.88, env=(1.0, 0.5), turn=0.9, thick=0.09,
        ),
        "lowerKeel": keel(
            spine=[(0.12, -2.60, -1.16), (0.05, -1.5, -1.52), (-0.03, -0.4, -1.54), (-0.08, 0.25, -1.42)],
            width=0.66, env=(1.0, 0.5), turn=0.9, thick=0.10,
        ),
    },
    # A bud: the port petal is the larger and laps over at the crown; the seam aft stands open on the core.
    "rest": {
        "portPetal": petal(
            spine=[(0.00, -0.10, -0.86), (-1.00, -0.15, -0.90), (-1.45, 0.10, 0.45), (-0.75, 0.20, 1.40), (0.34, -0.10, 1.16)],
            focus=CORE, width=2.75, share=0.60, env=(0.62, 0.72), turn=2.45, g=0.6, lean=[0.0, 0.0, 0.0],
        ),
        "starboardPetal": petal(
            spine=[(0.16, -0.05, -0.85), (0.98, -0.15, -0.90), (1.34, 0.05, 0.20), (0.94, 0.15, 0.88), (0.30, 0.00, 0.86)],
            focus=CORE, width=2.45, share=0.40, env=(0.62, 0.75), turn=2.35, g=0.6, lean=[0.0, 0.0, 0.0],
        ),
        "upperKeel": keel(
            spine=[(-0.42, -0.85, -0.84), (-0.25, -0.35, -1.12), (0.20, 0.35, -1.10), (0.52, 0.92, -0.76)],
            width=0.72, env=(0.6, 0.9), turn=0.9, thick=0.09,
        ),
        "lowerKeel": keel(
            spine=[(-0.36, -0.72, -1.14), (-0.20, -0.3, -1.36), (0.24, 0.3, -1.35), (0.62, 0.98, -1.00)],
            width=0.56, env=(0.6, 1.0), turn=0.9, thick=0.10,
        ),
    },
}

# Half-way forms: start from the plain average of the numbers, then correct what the average gets wrong (a plate that
# would graze another, or a curl that would read as limp half way).
MID_FIX = {
    ("water", "flight"): {
        "portPetal": dict(focus=[(0.0, 0.0, 1.1), (0.9, 0.0, 1.3)]),
        "starboardPetal": dict(focus=[(0.0, 0.0, 3.0), (0.2, 0.0, 3.0)]),
    },
    ("flight", "rest"): {
        "portPetal": dict(focus=[(0.0, 0.0, 1.1), (0.9, 0.0, 1.1)]),
        "starboardPetal": dict(focus=[(0.0, 0.0, 1.1), (-0.9, 0.0, 1.1)]),
    },
    ("rest", "water"): {
        "portPetal": dict(spine=[(-0.17, -1.02, -0.68), (-1.18, -0.90, -0.84), (-1.90, -0.20, 0.27), (-1.20, 0.35, 1.76), (0.28, 0.29, 1.42)]),
        "upperKeel": dict(spine=[(-0.44, -1.45, -1.12), (-0.25, -0.62, -1.33), (0.28, 0.57, -1.30), (0.81, 1.46, -0.98)]),
        "lowerKeel": dict(spine=[(-0.37, -1.26, -1.39), (-0.18, -0.55, -1.58), (0.34, 0.55, -1.56), (0.96, 1.64, -1.20)]),
        "starboardPetal": dict(
            spine=[(-0.05, -1.24, -0.90), (0.95, -0.90, -1.06), (1.62, 0.05, -0.50), (1.75, 0.80, 0.30), (1.42, 1.25, 0.88)],
            focus=[(0.0, 0.0, 0.6), (0.2, 0.2, 0.9)],
        ),
    },
}
