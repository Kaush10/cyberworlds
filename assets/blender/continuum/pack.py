"""All parts of the world in one file the page reads: python assets/blender/continuum/pack.py"""
import gzip
import json

import numpy as np

from store import ROOT, WORK

out, table, at = [], {}, 0
for f in sorted((WORK / "parts").glob("*.npz")):
    with np.load(f) as z:
        for k in z.files:
            a = np.ascontiguousarray(z[k])
            # The bytes of each size of digit lie together, which packs tighter.
            raw = np.frombuffer(a.tobytes(), np.uint8).reshape(-1, a.dtype.itemsize).T.tobytes()
            table[f.stem + "." + k] = [a.dtype.name, at, a.size]
            raw += b"\0" * (-len(raw) % 8)
            out.append(raw)
            at += len(raw)
head = json.dumps(table).encode()
head += b" " * (-len(head) % 8)
body = np.uint32([len(head), 0]).tobytes() + head + b"".join(out)
to = ROOT / "public" / "continuum" / "world.bin.gz"
to.write_bytes(gzip.compress(body, 9, mtime=0))
sizes = sorted(((v[2] * np.dtype(v[0]).itemsize, k) for k, v in table.items()), reverse=True)
print("%.2f MB, raw %.2f MB" % (to.stat().st_size / 1e6, len(body) / 1e6), [(k, round(s / 1e6, 2)) for s, k in sizes[:12]])
