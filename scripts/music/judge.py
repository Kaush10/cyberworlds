"""Judge a render without ears: loudness arc, spectral balance, clicks, harmony against the chart,
onset timing against the score, and the seam of every loop.

  python scripts/music/judge.py sketch <wav> --theme N
  python scripts/music/judge.py loops <dir with stem-*.wav>
"""

from __future__ import annotations

import argparse
import glob
import os

import numpy as np
from scipy.io import wavfile
from scipy.signal import stft

import hall
from compose import THEMES
from render import PAD, bends
from sampler import SR
from score import Clock


def load(path):
    sr, x = wavfile.read(path)
    assert sr == SR
    return x.astype(np.float32)


def short_term(x, win=3.0, hop=1.0):
    out = []
    for i in range(0, max(1, len(x) - int(win * SR)), int(hop * SR)):
        out.append(hall.lufs(x[i:i + int(win * SR)]))
    return np.array(out)


def bands(x):
    """Energy share per octave band, as dB relative to the total."""
    m = x.mean(1)
    f, _, Z = stft(m, SR, nperseg=8192, noverlap=4096)
    p = (np.abs(Z) ** 2).mean(1)
    edges = [20, 60, 120, 250, 500, 1000, 2000, 4000, 8000, 16000]
    tot = p.sum()
    return {f'{a}-{b}': 10 * np.log10(p[(f >= a) & (f < b)].sum() / tot + 1e-12) for a, b in zip(edges, edges[1:])}


def clicks(x):
    """Sample-to-sample jumps far above the local high-frequency level."""
    d = np.abs(np.diff(hall.highpass(x, 6000, order=4), axis=0)).max(1)
    w = int(0.05 * SR)
    local = np.convolve(d, np.ones(w) / w, mode='same') + 1e-6
    ratio = d / local
    idx = np.nonzero((ratio > 25) & (d > 0.02))[0]
    idx = idx[(idx > 0.01 * SR) & (idx < len(d) - 0.01 * SR)]  # filter start-up at the file edges is not a click
    return idx / SR


def chroma(x, hop=2048):
    m = x.mean(1)
    f, t, Z = stft(m, SR, nperseg=8192, noverlap=8192 - hop)
    mag = np.abs(Z)
    keep = (f > 70) & (f < 2500)
    pcs = (np.round(12 * np.log2(f[keep] / 440)) + 69) % 12
    C = np.zeros((12, mag.shape[1]))
    for pc in range(12):
        C[pc] = mag[keep][pcs == pc].sum(0)
    return t, C


