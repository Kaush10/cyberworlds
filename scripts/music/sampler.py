"""A small offline sampler: sampled notes, velocity layers, round robins, legato and releases.

Each instrument is a folder of recorded notes. On first use every file is trimmed, measured for pitch and
loudness, and cached, so a render reads numbers rather than guessing from file names.
"""

from __future__ import annotations

import glob
import os
import re
from dataclasses import dataclass, field

import numpy as np
from scipy.io import wavfile

SR = 44100
NOTE_RE = re.compile(r'(?<![A-Za-z])([A-G])(#|b)?(-?\d)(?![\d])')
PCS = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def name_midi(path: str) -> int | None:
    m = NOTE_RE.search(os.path.basename(path))
    if not m:
        return None
    pc = PCS[m.group(1)] + (1 if m.group(2) == '#' else -1 if m.group(2) == 'b' else 0)
    return 12 * (int(m.group(3)) + 1) + pc


def read(path: str) -> np.ndarray:
    sr, x = wavfile.read(path)
    assert sr == SR, path
    if x.dtype == np.int16:
        x = x.astype(np.float32) / 32768
    elif x.dtype == np.int32:
        x = x.astype(np.float32) / 2147483648
    else:
        x = x.astype(np.float32)
    if x.ndim == 1:
        x = np.stack([x, x], 1)
    return x[:, :2]


def detect_f0(x: np.ndarray, lo=40.0, hi=2500.0) -> float:
    """Autocorrelation pitch of the steady part of a note, refined by parabolic interpolation."""
    m = x.mean(1)
    n = len(m)
    seg = m[int(n * 0.15): int(n * 0.15) + 8192]
    if len(seg) < 4096:
        seg = m[: min(n, 8192)]
    seg = (seg - seg.mean()) * np.hanning(len(seg))
    spec = np.fft.rfft(seg, 2 * len(seg))
    ac = np.fft.irfft(np.abs(spec) ** 2)[: len(seg)]
    ac /= ac[0] + 1e-12
    a, b = int(SR / hi), int(SR / lo)
    lag = a + int(np.argmax(ac[a:b]))
    # Prefer the shortest lag whose peak is nearly as strong: avoids octave-low errors.
    best = ac[lag]
    for k in range(2, 6):
        cand = int(round(lag / k))
        if cand < a:
            break
        w = ac[max(a, cand - 3): cand + 4]
        if len(w) and w.max() > 0.85 * best:
            lag = max(a, cand - 3) + int(np.argmax(w))
    if 1 <= lag < len(ac) - 1:
        y0, y1, y2 = ac[lag - 1], ac[lag], ac[lag + 1]
        lag = lag + 0.5 * (y0 - y2) / (y0 - 2 * y1 + y2 + 1e-12)
    return SR / lag


@dataclass
class Sample:
    path: str
    note: float  # sounding pitch in MIDI, fractional
    layer: int
    data: np.ndarray
    level: float  # RMS of the body, used to even out recordings


@dataclass
class Instrument:
    name: str
    samples: list[Sample]
    sustained: bool
    layers: int
    attack_skip: float = 0.0  # seconds trimmed from a legato note's sample
    lag: float = 0.0  # how late the sound speaks after the written time; played early by this much
    max_shift: float = 4.0
    last: dict = field(default_factory=dict)

    def choose(self, midi: float, vel: float, rng: np.random.Generator) -> Sample:
        layer = min(self.layers - 1, int(vel * self.layers)) if self.layers > 1 else 0
        pool = self.samples
        # The nearest recording wins; a missing dynamic layer costs as much as two semitones of transposition.
        d = np.array([abs(s.note - midi) + 2.0 * abs(s.layer - layer) for s in pool])
        near = d.min()
        cands = [s for s, di in zip(pool, d) if di <= near + 0.01]
        # Round robins share a note; with one take, a neighbour a tone away stands in now and then.
        if len(cands) == 1:
            alt = [s for s, di in zip(pool, d) if di <= near + 2.1 and abs(s.note - midi) <= self.max_shift
                   and s is not cands[0] and s.layer == cands[0].layer]
            if alt and rng.random() < 0.35:
                cands = cands + alt[:1]
        key = round(midi)
        prev = self.last.get(key)
        if len(cands) > 1 and prev is not None:
            cands = [c for c in cands if c is not prev] or cands
        s = cands[int(rng.integers(len(cands)))]
        self.last[key] = s
        return s


