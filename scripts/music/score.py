"""Notation for the composer: voices written by hand as text, and a clock that may breathe."""

from __future__ import annotations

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
    swell: float = 0.0


def seq(text: str, start: float = 0.0, vel: float = 0.5, swell: float = 0.0, length: float | None = None) -> list[Ev]:
    """One hand-written voice: `A3:2.5 E4:3@0.6 r:4 E2+B2:10`. Durations in beats (seconds at 60 bpm),
    `r` rests, `+` sounds notes together, `@` sets a note's dynamic. With `length`, the voice must fill it exactly.
    """
    evs, t = [], start
    for tok in text.split():
        body, _, v = tok.partition('@')
        names, d = body.split(':')
        d = float(d)
        if names != 'r':
            for n in names.split('+'):
                evs.append(Ev(t, d, midi(n), float(v) if v else vel, swell))
        t += d
    if length is not None:
        assert abs(t - start - length) < 1e-6, f'voice fills {t - start} of {length}: {text[:40]}'
    return evs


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
