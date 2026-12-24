"""Builds everything public/continuum holds but the skies, side by side: python assets/blender/continuum/build.py [land] [arc] [folk]"""
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).parent
STEPS = {"land": [["ground.py", "island"], ["ground.py", "near"]], "arc": [["arc.py", "0"], ["arc.py", "1"], ["fallen.py"]], "folk": [["folk.py"]]}


def run(jobs):
    going = [subprocess.Popen([sys.executable, str(HERE / j[0]), *j[1:]]) for j in jobs]
    if any(g.wait() for g in going):
        sys.exit("a step failed")


if __name__ == "__main__":
    t = time.time()
    want = sys.argv[1:] or list(STEPS)
    run([j for w in want for j in STEPS[w]])
    if "land" in want:
        run([["ground_mesh.py"], ["streams.py"]])
    run([["pack.py"]])
    print("%.0f s" % (time.time() - t))
