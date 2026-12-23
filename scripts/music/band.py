"""The players and their seats: which recordings each part uses, where it sits, and how far away it is.

Real instruments, made strange: some play at half speed (`slow`), some are heard backwards (`reverse`),
some sit so far off that they arrive late and dull (`far`), and some feed the structure's own resonance.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

import hall
from sampler import SR, Instrument, load_instrument, render_note
from score import Clock, Ev

V = 'VSCO-2-CE/'
L = 'VCSL/'

# name: (glob under the sample root, sustained, options)
SOURCES = {
    'piano': (L + 'Chordophones/Zithers/Grand Piano, Kawai/Sustains/*_v[12]_*.wav', False, dict()),
    'organ': (L + 'Aerophones/Edge-blown Aerophones/Pipe Organ/Quiet/*.wav', True, dict(lag=0.06)),
    'organpedal': (L + 'Aerophones/Edge-blown Aerophones/Pipe Organ/Quiet Pedal/*.wav', True, dict(lag=0.08)),
    'organfull': (L + 'Aerophones/Edge-blown Aerophones/Pipe Organ/Loud/*.wav', True, dict(lag=0.05)),
    'organfullpedal': (L + 'Aerophones/Edge-blown Aerophones/Pipe Organ/Loud Pedal/*.wav', True, dict(lag=0.08)),
    'bass': (V + 'Strings/Solo Contrabass/SusNV/*.wav', True, dict(lag=0.08)),
    'cellos': (V + 'Strings/Cello Section/susvib/*.wav', True, dict(lag=0.09)),
    'violas': (V + 'Strings/Viola Section/susvib/*.wav', True, dict(lag=0.09)),
    'vlns': (V + 'Strings/Violin Section/susVib/*.wav', True, dict(lag=0.09)),
    'horn': (V + 'Brass/F Horn/sus/*.wav', True, dict(lag=0.06)),
    'glass': (L + 'Idiophones/Friction Idiophones/Wine Glasses/Sustains/Slow/*.wav', True, dict(lag=0.12, max_shift=7, trust=True)),
    'bowedvibe': (L + 'Idiophones/Struck Idiophones/Vibraphone/Bowed/*.wav', True, dict(lag=0.10, max_shift=7)),
    'psaltery': (L + 'Chordophones/Zithers/Psaltery, Bowed and Plucked/LongBow/*.wav', True, dict(lag=0.10)),
    'gong': (L + 'Idiophones/Struck Idiophones/Gong 1/gong_*.wav', False, dict(trust=True, exclude='scrape')),
    'tubular': (L + 'Idiophones/Struck Idiophones/Tubular Bells 1/*.wav', False, dict(trust=True, max_shift=6)),
    'claves': (L + 'Idiophones/Struck Idiophones/Claves/Claves1_*.wav', False, dict(trust=True)),
}


@dataclass
class Seat:
    voice: str  # instrument
    pan: float
    width: float
    depth: float  # 0 near .. 1 at the back of the hall
    send: float
    gain: float = 0.0
    hp: float = 30.0
    lp: float = 18000.0
    sigma: float = 0.012  # timing spread, seconds
    release: float | None = None
    slow: int = 0  # octaves of half-speed playback
    reverse: bool = False  # heard backwards: the note swells into its written time
    far: float = 0.0  # seconds the sound takes to arrive; far things are also duller and mostly reverb
    res: float = 0.0  # feed into the structure's resonance


SEATS = {
    # a piano in another room: dull, late, mostly the room
    'piano': Seat('piano', -0.15, 0.5, 0.8, 0.75, -2.0, hp=60, lp=2600, far=0.035, sigma=0.02),
    'pianonear': Seat('piano', -0.1, 0.7, 0.45, 0.45, -3.0, hp=40, lp=5500, sigma=0.015),
    'pianorev': Seat('piano', 0.2, 0.8, 0.7, 0.6, -6.0, hp=80, lp=3500, reverse=True),
    # one horn very far away
    'horn': Seat('horn', 0.35, 0.3, 1.0, 0.9, -4.0, hp=90, lp=2200, far=0.12, release=2.0),
    # organ with breath in it
    'organ': Seat('organ', 0.0, 1.0, 0.7, 0.6, -6.0, hp=50, lp=7000, release=3.0, res=0.3),
    'organpedal': Seat('organpedal', 0.0, 1.0, 0.6, 0.35, -3.0, hp=20, lp=900, release=4.0, res=0.6),
    'organfull': Seat('organfull', 0.0, 1.0, 0.75, 0.7, -9.0, hp=40, lp=9000, release=4.0, res=0.4),
    'organfullpedal': Seat('organfullpedal', 0.0, 1.0, 0.7, 0.45, -6.0, hp=20, lp=1200, release=5.0, res=0.6),
    # low strings without vibrato, and low strings slowed until their vibrato is a breath
    'bass': Seat('bass', 0.3, 0.6, 0.6, 0.5, -4.0, hp=25, lp=4000, release=3.0, res=0.4),
    'bassslow': Seat('bass', -0.2, 0.7, 0.7, 0.4, -4.0, hp=18, lp=1200, release=4.0, slow=1, res=0.7),
    'cellosslow': Seat('cellos', 0.2, 0.9, 0.65, 0.55, -6.0, hp=30, lp=3000, release=4.0, slow=1, res=0.3),
    'cellos': Seat('cellos', 0.35, 0.9, 0.6, 0.5, -6.0, hp=40, release=2.5),
    'violas': Seat('violas', 0.1, 0.9, 0.65, 0.55, -8.0, hp=80, release=2.5),
    'vlns': Seat('vlns', -0.4, 0.9, 0.65, 0.55, -8.0, hp=120, release=2.5),
    # bowed metal and glass
    'glass': Seat('glass', 0.0, 1.0, 0.7, 0.7, -12.0, hp=200, release=4.0),
    'glassslow': Seat('glass', -0.3, 1.0, 0.75, 0.7, -10.0, hp=120, release=5.0, slow=1),
    'bowedvibe': Seat('bowedvibe', 0.3, 0.9, 0.7, 0.7, -9.0, hp=150, release=4.0),
    'psaltery': Seat('psaltery', -0.35, 0.8, 0.75, 0.75, -12.0, hp=200, lp=9000, release=3.0),
    'gong': Seat('gong', 0.0, 1.0, 0.8, 0.6, -10.0, hp=25, lp=6000, res=0.5),
    'gongrev': Seat('gong', 0.0, 1.0, 0.8, 0.6, -12.0, hp=30, lp=5000, reverse=True, res=0.5, release=6.0),
    'bell': Seat('tubular', -0.1, 0.9, 0.9, 0.75, -14.0, hp=60, lp=5000, slow=1, res=0.3),
    # the count: one soft tick, far off
    'tick': Seat('claves', 0.45, 0.2, 1.0, 0.8, -16.0, hp=300, lp=2400, far=0.2, sigma=0.0),
}

_LOADED: dict[str, Instrument] = {}
LEAD = 0.25  # seconds of lead-in before the downbeat of every one-shot render
PRE = 12.0  # seconds of pre-roll: reversed notes and slow bows begin well before their written time


def instrument(name: str, root: str, cache: str) -> Instrument:
    if name not in _LOADED:
        pattern, sustained, opts = SOURCES[name]
        opts = dict(opts)
        trust = opts.pop('trust', False)
        _LOADED[name] = load_instrument(root, name, pattern, cache, sustained, trust_names=trust, **opts)
    return _LOADED[name]


def perform(evs: list[Ev], clock: Clock, seat: Seat, root: str, cache: str, rng: np.random.Generator,
            total: int) -> np.ndarray:
    """Every note of one part, played into a buffer with pre-roll before it and room for tails after."""
    pre = int(PRE * SR)
    out = np.zeros((pre + total + int(24 * SR), 2), np.float32)
    inst = instrument(seat.voice, root, cache)
    drift = 0.0
    for e in sorted(evs, key=lambda e: e.beat):
        start = clock.sec(e.beat)
        held = clock.sec(e.beat + e.dur) - start
        # A player's time wanders a little and comes back: slow drift plus a small random push.
        drift = 0.85 * drift + rng.normal(0, seat.sigma * 0.5)
        t = start - inst.lag + drift + rng.normal(0, seat.sigma) + seat.far
        vel = float(np.clip(e.vel + rng.normal(0, 0.03), 0.04, 1.0))
        y = render_note(inst, e.midi, vel, max(0.05, held), rng, release=seat.release, swell=e.swell,
                        bright=0.5 + 0.5 * vel if inst.sustained else 1.0, slow=seat.slow)
        y *= 10 ** (seat.gain / 20)
        if seat.reverse:
            # Heard backwards: the decay becomes a swell that ends, sharply, on the written time.
            y = y[::-1].copy()
            fade = min(len(y), int(0.03 * SR))
            y[-fade:] *= np.linspace(1, 0, fade)[:, None]
            t -= len(y) / SR
        a = max(0, int(round(t * SR)) + pre)
        m = min(len(y), len(out) - a)
        if m > 0:
            out[a:a + m] += y[:m]
    return out


def mix(parts: dict[str, list[Ev]], clock: Clock, root: str, cache: str, seed: int, loop: bool,
        ir: np.ndarray, tones: list[float]) -> np.ndarray:
    """A whole stem: each part performed, seated and sent to the hall and the structure's resonance.

    Circular when `loop`: what rings past the end, and what began before the start, wrap round.
    """
    total = int(round(clock.length * SR))
    dry = send = res = None
    for k, (name, evs) in enumerate(sorted(parts.items())):
        if not evs:
            continue
        seat = SEATS[name.split('.')[0]]
        rng = np.random.default_rng(seed * 1000 + k)
        y = perform(evs, clock, seat, root, cache, rng, total)
        y = hall.highpass(y, seat.hp)
        if seat.lp < 18000:
            y = hall.lowpass(y, seat.lp)
        y = hall.lowpass(y, 19000 - 7000 * seat.depth, order=1)
        y = hall.place(y, seat.pan, seat.width)
        y = hall.convolve(y, hall.early(seat.pan, seat.depth, seed + k))[: len(y)]
        # The further the seat, the less of it arrives directly.
        direct = 1.0 - 0.75 * min(1.0, seat.far * 6)
        dry = y * direct if dry is None else dry + y * direct
        send = y * seat.send if send is None else send + y * seat.send
        if seat.res:
            res = y * seat.res if res is None else res + y * seat.res
    if dry is None:
        return np.zeros((total, 2), np.float32)
    if res is not None:
        ring = hall.resonate(res, tones, 9.0)
        dry = dry + ring * 0.8
        send = send + ring * 0.4
    wet = hall.convolve(hall.highpass(send, 70), ir)
    out = np.zeros((len(wet), 2), np.float32)
    out[: len(dry)] += dry
    out += wet * 0.8
    pre = int(PRE * SR)
    if loop:
        body, head = out[pre:], out[:pre]
        folded = hall.fold(body, total)
        folded[total - pre:] += head
        return folded
    return out[pre - int(LEAD * SR):]
