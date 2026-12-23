"""The players and their seats: which recordings each part uses, where it sits, and how it performs."""

from __future__ import annotations

import os
from dataclasses import dataclass

import numpy as np

import hall
from sampler import SR, Instrument, load_instrument, render_note
from score import Clock, Ev

V = 'VSCO-2-CE/'
L = 'VCSL/'

# name: (glob under the sample root, sustained, options)
SOURCES = {
    'violin': (V + 'Strings/Solo Violin/Arco Vib/*.wav', True, dict(attack_skip=0.14, lag=0.07)),
    'flute': (V + 'Woodwinds/Flute/susvib/*.wav', True, dict(attack_skip=0.10, lag=0.05)),
    'horn': (V + 'Brass/F Horn/sus/*.wav', True, dict(attack_skip=0.10, lag=0.05)),
    'vlns': (V + 'Strings/Violin Section/susVib/*.wav', True, dict(attack_skip=0.15, lag=0.09)),
    'violas': (V + 'Strings/Viola Section/susvib/*.wav', True, dict(attack_skip=0.15, lag=0.09)),
    'cellos': (V + 'Strings/Cello Section/susvib/*.wav', True, dict(attack_skip=0.15, lag=0.09)),
    'bass': (V + 'Strings/Solo Contrabass/SusNV/*.wav', True, dict(lag=0.07)),
    'harp': (L + 'Chordophones/Composite Chordophones/Concert Harp/*.wav', False, dict()),
    'glass': (L + 'Idiophones/Friction Idiophones/Wine Glasses/Sustains/Slow/*.wav', True, dict(lag=0.12, max_shift=7, trust=True)),
    'bowedvibe': (L + 'Idiophones/Struck Idiophones/Vibraphone/Bowed/*.wav', True, dict(lag=0.10, max_shift=7)),
    'vibe': (L + 'Idiophones/Struck Idiophones/Vibraphone/Soft Mallets/*.wav', False, dict()),
    'glock': (V + 'Percussion/Glock/*.wav', False, dict(max_shift=7)),
    'chimes': (L + 'Idiophones/Struck Idiophones/Hand Chimes/*.wav', False, dict(trust=True)),
    'tubular': (L + 'Idiophones/Struck Idiophones/Tubular Bells 1/*.wav', False, dict(trust=True, max_shift=6)),
    'drum': (L + 'Membranophones/Struck Membranophones/Frame Drum/HDrumL_Hit_*.wav', False, dict(trust=True)),
    'drumhi': (L + 'Membranophones/Struck Membranophones/Frame Drum/HDrumS_Hit_*.wav', False, dict(trust=True)),
    'drummute': (L + 'Membranophones/Struck Membranophones/Frame Drum/HDrumS_HitMuted_*.wav', False, dict(trust=True)),
    'doum': (L + 'Membranophones/Struck Membranophones/Darbuka/Darbuka_1_*.wav', False, dict(trust=True)),
    'tek': (L + 'Membranophones/Struck Membranophones/Darbuka/Darbuka_3_*.wav', False, dict(trust=True)),
    'ka': (L + 'Membranophones/Struck Membranophones/Darbuka/Darbuka_5_*.wav', False, dict(trust=True)),
    'shaker': (L + 'Idiophones/Struck Idiophones/Shaker, Small/Mid_ShakerDouble_*.wav', False, dict(trust=True)),
    'fingercym': (L + 'Idiophones/Struck Idiophones/Finger Cymbals/*.wav', False, dict(trust=True)),
    'timp': (V + 'Percussion/Timpani/Rolls/*_v3_*.wav', True, dict(trust=True)),
}


@dataclass
class Seat:
    voices: list[tuple[str, float, int]]  # (instrument, gain dB, transpose)
    pan: float
    width: float
    depth: float
    send: float
    gain: float = 0.0
    hp: float = 40.0
    lp: float = 18000.0
    sigma: float = 0.010  # timing spread, seconds
    legato: bool = False
    release: float | None = None


SEATS = {
    'violin': Seat([('violin', 0, 0)], -0.08, 0.45, 0.22, 0.30, 1.0, hp=180, legato=True, release=0.7),
    'flute': Seat([('flute', 0, 0)], 0.12, 0.40, 0.40, 0.34, -1.0, hp=200, legato=True, release=0.6),
    'horn': Seat([('horn', 0, 0)], 0.32, 0.60, 0.70, 0.42, -3.0, hp=60, legato=True, release=0.8),
    'vlns': Seat([('vlns', 0, 0)], -0.40, 0.90, 0.55, 0.40, -5.0, hp=150, release=1.1, legato=True),
    'violas': Seat([('violas', 0, 0)], 0.10, 0.90, 0.60, 0.40, -6.0, hp=100, release=1.1),
    'cellos': Seat([('cellos', 0, 0)], 0.35, 0.90, 0.60, 0.36, -6.0, hp=45, release=1.2),
    'bass': Seat([('bass', 0, 0)], 0.50, 0.50, 0.75, 0.30, -9.0, hp=30, lp=5000, release=1.0),
    'harp': Seat([('harp', 0, 0)], -0.42, 0.80, 0.45, 0.34, -3.0, hp=50, sigma=0.006),
    'celesta': Seat([('vibe', 0, 0), ('glock', -15, 0)], 0.40, 0.70, 0.50, 0.38, -5.0, hp=180, sigma=0.006),
    'glass': Seat([('glass', 0, 0), ('bowedvibe', -6, 0)], 0.0, 1.00, 0.60, 0.55, -10.0, hp=200, release=2.2),
    'chimes': Seat([('chimes', 0, 0)], 0.22, 0.90, 0.70, 0.48, -9.0, hp=120, sigma=0.006),
    'tubular': Seat([('tubular', 0, 0)], -0.12, 0.90, 0.85, 0.55, -13.0, hp=90, sigma=0.004),
    'drum': Seat([('drum', 0, 0)], -0.18, 0.60, 0.60, 0.28, -9.0, hp=35, sigma=0.008),
    'drumhi': Seat([('drumhi', 0, 0)], -0.10, 0.60, 0.60, 0.28, -12.0, hp=60, sigma=0.008),
    'drummute': Seat([('drummute', 0, 0)], -0.10, 0.60, 0.60, 0.25, -12.0, hp=60, sigma=0.008),
    'doum': Seat([('doum', 0, 0)], 0.25, 0.50, 0.55, 0.25, -10.0, hp=40, sigma=0.007),
    'tek': Seat([('tek', 0, 0)], 0.28, 0.50, 0.55, 0.25, -14.0, hp=150, sigma=0.007),
    'ka': Seat([('ka', 0, 0)], 0.28, 0.50, 0.55, 0.25, -16.0, hp=150, sigma=0.007),
    'shaker': Seat([('shaker', 0, 0)], 0.48, 0.40, 0.65, 0.30, -19.0, hp=400, sigma=0.006),
    'fingercym': Seat([('fingercym', 0, 0)], -0.30, 0.50, 0.75, 0.50, -20.0, hp=800, sigma=0.004),
    'timp': Seat([('timp', 0, 0)], -0.20, 0.80, 0.85, 0.45, -12.0, hp=30, lp=3000, release=1.5),
}

