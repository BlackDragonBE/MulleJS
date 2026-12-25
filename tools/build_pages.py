"""
Put together the web root that GitHub Pages serves: miel1 at the root, miel2 in `miel2/`.

    python tools/build_pages.py <out> [--fast]

It copies `site/` and `site2/` to <out> (which it deletes first) and changes only the copy. Build the bundle before
(`npx vite build`, or tools\\rebuild.cmd). --fast skips the half-size atlases and the lossy images: for tests.
"""
import argparse
import hashlib
import re
import shutil
import subprocess
import sys
from pathlib import Path

TOOLS = Path(__file__).resolve().parent
REPO = TOOLS.parent


def run(script: str, *args):
    subprocess.run([sys.executable, str(TOOLS / script), *map(str, args)], check=True)


def stamp(folder: Path, other: str, half: bool):
    page = folder / 'index.html'
    html = page.read_text(encoding='utf-8')
    for name in ('bundle.js', 'style.css'):
        digest = hashlib.sha256((folder / name).read_bytes()).hexdigest()[:10]
        html = re.sub(re.escape(name) + r'(\?v=[^"\']*)?', f'{name}?v={digest}', html)
    marker = 'window.MULLE_RESOLUTION = 2'
    if html.count(marker) != 1:
        raise SystemExit(f'{page}: "{marker}" must occur exactly once')
    flags = f"; window.MULLE_SW = true; window.MULLE_OTHER_GAME = '{other}'"
    if half:
        flags += '; window.MULLE_HALF_ATLASES = true'
    page.write_text(html.replace(marker, marker + flags), encoding='utf-8', newline='')


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('out', type=Path)
    parser.add_argument('--fast', action='store_true', help='no half-size atlases, no lossy images')
    args = parser.parse_args()
    out = args.out.resolve()
    for source in (REPO / 'site', REPO / 'site2'):
        if out == source or out in source.parents:
            raise SystemExit(f'{out} would delete the source files')
    miel2 = out / 'miel2'

    if out.exists():
        shutil.rmtree(out)
    skip = shutil.ignore_patterns('*.half.*', '*.map')
    shutil.copytree(REPO / 'site', out, ignore=skip)
    shutil.copytree(REPO / 'site2', miel2, ignore=skip)
    for name in ('bundle.js', 'style.css'):
        shutil.copy2(out / name, miel2 / name)

    stamp(out, 'miel2/', not args.fast)
    stamp(miel2, '../', not args.fast)
    if not args.fast:
        run('to_half.py', out, miel2)
    run('to_mp3.py', out, miel2)
    if not args.fast:
        run('to_lossy_webp.py', out)
    run('make_sw.py', miel2, 'miel2')
    run('make_sw.py', out, 'miel1', '--exclude', 'miel2')


if __name__ == '__main__':
    main()
