"""Judge a render without ears.

  python scripts/music/judge.py pieces <work dir>      loudness, silence, density, low end, clicks per render
  python scripts/music/judge.py themes <work dir>      each candidate's solo: pitch against what was written
  python scripts/music/judge.py loops <work dir>       seams of the rendered loops, and how the count drifts
  python scripts/music/judge.py mp3 <public dir>       the shipped files, decoded as a browser would
"""

from __future__ import annotations

import argparse
import glob
import json
import os
import subprocess

import numpy as np
from scipy.io import wavfile
from scipy.signal import stft

import hall
import world1
from render import PAD
from sampler import SR, detect_f0
from score import seq


def load(path):
    sr, x = wavfile.read(path)
    assert sr == SR
    return x.astype(np.float32)


def momentary(x, win=0.5, hop=0.25):
    blk, h = int(win * SR), int(hop * SR)
    return np.array([hall.lufs(x[i:i + blk]) for i in range(0, len(x) - blk, h)])


def bands(x):
    """Energy share per band, dB relative to the total."""
    f, _, Z = stft(x.mean(1), SR, nperseg=16384, noverlap=8192)
    p = (np.abs(Z) ** 2).mean(1)
    edges = [16, 40, 80, 160, 320, 640, 1280, 2560, 5120, 10240, 16000]
    return {f'{a}': 10 * np.log10(p[(f >= a) & (f < b)].sum() / p.sum() + 1e-12) for a, b in zip(edges, edges[1:])}


def clicks(x):
    """Sample-to-sample jumps far above the local high-frequency level, away from the file edges."""
    d = np.abs(np.diff(hall.highpass(x, 6000, order=4), axis=0)).max(1)
    w = int(0.05 * SR)
    local = np.convolve(d, np.ones(w) / w, mode='same') + 1e-6
    idx = np.nonzero((d / local > 25) & (d > 0.02))[0]
    return idx[(idx > 0.01 * SR) & (idx < len(d) - 0.01 * SR)] / SR


def pieces(work):
    names = [f'{p.key}.wav' for p in world1.candidates()] + [f'stem-{p.key}.wav' if p.loop else f'cue-{p.key}.wav' for p in world1.world()]
    for f in [os.path.join(work, n) for n in names + ['world-1-journey.wav']]:
        x = load(f)
        if 'stem-' in f:
            x = x[PAD:-PAD]
        m = momentary(x)
        quiet = np.mean(m < -45) * 100
        st = np.array([hall.lufs(x[i:i + 3 * SR]) for i in range(0, max(1, len(x) - 3 * SR), 6 * SR)])
        b = bands(x)
        print(f'{os.path.basename(f)}: {len(x) / SR:.1f}s  {hall.lufs(x):.1f} LUFS  peak {hall.true_peak_db(x):.1f} dBTP  '
              f'below -45 LUFS {quiet:.0f}% of the time  clicks {len(clicks(x))}')
        print('   3 s loudness every 6 s:', ' '.join(f'{v:.0f}' for v in st))
        print('   band dB:', ' '.join(f'{k}:{v:.0f}' for k, v in b.items()))


def themes(work):
    """The solo opens each candidate at 1 s, 60 to the minute: track the pitch in the body of every note."""
    for key, text in world1.SOLO.items():
        x = load(os.path.join(work, f'{key}.wav'))
        lead = int(0.25 * SR)  # one-shots begin a quarter second before their first beat
        errs = []
        for e in seq(text, 1.0):
            # Just after the strike, before the last note's ring and the room take over.
            a = lead + int((e.beat + 0.12) * SR)
            f0 = detect_f0(x[a:a + 4096], 100, 1200)
            d = 69 + 12 * np.log2(f0 / 440) - e.midi
            d -= 12 * round(d / 12)  # a piano's octave partial may win: the pitch class is what matters
            errs.append(d * 100)
        print(f'{key}: solo notes {len(errs)}, cents from written', ' '.join(f'{v:+.0f}' for v in errs))


def loops(work):
    stems = [os.path.join(work, f'stem-{p.key}.wav') for p in world1.world() if p.loop]
    for f in stems:
        x = load(f)
        body = x[PAD:-PAD]
        jump = np.abs(body[0] - body[-1]).max()
        step = np.percentile(np.abs(np.diff(body, axis=0)).max(1), 99.9)
        print(f'{os.path.basename(f)}: {len(body) / SR:.2f}s  wrap jump {jump:.4f} vs 99.9% step {step:.4f}')
    # The count against the run's beat: how far each tick falls from the nearest beat over ten minutes.
    tick, beat = 2.43, 60 / 84
    t = np.arange(0, 600, tick)
    off = np.abs(((t + beat / 2) % beat) - beat / 2) * 1000
    print(f'count vs run beat over 10 min: ticks within 30 ms of a beat {np.mean(off < 30) * 100:.0f}%, '
          f'median distance {np.median(off):.0f} ms')
    lens = [len(load(f)) - 2 * PAD for f in stems if 'count' not in f]
    from math import gcd
    from functools import reduce
    cs = [round(n / SR * 100) for n in lens]
    lcm = reduce(lambda a, b: a * b // gcd(a, b), cs) / 100
    print(f'hum, explore, before and run all realign every {lcm / 3600:.1f} hours')


def mp3(public):
    man = json.load(open(os.path.join(public, 'manifest.json')))
    pad = man['pad']
    total = 0
    for s in man['stems'].values():
        f = os.path.join(public, s['file'])
        total += os.path.getsize(f)
        raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', f, '-f', 'f32le', '-ac', '2', '-'], capture_output=True, check=True).stdout
        y = np.frombuffer(raw, np.float32).reshape(-1, 2)
        n = s['loopSamples']
        w = y[pad:pad + n]
        jump = np.abs(w[0] - w[-1]).max()
        step = np.percentile(np.abs(np.diff(w, axis=0)).max(1), 99.9)
        print(f'{s["file"]}: decoded {len(y) - (n + 2 * pad):+d} samples vs loop+pads, wrap jump {jump:.4f} vs 99.9% step {step:.4f}, '
              f'{os.path.getsize(f) / 1e3:.0f} kB')
    for s in man['oneShots'].values():
        total += os.path.getsize(os.path.join(public, s['file']))
    print(f'total audio {total / 1e6:.2f} MB')


def main():
    p = argparse.ArgumentParser()
    p.add_argument('what', choices=['pieces', 'themes', 'loops', 'mp3'])
    p.add_argument('path')
    a = p.parse_args()
    {'pieces': pieces, 'themes': themes, 'loops': loops, 'mp3': mp3}[a.what](a.path)


if __name__ == '__main__':
    main()