_LOADED: dict[str, Instrument] = {}
LEAD = 0.25  # seconds of lead-in before the downbeat of every one-shot render


def instrument(name: str, root: str, cache: str) -> Instrument:
    if name not in _LOADED:
        pattern, sustained, opts = SOURCES[name]
        opts = dict(opts)
        trust = opts.pop('trust', False)
        _LOADED[name] = load_instrument(root, name, pattern, cache, sustained, trust_names=trust, **opts)
    return _LOADED[name]


def perform(evs: list[Ev], clock: Clock, seat: Seat, root: str, cache: str, rng: np.random.Generator,
            total: int) -> np.ndarray:
    """Every note of one part, played into a buffer `total` samples long plus room for its tails."""
    out = np.zeros((total + int(10 * SR), 2), np.float32)
    evs = sorted(evs, key=lambda e: e.beat)
    drift = 0.0
    for i, e in enumerate(evs):
        start = clock.sec(e.beat)
        end = clock.sec(e.beat + e.dur)
        legato_in = False
        held = end - start
        if seat.legato:
            prev = evs[i - 1] if i else None
            nxt = evs[i + 1] if i + 1 < len(evs) else None
            legato_in = bool(prev and abs(prev.beat + prev.dur - e.beat) < 0.05)
            if nxt and abs(e.beat + e.dur - nxt.beat) < 0.05:
                held = clock.sec(nxt.beat) - start + 0.09
        # A player's time wanders a little and comes back: slow drift plus a small random push.
        drift = 0.85 * drift + rng.normal(0, seat.sigma * 0.5)
        for name, db, tr in seat.voices:
            inst = instrument(name, root, cache)
            t = start - inst.lag + drift + rng.normal(0, seat.sigma)
            vel = float(np.clip(e.vel + rng.normal(0, 0.035), 0.05, 1.0))
            release = 0.14 if seat.legato and held > end - start else seat.release
            y = render_note(inst, e.midi + tr, vel, max(0.05, held), rng, legato_in=legato_in, release=release,
                            swell=e.swell, bright=0.55 + 0.45 * vel if inst.sustained else 1.0)
            y *= 10 ** ((db + seat.gain) / 20)
            a = int(round(t * SR)) + int(2 * SR)  # two seconds of pre-roll so early bows fit
            a = max(0, a)
            m = min(len(y), len(out) - a)
            if m > 0:
                out[a:a + m] += y[:m]
    return out


def mix(parts: dict[str, list[Ev]], clock: Clock, root: str, cache: str, seed: int, loop: bool,
        ir: np.ndarray, levels: dict[str, float] | None = None) -> np.ndarray:
    """A whole stem: each part performed, seated, reflected and sent to the hall; circular when `loop`."""
    total = int(round(clock.length * SR))
    dry = None
    send = None
    for k, (name, evs) in enumerate(sorted(parts.items())):
        if not evs:
            continue
        seat = SEATS[name.split('.')[0]]
        rng = np.random.default_rng(seed * 1000 + k)
        y = perform(evs, clock, seat, root, cache, rng, total)
        y = hall.highpass(y, seat.hp)
        if seat.lp < 18000:
            y = hall.lowpass(y, seat.lp)
        # Distance: a seat further back is darker as well as later in its reflections.
        y = hall.lowpass(y, 19000 - 7000 * seat.depth, order=1)
        y = hall.place(y, seat.pan, seat.width)
        y = hall.convolve(y, hall.early(seat.pan, seat.depth, seed + k))[: len(y)]
        y *= (levels or {}).get(name, 1.0)
        dry = y if dry is None else dry + y
        send = y * seat.send if send is None else send + y * seat.send
    if dry is None:
        return np.zeros((total, 2), np.float32)
    wet = hall.convolve(hall.highpass(send, 160), ir)
    out = np.zeros((len(wet), 2), np.float32)
    out[: len(dry)] += dry
    out += wet * 0.85
    pre = int(2 * SR)
    if loop:
        # Pre-roll belongs to the end of the previous pass; the tail belongs to the start of the next.
        body = out[pre:]
        head = out[:pre]
        folded = hall.fold(body, total)
        folded[total - pre:] += head
        return folded
    # A one-shot keeps a short lead-in so bows that start ahead of the beat are not cut off.
    return out[pre - int(LEAD * SR):]
