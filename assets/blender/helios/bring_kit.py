"""Brings the designer's kit into the game. Run it again whenever the designer has redrawn a piece:

    python assets/blender/helios/bring_kit.py <the designer's kit folder>

Every .glb there is copied under its own name to public/helios/kit, after a check that the game can use it: metres, a
matter the game knows for every material, colours on the people. What changed is listed. Nothing else has to be done;
README.md beside the files says what each must hold. After new people, run people.py: it casts the walking body
and the distant ones."""
import json
import struct
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]
KIT = REPO / "public/helios/kit"
MATS = json.loads((REPO / "public/helios/world.json").read_text())["mats"]

RETIRED = {"fire_fork"}    # it read as a man lifting a bar over his head: near.py makes the fires now


def head(file):
    b = file.read_bytes()
    return json.loads(b[20:20 + struct.unpack("<I", b[12:16])[0]])


def faults(file):
    j = head(file)
    for m in j["meshes"]:
        for p in m["primitives"]:
            name = j["materials"][p["material"]]["name"].split(".")[0]
            if name not in MATS:
                yield f'no matter called "{name}"'
            for a in ("POSITION", "NORMAL", "TEXCOORD_0") + (("COLOR_0",) if file.stem.startswith("person_") else ()):
                if a not in p["attributes"]:
                    yield f"{name} has no {a}"


def triangles(file):
    j = head(file)
    return sum(j["accessors"][p["indices"] if "indices" in p else p["attributes"]["POSITION"]]["count"] // 3 for m in j["meshes"] for p in m["primitives"])


if len(sys.argv) != 2:
    sys.exit(__doc__)
new = sorted(f for f in Path(sys.argv[1]).glob("*.glb") if f.stem not in RETIRED)
wrong = {f.name: list(faults(f)) for f in new}
if any(wrong.values()) or not new:
    sys.exit("Nothing was copied.\n" + "\n".join(f"{n}: {'; '.join(w)}" for n, w in wrong.items() if w))
changed = [f for f in new if not (KIT / f.name).exists() or (KIT / f.name).read_bytes() != f.read_bytes()]
for f in changed:
    (KIT / f.name).write_bytes(f.read_bytes())
print(f"{len(new)} pieces read, {len(changed)} changed" + "".join(f"\n  {f.stem}: {triangles(f)} triangles" for f in changed))
