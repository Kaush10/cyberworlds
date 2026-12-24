"""Render the Voyager's theme candidates and the music of World I.

  python scripts/music/render.py --samples <VSCO+VCSL root> --work <scratch dir> --out <review dir> themes
  python scripts/music/render.py --samples <root> --work <dir> --out <dir> --public public/music/world-1 world

`themes` writes the three candidates: each alone on piano, then in a short setting. `world` writes World I's
stems (each its own length), the restart, a manifest, and a journey through the four states.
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
import world1
from sampler import SR
from score import Clock

TARGET_LUFS = -18.0
PAD = 11025  # samples (at the render rate) of the loop copied before and after it in each file: see `encode_loop`
FILE_SR = 32000  # shipped rate: the same bits buy a cleaner 0-15 kHz than at 44.1 kHz
FILE_PAD = PAD * FILE_SR // SR


def to_mp3(wav: str, mp3: str, quality: float, rate: int | None = None) -> None:
    resample = ['-af', 'aresample=resampler=soxr:precision=28', '-ar', str(rate)] if rate else []
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, *resample, '-codec:a', 'libmp3lame', '-q:a', str(quality), mp3], check=True)


def write_wav(path: str, x: np.ndarray) -> None:
    wavfile.write(path, SR, np.clip(x, -1, 1).astype(np.float32))


def finish(x: np.ndarray, loop: bool) -> np.ndarray:
    """Bus: rumble below the felt range out, then tape colour. Circular for loops so the seam carries no transient."""
    def chain(y):
        return hall.tape(hall.highpass(y, 22), drive=1.3)
    return hall.circular(chain, x) if loop else chain(x)


def trim_tail(y: np.ndarray, floor=2e-4) -> np.ndarray:
    ring = np.nonzero(np.abs(y).max(1) > floor)[0]
    y = y[: (ring[-1] + 1) if len(ring) else len(y)].copy()
    fade = min(len(y), int(1.5 * SR))
    y[-fade:] *= np.linspace(1, 0, fade)[:, None] ** 2
    return y


def render(p: world1.Piece, args, ir, seed: int) -> np.ndarray:
    clock = p.clock
    if p.loop:
        # A whole hundredth of a second is a whole number of samples at both 44.1 and 32 kHz.
        clock = Clock(clock.bpm, clock.beats, clock.bend, seconds=round(clock.length, 2))
    x = band.mix(p.parts, clock, args.samples, args.cache, seed=seed, loop=p.loop, ir=ir, tones=world1.TONES)
    return finish(x, p.loop)


def place_in_world(p: world1.Piece, x: np.ndarray) -> np.ndarray:
    """The piece's level in the world, and for the hum, its weight moved below 60 Hz."""
    if p.felt:
        def body(y):
            return hall.peak(hall.shelf(y, 58, 7.0, high=False), 115, -5.0, 0.8)
        x = hall.circular(body, x) if p.loop else body(x)
    return x * 10 ** (p.trim / 20)


def themes(args, ir):
    os.makedirs(args.out, exist_ok=True)
    for i, p in enumerate(world1.candidates()):
        x = trim_tail(render(p, args, ir, seed=3 + i))
        x *= 10 ** ((TARGET_LUFS - 2 - hall.lufs(x)) / 20)
        wav = os.path.join(args.work, f'{p.key}.wav')
        write_wav(wav, x)
        to_mp3(wav, os.path.join(args.out, f'{p.key}.mp3'), 2)
        print(f'{p.key}: {len(x) / SR:.1f}s, {hall.lufs(x):.1f} LUFS, peak {hall.true_peak_db(x):.1f} dBTP', flush=True)


def encode_loop(x: np.ndarray, path_wav: str, path_mp3: str, quality: float) -> None:
    """Write a loop with PAD samples of its own end before it and of its start after it.

    The file is then periodic across its whole span, so a player may loop any window of exactly the loop's
    length that starts within PAD of the nominal start: decoder delay, priming and padding cannot open a gap.
    """
    write_wav(path_wav, np.concatenate([x[-PAD:], x, x[:PAD]]))
    to_mp3(path_wav, path_mp3, quality, FILE_SR)


STATES = {
    'exploring': ['hum', 'count', 'explore'],
    'before': ['hum', 'count', 'before'],
    'run': ['hum', 'count', 'run'],
    'restart': ['hum', 'restart'],
}


