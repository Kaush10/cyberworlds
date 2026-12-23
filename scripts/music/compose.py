"""World I, the Glass Meridian: three candidate themes and the arranger that dresses whichever is chosen.

World I is known by glass, harp and celesta around one solo voice. A theme is a melody over a chord chart;
the arranger hands its layers out the way the world wakes:

  asleep   glass and a celesta remembering the tune, a low string breath
  wake1    the harp: water begins to move
  wake2    the solo voice sings the melody
  wake3    soft strings, a counter-line and hand drums
  soaring  flute an octave above the tune, glass high, celesta climbing (for flight)
  arrival  violins and cellos take the tune, horn answers, bells mark the phrases
  rush     pure joy for the current carrying the player into the light: drums, running harp, bright strings
"""

from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np

from score import Chart, Ev, line, nearest, voice

LAYERS = ['asleep', 'wake1', 'wake2', 'wake3', 'soaring', 'arrival', 'rush']


@dataclass
class Theme:
    key: str
    idea: str
    bpm: float
    meter: float  # beats per bar
    feel: str  # '3/4', '4/4' or '6/8' (6/8 counts eighth notes as beats)
    chart: Chart
    melody_text: list[tuple[int, str]]  # (first bar, text)
    solo: str
    windows: dict[str, tuple[int, int]]  # sketch only: bars each layer plays
    dyn: list[tuple[float, float]]  # (bar, level) for the sketch's arc
    loop: tuple[int, int]  # bars of the playable loop
    phrase: int = 4
    breath: list[int] = field(default_factory=list)  # bars that end a phrase, played a touch broader

    def melody(self) -> list[Ev]:
        evs = []
        for bar, text in self.melody_text:
            evs += line(text, 'melody', bar, self.meter)
        return evs


def repeat(text_by_bar: dict[int, str], src: range, dst: int) -> list[tuple[int, str]]:
    return [(dst + (b - src.start), text_by_bar[b]) for b in src]


# ---------------- Theme 1: The Turning Rings ----------------
T1_BARS = {
    5: 'F#5:2 E5:1', 6: 'G#5:3', 7: 'F#5:1.5 E5:0.5 D5:1', 8: 'B4:3',
    9: 'A4:1 D5:1 E5:1', 10: 'F#5:2 A5:1', 11: 'G5:1.5 F#5:0.5 E5:1', 12: 'E5:3',
    13: 'F#5:2 E5:1', 14: 'G#5:2 B5:1', 15: 'A5:2 F#5:1', 16: 'F5:3',
    17: 'F#5:1 A5:1 D6:1', 18: 'C#6:2 B5:1', 19: 'A5:2 G5:1', 20: 'F#5:3',
    21: 'D5:1 G5:1 B5:1', 22: 'A5:3', 23: 'C#5:1 F#5:1 A5:1', 24: 'G#5:3',
    25: 'E5:1 G5:1 B5:1', 26: 'C#6:3', 27: 'D6:2 C6:1', 28: 'B5:2 A5:0.5 G5:0.5',
    35: 'G5:1 F#5:1 E5:1', 36: 'D5:3',
    37: 'B5:2 A5:1', 38: 'G#5:3', 39: 'A5:2 E5:1', 40: 'F#5:3',
}
THEME1 = Theme(
    key='theme-1',
    idea='A waltz for the turning rings: solo violin over harp and celesta, its raised fourth (G sharp in D) the glint of the glass sun.',
    bpm=84, meter=3, feel='3/4',
    chart=Chart([
        'Dadd9', 'E/D', 'Dadd9', 'E/D',
        'Dadd9', 'E/D', 'Bm7', 'Gmaj7', 'D/F#', 'Gmaj9', 'Em7', 'Asus4:2 A:1',
        'Dadd9', 'E/D', 'Bm7', 'Bbmaj7', 'D/A', 'Gmaj7/B', 'Em9:2 A7:1', 'Dadd9',
        'Gmaj9', 'Gmaj9', 'F#m9', 'E/G#', 'Em7', 'A/C#', 'Bbmaj7#11', 'A7sus4:2 A7:1',
        'Dadd9', 'E/D', 'Bm7', 'Gmaj7', 'D/F#', 'Gmaj9', 'Em7:2 A7sus4:1', 'Bbmaj7',
        'Gmaj7', 'E/G#', 'Asus4', 'Dadd9'], 3),
    melody_text=[(b, T1_BARS[b]) for b in range(5, 29)] + repeat(T1_BARS, range(5, 11), 29)
    + [(35, T1_BARS[35]), (36, T1_BARS[36])] + [(b, T1_BARS[b]) for b in range(37, 41)],
    solo='violin',
    windows={'asleep': (1, 40), 'wake1': (3, 40), 'wake2': (5, 40), 'wake3': (13, 40), 'soaring': (21, 36),
             'arrival': (29, 36)},
    dyn=[(1, 0.42), (5, 0.55), (13, 0.6), (21, 0.62), (28, 0.8), (29, 0.86), (36, 0.8), (37, 0.55), (41, 0.4)],
    loop=(5, 36),
    breath=[8, 12, 16, 20, 24, 28, 32, 36, 40],
)

