"""The Voyager's theme, and World I: the Glass Meridian.

THE VOYAGER'S THEME is five or six notes that never quite come home. Every world harmonises it differently;
it resolves once, at the very end of the game. Three candidates, each first alone on a soft piano, then set.

THE GLASS MERIDIAN. Its makers measured the year of their end, lit one lamp for each year left, and stopped
living. The music is the ring itself humming, a count that never stops and never quite keeps time with
anything, and the theme heard as if through glass from very far away. Everything here is written by hand,
voice by voice, in seconds (60 to the minute) unless a piece names its own tempo.

Stems loop at uneven lengths so they drift against one another and the seams are hard to find:
  hum      100.00 s  the structure: organ pedal, slowed contrabass, slowed glass, its own resonance
  count     60.75 s  one soft tick every 2.43 s, far off, in step with nothing
  explore  132.00 s  almost nothing: the theme's first notes on a piano in another room, long silences
  before    84.00 s  before something enormous: low strings without vibrato, organ, the far horn
  run       68.57 s  a run at speed, 84 to the minute: weight and momentum, never triumph
  restart   one-shot: the great instrument turns and looks again; overwhelming, then very quiet
"""

from __future__ import annotations

from dataclasses import dataclass

from score import Clock, Ev, midi, seq

# The structure's own low tones, E1, B1 and E2: the resonance every stem is sent through.
TONES = [41.20, 61.74, 82.41]


@dataclass
class Piece:
    key: str
    feel: str  # what it should make a player feel
    clock: Clock
    parts: dict[str, list[Ev]]
    loop: bool
    trim: float = 0.0  # dB, the piece's place in the world's balance
    felt: bool = False  # move weight below 60 Hz: felt in the body more than heard


def shift(parts: dict[str, list[Ev]], by: float) -> dict[str, list[Ev]]:
    return {k: [Ev(e.beat + by, e.dur, e.midi, e.vel, e.swell) for e in v] for k, v in parts.items()}


def merge(*ds: dict[str, list[Ev]]) -> dict[str, list[Ev]]:
    out: dict[str, list[Ev]] = {}
    for d in ds:
        for k, v in d.items():
            out.setdefault(k, []).extend(v)
    return out


# ---------------- the three candidates ----------------
#  I.  Pendulum   D5 A4 C5 G4 Bb4 A4   falls by fourths and climbs by thirds, like a weight winding down;
#                                      it stops on the fifth, so the ear keeps waiting for D.
#  II. Short      A3 E4 F4 E4 C4 D4    opens a fifth, sighs a semitone, and stops one step above
#                                      the note it is reaching for.
#  III. Reach     B3 F#4 E4 D5 C#5     a fifth, a step back, a seventh up, and hangs on the note
#                                      before home.

SOLO = {
    'theme-1': 'D5:2.6@0.42 A4:2.4@0.36 C5:2.6@0.42 G4:2.4@0.34 Bb4:3.2@0.44 A4:7@0.32',
    'theme-2': 'A3:2.4@0.36 E4:2.2@0.42 F4:3.4@0.46 E4:2.0@0.36 C4:2.8@0.34 D4:7.2@0.38',
    'theme-3': 'B3:2.8@0.36 F#4:2.6@0.42 E4:2.2@0.36 D5:3.8@0.48 C#5:8.6@0.38',
}


