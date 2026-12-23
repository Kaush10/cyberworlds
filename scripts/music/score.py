"""Notation for the composer: melodies as text, chords by symbol, voice leading and a breathing clock."""

from __future__ import annotations

import itertools
import re
from dataclasses import dataclass, field

import numpy as np

PC = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def midi(name: str) -> int:
    m = re.fullmatch(r'([A-G])(#|b)?(-?\d)', name)
    assert m, name
    return 12 * (int(m.group(3)) + 1) + PC[m.group(1)] + {'#': 1, 'b': -1, None: 0}[m.group(2)]


@dataclass
class Ev:
    beat: float
    dur: float
    midi: float
    vel: float
    part: str
    legato: bool = False
    swell: float = 0.0


def line(text: str, part: str, start_bar: int, beats_per_bar: float, vel=0.7) -> list[Ev]:
    """`F#5:2 E5:1 | G#5:3` — durations in beats, `r` rests, bars separated by `|`, `>` accents.

    Bars are checked against the metre so a slip in the writing fails loudly.
    """
    evs: list[Ev] = []
    beat = (start_bar - 1) * beats_per_bar
    for bi, bar in enumerate(text.split('|')):
        used = 0.0
        for tok in bar.split():
            name, d = tok.split(':')
            accent = name.endswith('>')
            name = name.rstrip('>')
            d = float(d)
            if name != 'r':
                evs.append(Ev(beat + used, d, midi(name), vel * (1.12 if accent else 1.0), part))
            used += d
        if bar.strip():
            assert abs(used - beats_per_bar) < 1e-6, f'{part} bar {start_bar + bi}: {used} beats'
        beat += beats_per_bar
    return evs


QUALITY = {
    '': [0, 4, 7], 'm': [0, 3, 7], '7': [0, 4, 7, 10], 'maj7': [0, 4, 7, 11], 'm7': [0, 3, 7, 10],
    'maj9': [0, 4, 7, 11, 14], 'm9': [0, 3, 7, 10, 14], 'add9': [0, 4, 7, 14], 'madd9': [0, 3, 7, 14],
    'sus4': [0, 5, 7], 'sus2': [0, 2, 7], '7sus4': [0, 5, 7, 10], '9sus': [0, 5, 7, 10, 14], 'm6': [0, 3, 7, 9],
    '6': [0, 4, 7, 9], 'maj7#11': [0, 4, 7, 11, 18], '9': [0, 4, 7, 10, 14], 'm11': [0, 3, 7, 10, 14, 17],
    '69': [0, 4, 7, 9, 14],
}


@dataclass
class Chord:
    symbol: str
    root: int
    bass: int
    tones: list[int]  # pitch classes, root first
    guide: list[int]  # third and seventh (or what stands for them)


def chord(symbol: str) -> Chord:
    m = re.fullmatch(r'([A-G])(#|b)?([^/]*)(?:/([A-G])(#|b)?)?', symbol)
    assert m, symbol
    acc = {'#': 1, 'b': -1, None: 0}
    root = (PC[m.group(1)] + acc[m.group(2)]) % 12
    q = QUALITY[m.group(3)]
    bass = (PC[m.group(4)] + acc[m.group(5)]) % 12 if m.group(4) else root
    tones = [(root + i) % 12 for i in q]
    guide = [(root + i) % 12 for i in q if i % 12 in (3, 4, 10, 11, 5, 9, 2)][:2]
    return Chord(symbol, root, bass, tones, guide)


@dataclass
class Chart:
    """Chord symbols per bar; a bar may hold several, split evenly unless weighted as `Em9:2 A7:1`."""
    bars: list[str]
    beats_per_bar: float

    def spans(self) -> list[tuple[float, float, Chord]]:
        out = []
        for i, bar in enumerate(self.bars):
            toks = bar.split()
            weights = [float(t.split(':')[1]) if ':' in t else self.beats_per_bar / len(toks) for t in toks]
            b = i * self.beats_per_bar
            for t, w in zip(toks, weights):
                sym = t.split(':')[0]
                out.append((b, w, chord(sym)))
                b += w
        return out

    def at(self, beat: float) -> Chord:
        for b, w, c in self.spans():
            if b <= beat < b + w:
                return c
        return self.spans()[-1][2]


def voice(c: Chord, lo: int, hi: int, k: int, prev: list[int] | None, top_avoid: int | None = None) -> list[int]:
    """k chord tones in [lo, hi], nearest to the previous voicing, covering the guide tones, no low clusters."""
    cands = [n for n in range(lo, hi + 1) if n % 12 in c.tones]
    best, best_cost = None, 1e9
    for combo in itertools.combinations(cands, k):
        pcs = {n % 12 for n in combo}
        cost = 0.0
        cost += 6 * sum(1 for g in c.guide if g not in pcs)
        cost += 2 * (k - len(pcs))
        for a, b in zip(combo, combo[1:]):
            if b - a <= 2:
                cost += 8 if a < 60 else 3
            if b - a > 9:
                cost += 1.5
        if top_avoid is not None and abs(combo[-1] - top_avoid) <= 2:
            cost += 5
        if prev:
            cost += 0.35 * sum(abs(a - b) for a, b in zip(combo, prev))
        else:
            cost += 0.15 * abs(np.mean(combo) - (lo + hi) / 2)
        if cost < best_cost:
            best, best_cost = list(combo), cost
    return best or [lo]


def nearest(pc: int, target: float, lo: int, hi: int) -> int:
    opts = [n for n in range(lo, hi + 1) if n % 12 == pc]
    return min(opts, key=lambda n: abs(n - target))


@dataclass
class Clock:
    """Beats to seconds with breath: `bend` holds (beat, tempo factor) points, interpolated.

    `seconds` is exact when given: the map is scaled so a loop's length is a whole number of samples.
    """
    bpm: float
    beats: float
    bend: list[tuple[float, float]] = field(default_factory=list)
    seconds: float | None = None

    def __post_init__(self):
        grid = np.linspace(0, self.beats, int(self.beats * 64) + 1)
        if self.bend:
            xs, ys = zip(*sorted(self.bend))
            f = np.interp(grid, xs, ys)
        else:
            f = np.ones_like(grid)
        dt = 60 / (self.bpm * f)
        t = np.concatenate([[0], np.cumsum((dt[1:] + dt[:-1]) / 2 * np.diff(grid))])
        if self.seconds:
            t *= self.seconds / t[-1]
        self._grid, self._t = grid, t
        self.length = float(t[-1])

    def sec(self, beat: float) -> float:
        if beat <= self.beats:
            return float(np.interp(beat, self._grid, self._t))
        return self.length + (beat - self.beats) * 60 / self.bpm
