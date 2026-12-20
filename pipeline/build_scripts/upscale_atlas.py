"""
Upscale existing scale-1 texture atlases in site/assets to 2x, in place (same ESRGAN pipeline as upscale_sprites.py).

    python build_scripts/upscale_atlas.py <assets_dir> <atlas name> [<atlas name> ...]
    e.g. python pipeline/build_scripts/upscale_atlas.py site/assets yard-sprites-0 viola-sprites-0

Each frame is cut out of the atlas, upscaled to 2x and pasted at 2x its old position. Frame rectangles and the
atlas size double, and meta.scale becomes "2". Regpoints stay in game pixels. Atlases whose meta.scale is not 1
are skipped. The original files are in site_original/ and in git.
"""
import argparse
import json
import sys
import time
from pathlib import Path

import numpy as np
from PIL import Image

from upscale_sprites import comfy_upscale, fill_transparent, upscale_alpha


def upscale_frame(crop: Image.Image, model: str) -> Image.Image:
    rgba = np.array(crop.convert('RGBA'))
    h, w = rgba.shape[:2]
    alpha = Image.fromarray(rgba[..., 3])
    if alpha.getextrema()[1] == 0:
        return Image.new('RGBA', (w * 2, h * 2), (0, 0, 0, 0))
    big = comfy_upscale(Image.fromarray(fill_transparent(rgba)), model, 'mulle_tmp.png')
    if big.size != (w * 2, h * 2):
        big = big.resize((w * 2, h * 2), Image.LANCZOS)
    result = big.convert('RGBA')
    if alpha.getextrema()[0] < 255:
        result.putalpha(upscale_alpha(alpha))
    return result


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('assets', type=Path)
    ap.add_argument('names', nargs='+')
    ap.add_argument('--model', default='RealESRGAN_x4plus.pth')
    args = ap.parse_args()

    for name in args.names:
        jpath = args.assets / f'{name}.json'
        ppath = args.assets / f'{name}.png'
        meta = json.loads(jpath.read_text(encoding='utf-8'))
        if float(meta['meta'].get('scale', 1)) != 1:
            print(name, 'already scaled, skipped')
            continue
        src = Image.open(ppath).convert('RGBA')
        out = Image.new('RGBA', (src.width * 2, src.height * 2), (0, 0, 0, 0))
        frames = meta['frames']
        t0 = time.time()
        for n, (key, fr) in enumerate(frames.items(), 1):
            r = fr['frame']
            crop = src.crop((r['x'], r['y'], r['x'] + r['w'], r['y'] + r['h']))
            out.paste(upscale_frame(crop, args.model), (r['x'] * 2, r['y'] * 2))
            for k in r:
                r[k] *= 2
            print(f'{name} {n}/{len(frames)} {time.time() - t0:.0f}s', flush=True)
        meta['meta']['size'] = {'w': out.width, 'h': out.height}
        meta['meta']['scale'] = '2'
        out.save(ppath)
        jpath.write_text(json.dumps(meta), encoding='utf-8')
        print(name, 'done')


if __name__ == '__main__':
    sys.exit(main())
