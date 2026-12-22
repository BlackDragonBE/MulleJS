"""
Export the second picture of the car show medal blink (94.DXR member 62) to its own atlas.

    python pipeline/build_scripts/extract_medal_blink.py      (from the repo root)

Reads iso/miel1/MOVIES/94.DXR. The palette is learned from the 94.DXR pictures that site_original/
already holds. Writes site/assets/carshow-medal-{pack.json,sprites-0.json,sprites-0.webp}.
"""
import json
import struct
from pathlib import Path

from PIL import Image

MOVIE = '94.DXR'
MEMBER = 62
NAME = 'carshow-medal'
ROOT = Path(__file__).resolve().parents[2]


class Movie:
    def __init__(self, path):
        self.raw = path.read_bytes()
        self.e = '>' if self.raw[:4] == b'RIFX' else '<'
        mmap = self.u32(24)
        head, size = struct.unpack_from(self.e + 'HH', self.raw, mmap + 8)
        used = self.u32(mmap + 16)
        self.entries = []  # (tag, length, offset)
        for i in range(used):
            o = mmap + 8 + head + i * size
            self.entries.append((self.tag(o), self.u32(o + 4), self.u32(o + 8)))

        key = self.chunk(self.find('KEY*'))
        self.children = {}  # (cast section, tag) -> child section
        for i in range(struct.unpack_from(self.e + 'I', key, 8)[0]):
            child, parent = struct.unpack_from(self.e + 'II', key, 12 + i * 12)
            tag = key[20 + i * 12:24 + i * 12]
            self.children[parent, tag.decode() if self.e == '>' else tag[::-1].decode()] = child

        config = self.chunk(self.find('DRCF' if any(t == 'DRCF' for t, _, _ in self.entries) else 'VWCF'))
        first = struct.unpack_from('>H', config, 12)[0]
        cas = self.chunk(self.find('CAS*'))
        self.members = {first + i: s for i, s in enumerate(struct.unpack('>%dI' % (len(cas) // 4), cas)) if s}

    def u32(self, o):
        return struct.unpack_from(self.e + 'I', self.raw, o)[0]

    def tag(self, o):
        t = self.raw[o:o + 4]
        return (t if self.e == '>' else t[::-1]).decode('latin1')

    def find(self, tag):
        return next(i for i, (t, _, _) in enumerate(self.entries) if t == tag)

    def chunk(self, section):
        _, length, offset = self.entries[section]
        return self.raw[offset + 8:offset + 8 + length]

    def bitmap(self, member):
        """Palette indices and registration point of a bitmap cast member"""
        section = self.members[member]
        cast = self.chunk(section)
        kind, info_len, _ = struct.unpack_from('>III', cast, 0)
        if kind != 1:
            raise ValueError('member %d is not a bitmap' % member)
        data = cast[12 + info_len:]
        pitch, top, left, bottom, right = struct.unpack_from('>Hhhhh', data, 0)
        pitch &= 0x0fff
        reg_y, reg_x = struct.unpack_from('>hh', data, 18)
        width, height = right - left, bottom - top

        packed = self.chunk(self.children[section, 'BITD'])
        if len(packed) == pitch * height:
            pixels = packed
        else:
            pixels, i = bytearray(), 0
            while i < len(packed):
                n = packed[i]
                if n & 0x80:
                    pixels += packed[i + 1:i + 2] * (257 - n)
                    i += 2
                else:
                    pixels += packed[i + 1:i + 2 + n]
                    i += 2 + n
        image = Image.frombytes('L', (pitch, height), bytes(pixels[:pitch * height])).crop((0, 0, width, height))
        return image, (reg_x - left, reg_y - top)


def learn_palette(movie):
    palette = {}
    for path in (ROOT / 'site_original/assets').glob('*-sprites-*.json'):
        frames = json.loads(path.read_text(encoding='utf-8'))['frames']
        frames = [f for f in frames.values() if f.get('dirFile') == MOVIE]
        if not frames:
            continue
        atlas = Image.open(path.with_suffix('.png')).convert('RGBA')
        for f in frames:
            r = f['frame']
            indices, _ = movie.bitmap(f['dirNum'])
            colours = atlas.crop((r['x'], r['y'], r['x'] + r['w'], r['y'] + r['h']))
            if indices.size != colours.size:
                continue
            for index, rgba in zip(indices.getdata(), colours.getdata()):
                if rgba[3] == 255:
                    palette.setdefault(index, rgba[:3])
    return palette


def main():
    movie = Movie(ROOT / 'iso/miel1/MOVIES' / MOVIE)
    palette = learn_palette(movie)
    indices, reg = movie.bitmap(MEMBER)
    missing = set(indices.getdata()) - {0} - set(palette)
    if missing:
        raise SystemExit('colours not in any exported picture: %s' % sorted(missing))

    image = Image.new('RGBA', indices.size)
    image.putdata([(*palette[i], 255) if i else (0, 0, 0, 0) for i in indices.getdata()])
    image = image.resize((image.width * 2, image.height * 2), Image.LANCZOS)

    assets = ROOT / 'site/assets'
    atlas = NAME + '-sprites-0'
    image.save(assets / (atlas + '.webp'), lossless=True)
    (assets / (atlas + '.json')).write_text(json.dumps({
        'frames': {'1': {
            'frame': {'x': 0, 'y': 0, 'w': image.width, 'h': image.height},
            'regpoint': {'x': reg[0], 'y': reg[1]},
            'dirFile': MOVIE, 'dirName': '', 'dirNum': MEMBER,
        }},
        'meta': {'size': {'w': image.width, 'h': image.height}, 'image': 'assets/%s.webp' % atlas, 'scale': '2'},
    }), encoding='utf-8')
    (assets / (NAME + '-pack.json')).write_text(json.dumps({NAME: {'files': [{
        'type': 'atlas', 'key': atlas,
        'textureURL': 'assets/%s.webp' % atlas, 'atlasURL': 'assets/%s.json' % atlas,
    }]}}), encoding='utf-8')
    print(atlas, image.size, 'regpoint', reg)


if __name__ == '__main__':
    main()