def _layer_token(path: str) -> str:
    # Case matters: dynamics are written in lower case, note names in upper case (`_f1.wav` is forte, `_F2_` is a note).
    b = os.path.basename(path)
    for pat in [r'_(ppp|pp|p|mp|mf|f|ff|fff)\d*(?:_|\.)', r'_v(\d)', r'_vl(\d)', r'_(quiet|medium|loud)']:
        m = re.search(pat, b)
        if m:
            return m.group(1)
    return '0'


ORDER = {'ppp': 0, 'pp': 1, 'p': 2, 'mp': 3, 'mf': 4, 'f': 5, 'ff': 6, 'fff': 7, 'quiet': 0, 'medium': 1, 'loud': 2}


def load_instrument(root: str, name: str, pattern: str, cache: str, sustained: bool, trust_names=False,
                    exclude: str | None = None, **kw) -> Instrument:
    files = sorted(glob.glob(os.path.join(root, pattern), recursive=True))
    if exclude:
        files = [f for f in files if not re.search(exclude, f)]
    assert files, (name, pattern)
    tokens = sorted({_layer_token(f) for f in files}, key=lambda t: ORDER.get(t, int(t) if t.isdigit() else 0))
    samples = []
    ests = []
    os.makedirs(cache, exist_ok=True)
    for f in files:
        key = os.path.join(cache, re.sub(r'[^A-Za-z0-9]+', '_', os.path.relpath(f, root)) + '.npz')
        if os.path.exists(key):
            z = np.load(key)
            data, note, level = z['data'], float(z['note']), float(z['level'])
        else:
            x = read(f)
            env = np.abs(x).max(1)
            peak = env.max() + 1e-9
            start = int(np.argmax(env > peak * 0.02))
            start = max(0, start - int(0.004 * SR))
            # Trim the tail where it has died to silence.
            above = np.nonzero(env > peak * 0.0008)[0]
            end = int(above[-1]) + 1 if len(above) else len(x)
            x = x[start:end]
            fade = min(len(x), int(0.05 * SR))
            x[-fade:] *= np.linspace(1, 0, fade)[:, None] ** 2
            nm = name_midi(f)
            note = float(nm) if nm is not None else 60.0
            est = np.nan
            if not trust_names and nm is not None:
                f0 = detect_f0(x)
                est = 69 + 12 * np.log2(max(f0, 1.0) / 440)
            body = x[: int(1.2 * SR)]
            level = float(np.sqrt(np.mean(body ** 2)) + 1e-9)
            data = x.astype(np.float32)
            np.savez(key, data=data, note=note, level=level, est=est)
        z_est = float(np.load(key)['est']) if 'est' in np.load(key).files else np.nan
        samples.append(Sample(f, note, tokens.index(_layer_token(f)), data, level))
        ests.append(z_est)
    # Libraries disagree about octave numbering. Take the octave most files agree on, then fine-tune each
    # file by its measured pitch only where the measurement agrees with that octave.
    named = [(s, e) for s, e in zip(samples, ests) if np.isfinite(e)]
    if named:
        k = int(np.median([round((e - s.note) / 12) for s, e in named]))
        for s, e in zip(samples, ests):
            s.note += 12 * k
            if np.isfinite(e) and abs(e - s.note) < 0.45:
                s.note = e
    return Instrument(name, samples, sustained, len(tokens), **kw)


def shift(x: np.ndarray, ratio: float, n: int, offset: float = 0.0) -> np.ndarray:
    """Read `n` output samples from `x` at `ratio` speed (cubic interpolation), from input position `offset`."""
    pos = offset + np.arange(n) * ratio
    pos = pos[pos < len(x) - 3]
    i = pos.astype(np.int64)
    t = (pos - i)[:, None]
    xm1 = x[np.maximum(i - 1, 0)]
    x0, x1, x2 = x[i], x[i + 1], x[i + 2]
    out = x0 + 0.5 * t * (x1 - xm1 + t * (2 * xm1 - 5 * x0 + 4 * x1 - x2 + t * (3 * (x0 - x1) + x2 - xm1)))
    return out.astype(np.float32)