# ---------------- Theme 2: Lanterns on the Water ----------------
T2_BARS = {
    3: 'C5:1.5 D5:0.5 F5:2', 4: 'G5:3 F5:0.5 E5:0.5', 5: 'F5:2 C5:2', 6: 'D5:4',
    7: 'Bb4:1.5 C5:0.5 D5:2', 8: 'F5:3 E5:1', 9: 'Eb5:2 G5:2', 10: 'F5:4',
    11: 'A5:1.5 G5:0.5 F5:1 A5:1', 12: 'C6:4', 13: 'Bb5:1.5 A5:0.5 G5:1 F5:1', 14: 'G5:2 E5:2',
    22: 'F5:4', 23: 'A5:4',
}
THEME2 = Theme(
    key='theme-2',
    idea='A hymn carried across the canals at blue hour: solo flute, long pentatonic lines, a flat-six chord that turns the light warm.',
    bpm=66, meter=4, feel='4/4',
    chart=Chart([
        'Fadd9', 'Bb/F',
        'Fadd9', 'C/E', 'Dm7', 'Bbmaj7', 'Gm7', 'Csus4:2 C:2', 'Abmaj7', 'Bb/C',
        'Dm7', 'Bbmaj9', 'Gm9', 'Bb/C:2 C7:2',
        'Fadd9', 'C/E', 'Dm7', 'Bbmaj7', 'Gm7', 'Csus4:2 C:2', 'Abmaj7', 'Bbm6',
        'Fadd9', 'Fadd9'], 4),
    melody_text=[(b, T2_BARS[b]) for b in range(3, 15)] + repeat(T2_BARS, range(3, 10), 15) + [(22, T2_BARS[22]), (23, T2_BARS[23])],
    solo='flute',
    windows={'asleep': (1, 24), 'wake1': (1, 24), 'wake2': (3, 24), 'wake3': (7, 24), 'soaring': (11, 22),
             'arrival': (15, 22)},
    dyn=[(1, 0.45), (3, 0.55), (11, 0.66), (14, 0.78), (15, 0.84), (22, 0.78), (23, 0.5), (25, 0.4)],
    loop=(3, 22),
    breath=[6, 10, 14, 18, 22, 24],
)

