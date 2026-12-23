"""Packs grain layers and trim bakes into the KTX2 arrays the game downloads.

    python assets/surface/pack.py          # after grain.py and trim.py; needs KTX-Software's `ktx` (env KTX)

Per world, one array of three layers at 1024, always in the same slots:
    0 body    the main plate or stone       1 second  joints, repairs, fittings
    2 crust   what grows or settles on it
One history texture at 512, shared by every world: it is smooth, so it costs little at a quarter the texels.
Per trim sheet, one array of two layers:
    0 nx, ny, height, occlusion             1 material id, wear, cavity, unused
All linear, UASTC with Zstandard, with mipmaps. Writes proto/surface/tex/ and the preview sheets under tmp/surface.
"""

import os
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
LAYERS = ROOT / 'tmp' / 'surface' / 'layers'
TRIM = ROOT / 'tmp' / 'surface' / 'trim'
WORK = ROOT / 'tmp' / 'surface' / 'packed'
OUT = ROOT / 'proto' / 'surface' / 'tex'
KTX = os.environ.get('KTX', str(Path.home() / 'Tools' / 'ktx' / 'bin' / 'ktx.exe'))

WORLDS = {
    1: ('plate', 'cast', 'salt'),  # Glass Meridian: pale plate and cast stone, salt at the waterline
    2: ('paint', 'rust', 'moss'),  # Verdant Canopy: dark wet metal, scale, moss and roots
    3: ('plate', 'paint', 'cast'),  # Alabaster Zenith: white ceramic, pewter fittings, the grey tide in the joints
    4: ('paint', 'cast', 'rust'),  # Rust-Tide Archive: painted steel, concrete, rust in rain
    5: ('plate', 'cast', 'salt'),  # Crystalline Conduit: smoky glass body, stone foot, salt crust
    6: ('paint', 'cast', 'rust'),  # Helios Forge: black iron, slag stone, heat scale; soot comes from history
    7: ('rock', 'cast', 'salt'),  # Quiet Continuum: graphite stone, cut stone, pale mineral under drips
}
TRIMS = {'stone': (1, 3, 7), 'iron': (2, 4, 5, 6)}


def read(path):
    a = np.asarray(Image.open(path)).astype(np.float64)
    a /= 65535 if a.max() > 255 else 255
    return a[..., 0] if a.ndim == 3 else a


def blur(a, sigma):
    f = np.fft.fftfreq(a.shape[0])
    g = np.exp(-2 * (np.pi * sigma) ** 2 * (f[:, None] ** 2 + f[None, :] ** 2))
    return np.real(np.fft.ifft2(np.fft.fft2(a) * g))


def trim(sheet):
    """Rows flipped so v runs up the sheet, as the normal's y does."""
    nrm = np.asarray(Image.open(TRIM / f'{sheet}-normal.png')).astype(np.float64)
    nrm = nrm / (65535 if nrm.max() > 255 else 255)
    nx, ny = nrm[..., 0], nrm[..., 1]
    h = read(TRIM / f'{sheet}-height.png')
    ao = read(TRIM / f'{sheet}-ao.png')
    ident = read(TRIM / f'{sheet}-id.png')
    # Curvature from height at two small scales: convex edges wear bright, concave corners gather dirt.
    lap = sum(blur(h, s) - blur(h, s * 3) for s in (1.0, 2.5))
    wear = np.clip(lap * 120, 0, 1)
    cavity = np.clip(-lap * 120, 0, 1) * 0.6 + (1 - ao) * 0.6
    a = np.dstack([nx, ny, h, ao])[::-1]
    b = np.dstack([ident, wear, np.clip(cavity, 0, 1), np.zeros_like(h)])[::-1]
    return a, b


def png(name, a):
    WORK.mkdir(parents=True, exist_ok=True)
    path = WORK / f'{name}.png'
    Image.fromarray(np.round(np.clip(a, 0, 1) * 255).astype(np.uint8), 'RGBA').save(path)
    return path


def ktx(name, images):
    OUT.mkdir(parents=True, exist_ok=True)
    out = OUT / f'{name}.ktx2'
    layers = ['--layers', str(len(images))] if len(images) > 1 else []
    cmd = [KTX, 'create', '--format', 'R8G8B8A8_UNORM', '--assign-tf', 'linear', *layers,
           '--generate-mipmap', '--encode', 'uastc', '--uastc-quality', '1', '--uastc-rdo', '--uastc-rdo-l', '2',
           '--zstd', '19', *map(str, images), str(out)]
    subprocess.run(cmd, check=True)
    print(f'{out.name:18} {out.stat().st_size / 1e6:5.2f} MB')
    return out.stat().st_size


if __name__ == '__main__':
    sizes = {}
    for sheet in TRIMS:
        a, b = trim(sheet)
        sizes[f'trim-{sheet}'] = ktx(f'trim-{sheet}', [png(f'trim-{sheet}-0', a), png(f'trim-{sheet}-1', b)])
    hist = Image.open(LAYERS / 'history.png').resize((512, 512), Image.LANCZOS)
    hist.save(WORK / 'history-512.png')
    sizes['history'] = ktx('history', [WORK / 'history-512.png'])
    for w, layers in WORLDS.items():
        sizes[f'world-{w}'] = ktx(f'world-{w}', [LAYERS / f'{n}.png' for n in layers])
    for w in WORLDS:
        sheet = next(s for s, ws in TRIMS.items() if w in ws)
        print(f'world {w}: {(sizes[f"world-{w}"] + sizes[f"trim-{sheet}"] + sizes["history"]) / 1e6:.2f} MB to download')