def setting_1() -> dict[str, list[Ev]]:
    """Pendulum, held in fifths that never reach D minor: B-flat, A, G and back, under the far horn."""
    return {
        'bass': seq('Bb1:20@0.42 A1:14@0.4 G1:12@0.38 Bb1:16@0.34', swell=0.3),
        'cellosslow': seq('r:2 F2:16@0.34 E2:12@0.34 D2:14@0.32 F2:14@0.3', swell=0.25),
        'organ': seq('D3+A3:20@0.3 C3+G3:14@0.3 Bb2+F3:12@0.3 D3+A3:18@0.26', swell=0.3),
        'horn': seq('r:8 D4:3.5@0.5 A3:3@0.44 C4:3.5@0.5 G3:3@0.42 Bb3:3.5@0.52 A3:7@0.4', swell=0.2),
        'piano': seq('r:36 D5:3@0.38 A4:3@0.32 C5:3@0.38 G4:3@0.3 Bb4:4@0.4 r:2 A4:9@0.3'),
        'bowedvibe': seq('r:20 D6:10@0.2', swell=0.4),
        'glass': seq('r:46 A5:16@0.22', swell=0.4),
    }


def setting_2() -> dict[str, list[Ev]]:
    """Short, as a hymn on breathing organ, its inner voice falling A-G-F-E-E flat-D; it ends over B flat."""
    return {
        'horn': seq('r:4 A3:5@0.5 E4:4@0.52 F4:6@0.56 E4:4@0.48 C4:5@0.46 D4:10@0.5', swell=0.2),
        'organpedal': seq('r:4 F1:5 C2:4 D2:6 A1:4 Ab1:5 Bb1:12 r:2 F1:18', vel=0.42, swell=0.2),
        'organ': seq('r:4 C3:5 E3:4 D3:6 C#3:4 Eb3:5 F3:12 r:2 A3+C4:18@0.24', vel=0.3, swell=0.2),
        'cellosslow': seq('r:4 A2:5 G2:4 F2:6 E2:4 Eb2:5 D2:12', vel=0.34, swell=0.25),
        'piano': seq('r:42 A3:3@0.34 E4:3@0.38 F4:10@0.4'),
        'glass': seq('r:44 C6:14@0.18', swell=0.4),
    }


def setting_3() -> dict[str, list[Ev]]:
    """Reach, its seventh leap over C natural, its last note hanging over A as if D were next; D never comes."""
    return {
        'pianonear': seq('r:6 B3:3@0.38 F#4:3@0.42 E4:2.5@0.38 D5:4@0.5 C#5:9@0.4'),
        'bass': seq('r:6 G1:6@0.42 D2:3@0.4 C2:2.5@0.42 E1:4@0.4 A1:12@0.4 r:4 A1:20@0.32', swell=0.25),
        'cellosslow': seq('r:6 D3:6 A2:3 G2:2.5 G2:4 E2:12 r:4 E2:20', vel=0.32, swell=0.25),
        'psaltery': seq('r:24 C#6:14@0.3 r:6 F#5:12@0.24', swell=0.3),
        'horn': seq('r:40 D4:3@0.44 C#4:6@0.4 r:2 D4:3@0.4 C#4:8@0.36', swell=0.2),
        'glass': seq('r:30 F#5:20@0.18', swell=0.4),
    }


def candidates() -> list[Piece]:
    feels = {
        'theme-1': 'Something old winding down; patience; the ear waits for a home note that is withheld.',
        'theme-2': 'A small voice asking one plain question and stopping before the last word.',
        'theme-3': 'Longing: reaching up a seventh toward something, and being left just short of it.',
    }
    settings = {'theme-1': setting_1, 'theme-2': setting_2, 'theme-3': setting_3}
    out = []
    for key, solo in SOLO.items():
        parts = merge({'pianonear': seq(solo, 1.0)}, shift(settings[key](), 22.0))
        out.append(Piece(key, feels[key], Clock(60, 88), parts, loop=False))
    return out


# ---------------- World I: the Glass Meridian, on theme II ----------------
# Theme II here sits over the ring's E: its F rubs a semitone against the hum, and its last note, D,
# is the seventh above E, so it never sounds like home.