def tiled(x: np.ndarray, n: int) -> np.ndarray:
    return np.tile(x, (n // len(x) + 1, 1))[:n]


def world(args, ir):
    pieces = world1.world()
    raw = {}
    for i, p in enumerate(pieces):
        cached = os.path.join(args.work, f'raw-{p.key}.npy')
        if args.reuse and os.path.exists(cached):
            raw[p.key] = np.load(cached)
        else:
            raw[p.key] = render(p, args, ir, seed=20 + i)
            np.save(cached, raw[p.key])
        raw[p.key] = place_in_world(p, raw[p.key])
        print(f'rendered {p.key}', flush=True)
    raw['restart'] = trim_tail(raw['restart'])
    # One gain for everything, set so the loudest sustained state, the run, sits at the target.
    n = int(140 * SR)
    g = 10 ** ((TARGET_LUFS - hall.lufs(sum(tiled(raw[k], n) for k in STATES['run']))) / 20)
    audio = {k: v * g for k, v in raw.items()}
    os.makedirs(args.public, exist_ok=True)
    manifest = {
        'sampleRate': FILE_SR, 'pad': FILE_PAD, 'stems': {}, 'oneShots': {}, 'states': STATES,
        'note': ('Each stem file holds `pad` samples of its loop\'s end, the loop, then `pad` samples of its start. '
                 'Loop [pad, pad + loopSamples) after decoding; the file is periodic, so a decoder delay under `pad` '
                 'cannot open a gap. Stems have different lengths on purpose and drift against one another. '
                 'The count stops when the restart begins and returns when it has faded.'),
    }
    for p in pieces:
        x = audio[p.key]
        mp3 = os.path.join(args.public, f'{p.key}.mp3')
        if p.loop:
            encode_loop(x, os.path.join(args.work, f'stem-{p.key}.wav'), mp3, args.quality)
            seconds = len(x) / SR
            manifest['stems'][p.key] = {'file': f'{p.key}.mp3', 'loopSamples': round(seconds * FILE_SR),
                                        'seconds': round(seconds, 2), 'feel': p.feel}
        else:
            wav = os.path.join(args.work, f'cue-{p.key}.wav')
            write_wav(wav, x)
            to_mp3(wav, mp3, args.quality, FILE_SR)
            manifest['oneShots'][p.key] = {'file': f'{p.key}.mp3', 'seconds': round(len(x) / SR, 2),
                                           'downbeat': band.LEAD, 'feel': p.feel}
    with open(os.path.join(args.public, 'manifest.json'), 'w') as f:
        json.dump(manifest, f, indent=2)
    journey(audio, args)


def journey(audio, args):
    """Three minutes through the states: exploring, before, the run, the restart and its quiet."""
    def loop(k, length, offset=0.0):
        """Stem `k` looping for `length` samples, starting `offset` seconds into it."""
        x = audio[k]
        o = int(offset * SR)
        return np.tile(x, (int(np.ceil((length + o) / len(x))) + 1, 1))[o:o + length]

    # Seconds on the journey's clock.
    t_before, t_run, t_restart = 30.0, 60.0, 100.0
    restart = audio['restart']
    length = int((t_restart + len(restart) / SR) * SR)
    out = np.zeros((length, 2), np.float32)

    def env(points):
        xs, ys = zip(*points)
        return np.interp(np.arange(length) / SR, xs, ys).astype(np.float32)[:, None]

    end = length / SR
    out += loop('hum', length) * env([(0, 0), (4, 1), (end, 1)])
    out += loop('count', length) * env([(0, 0), (2, 1), (t_restart, 1), (t_restart + 1.5, 0), (end - 12, 0), (end - 9, 0.8), (end, 0.8)])
    out += loop('explore', length) * env([(0, 1), (t_before, 1), (t_before + 6, 0), (end, 0)])
    out += loop('before', length, offset=-t_before % len(audio['before']) / SR) * env(
        [(0, 0), (t_before - 2, 0), (t_before + 4, 1), (t_run, 1), (t_run + 4, 0), (end, 0)])
    # The run's last bar swells into its own downbeat: let it enter on that swell.
    run_len = len(audio['run']) / SR
    out += loop('run', length, offset=(run_len - (t_run + 6.0) % run_len) % run_len) * env(
        [(0, 0), (t_run, 0), (t_run + 5, 1), (t_restart + 3, 1), (t_restart + 8, 0), (end, 0)])
    a = int((t_restart - band.LEAD) * SR)
    m = min(len(restart), length - a)
    out[a:a + m] += restart[:m]
    out *= 10 ** ((TARGET_LUFS - hall.lufs(out)) / 20)
    fade = int(3 * SR)
    out[-fade:] *= np.linspace(1, 0, fade)[:, None]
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
    p.add_argument('--quality', type=float, default=5)
    p.add_argument('--reuse', action='store_true', help='mix from the last render of each piece')
    p.add_argument('what', choices=['themes', 'world'])
    args = p.parse_args()
    args.cache = os.path.join(args.work, 'cache')
    os.makedirs(args.work, exist_ok=True)
    ir = hall.hall_ir()
    (themes if args.what == 'themes' else world)(args, ir)


if __name__ == '__main__':
    main()
