"""What a body meets in the pieces of World VI's kit, cut from the pieces themselves. Plain Python with numpy:

    python assets/blender/helios/solids.py

Each piece the Voyager can touch is filled in voxels of its own fineness, hollows closed, and the voxels gathered into as
few boxes as cover them. Writes public/helios/solids.json: for each piece, centre and size of every box, in the piece's
own metres and the engine's axes (y up), as the page places it. A new piece in the kit needs this run again.
"""
import json
import struct
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
KIT = HERE.parents[2] / "public" / "helios" / "kit"
OUT = HERE.parents[2] / "public" / "helios" / "solids.json"

# Metres a voxel: fine where the Voyager goes in among it, coarse where it only meets the outside.
FINE = {"hammer_frame": 2.5, "hammer_anvil": 2.0, "hammer_ram": 2.0, "jaw_claw": 8.0, "jaw_ram": 6.0, "jaw_house": 10.0, "jaw_arm": 12.0,
        "block_fork": 8.0, "block_kiln": 8.0, "block_mast": 8.0, "block_shelf": 8.0, "block_yard": 8.0, "hoist": 1.5, "wagon_hot": 9.0, "wagon_cold": 9.0}


def triangles(path):
    """Every triangle of a .glb, as (n, 3, 3) points."""
    b = path.read_bytes()
    n = struct.unpack("<I", b[12:16])[0]
    doc = json.loads(b[20:20 + n])
    binary = b[20 + n + 8:]
    out = []

    def read(i, kind, width):
        a = doc["accessors"][i]
        v = doc["bufferViews"][a["bufferView"]]
        start = v.get("byteOffset", 0) + a.get("byteOffset", 0)
        return np.frombuffer(binary, kind, a["count"] * width, start).reshape(-1, width)

    for mesh in doc["meshes"]:
        for p in mesh["primitives"]:
            P = read(p["attributes"]["POSITION"], "<f4", 3)
            a = doc["accessors"][p["indices"]]
            I = read(p["indices"], {5125: "<u4", 5123: "<u2"}[a["componentType"]], 1).ravel()
            out.append(P[I.reshape(-1, 3)])
    return np.concatenate(out).astype(float)


def voxels(T, h):
    """Which cells of h metres the surface passes through or closes in, and where the grid begins."""
    lo = T.reshape(-1, 3).min(0) - h
    hi = T.reshape(-1, 3).max(0) + h
    shape = np.ceil((hi - lo) / h).astype(int) + 1
    grid = np.zeros(shape, bool)
    a, b, c = T[:, 0], T[:, 1], T[:, 2]
    longest = np.maximum.reduce([np.linalg.norm(b - a, axis=1), np.linalg.norm(c - b, axis=1), np.linalg.norm(a - c, axis=1)])
    for k in np.unique(np.ceil(longest / (h * 0.4)).astype(int)):
        sel = np.ceil(longest / (h * 0.4)).astype(int) == k
        u, v = np.meshgrid(np.arange(k + 1), np.arange(k + 1), indexing="ij")
        keep = u + v <= k
        u, v = u[keep] / max(k, 1), v[keep] / max(k, 1)
        P = a[sel, None] + (b[sel, None] - a[sel, None]) * u[None, :, None] + (c[sel, None] - a[sel, None]) * v[None, :, None]
        i = np.floor((P.reshape(-1, 3) - lo) / h).astype(int)
        grid[i[:, 0], i[:, 1], i[:, 2]] = True
    # What the outside air cannot reach is inside.
    out = np.zeros_like(grid)
    out[0, :, :] = out[-1, :, :] = out[:, 0, :] = out[:, -1, :] = out[:, :, 0] = out[:, :, -1] = True
    out &= ~grid
    while True:
        grown = out | (np.pad(out, 1)[2:, 1:-1, 1:-1] | np.pad(out, 1)[:-2, 1:-1, 1:-1] | np.pad(out, 1)[1:-1, 2:, 1:-1] | np.pad(out, 1)[1:-1, :-2, 1:-1] | np.pad(out, 1)[1:-1, 1:-1, 2:] | np.pad(out, 1)[1:-1, 1:-1, :-2])
        grown &= ~grid
        if (grown == out).all():
            break
        out = grown
    return ~out, lo


def gathered(grid, lo, h):
    """The fewest boxes, greedily: from each cell not yet covered, as far as it goes along x, then y, then z."""
    left = grid.copy()
    boxes = []
    X, Y, Z = grid.shape
    for i, j, k in zip(*np.nonzero(grid)):
        if not left[i, j, k]:
            continue
        i1 = i
        while i1 + 1 < X and left[i1 + 1, j, k]:
            i1 += 1
        j1 = j
        while j1 + 1 < Y and left[i:i1 + 1, j1 + 1, k].all():
            j1 += 1
        k1 = k
        while k1 + 1 < Z and left[i:i1 + 1, j:j1 + 1, k1 + 1].all():
            k1 += 1
        left[i:i1 + 1, j:j1 + 1, k:k1 + 1] = False
        a = lo + np.array([i, j, k]) * h
        b = lo + np.array([i1 + 1, j1 + 1, k1 + 1]) * h
        boxes.append([*((a + b) / 2), *(b - a)])
    return boxes


def main():
    out = {}
    for name, h in FINE.items():
        T = triangles(KIT / f"{name}.glb")
        grid, lo = voxels(T, h)
        boxes = gathered(grid, lo, h)
        out[name] = [[round(float(x), 2) for x in b] for b in boxes]
        print(f"{name}: {len(boxes)} boxes of {h} m")
    OUT.write_text(json.dumps(out, separators=(",", ":")))


if __name__ == "__main__":
    main()
