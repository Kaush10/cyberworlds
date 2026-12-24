"""How much of a slow sideways move crawls or sparkles.

    python scripts/shimmer.py <slide.mp4> [...] [--box x0,y0,x1,y1]

The eye drifts a fraction of a pixel a frame, so a smooth edge passes over a pixel in several small steps. A staircase
passes in one, and a speck comes and goes. This counts, in a mean frame, the pixels per million in the box (shares of the
frame; the whole frame when left out) that jump by more than a sixth of the whole range in one step, and those that jump
back within six frames.
"""
import subprocess
import sys

import numpy as np

args = sys.argv[1:]
box = (0.0, 0.0, 1.0, 1.0)
if '--box' in args:
    i = args.index('--box'); box = tuple(map(float, args[i + 1].split(','))); del args[i:i + 2]
for film in args:
    w, h = map(int, subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', film]).decode().strip().split(','))
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', film, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], capture_output=True, check=True).stdout
    frames = np.frombuffer(raw, np.uint8).reshape(-1, h, w)[:, int(box[1] * h):int(box[3] * h), int(box[0] * w):int(box[2] * w)].astype(np.int16)
    step = np.diff(frames, axis=0)
    up, down = step > 42, step < -42
    near = lambda m, i: m[i + 1:i + 7].any(axis=0)
    back = np.mean([((up[i] & near(down, i)) | (down[i] & near(up, i))).mean() for i in range(len(step) - 6)])
    print(f'{film}: per million pixels a frame, {1e6 * (up | down).mean():.0f} jump and {1e6 * back:.0f} jump back')
