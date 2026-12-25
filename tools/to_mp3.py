"""
Make MP3 copies of the Ogg sounds, for browsers that cannot play Ogg (Safari before 18.4).

    python tools/to_mp3.py <folder>...

A folder is a web root such as a copy of `site`. For each `assets/*.ogg` it writes an `.mp3` beside it (same rate and
channels) and adds it to `audioURL` of the audio sprites in `assets/*-pack.json` and `*-pack.half.json`, after the Ogg:
the game takes the first one that the browser can play. It needs ffmpeg on the path, or `pip install imageio-ffmpeg`.
tools/build_pages.py runs it; the copies are not committed.
"""
import argparse
import json
import shutil
import subprocess
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path


def find_ffmpeg() -> str:
    found = shutil.which('ffmpeg')
    if found:
        return found
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


def convert(ffmpeg: str, source: Path):
    subprocess.run([ffmpeg, '-nostdin', '-v', 'error', '-y', '-i', str(source), '-c:a', 'libmp3lame', '-q:a', '4',
                    str(source.with_suffix('.mp3'))], check=True)


def add_to_packs(root: Path):
    for path in (root / 'assets').glob('*-pack*.json'):
        pack = json.loads(path.read_text(encoding='utf-8'))
        changed = False
        for section in pack.values():
            if not isinstance(section, dict):
                continue
            for entry in section.get('files', []):
                if entry.get('type') != 'audioSprite':
                    continue
                urls = entry['audioURL']
                ogg = urls if isinstance(urls, str) else urls[0]
                entry['audioURL'] = [ogg, str(Path(ogg).with_suffix('.mp3').as_posix())]
                changed = True
        if changed:
            path.write_text(json.dumps(pack), encoding='utf-8')


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('folders', type=Path, nargs='+')
    args = parser.parse_args()
    sources = [source for folder in args.folders for source in sorted((folder / 'assets').glob('*.ogg'))]
    if not sources:
        raise SystemExit('no .ogg files')
    for source in sources:
        with source.open('rb') as file:
            if file.read(40).startswith(b'version https://git-lfs'):
                raise SystemExit(f'{source} is a Git LFS pointer: run "git lfs pull" first')
    ffmpeg = find_ffmpeg()
    with ProcessPoolExecutor() as pool:
        list(pool.map(convert, [ffmpeg] * len(sources), sources))
    for folder in args.folders:
        add_to_packs(folder)
    print(f'{len(sources)} MP3 copies')


if __name__ == '__main__':
    main()
