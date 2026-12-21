"""
Convert the PNG atlases of a served game folder to lossless WebP and point the JSON files at the new names.

    python tools/to_webp.py site site2

For every `<site>/assets/**/*.png` it writes a lossless `.webp` next to it, checks that the alpha channel and every
visible pixel are identical, deletes the PNG and rewrites the file name in the JSON files under `assets/` and `data/`.
It skips files that are named in SKIP: `topography*` is terrain data that the game reads as pixel data. Run it again
after `pipeline/` or `iso/tools/install_miel2.py` has written new PNG atlases. Running it twice is safe.
"""
import json
import re
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image

SKIP = re.compile(r'^topography')


def convert(path: Path):
    src = Image.open(path).convert('RGBA')
    dst = path.with_suffix('.webp')
    src.save(dst, lossless=True, quality=100, method=6)
    a = np.asarray(src)
    b = np.asarray(Image.open(dst).convert('RGBA'))
    visible = a[..., 3] > 0
    if not (a[..., 3] == b[..., 3]).all() or not (a[visible] == b[visible]).all():
        dst.unlink()
        raise RuntimeError(f'{path}: WebP is not identical')
    before, after = path.stat().st_size, dst.stat().st_size
    path.unlink()
    return path.name, before, after


def main(sites):
    pngs = []
    for site in sites:
        for p in sorted((Path(site) / 'assets').rglob('*.png')):
            if not SKIP.match(p.name):
                pngs.append(p)
    before = after = 0
    names = set()
    with ProcessPoolExecutor() as pool:
        for name, b, a in pool.map(convert, pngs):
            before += b
            after += a
            names.add(name)
            print(f'{name}: {b / 1e6:.1f} -> {a / 1e6:.1f} MB', flush=True)
    print(f'total {before / 1e6:.0f} -> {after / 1e6:.0f} MB')

    # rewrite file names in the JSON files (pack files: textureURL, atlas files: meta.image)
    pattern = re.compile(r'(?<![A-Za-z0-9_-])(' + '|'.join(re.escape(n[:-4]) for n in sorted(names)) + r')\.png') if names else None
    changed = 0
    for site in sites:
        for folder in ('assets', 'data'):
            for j in (Path(site) / folder).rglob('*.json'):
                text = j.read_text(encoding='utf-8')
                new = pattern.sub(r'\1.webp', text) if pattern else text
                if new != text:
                    json.loads(new)
                    j.write_text(new, encoding='utf-8')
                    changed += 1
    print(f'{changed} JSON files updated')


if __name__ == '__main__':
    main(sys.argv[1:] or ['site', 'site2'])