def harmony_report(x, theme, clock):
    """Per chord span: share of pitch-class energy that belongs to the chord or the tune at that time."""
    t, C = chroma(x)
    mel = theme.melody()
    scores, worst = [], []
    for b, w, c in theme.chart.spans():
        s0, s1 = clock.sec(b) + 0.4, clock.sec(b + w)
        sel = (t >= s0) & (t < s1)
        if not sel.any():
            continue
        e = C[:, sel].sum(1)
        allowed = set(c.tones) | {c.bass}
        allowed |= {int(m.midi) % 12 for m in mel if m.beat < b + w and m.beat + m.dur > b}
        share = e[list(allowed)].sum() / (e.sum() + 1e-9)
        scores.append(share)
        out_pc = [i for i in np.argsort(e)[::-1][:3] if i not in allowed]
        worst.append((share, theme.chart.bars[int(b // theme.meter)], b // theme.meter + 1, out_pc))
    worst.sort()
    return float(np.mean(scores)), worst[:4]


def onset_report(x, theme, clock, start_sec=0.0):
    """Onsets found in the audio against the nearest written note start: the spread is the human feel."""
    m = x.mean(1)
    f, t, Z = stft(m, SR, nperseg=1024, noverlap=1024 - 256)
    mag = np.log1p(np.abs(Z) * 100)
    flux = np.maximum(0, np.diff(mag, axis=1)).sum(0)
    flux = (flux - np.median(flux)) / (np.std(flux) + 1e-9)
    peaks = [i for i in range(2, len(flux) - 2) if flux[i] > 2.0 and flux[i] == flux[i - 2:i + 3].max()]
    found = t[1:][peaks] - start_sec
    written = np.array(sorted({round(clock.sec(e.beat), 4) for e in theme.melody()}))
    devs = []
    for o in found:
        k = np.argmin(np.abs(written - o))
        if abs(written[k] - o) < 0.12:
            devs.append(o - written[k])
    devs = np.array(devs)
    return len(found), len(devs), float(np.median(devs) * 1000) if len(devs) else 0, float(np.std(devs) * 1000) if len(devs) else 0


def seam(x, n):
    """Compare the wrap point of a loop to ordinary neighbouring samples."""
    body = x[PAD:PAD + n]
    jump = np.abs(body[0] - body[-1]).max()
    typical = np.percentile(np.abs(np.diff(body, axis=0)).max(1), 99.9)
    # Spectral change across the seam, against the median change across the whole loop.
    def frame(a):
        return np.abs(np.fft.rfft(a.mean(1) * np.hanning(len(a))))
    w = 2048
    across = np.linalg.norm(frame(np.concatenate([body[-w // 2:], body[:w // 2]])) - frame(body[-w:]))
    ordinary = np.median([np.linalg.norm(frame(body[i:i + w]) - frame(body[i - w:i])) for i in range(w, n - w, n // 40)])
    return float(jump), float(typical), float(across / (ordinary + 1e-9))


def main():
    p = argparse.ArgumentParser()
    p.add_argument('what', choices=['sketch', 'loops', 'mp3'])
    p.add_argument('path')
    p.add_argument('--theme', type=int, default=1)
    a = p.parse_args()
    if a.what == 'sketch':
        t = THEMES[a.theme - 1]
        bars = len(t.chart.bars)
        clock = Clock(t.bpm, bars * t.meter, bends(t, bars, 1, True))
        x = load(a.path)
        st = short_term(x)
        print(f'{os.path.basename(a.path)}  integrated {hall.lufs(x):.1f} LUFS, true peak {hall.true_peak_db(x):.1f} dBTP')
        print('  short-term LUFS every 6 s:', ' '.join(f'{v:.0f}' for v in st[::6]))
        print('  loudness range (10-95%):', f'{np.percentile(st[st > -60], 95) - np.percentile(st[st > -60], 10):.1f} LU')
        print('  octave balance dB:', ' '.join(f'{k}:{v:.0f}' for k, v in bands(x).items()))
        c = clicks(x)
        print('  click candidates:', len(c), [round(v, 2) for v in c[:8]])
        h, worst = harmony_report(x, t, clock)
        print(f'  harmony: {h * 100:.0f}% of pitch energy on chord or tune tones; weakest spans:',
              [(f'bar {int(b)} {s}', f'{v * 100:.0f}%', [int(o) for o in out]) for v, s, b, out in worst])
        nf, nm, med, sd = onset_report(x, t, clock)
        print(f'  onsets: {nf} found, {nm} near a written melody note, median offset {med:+.0f} ms, spread {sd:.0f} ms')
    elif a.what == 'mp3':
        mp3_report(a.path)
    else:
        for f in sorted(glob.glob(os.path.join(a.path, 'stem-*.wav'))):
            x = load(f)
            n = len(x) - 2 * PAD
            jump, typical, flux = seam(x, n)
            print(f'{os.path.basename(f)}: {n / SR:.3f}s  seam jump {jump:.4f} vs 99.9% step {typical:.4f}; '
                  f'spectral change across seam {flux:.2f}x ordinary; {hall.lufs(x):.1f} LUFS; clicks {len(clicks(x))}')


def mp3_report(public):
    """Decode each shipped stem as a browser would and check the loop window against the file's own period."""
    import json
    import subprocess
    man = json.load(open(os.path.join(public, 'manifest.json')))
    n, pad = man['loopSamples'], man['pad']
    total = 0
    for s in man['stems'].values():
        f = os.path.join(public, s['file'])
        total += os.path.getsize(f)
        raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', f, '-f', 'f32le', '-ac', '2', '-'], capture_output=True, check=True).stdout
        y = np.frombuffer(raw, np.float32).reshape(-1, 2)
        extra = len(y) - (n + 2 * pad)
        # Periodicity: the pad after the loop must repeat the loop's start, wherever the decoder put the window.
        a, b = y[pad:pad + 4096], y[pad + n:pad + n + 4096]
        err = np.abs(a - b).max() / (np.abs(a).max() + 1e-9)
        w = y[pad:pad + n]
        jump = np.abs(w[0] - w[-1]).max()
        step = np.percentile(np.abs(np.diff(w, axis=0)).max(1), 99.9)
        print(f'{s["file"]}: decoded {len(y)} samples ({extra:+d} vs loop+pads), period error {err * 100:.1f}% of level, '
              f'wrap jump {jump:.4f} vs 99.9% step {step:.4f}, {os.path.getsize(f) / 1e3:.0f} kB')
    for c in man['cues'].values():
        total += os.path.getsize(os.path.join(public, c['file']))
    print(f'total audio {total / 1e6:.2f} MB')


if __name__ == '__main__':
    main()


def solo_report(path, theme_index=1):
    """Track the solo stem's pitch and onsets against the written tune of the loop."""
    from sampler import detect_f0
    t = THEMES[theme_index - 1]
    first, last = t.loop
    bars = last - first + 1
    x = load(path)
    n = len(x) - 2 * PAD
    body = x[PAD:PAD + n]
    raw = Clock(t.bpm, bars * t.meter, bends(t, bars, first, False))
    clock = Clock(t.bpm, bars * t.meter, bends(t, bars, first, False), seconds=n / SR)
    off = (first - 1) * t.meter
    errs, octave = [], 0
    for e in t.melody():
        if not (off <= e.beat < last * t.meter):
            continue
        s0, s1 = clock.sec(e.beat - off), clock.sec(e.beat - off + e.dur)
        mid = body[int((s0 + 0.35 * (s1 - s0)) * SR): int((s0 + 0.35 * (s1 - s0)) * SR) + 8192]
        if len(mid) < 4096:
            continue
        est = 69 + 12 * np.log2(detect_f0(mid, 150, 2500) / 440)
        d = est - e.midi
        if abs(abs(d) - 12) < 0.6:
            octave += 1
        else:
            errs.append(d * 100)
    errs = np.array(errs)
    print(f'solo pitch: {len(errs)} notes, median {np.median(errs):+.0f} cents, 90% within {np.percentile(np.abs(errs), 90):.0f} cents, '
          f'octave slips {octave}, worst {errs[np.argmax(np.abs(errs))]:+.0f} cents')
    _ = raw
