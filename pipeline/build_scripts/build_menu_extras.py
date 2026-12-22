"""
Build the miel1 menu assets that the main pipeline leaves out, as new packs in site/assets:

  click            SndMouseClick (00.CXT member 20)
  farewellMatch    12e003v0, the sound of the match of the farewell (12.DXR member 23)
  menuOutro        the background of the closing shot of the intro (10.DXR frames 90-106)

The sounds come from the original movies, extracted with
    java -cp ... ExtractMovies <movies dir with 00.CXT and 12.DXR> <out dir> sounds      (see iso/README.md)
The background needs no extraction: member 12 of 10.DXR is the still 03b007v0 (00.CXT member 65) without its
toolbox, which the intro draws as a sprite of its own. The upscaled still is copied and the toolbox painted out.

    python pipeline/build_scripts/build_menu_extras.py <out dir>
"""
import json
import subprocess
import sys
import wave
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ASSETS = Path(__file__).resolve().parents[2] / 'site' / 'assets'


def write_json(path, data):
    path.write_text(json.dumps(data), encoding='utf-8')


def sound_pack(name, wav, dir_file, dir_num, dir_name):
    with wave.open(str(wav)) as w:
        duration = round(w.getnframes() / w.getframerate(), 3)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(wav), '-c:a', 'libvorbis', '-q:a', '5',
                    str(ASSETS / f'{name}-audio.ogg')], check=True)
    write_json(ASSETS / f'{name}-audio.json', {
        'resources': [f'assets/{name}-audio.ogg'],
        'spritemap': {str(dir_num): {'start': 0, 'end': duration, 'loop': False,
                                     'data': {'dirName': dir_name, 'dirFile': dir_file, 'dirNum': dir_num}}}})
    write_json(ASSETS / f'{name}-pack.json', {name: {'files': [{
        'type': 'audioSprite', 'key': f'{name}-audio', 'jsonURL': f'assets/{name}-audio.json',
        'audioURL': [f'assets/{name}-audio.ogg']}]}})


def outro_pack():
    atlas = json.loads((ASSETS / 'menuTransition-sprites-0.json').read_text(encoding='utf-8'))
    scale = int(atlas['meta']['scale'])
    frame = next(f for f in atlas['frames'].values() if f['dirFile'] == '00.CXT' and f['dirNum'] == 65)['frame']
    still = Image.open(ASSETS / 'menuTransition-sprites-0.webp').convert('RGB').crop(
        (frame['x'], frame['y'], frame['x'] + frame['w'], frame['y'] + frame['h']))
    # The toolbox stands in the lower right corner; the floor left of it is plain
    left, top, right, bottom = (v * scale for v in (597, 392, 637, 475))
    shift = 45 * scale
    floor = still.crop((left - shift, top, right - shift, bottom))
    mask = Image.new('L', floor.size, 0)
    ImageDraw.Draw(mask).rectangle((3 * scale, 3 * scale, floor.width, floor.height), fill=255)
    still.paste(floor, (left, top), mask.filter(ImageFilter.GaussianBlur(scale)))
    name = 'menuOutro-sprites-0'
    still.save(ASSETS / f'{name}.webp', lossless=True, method=6)
    write_json(ASSETS / f'{name}.json', {
        'frames': {'1': {'frame': {'x': 0, 'y': 0, 'w': still.width, 'h': still.height},
                         'regpoint': {'x': 320, 'y': 240}, 'dirFile': '10.DXR', 'dirName': 'Bild 14', 'dirNum': 12}},
        'meta': {'size': {'w': still.width, 'h': still.height}, 'image': f'assets/{name}.webp', 'scale': str(scale)}})
    write_json(ASSETS / 'menuOutro-pack.json', {'menuOutro': {'files': [{
        'type': 'atlas', 'key': name, 'textureURL': f'assets/{name}.webp', 'atlasURL': f'assets/{name}.json'}]}})


def main():
    out = Path(sys.argv[1])
    sound_pack('click', out / '00.CXT' / 'cast1' / '20.wav', '00.CXT', 20, 'SndMouseClick')
    sound_pack('farewellMatch', out / '12.DXR' / 'Internal' / '23.wav', '12.DXR', 23, '12e003v0')
    outro_pack()


main()
