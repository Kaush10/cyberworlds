"""Render World I's music.

  python scripts/music/render.py --samples <VSCO+VCSL root> --work <scratch dir> sketches
  python scripts/music/render.py --samples <root> --work <dir> score --theme 1 --public public/music/world-1

`sketches` writes the three candidate themes as full mixes. `score` writes the chosen theme as looping stems
that share one clock and one length, the one-shot answers, a manifest, and a journey from asleep to awake.
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess

import numpy as np
from scipy.io import wavfile

import band
import hall
from compose import LAYERS, THEMES, Arranger, Theme, window
from sampler import SR
from score import Clock, Ev, line, nearest, voice, chord

TARGET_LUFS = -18.0
PAD = 11025  # samples (at the render rate) of the loop copied before and after it in each file: see `encode_loop`
FILE_SR = 32000  # shipped rate: the same bits buy a cleaner 0-15 kHz than at 44.1 kHz
FILE_PAD = PAD * FILE_SR // SR


def merge(*dicts):
    out: dict[str, list[Ev]] = {}
    for d in dicts:
        for k, v in d.items():
            out.setdefault(k, []).extend(v)
    return out


def bends(t: Theme, bars: int, first_bar: int, ritard: bool) -> list[tuple[float, float]]:
    """A breath at every phrase end, a little forward lean into each climb, and a final ritardando if asked."""
    pts = [(0, 1.0)]
    for b in t.breath:
        k = b - first_bar
        if 0 <= k < bars:
            pts += [((k + 0.35) * t.meter, 1.0), ((k + 0.9) * t.meter, 0.94), ((k + 1) * t.meter - 0.01, 0.985)]
    if ritard:
        pts += [((bars - 3) * t.meter, 1.0), (bars * t.meter, 0.8)]
    pts.append((bars * t.meter, pts[-1][1] if ritard else 1.0))
    return sorted(set(pts))


def to_mp3(wav: str, mp3: str, quality: float, rate: int | None = None) -> None:
    resample = ['-af', 'aresample=resampler=soxr:precision=28', '-ar', str(rate)] if rate else []
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, *resample, '-codec:a', 'libmp3lame', '-q:a', str(quality), mp3], check=True)


def write_wav(path: str, x: np.ndarray) -> None:
    wavfile.write(path, SR, np.clip(x, -1, 1).astype(np.float32))


def finish(x: np.ndarray, loop: bool) -> np.ndarray:
    """Bus: rumble out, then tape colour. Circular for loops so the seam carries no filter transient."""
    def chain(y):
        return hall.tape(hall.highpass(y, 28))
    return hall.circular(chain, x) if loop else chain(x)


def sketches(args, ir):
    os.makedirs(args.out, exist_ok=True)
    for t in THEMES:
        a = Arranger(t, seed=11)
        lay = a.layers()
        bars = len(t.chart.bars)
        parts = {}
        for name in LAYERS:
            if name in t.windows:
                lo, hi = t.windows[name]
                parts = merge(parts, window(lay[name], (lo - 1) * t.meter, hi * t.meter))
        clock = Clock(t.bpm, bars * t.meter + 0.0, bends(t, bars, 1, True))
        x = band.mix(parts, clock, args.samples, args.cache, seed=3, loop=False, ir=ir)
        x = x[: int((clock.length + 5.0) * SR)]
        x = finish(x, False)
        fade = int(4.0 * SR)
        x[-fade:] *= np.linspace(1, 0, fade)[:, None] ** 2
        g = 10 ** ((TARGET_LUFS - hall.lufs(x)) / 20)
        x *= g
        wav = os.path.join(args.work, f'{t.key}.wav')
        write_wav(wav, x)
        to_mp3(wav, os.path.join(args.out, f'{t.key}.mp3'), 2)
        print(f'{t.key}: {len(x) / SR:.1f}s, {hall.lufs(x):.1f} LUFS, peak {hall.true_peak_db(x):.1f} dBTP')


def encode_loop(x: np.ndarray, path_wav: str, path_mp3: str, quality: int) -> None:
    """Write a loop with PAD samples of its own end before it and of its start after it.

    The file is then periodic across its whole span, so a player may loop any window of exactly the loop's
    length that starts within PAD of the nominal start: decoder delay, priming and padding cannot open a gap.
    """
    padded = np.concatenate([x[-PAD:], x, x[:PAD]])
    write_wav(path_wav, padded)
    to_mp3(path_wav, path_mp3, quality, FILE_SR)


def stingers(t: Theme, ir, args) -> dict[str, np.ndarray]:
    """The answers the world gives, in the score's key: a pulse, a relay waking, and the gate."""
    out = {}
    m = t.meter
    # Pulse: the glass sun's three notes on celesta over a breath of glass.
    pulse = {
        'celesta': line('F#6:0.5 E6:0.5 G#6:2', 'celesta', 1, 3),
        'glass': [Ev(0.4, 2.2, 80, 0.32, 'glass', swell=0.3)],
    }
    out['pulse'] = (pulse, Clock(84, 3))
    # Relay waking: a harp sweep up the Lydian scale, a chime, and the violin naming the motif.
    scale = [62, 64, 66, 68, 69, 71, 73]
    sweep = [Ev(0.12 * i, 3, scale[i % 7] + 12 * (i // 7), 0.42 + 0.02 * i, 'harp') for i in range(15)]
    relay = {
        'harp': sweep,
        'chimes': [Ev(1.8, 6, 74, 0.6, 'chimes'), Ev(1.82, 6, 81, 0.45, 'chimes')],
        'violin': [Ev(2.0, 1.0, 78, 0.6, 'violin'), Ev(3.0, 0.8, 76, 0.58, 'violin'), Ev(3.8, 3.2, 80, 0.66, 'violin', swell=0.2)],
        'glass': [Ev(1.6, 5, 74, 0.35, 'glass', swell=0.3), Ev(1.6, 5, 81, 0.3, 'glass')],
    }
    out['relay'] = (relay, Clock(84, 7))
    # Gate: flat-six, the Lydian two, the dominant breathing, home — the whole hall at once.
    seq = [('Bbmaj7', 0, 3), ('E/G#', 3, 3), ('A7sus4', 6, 2), ('A7', 8, 1), ('Dadd9', 9, 9)]
    parts: dict[str, list[Ev]] = {}
    prev = None
    for sym, b, w in seq:
        c = chord(sym)
        v = voice(c, 53, 72, 4, prev)
        prev = v
        for n in v:
            parts.setdefault('violas', []).append(Ev(b, w, n, 0.62, 'violas', swell=0.15))
        parts.setdefault('cellos', []).append(Ev(b, w, nearest(c.bass, 44, 36, 50), 0.62, 'cellos'))
        parts.setdefault('bass', []).append(Ev(b, w, nearest(c.bass, 36, 28, 43), 0.55, 'bass'))
        for i, n in enumerate(voice(c, 50, 84, 6, None)):
            parts.setdefault('harp', []).append(Ev(b + 0.06 * i, 3, n, 0.6, 'harp'))
    parts['vlns'] = [Ev(0, 3, 77, 0.6, 'vlns'), Ev(3, 3, 80, 0.66, 'vlns'), Ev(6, 3, 81, 0.7, 'vlns', swell=0.2), Ev(9, 8, 78, 0.72, 'vlns', swell=0.2)]
    parts['horn'] = [Ev(0, 3, 62, 0.6, 'horn'), Ev(3, 3, 64, 0.64, 'horn'), Ev(6, 3, 64, 0.66, 'horn'), Ev(9, 8, 66, 0.7, 'horn', swell=0.15)]
    parts['tubular'] = [Ev(9, 8, 62, 0.62, 'tubular')]
    parts['glass'] = [Ev(9, 8, 81, 0.38, 'glass', swell=0.3), Ev(9.1, 8, 85, 0.3, 'glass')]
    parts['celesta'] = [Ev(9 + 0.5 * i, 2, n, 0.42, 'celesta') for i, n in enumerate([86, 90, 93, 97, 93])]
    out['gate'] = (parts, Clock(84, 18, [(0, 1.0), (7, 0.95), (9, 0.85), (18, 0.85)]))
    rendered = {}
    for name, (p, clock) in out.items():
        y = band.mix(p, clock, args.samples, args.cache, seed=17, loop=False, ir=ir)
        y = finish(y, False)
        ring = np.nonzero(np.abs(y).max(1) > 1e-4)[0]
        y = y[: (ring[-1] + 1) if len(ring) else len(y)]
        fade = int(0.5 * SR)
        y[-fade:] *= np.linspace(1, 0, fade)[:, None] ** 2
        rendered[name] = y
    return rendered


def score(args, ir):
    t = THEMES[args.theme - 1]
    a = Arranger(t, seed=11)
    lay = a.layers()
    first, last = t.loop
    bars = last - first + 1
    beats = bars * t.meter
    raw = Clock(t.bpm, beats, bends(t, bars, first, False))
    # A whole hundredth of a second is a whole number of samples at both 44.1 and 32 kHz.
    seconds = round(raw.length, 2)
    clock = Clock(t.bpm, beats, bends(t, bars, first, False), seconds=seconds)
    n = int(round(seconds * SR))
    stems = {}
    for name in LAYERS:
        parts = window(lay[name], (first - 1) * t.meter, last * t.meter, shift=-(first - 1) * t.meter)
        x = band.mix(parts, clock, args.samples, args.cache, seed=5 + LAYERS.index(name), loop=True, ir=ir)
        stems[name] = x
        print(f'rendered {name}', flush=True)
    awake = sum(stems[k] for k in LAYERS if k != 'rush')
    # One gain for every stem, set so the whole world awake sits at the target loudness.
    g = 10 ** ((TARGET_LUFS - hall.lufs(finish(awake, True))) / 20)
    stems = {k: finish(v * g, True) for k, v in stems.items()}
    os.makedirs(args.public, exist_ok=True)
    os.makedirs(args.out, exist_ok=True)
    manifest = {'sampleRate': FILE_SR, 'loopSamples': round(seconds * FILE_SR), 'loopSeconds': seconds, 'pad': FILE_PAD, 'bpm': t.bpm,
                'beatsPerBar': t.meter, 'bars': bars, 'stems': {}, 'cues': {},
                'note': 'Each stem file holds `pad` samples of the loop\'s end, the loop, then `pad` samples of its start. '
                        'Loop [pad, pad + loopSamples) after decoding; the file is periodic, so a decoder delay under `pad` cannot open a gap. '
                        'All stems share one clock: start them together and they stay aligned.'}
    for k, x in stems.items():
        wav = os.path.join(args.work, f'stem-{k}.wav')
        mp3 = os.path.join(args.public, f'{k}.mp3')
        encode_loop(x, wav, mp3, args.quality)
        manifest['stems'][k] = {'file': f'{k}.mp3', 'lufs': round(hall.lufs(x), 1)}
    cues = stingers(t, ir, args)
    for k, y in cues.items():
        y = y * g
        wav = os.path.join(args.work, f'cue-{k}.wav')
        write_wav(wav, y)
        to_mp3(wav, os.path.join(args.public, f'{k}.mp3'), args.quality, FILE_SR)
        manifest['cues'][k] = {'file': f'{k}.mp3', 'seconds': round(len(y) / SR, 2), 'downbeat': band.LEAD}
    with open(os.path.join(args.public, 'manifest.json'), 'w') as f:
        json.dump(manifest, f, indent=2)
    journey(t, stems, cues['gate'] * g, n, clock, args)


def journey(t: Theme, stems, gate, n, clock: Clock, args):
    """About two and a half minutes of the world waking, each voice joining on a phrase, then the rush and the gate."""
    bar = lambda b: clock.sec(b * t.meter)  # seconds from loop start to the start of loop bar b (0-based)
    loop_s = n / SR
    # Absolute timeline in loop bars (0-based, may run past one loop). Each stem: (enter, leave) in bars.
    start = 16  # begin in the B section so the melody arrives at the top of the loop
    plan = {
        'asleep': (start, 80), 'wake1': (24, 80), 'wake2': (32, 80), 'wake3': (48, 80), 'soaring': (56, 72),
        'arrival': (56, 80), 'rush': (64, 72),
    }
    end_bar = 80
    def at(b):  # absolute bar -> seconds since journey start
        loops, r = divmod(b, 32)
        return loops * loop_s + bar(r) - bar(start)
    length = int((at(end_bar) + len(gate) / SR + 1) * SR)
    out = np.zeros((length, 2), np.float32)
    off = int(round(bar(start) * SR))
    for k, (lo, hi) in plan.items():
        x = stems[k]
        reps = int(np.ceil((length + off) / n)) + 1
        tiled = np.tile(x, (reps, 1))[off: off + length]
        g = np.zeros(length, np.float32)
        a, b = int(at(lo) * SR), int(at(hi) * SR)
        rise = int((0.4 if k in ('wake2',) else 2.5) * SR)
        fall = int(2.0 * SR)
        g[a:b] = 1
        g[a:a + rise] = np.linspace(0, 1, rise)[: len(g[a:a + rise])] ** 1.5
        if hi < end_bar:
            g[b - fall:b] = np.linspace(1, 0, fall)
        else:
            fall = int(1.2 * SR)
            g[b - fall:b] = np.linspace(1, 0, fall) ** 2
        if k == 'wake2':
            # The solo voice's entrance: pre-roll so its first bow is not clipped.
            g[a - int(0.6 * SR):a] = 1
        out += tiled * g[:, None]
    gs = int((at(end_bar) - band.LEAD) * SR)
    m = min(len(gate), length - gs)
    out[gs:gs + m] += gate[:m]
    out *= 10 ** ((TARGET_LUFS - hall.lufs(out)) / 20)
    wav = os.path.join(args.work, 'world-1-journey.wav')
    write_wav(wav, out)
    to_mp3(wav, os.path.join(args.out, 'world-1-journey.mp3'), 2)
    print(f'journey: {len(out) / SR:.1f}s, {hall.lufs(out):.1f} LUFS, peak {hall.true_peak_db(out):.1f} dBTP')


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--samples', required=True)
    p.add_argument('--work', required=True)
    p.add_argument('--out', required=True)
    p.add_argument('--public', default='public/music/world-1')
    p.add_argument('--theme', type=int, default=1)
    p.add_argument('--quality', type=float, default=6.5)
    p.add_argument('what', choices=['sketches', 'score'])
    args = p.parse_args()
    args.cache = os.path.join(args.work, 'cache')
    os.makedirs(args.work, exist_ok=True)
    ir = hall.hall_ir()
    (sketches if args.what == 'sketches' else score)(args, ir)


if __name__ == '__main__':
    main()