def hum() -> Piece:
    parts = {
        'organpedal': seq('E1:58@0.5', swell=0.3) + seq('E1:58@0.45', 50.0, swell=0.3),
        'organ': seq('r:20 B2:40@0.26 r:10 E3:30@0.24', swell=0.4),
        'bassslow': seq('r:5 E1:45@0.42 r:5 E1:45@0.4', swell=0.3),
        'glassslow': seq('r:30 B3:25@0.2 r:20 E4:22@0.18 r:3', swell=0.4),
        'gongrev': seq('r:62 A3:1@0.22'),
    }
    return Piece('hum', 'The ring itself, humming: felt in the chest more than heard.', Clock(60, 100), parts, True,
                 trim=-5.0, felt=True)


def count() -> Piece:
    period, ticks = 2.43, 25
    evs = [Ev(k * period, 0.2, 60, 0.3 + 0.04 * ((k * 7) % 5) / 4) for k in range(ticks)]
    return Piece('count', 'The years being counted off: patient, indifferent, slightly out of step.',
                 Clock(60, period * ticks), {'tick': evs}, True, trim=6.0)


def explore() -> Piece:
    parts = {
        'piano': seq('r:8 A3:3@0.3 E4:3@0.34 F4:7@0.36 r:41 A3:2.5@0.32 E4:2.5@0.36 F4:3.5@0.4 E4:2@0.32 C4:3@0.3 '
                     'D4:9@0.34 r:27.5 C4:3@0.26 D4:9@0.28', length=124)
        + seq('E2+B2:10@0.22', 62.0),
        'bass': seq('r:24 B1:16@0.32 r:35.5 G1:14@0.32 r:6.5 C2:14@0.3', swell=0.3),
        'bowedvibe': seq('r:38 B5:10@0.22', swell=0.4) + seq('C6:8@0.18', 41.0, swell=0.4),
        'pianorev': seq('B4+E5:2@0.28', 90.0),
        'glass': seq('G5:12@0.18', 100.0, swell=0.4),
    }
    return Piece('explore', 'Alone in an enormous, nearly silent place; a melody remembered from another room.',
                 Clock(60, 132), parts, True)


def before() -> Piece:
    parts = {
        'bass': seq('E1:44@0.46', swell=0.3) + seq('E1:44@0.46', 40.0, swell=0.3),
        'bass.upper': seq('B1:21@0.36 C2:21@0.4 B1:21@0.36 A1:21@0.34', swell=0.35, length=84),
        'cellosslow': seq('E2:20 F2:10 E2:12 G2:20 F#2:10 E2:12', vel=0.36, swell=0.3, length=84),
        'organ.top': seq('r:4 B3:10 C4:11 B3:10 A3:11 G3:21 A3:17', vel=0.28, swell=0.3, length=84),
        'organ.low': seq('E3:21 F3:21 E3:21 D3:21', vel=0.26, swell=0.3, length=84),
        'horn': seq('r:8 A3:5@0.46 E4:5@0.5 F4:9@0.54 r:23 E4:4@0.46 C4:5@0.44 D4:12@0.5 r:13', swell=0.25, length=84),
        'psaltery': seq('r:30 B5:12@0.26 r:28 C6:12@0.24 r:2', swell=0.35, length=84),
        'gongrev': seq('r:21 A3:1@0.36 r:41 A3:1@0.32'),
        'piano': seq('E1+E2:6@0.34 r:36 E1+E2:6@0.3'),
    }
    return Piece('before', 'Dread and awe: the size of what is ahead pressing in, nothing yet happening.',
                 Clock(60, 84), parts, True)


