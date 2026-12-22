"""
Recompress the lossless WebP images of a folder to lossy WebP, in place, to make the web download smaller.

    python tools/to_lossy_webp.py <folder> [--quality 92]

The GitHub Pages workflow runs it on the files that it deploys. Do not run it on `site/` or `site2/` in your
checkout: those keep the lossless images. File names do not change. The alpha channel stays lossless. It only reads
`.webp` files, so the terrain data (`topography*.png`) is not touched. A file that is already lossy, or that does not
get smaller, stays as it is.
"""
import argparse
import io
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from PIL import Image


def convert(path: Path, quality: int):
    data = path.read_bytes()
    before = len(data)
    # 'VP8L' is the chunk of a lossless image (with or without the VP8X header in front of it)
    if b'VP8L' not in data[:64]:
        return before, before
    out = io.BytesIO()
    Image.open(io.BytesIO(data)).convert('RGBA').save(out, 'WEBP', quality=quality, alpha_quality=100, method=4)
    if out.tell() >= before:
        return before, before
    path.write_bytes(out.getvalue())
    return before, out.tell()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('folder', type=Path)
    parser.add_argument('--quality', type=int, default=92)
    args = parser.parse_args()
    files = sorted(args.folder.rglob('*.webp'))
    if not files:
        raise SystemExit(f'no .webp files in {args.folder}')
    with ProcessPoolExecutor() as pool:
        sizes = list(pool.map(convert, files, [args.quality] * len(files)))
    before, after = (sum(column) for column in zip(*sizes))
    print(f'{len(files)} images: {before / 1e6:.0f} -> {after / 1e6:.0f} MB')


if __name__ == '__main__':
    main()