# ---------------- Theme 3: Gold on the Tide ----------------
T3_BARS = {
    5: 'Bb3:2 Eb4:1 G4:3', 6: 'F4:3 Eb4:2 D4:1', 7: 'Eb4:2 G4:1 Bb4:3', 8: 'C5:6',
    9: 'Bb4:2 G4:1 Eb4:3', 10: 'Ab4:2 G4:1 F4:3', 11: 'Eb4:3 F4:3', 12: 'D4:6',
    13: 'C5:2 Bb4:1 Ab4:3', 14: 'G4:2 Bb4:1 Eb5:3', 15: 'C5:3 Ab4:3', 16: 'G4:6',
    17: 'Ab4:2 C5:1 Eb5:3', 18: 'F5:3 Db5:3', 19: 'Eb5:2 C5:1 Ab4:3', 20: 'Bb4:3 Ab4:3',
    26: 'Bb4:2 Gb4:1 Eb4:3', 27: 'F4:3 Eb4:2 F4:1', 28: 'G4:6',
}
THEME3 = Theme(
    key='theme-3',
    idea='Morning gold rolling in on the tide: a warm horn song in 6/8 over rippling harp, then a flat-six and minor-four that bring it home.',
    bpm=150, meter=6, feel='6/8',
    chart=Chart([
        'Ebadd9', 'Ab/Eb', 'Ebadd9', 'Ab/Eb',
        'Eb', 'Bb/D', 'Cm7', 'Abmaj7', 'Eb/G', 'Fm7', 'Bb7sus4:3 Bb7:3', 'Bb',
        'Ab', 'Eb/G', 'Fm7', 'Cm', 'Ab', 'Gbmaj7', 'Fm7', 'Bb7sus4:3 Bb7:3',
        'Eb', 'Bb/D', 'Cm7', 'Abmaj7', 'Eb/G', 'Cbmaj7', 'Abm6', 'Ebadd9',
        'Ebadd9', 'Ebadd9'], 6),
    melody_text=[(b, T3_BARS[b]) for b in range(5, 21)] + repeat(T3_BARS, range(5, 10), 21) + [(b, T3_BARS[b]) for b in (26, 27, 28)],
    solo='horn',
    windows={'asleep': (1, 30), 'wake1': (1, 30), 'wake2': (5, 28), 'wake3': (9, 30), 'soaring': (13, 28),
             'arrival': (21, 28)},
    dyn=[(1, 0.45), (5, 0.58), (13, 0.66), (20, 0.8), (21, 0.86), (28, 0.8), (29, 0.5), (31, 0.4)],
    loop=(5, 28),
    breath=[8, 12, 16, 20, 24, 28, 30],
)

THEMES = [THEME1, THEME2, THEME3]


# ---------------- the arranger ----------------

