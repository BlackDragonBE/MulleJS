"""
Export 05.DXR member 54 "09b005v0", the mouse-steering marker of the driving dialog, from the original movie into
site/assets/driving-extra-sprites-0.json/.webp.

Usage (repo root): python pipeline/build_scripts/extract_driving_extra.py [movies dir, default iso/miel1/MOVIES]
Needs the `shockwaveparser` package (pipeline/pyproject.toml) and Pillow. Safe to run again.
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / 'site' / 'assets'
SCALE = 2  # like the upscaled atlases; ESRGAN is not needed for one small flat icon


def member(out, movie, num, suffix):
    meta = json.loads((out / movie / 'metadata.json').read_text())
    for lib in meta['libraries']:
        path = out / movie / lib['name'] / f'{num}{suffix}'
        if path.exists():
            return path, lib['members'][str(num)]
    raise SystemExit(f'{movie} member {num} not found')


def export_marker(out):
    path, info = member(out, '05.DXR', 54, '.bmp')
    image = Image.open(path).convert('RGBA')
    size = (image.width * SCALE, image.height * SCALE)
    image = image.resize(size, Image.LANCZOS)
    # Only the round sign: the dithered corners repeat the dialog background, which is smoother in the upscaled art
    mask = Image.new('L', (size[0] * 4, size[1] * 4), 0)
    ImageDraw.Draw(mask).ellipse([v * SCALE * 4 for v in (2, 2, 79, 82)], fill=255)
    image.putalpha(ImageChops.multiply(image.getchannel('A'), mask.resize(size, Image.LANCZOS)))
    name = 'driving-extra-sprites-0'
    image.save(ASSETS / f'{name}.webp', lossless=True)
    frame = {'frame': {'x': 0, 'y': 0, 'w': size[0], 'h': size[1]},
             'regpoint': {'x': info['imageRegX'], 'y': info['imageRegY']},
             'dirFile': '05.DXR', 'dirName': info['name'], 'dirNum': 54}
    meta = {'size': {'w': size[0], 'h': size[1]}, 'image': f'assets/{name}.webp', 'scale': str(SCALE)}
    (ASSETS / f'{name}.json').write_text(json.dumps({'frames': {'1': frame}, 'meta': meta}))


def main():
    movies = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'iso' / 'miel1' / 'MOVIES'
    with tempfile.TemporaryDirectory() as tmp:
        src = Path(tmp) / 'in'
        src.mkdir()
        (src / '05.DXR').write_bytes((movies / '05.DXR').read_bytes())
        subprocess.run([sys.executable, str(ROOT / 'iso/tools/extract_movies.py'), str(src), tmp],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        out = Path(tmp) / 'cst_out_new'
        export_marker(out)


main()