def extend(x: np.ndarray, n: int, rng: np.random.Generator, xfade: float = 0.45) -> np.ndarray:
    """Lengthen a sustained note by crossfading pieces of its steady middle, so long chords never run dry."""
    if len(x) >= n:
        return x
    a, b = int(len(x) * 0.3), int(len(x) * 0.8)
    xf = int(xfade * SR)
    if b - a < 3 * xf:
        xf = max(64, (b - a) // 3)
    out = np.zeros((n + xf, 2), np.float32)
    cut = b - xf
    out[:cut] = x[:cut]
    pos = cut
    up = np.sin(np.linspace(0, np.pi / 2, xf))[:, None].astype(np.float32)
    down = np.cos(np.linspace(0, np.pi / 2, xf))[:, None].astype(np.float32)
    out[pos:pos + xf] = x[cut:cut + xf] * down
    while pos < n:
        seglen = int(rng.integers(max(xf * 2, (b - a) // 2), b - a))
        s = int(rng.integers(a, max(a + 1, b - seglen)))
        seg = x[s:s + seglen].copy()
        seg[:xf] *= up
        seg[-xf:] *= down
        m = min(len(seg), len(out) - pos)
        out[pos:pos + m] += seg[:m]
        pos += seglen - xf
    return out[:n]


def env_curve(n: int, points: list[tuple[float, float]]) -> np.ndarray:
    """Piecewise-linear envelope over n samples from (seconds, gain) points."""
    t = np.arange(n) / SR
    xs, ys = zip(*points)
    return np.interp(t, xs, ys).astype(np.float32)


def render_note(inst: Instrument, midi: float, vel: float, dur: float, rng: np.random.Generator, *,
                legato_in=False, release=None, swell=0.0, bright=1.0, slow=0) -> np.ndarray:
    """One performed note as a stereo buffer. `dur` is the held time in seconds before the release begins.

    `slow` plays a recording `slow` octaves above at a fraction of its speed: the same pitch, but the bow,
    the vibrato and the breath all stretched, as if the instrument were the size of the place.
    """
    s = inst.choose(midi + 12 * slow, vel, rng)
    ratio = 2 ** ((midi - s.note) / 12)
    # Recordings are evened out, then the performed dynamic sets the level: about 26 dB from pp to ff.
    gain = (0.1 / s.level) * 10 ** ((-26 * (1 - vel) ** 1.15) / 20)
    if release is None:
        release = 0.5 if inst.sustained else 3.0
    offset = inst.attack_skip * SR if legato_in else 0.0
    if inst.sustained:
        need = int((dur + release) * SR * ratio + offset) + 16
        src = extend(s.data, need, rng)
        n = int((dur + release) * SR)
        y = shift(src, ratio, n, offset)
        n = len(y)
        att = 0.09 if legato_in else (0.01 + 0.18 * (1 - vel) ** 2)
        pts = [(0, 0.0 if att > 0.012 else 1.0), (att, 1.0)]
        if swell and dur > 1.0:
            pts += [(dur * 0.45, 1 + swell), (dur, 1 - swell * 0.4)]
        else:
            pts += [(dur, 1.0)]
        e = env_curve(n, pts)
        k = np.clip((np.arange(n) / SR - dur) / release, 0, 1)
        e *= ((1 - k) ** 2.2).astype(np.float32)
    else:
        n = int(min((dur + release) * SR, len(s.data) / ratio - 4))
        y = shift(s.data, ratio, n)
        n = len(y)
        e = np.ones(n, np.float32)
        hold = int(dur * SR)
        if hold < n:
            k = np.clip((np.arange(n - hold)) / (release * SR), 0, 1)
            e[hold:] = (1 - k) ** 2
    y = y * (e[:, None] * gain)
    if bright < 1.0:
        y = one_pole_lp(y, 2000 + 16000 * bright)
    return y


def one_pole_lp(y: np.ndarray, hz: float) -> np.ndarray:
    from scipy.signal import lfilter
    a = np.exp(-2 * np.pi * hz / SR)
    return lfilter([1 - a], [1, -a], y, axis=0).astype(np.float32)
