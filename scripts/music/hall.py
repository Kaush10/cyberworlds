"""The room and the desk: seating, early reflections, a long hall, tape colour and loudness.

Every buffer here may be circular: `fold` wraps whatever rings past the loop's end back onto its start,
so a stem loops with its own reverb tail already sounding under the downbeat.
"""

from __future__ import annotations

import numpy as np
from scipy.signal import butter, fftconvolve, lfilter, sosfilt

SR = 44100


def fold(x: np.ndarray, n: int) -> np.ndarray:
    out = np.zeros((n, 2), np.float32)
    for i in range(0, len(x), n):
        seg = x[i:i + n]
        out[:len(seg)] += seg
    return out


def place(x: np.ndarray, pan: float, width: float) -> np.ndarray:
    """Narrow a stereo recording to `width`, then set it at `pan` with constant power."""
    mid = 0.5 * (x[:, 0] + x[:, 1])
    side = 0.5 * (x[:, 0] - x[:, 1]) * width
    l, r = mid + side, mid - side
    a = (pan + 1) * np.pi / 4
    return np.stack([l * np.cos(a) * 1.414, r * np.sin(a) * 1.414], 1).astype(np.float32)


def early(pan: float, depth: float, seed: int) -> np.ndarray:
    """A short stereo FIR of first reflections for a seat: deeper seats arrive later, softer and darker."""
    rng = np.random.default_rng(seed)
    n = int(0.09 * SR)
    ir = np.zeros((n, 2), np.float32)
    ir[0] = [1.0, 1.0]
    for k in range(9):
        t = 0.006 + depth * 0.012 + rng.random() * (0.05 + 0.02 * depth)
        g = (0.33 + 0.25 * depth) * (0.8 ** k)
        ch = k % 2
        side = 1 - 0.5 * pan if ch == 0 else 1 + 0.5 * pan
        ir[int(t * SR), ch] += g * side * 0.5
    return ir


def hall_ir(seconds=13.0, t60=(10.5, 8.5, 6.5, 3.8, 1.9), predelay=0.07, seed=7) -> np.ndarray:
    """The inside of something three kilometres wide: decorrelated noise, each band dying at its own rate,
    the lows lingering longest, with a slow onset so no wall is near."""
    rng = np.random.default_rng(seed)
    n = int(seconds * SR)
    t = np.arange(n) / SR
    edges = [0, 250, 1000, 3500, 8000, SR / 2 - 1]
    out = np.zeros((n, 2), np.float32)
    for (lo, hi), rt in zip(zip(edges[:-1], edges[1:]), t60):
        noise = rng.standard_normal((n, 2)).astype(np.float32)
        if lo == 0:
            sos = butter(4, hi, 'lowpass', fs=SR, output='sos')
        elif hi >= SR / 2 - 2:
            sos = butter(4, lo, 'highpass', fs=SR, output='sos')
        else:
            sos = butter(4, [lo, hi], 'bandpass', fs=SR, output='sos')
        band = sosfilt(sos, noise, axis=0)
        out += band * np.exp(-6.91 * t / rt)[:, None]
    onset = np.clip(t / 0.25, 0, 1) ** 1.5
    out *= onset[:, None]
    out = np.concatenate([np.zeros((int(predelay * SR), 2), np.float32), out])
    out /= np.sqrt(np.sum(out ** 2) / 2)
    return out.astype(np.float32)


def resonate(x: np.ndarray, freqs: list[float], t60: float) -> np.ndarray:
    """The structure ringing: feedback combs tuned to its own low tones, each decaying over `t60` seconds."""
    out = np.zeros_like(x)
    for f in freqs:
        d = int(round(SR / f))
        g = 10 ** (-3 * d / (SR * t60))
        a = np.zeros(d + 1)
        a[0], a[d] = 1, -g
        out += lfilter([1 - g], a, x, axis=0).astype(np.float32)
    return lowpass(out / len(freqs), 900)


def convolve(x: np.ndarray, ir: np.ndarray) -> np.ndarray:
    return np.stack([fftconvolve(x[:, c], ir[:, c]) for c in range(2)], 1).astype(np.float32)


