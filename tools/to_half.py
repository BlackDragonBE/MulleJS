"""
Make half-size copies of the upscaled atlases, so that a phone needs a quarter of the texture memory.

    python tools/to_half.py <folder>...

A folder is a web root such as `site`. Next to each atlas pack of `assets/` it writes `<pack>-pack.half.json`, and for
each atlas of the pack with a scale of 2 or more `<atlas>.half.json` and `<atlas>.half.webp`. Atlases of scale 1 stay as
they are. The terrain data (`topography*`) is not touched: the games read its pixels. The game asks for these files on
a phone when the page sets `window.MULLE_HALF_ATLASES` (the GitHub Pages workflow does) or with `?half` in the address.
The copies are not committed.
"""
import argparse
import json
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from PIL import Image


def half_name(url: str) -> str:
    path = Path(url)
    return path.with_name(path.stem + '.half' + path.suffix).as_posix()


def convert_atlas(job):
    root, texture_url, atlas_url = job
    atlas = json.loads((root / atlas_url).read_text(encoding='utf-8'))
    image = Image.open(root / texture_url).convert('RGBA')
    # Pad to an even size first, so that every coordinate scales by exactly one half
    width, height = image.width + image.width % 2, image.height + image.height % 2
    if (width, height) != image.size:
        padded = Image.new('RGBA', (width, height))
        padded.paste(image)
        image = padded
    # Premultiplied alpha, so that transparent pixels do not leave a fringe
    small = image.convert('RGBa').resize((width // 2, height // 2), Image.BOX).convert('RGBA')
    small.save(root / half_name(texture_url), 'WEBP', lossless=True)
    for frame in atlas['frames'].values():
        frame['frame'] = {key: value / 2 if value % 2 else value // 2 for key, value in frame['frame'].items()}
    scale = float(atlas['meta']['scale']) / 2
    atlas['meta']['scale'] = str(int(scale) if scale.is_integer() else scale)
    (root / half_name(atlas_url)).write_text(json.dumps(atlas, separators=(',', ':')), encoding='utf-8')


def can_halve(root: Path, entry) -> bool:
    if entry.get('type') != 'atlas' or entry['key'].startswith('topography'):
        return False
    atlas = json.loads((root / entry['atlasURL']).read_text(encoding='utf-8'))
    return float(atlas.get('meta', {}).get('scale', 1)) >= 2


def plan(root: Path):
    """Write the half pack files of a web root; return the atlases to convert"""
    jobs = {}
    packs = sorted((root / 'assets').glob('*-pack.json'))
    if not packs:
        raise SystemExit(f'no asset packs in {root / "assets"}')
    for path in packs:
        pack = json.loads(path.read_text(encoding='utf-8'))
        for section in pack.values():
            if not isinstance(section, dict):
                continue
            for entry in section.get('files', []):
                if not can_halve(root, entry):
                    continue
                jobs[entry['atlasURL']] = (root, entry['textureURL'], entry['atlasURL'])
                entry['textureURL'] = half_name(entry['textureURL'])
                entry['atlasURL'] = half_name(entry['atlasURL'])
        path.with_name(path.stem + '.half.json').write_text(json.dumps(pack), encoding='utf-8')
    return list(jobs.values())


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('folders', type=Path, nargs='+')
    args = parser.parse_args()
    jobs = [job for folder in args.folders for job in plan(folder)]
    with ProcessPoolExecutor() as pool:
        list(pool.map(convert_atlas, jobs))
    print(f'{len(jobs)} half-size atlases')


if __name__ == '__main__':
    main()