class Arranger:
    def __init__(self, t: Theme, seed: int):
        self.t = t
        self.rng = np.random.default_rng(seed)
        self.spans = t.chart.spans()
        self.mel = t.melody()

    def bar_of(self, beat: float) -> int:
        return int(beat // self.t.meter) + 1

    def level(self, beat: float) -> float:
        xs, ys = zip(*self.t.dyn)
        return float(np.interp(beat / self.t.meter + 1, xs, ys))

    def melody_at(self, beat: float) -> Ev | None:
        for e in self.mel:
            if e.beat <= beat < e.beat + e.dur:
                return e
        return None

    def ev(self, beat, dur, midi, vel, part, **kw) -> Ev:
        return Ev(beat, dur, midi, float(np.clip(vel * self.level(beat) / 0.7, 0.05, 1.0)), part, **kw)

    # -- each layer returns {part: [events]} --

    def solo_line(self) -> list[Ev]:
        """The tune, shaped: higher notes lean out, long notes swell, phrase ends fall away."""
        out = []
        for i, e in enumerate(self.mel):
            nxt = self.mel[i + 1] if i + 1 < len(self.mel) else None
            ending = nxt is None or nxt.beat - (e.beat + e.dur) > 0.01 or self.bar_of(e.beat) in self.t.breath and e.dur >= 2
            vel = 0.62 + 0.012 * (e.midi - 74) - (0.06 if ending else 0)
            out.append(self.ev(e.beat, e.dur, e.midi, vel, self.t.solo, swell=0.14 if e.dur >= 2 else 0.04))
        return out

    def asleep(self) -> dict[str, list[Ev]]:
        glass, cel, low = [], [], []
        prev = None
        for b, w, c in self.spans:
            top = voice(c, 66, 81, 2, prev)
            prev = top
            for n in top:
                glass.append(self.ev(b, w, n, 0.42, 'glass', swell=0.25))
            if b % (self.t.meter * 2) < 1e-6 or w >= self.t.meter * 2:
                bass = nearest(c.bass, 40, 36, 47)
                low.append(self.ev(b, max(w, self.t.meter * 2), bass, 0.34, 'cellos.drone', swell=0.3))
        # The celesta remembers the head of the tune, an octave up, once in each phrase-pair.
        head = [e for e in self.mel if e.beat < self.mel[0].beat + self.t.meter * 2 - 1e-6][:4]
        start = self.mel[0].beat
        total = len(self.t.chart.bars) * self.t.meter
        span = self.t.meter * self.t.phrase * 2
        k = 0
        while start + k * span < total:
            off = k * span + (self.t.meter if k % 2 else 0)
            for j, e in enumerate(head):
                at = e.beat + off
                if at < total:
                    cel.append(self.ev(at + 0.03 * j, e.dur + 1, e.midi + 12, 0.36 - 0.03 * j, 'celesta'))
            k += 1
        return {'glass': glass, 'celesta.dream': cel, 'cellos.drone': low}

    def harp(self) -> dict[str, list[Ev]]:
        t = self.t
        out = []
        for b, w, c in self.spans:
            bass = nearest(c.bass, 43, 34, 50)
            # The note above the bass is a chord tone a fourth to a sixth up, never a fifth that is not in the chord.
            fifth = min((n for n in range(bass + 5, bass + 10) if n % 12 in c.tones), key=lambda n: abs(n - bass - 7))
            ups = voice(c, 55, 79, 5, None)
            beats = int(round(w))
            if t.feel == '3/4':
                seq = ups[:5]
                for k in range(max(1, int(round(w / 3)))):
                    run = seq if k % 2 == 0 else seq[::-1]
                    out.append(self.ev(b + 3 * k, 2.5, bass, 0.62, 'harp'))
                    for i, n in enumerate(run):
                        at = 3 * k + 0.5 * (i + 1)
                        if at < w:
                            out.append(self.ev(b + at, 2.5, n, 0.5 - 0.03 * i, 'harp'))
            elif t.feel == '4/4':
                seq = [bass, fifth] + ups[1:4] + [ups[4], ups[3], ups[2]]
                for k in range(beats * 2):
                    n = seq[k % 8]
                    out.append(self.ev(b + 0.5 * k, 2.0, n, (0.6 if k % 8 == 0 else 0.44) - 0.02 * (k % 4), 'harp'))
            else:  # 6/8 ripple: low, fifth, tenth, up, down
                seq = [bass, fifth] + ups[1:4] + [ups[2]]
                for k in range(beats):
                    n = seq[k % 6]
                    out.append(self.ev(b + k, 3.0, n, (0.62 if k % 6 == 0 else 0.46 if k % 3 == 0 else 0.4), 'harp'))
        # Celesta answers where the tune holds a long note.
        cel = []
        for e in self.mel:
            if e.dur >= t.meter - 1e-6 or (t.feel != '3/4' and e.dur >= t.meter / 2):
                c = t.chart.at(e.beat + 1)
                hi = voice(c, 84, 96, 3, None)[::-1]
                step = 0.5 if t.feel == '3/4' else (1.0 if t.feel == '6/8' else 0.5)
                for j, n in enumerate(hi):
                    cel.append(self.ev(e.beat + step * (j + 2), 2, n, 0.42 - 0.05 * j, 'celesta'))
        return {'harp': out, 'celesta': cel}

    def counter(self, lo: int, hi: int, part: str, vel=0.5) -> list[Ev]:
        """A guide-tone line: thirds and sevenths, nearest step, never treading on the tune."""
        out = []
        cur = (lo + hi) // 2
        for b, w, c in self.spans:
            pieces = [(b, w)] if w <= self.t.meter else [(b, w / 2), (b + w / 2, w / 2)]
            for pb, pw in pieces:
                m = self.melody_at(pb + 0.01)
                opts = [n for n in range(lo, hi + 1) if n % 12 in (c.guide or c.tones)]
                if m:
                    opts = [n for n in opts if abs(n - m.midi) > 2 and n < m.midi] or opts
                n = min(opts, key=lambda n: abs(n - cur) + (0.5 if n == cur else 0))
                cur = n
                out.append(self.ev(pb, pw, n, vel, part, swell=0.12))
        return out

    def strings(self) -> dict[str, list[Ev]]:
        vio, cel, bas = [], [], []
        prev = None
        for b, w, c in self.spans:
            m = self.melody_at(b + 0.01)
            v = voice(c, 53, 70, 3, prev, top_avoid=m.midi if m else None)
            prev = v
            for n in v:
                vio.append(self.ev(b, w, n, 0.44, 'violas', swell=0.12))
            cel.append(self.ev(b, w, nearest(c.bass, 44, 36, 50), 0.48, 'cellos', swell=0.1))
            bas.append(self.ev(b, w, nearest(c.bass, 36, 28, 43), 0.42, 'bass'))
        return {'violas': vio, 'cellos': cel, 'bass': bas}

    def hand_drums(self) -> dict[str, list[Ev]]:
        t = self.t
        drum, hi, sh = [], [], []
        for bar in range(len(t.chart.bars)):
            b = bar * t.meter
            if t.feel == '3/4':
                drum.append(self.ev(b, 1, 60, 0.5, 'drum'))
                hi.append(self.ev(b + 2, 1, 60, 0.3, 'drummute'))
                for k in (0.5, 1.5, 2.5):
                    sh.append(self.ev(b + k, 0.5, 60, 0.38, 'shaker'))
            elif t.feel == '4/4':
                drum.append(self.ev(b, 1, 60, 0.5, 'drum'))
                hi.append(self.ev(b + 2.5, 1, 60, 0.28, 'drummute'))
                for k in range(4):
                    sh.append(self.ev(b + k + 0.5, 0.5, 60, 0.36, 'shaker'))
            else:
                drum.append(self.ev(b, 1, 60, 0.5, 'drum'))
                hi.append(self.ev(b + 3, 1, 60, 0.32, 'drummute'))
                for k in (2, 5):
                    sh.append(self.ev(b + k, 1, 60, 0.34, 'shaker'))
        return {'drum': drum, 'drummute': hi, 'shaker': sh}

    def wake3(self) -> dict[str, list[Ev]]:
        part, lo, hi = {'violin': ('flute.counter', 62, 74), 'flute': ('cellos.counter', 55, 67), 'horn': ('flute.counter', 67, 81)}[self.t.solo]
        out = self.strings()
        out[part] = self.counter(lo, hi, part, 0.46)
        out.update(self.hand_drums())
        return out

    def soaring(self) -> dict[str, list[Ev]]:
        fl, gl, cel = [], [], []
        if self.t.solo != 'flute':
            for e in self.mel:
                fl.append(self.ev(e.beat, e.dur, e.midi + (12 if self.t.solo == 'violin' else 24), 0.46 + 0.01 * (e.midi - 74), 'flute', swell=0.1))
        else:
            for e in self.mel:
                fl.append(self.ev(e.beat, e.dur, e.midi - 12, 0.5, 'violin', swell=0.1))
        for e in self.mel:
            if e.dur >= self.t.meter / 2:
                gl.append(self.ev(e.beat + 0.1, e.dur, e.midi + 12 if e.midi < 82 else e.midi, 0.3, 'glass'))
        for b, w, c in self.spans:
            ups = voice(c, 79, 96, 4, None)
            for j, n in enumerate(ups):
                cel.append(self.ev(b + 0.25 * j + 0.5, 1.5, n, 0.34 + 0.03 * j, 'celesta'))
        return {'flute.high' if self.t.solo != 'flute' else 'violin.low': fl, 'glass.high': gl, 'celesta.climb': cel}

    def arrival(self) -> dict[str, list[Ev]]:
        vl, ce, bells, chimes = [], [], [], []
        for e in self.mel:
            vl.append(self.ev(e.beat, e.dur, e.midi if self.t.solo != 'horn' else e.midi + 12, 0.5, 'vlns', swell=0.12))
            low = e.midi - 12 if self.t.solo != 'horn' else e.midi
            if low >= 43:
                ce.append(self.ev(e.beat, e.dur, low, 0.5, 'cellos.tune', swell=0.12))
        t = self.t
        for i, (b, w, c) in enumerate(self.spans):
            bar = self.bar_of(b)
            if (bar - t.loop[0]) % t.phrase == 0 and abs(b - (bar - 1) * t.meter) < 1e-6:
                bells.append(self.ev(b, 6, nearest(c.root, 60, 55, 66), 0.5, 'tubular'))
            for j, n in enumerate(voice(c, 72, 86, 2, None)):
                chimes.append(self.ev(b + 0.02 * j, 4, n, 0.4, 'chimes'))
        out = {'vlns.tune': vl, 'cellos.tune': ce, 'tubular': bells, 'chimes': chimes}
        if t.solo != 'horn':
            out['horn.counter'] = self.counter(55, 69, 'horn.counter', 0.55)
        else:
            out['violas.counter'] = self.counter(60, 72, 'violas.counter', 0.5)
        return out

    def rush(self) -> dict[str, list[Ev]]:
        """Joy: the drums dance, the harp runs in eighths, strings sparkle on the off-beats."""
        t = self.t
        doum, tek, ka, sh, harp, vl, fc = [], [], [], [], [], [], []
        step = 0.5 if t.feel != '6/8' else 1.0
        for bar in range(len(t.chart.bars)):
            b = bar * t.meter
            c = t.chart.at(b + 0.01)
            n_steps = int(t.meter / step)
            ups = voice(c, 62, 86, 6, None)
            run = ups + ups[-2:0:-1]
            for k in range(n_steps):
                at = b + k * step
                harp.append(self.ev(at, 1.0, run[(k + bar * 3) % len(run)], 0.5 if k % 2 == 0 else 0.42, 'harp'))
                sh.append(self.ev(at, step, 60, 0.42 if k % 2 else 0.3, 'shaker'))
            if t.feel == '3/4':
                doum.append(self.ev(b, 1, 60, 0.75, 'doum'))
                tek += [self.ev(b + 1.5, 0.5, 60, 0.45, 'tek'), self.ev(b + 2, 0.5, 60, 0.55, 'tek')]
                ka.append(self.ev(b + 2.5, 0.5, 60, 0.4, 'ka'))
                if bar % 2:
                    doum.append(self.ev(b + 1, 1, 60, 0.5, 'doum'))
            elif t.feel == '4/4':
                doum += [self.ev(b, 1, 60, 0.75, 'doum'), self.ev(b + 2.5, 1, 60, 0.55, 'doum')]
                tek += [self.ev(b + 1, 0.5, 60, 0.5, 'tek'), self.ev(b + 3, 0.5, 60, 0.55, 'tek')]
                ka += [self.ev(b + 1.5, 0.5, 60, 0.35, 'ka'), self.ev(b + 3.5, 0.5, 60, 0.4, 'ka')]
            else:
                doum += [self.ev(b, 1, 60, 0.75, 'doum'), self.ev(b + 3, 1, 60, 0.55, 'doum')]
                tek += [self.ev(b + 2, 1, 60, 0.5, 'tek'), self.ev(b + 5, 1, 60, 0.5, 'tek')]
            if bar % 4 == 0:
                fc.append(self.ev(b, 4, 60, 0.5, 'fingercym'))
            top = voice(c, 74, 86, 2, None)
            for k in range(1, int(t.meter / step), 2):
                for n in top:
                    vl.append(self.ev(b + k * step, step * 0.45, n, 0.5, 'vlns'))
        return {'doum': doum, 'tek': tek, 'ka': ka, 'shaker.rush': sh, 'harp.run': harp, 'vlns.spark': vl, 'fingercym': fc}

    def layers(self) -> dict[str, dict[str, list[Ev]]]:
        return {
            'asleep': self.asleep(),
            'wake1': self.harp(),
            'wake2': {self.t.solo: self.solo_line()},
            'wake3': self.wake3(),
            'soaring': self.soaring(),
            'arrival': self.arrival(),
            'rush': self.rush(),
        }


def window(parts: dict[str, list[Ev]], lo_beat: float, hi_beat: float, shift: float = 0.0) -> dict[str, list[Ev]]:
    """Keep the events that start inside [lo, hi), moved by `shift` beats."""
    out = {}
    for k, evs in parts.items():
        out[k] = [Ev(e.beat + shift, min(e.dur, hi_beat - e.beat + 1.5), e.midi, e.vel, e.part, e.legato, e.swell)
                  for e in evs if lo_beat - 1e-6 <= e.beat < hi_beat - 1e-6]
    return out