def shelf(x: np.ndarray, hz: float, db: float, high: bool) -> np.ndarray:
    """RBJ shelving filter."""
    A = 10 ** (db / 40)
    w = 2 * np.pi * hz / SR
    cw, sw = np.cos(w), np.sin(w)
    alpha = sw / 2 * np.sqrt(2)
    s = 1 if high else -1
    b0 = A * ((A + 1) + s * (A - 1) * cw + 2 * np.sqrt(A) * alpha)
    b1 = -2 * s * A * ((A - 1) + s * (A + 1) * cw)
    b2 = A * ((A + 1) + s * (A - 1) * cw - 2 * np.sqrt(A) * alpha)
    a0 = (A + 1) - s * (A - 1) * cw + 2 * np.sqrt(A) * alpha
    a1 = 2 * s * ((A - 1) - s * (A + 1) * cw)
    a2 = (A + 1) - s * (A - 1) * cw - 2 * np.sqrt(A) * alpha
    return lfilter(np.array([b0, b1, b2]) / a0, np.array([a0, a1, a2]) / a0, x, axis=0).astype(np.float32)


def peak(x: np.ndarray, hz: float, db: float, q: float) -> np.ndarray:
    """RBJ peaking filter."""
    A = 10 ** (db / 40)
    w = 2 * np.pi * hz / SR
    alpha = np.sin(w) / (2 * q)
    cw = np.cos(w)
    b = np.array([1 + alpha * A, -2 * cw, 1 - alpha * A])
    a = np.array([1 + alpha / A, -2 * cw, 1 - alpha / A])
    return lfilter(b / a[0], a / a[0], x, axis=0).astype(np.float32)


def highpass(x: np.ndarray, hz: float, order=2) -> np.ndarray:
    return sosfilt(butter(order, hz, 'highpass', fs=SR, output='sos'), x, axis=0).astype(np.float32)


def lowpass(x: np.ndarray, hz: float, order=2) -> np.ndarray:
    return sosfilt(butter(order, hz, 'lowpass', fs=SR, output='sos'), x, axis=0).astype(np.float32)


def circular(fn, x: np.ndarray) -> np.ndarray:
    """Run a filter with memory over a loop as if it had always been looping."""
    n = len(x)
    return fn(np.concatenate([x, x, x]))[n:2 * n]


def tape(x: np.ndarray, drive=1.6) -> np.ndarray:
    """Gentle tape colour: a little head bump, softened highs and a soft, asymmetric saturation."""
    y = shelf(x, 95, 1.2, high=False)
    y = peak(y, 380, -1.8, 0.9)
    y = shelf(y, 12000, -0.8, high=True)
    y = np.tanh(drive * (y + 0.015)) / drive - np.tanh(drive * 0.015) / drive
    return y.astype(np.float32)


# ---- loudness (ITU-R BS.1770-4) ----

def _biquad_rbj(kind, fc, q, db=0.0):
    A = 10 ** (db / 40)
    w = 2 * np.pi * fc / SR
    alpha = np.sin(w) / (2 * q)
    cw = np.cos(w)
    if kind == 'highshelf':
        b = [A * ((A + 1) + (A - 1) * cw + 2 * np.sqrt(A) * alpha), -2 * A * ((A - 1) + (A + 1) * cw),
             A * ((A + 1) + (A - 1) * cw - 2 * np.sqrt(A) * alpha)]
        a = [(A + 1) - (A - 1) * cw + 2 * np.sqrt(A) * alpha, 2 * ((A - 1) - (A + 1) * cw),
             (A + 1) - (A - 1) * cw - 2 * np.sqrt(A) * alpha]
    else:
        b = [(1 + cw) / 2, -(1 + cw), (1 + cw) / 2]
        a = [1 + alpha, -2 * cw, 1 - alpha]
    return np.array(b) / a[0], np.array(a) / a[0]


def lufs(x: np.ndarray) -> float:
    b1, a1 = _biquad_rbj('highshelf', 1681.97, 0.7072, 3.9998)
    b2, a2 = _biquad_rbj('highpass', 38.135, 0.5003)
    y = lfilter(b2, a2, lfilter(b1, a1, x, axis=0), axis=0)
    blk, hop = int(0.4 * SR), int(0.1 * SR)
    if len(y) < blk:
        return -70.0
    ms = np.array([np.mean(y[i:i + blk] ** 2, 0).sum() for i in range(0, len(y) - blk, hop)])
    ld = -0.691 + 10 * np.log10(ms + 1e-12)
    ms = ms[ld > -70]
    if not len(ms):
        return -70.0
    rel = -0.691 + 10 * np.log10(ms.mean()) - 10
    ld = -0.691 + 10 * np.log10(ms + 1e-12)
    return float(-0.691 + 10 * np.log10(ms[ld > rel].mean()))


def true_peak_db(x: np.ndarray) -> float:
    from scipy.signal import resample_poly
    up = resample_poly(x, 4, 1, axis=0)
    return float(20 * np.log10(np.abs(up).max() + 1e-12))
