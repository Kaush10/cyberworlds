"""Builds the grain layers of the surface library from CC0 scans, and the one history-noise layer.

    python assets/surface/grain.py            # fetches what is missing, writes tmp/surface/layers/*.png

Each scan becomes one RGBA layer, linear, 1024 square, seamless:
    R  albedo detail: log luminance with everything larger than a fifth of the tile removed, 0.5 = mean
    G  height detail, high-passed the same way, 0.5 = mean
    BA tangent normal xy, high-passed, 0.5 = flat
Colour is not kept: each world tints a layer with its own two-colour ramp, so one scan serves several worlds.
Removing the large scale is what keeps a tile from repeating: structure and panel scale come from elsewhere.

The history layer is made here from filtered noise, tileable because it is built in the frequency domain:
    R  fbm blotches, for staining and bleaching       G  vertical runs, long in y and fine in x
    B  pits and drip spots                             A  patches, for moss, scorch and repairs
"""

import io
import json
import sys
import urllib.request
import zipfile
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
SRC = ROOT / 'tmp' / 'surface' / 'src'
OUT = ROOT / 'tmp' / 'surface' / 'layers'
SPEC = json.loads((HERE / 'sources.json').read_text())
N = SPEC['size']


def fetch(asset):
    folder = SRC / asset
    if folder.exists() and any(folder.glob('*_Color.jpg')):
        return folder
    url = f'https://ambientcg.com/get?file={asset}_2K-JPG.zip'
    print('fetch', url)
    data = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'surface-build'}), timeout=120).read()
    folder.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        for name in z.namelist():
            if name.endswith('.jpg'):
                (folder / Path(name).name).write_bytes(z.read(name))
    return folder


def load(folder, kind, mode):
    path = next(folder.glob(f'*_{kind}.jpg'))
    im = Image.open(path).convert(mode).resize((N, N), Image.LANCZOS)
    return np.asarray(im, dtype=np.float64) / 255.0


def blur(a, sigma):
    """Gaussian blur on a torus, so the result tiles."""
    f = np.fft.fftfreq(a.shape[0])
    g = np.exp(-2 * (np.pi * sigma) ** 2 * (f[:, None] ** 2 + f[None, :] ** 2))
    return np.real(np.fft.ifft2(np.fft.fft2(a) * g))


def srgb_to_linear(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def normalise(d, spread):
    """Centres on 0.5 and scales so the 1st and 99th percentiles land `spread` from the middle."""
    d = d - np.median(d)
    lo, hi = np.percentile(d, [1, 99])
    return np.clip(0.5 + d * spread / max(abs(lo), abs(hi), 1e-6), 0, 1)


def grain(asset):
    folder = fetch(asset)
    rgb = srgb_to_linear(load(folder, 'Color', 'RGB'))
    lum = np.log(np.maximum(rgb @ [0.2126, 0.7152, 0.0722], 1e-3))
    sigma = N / 5
    albedo = normalise(lum - blur(lum, sigma), 0.42)
    h = load(folder, 'Displacement', 'L')
    height = normalise(h - blur(h, sigma), 0.45)
    nrm = load(folder, 'NormalGL', 'RGB')[..., :2] * 2 - 1
    nrm = np.stack([c - blur(c, sigma / 2) for c in np.moveaxis(nrm, -1, 0)], -1)
    # Scans differ tenfold in normal strength. Bring each to one strength (gain at most 5) so a world sets it.
    nrm *= min(5.0, 0.4 / max(np.percentile(np.abs(nrm), 99), 1e-6))
    nrm = np.clip(nrm * 0.5 + 0.5, 0, 1)
    return np.dstack([albedo, height, nrm])


def spectrum_noise(rng, beta, ax=1.0, ay=1.0, low=1.0):
    """White noise shaped to 1/f^beta, optionally stretched (ax, ay scale the frequency axes)."""
    f = np.fft.fftfreq(N) * N
    fx, fy = np.meshgrid(f * ax, f * ay)
    r = np.sqrt(fx**2 + fy**2)
    amp = np.where(r < low, 0, 1 / np.maximum(r, 1) ** beta)
    n = np.real(np.fft.ifft2(np.fft.fft2(rng.standard_normal((N, N))) * amp))
    return (n - n.mean()) / n.std()


def history():
    rng = np.random.default_rng(7)
    blotch = spectrum_noise(rng, 1.6, low=1)
    runs = spectrum_noise(rng, 1.2, ax=1.0, ay=14.0, low=2)  # columns: varies along x, barely along y
    runs = runs + 0.5 * spectrum_noise(rng, 1.0, ax=1.0, ay=40.0, low=6)
    pits = spectrum_noise(rng, 0.5, low=40)
    pits = np.clip((pits - 1.2) * 0.7, 0, 1)
    patch = spectrum_noise(rng, 1.9, low=2) + 0.35 * spectrum_noise(rng, 1.1, low=12)
    sq = lambda n: np.clip(0.5 + n * 0.18, 0, 1)
    return np.dstack([sq(blotch), sq(runs), pits, sq(patch)])


def save(name, a):
    OUT.mkdir(parents=True, exist_ok=True)
    Image.fromarray(np.round(a * 255).astype(np.uint8), 'RGBA').save(OUT / f'{name}.png')
    print('wrote', name)


if __name__ == '__main__':
    only = set(sys.argv[1:])
    for g in SPEC['grains']:
        if not only or g['id'] in only:
            save(g['id'], grain(g['source']))
    if not only or 'history' in only:
        save('history', history())