def run() -> Piece:
    """84 to the minute in 4/4, beats as the unit. Pedal changes every four bars: E F B-flat C A B."""
    pedals = ['E2', 'F2', 'Bb1', 'C2', 'A1', 'B1']
    ost = []
    for i, p in enumerate(pedals):
        # Each bar of quavers grouped 3+3+2: the weight falls unevenly, so it leans forward.
        bar = ' '.join(f'{p}:0.5@{v}' for v in (0.6, 0.38, 0.4, 0.56, 0.38, 0.4, 0.54, 0.42))
        ost += seq(' '.join([bar] * 4), i * 16.0)
    parts = {
        'bass': ost,
        'organpedal': seq('E1:16 F1:16 Bb1:16 C2:16 A1:16 B1:16', vel=0.4, swell=0.35, length=96),
        'cellos': seq('A3:8 E4:8 F4:8 E4:8 C4:8 D4:8 E3:16 C3:16 B2:16', vel=0.44, swell=0.2, length=96),
        'violas': seq('B3:16 A3:16 F3:16 G3:16 E3:16 F#3:16', vel=0.36, swell=0.25, length=96),
        'horn': seq('r:48 A3:8@0.5 E4:8@0.54 F4:8@0.58 E4:8@0.52 C4:8@0.5 D4:8@0.56', swell=0.2, length=96),
        # Low octaves every two bars: the weight of each step.
        'pianonear': [Ev(b, 6, midi(p) + o, 0.42) for i, p in enumerate(['E1', 'F1', 'Bb0', 'C1', 'A0', 'B0'])
                      for b in (i * 16.0, i * 16.0 + 8) for o in (0, 12)],
        'glass': seq('r:64 E5:16@0.22 F#5:16@0.24', swell=0.4, length=96),
        'gongrev': seq('r:95 A3:1@0.3'),
    }
    return Piece('run', 'Weight and momentum: something huge moving with you, not cheering you on.',
                 Clock(84, 96), parts, True)


def restart() -> Piece:
    """The instrument turns and looks again. Theme II in full, an octave up, over a bass that will not settle."""
    theme_hi = 'r:6 A4:4 E5:4 F5:5 E5:4 C5:5 D5:16'
    parts = {
        'gongrev': seq('r:6 A3:1@0.7'),
        'pianorev': seq('r:6 E3+B3+F4+C5:1@0.55'),
        'organfullpedal': seq('E1:6@0.4 F1:4@0.7 C2:4@0.7 Db1:5@0.75 A1:4@0.7 Ab1:5@0.72 Bb1:16@0.72', swell=0.2),
        'organfull': seq(theme_hi, vel=0.66, swell=0.15)
        + seq('r:6 E4:4 G4:4 Ab4:5 C#5:4 Eb4:5 F4:16', vel=0.6, swell=0.15)
        + seq('r:6 C4:4 E4:4 F4:5 A4:4 C4:5 D4:16', vel=0.58, swell=0.15),
        'vlns': seq(theme_hi, vel=0.7, swell=0.2),
        'violas': seq('r:6 E4:4 G4:4 Ab4:5 C#4:4 Eb4:5 F4:16', vel=0.62, swell=0.2),
        'cellos': seq('r:6 C3:4 E3:4 F3:5 A3:4 C3:5 D3:16', vel=0.64, swell=0.2),
        'bass': seq('r:6 F2:4 C2:4 Db2:5 A1:4 Ab1:5 Bb1:16', vel=0.62, swell=0.2),
        'bassslow': seq('E1:30@0.55', swell=0.3),
        'horn': seq('r:6 A3:4 E4:4 F4:5 E4:4 C4:5 D4:16', vel=0.62, swell=0.15),
        'gong': seq('r:6 A3:20@0.8 r:2 A3:20@0.55'),
        'bell': seq('r:28 D3:20@0.6'),
        'psaltery': seq('r:14 Ab5:5@0.34', swell=0.3),
        'glass': seq('r:30 D6:20@0.28', swell=0.4),
        'bowedvibe': seq('r:34 A5:18@0.24', swell=0.4),
        'piano': seq('r:60 A3:8@0.3'),
    }
    return Piece('restart', 'Overwhelming, beautiful and frightening at once; then a hush, and one note beginning again.',
                 Clock(60, 76), parts, False)


def world() -> list[Piece]:
    return [hum(), count(), explore(), before(), run(), restart()]
