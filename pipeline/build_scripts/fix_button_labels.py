"""
Redraw the lettering on small button sprites in the upscaled atlases (diploma, album, plugin).

ESRGAN turned the tiny labels into unreadable blobs. This script finds the old letters (dark pixels inside a search box),
paints them out by interpolating the background in each column, and draws the label again in the same box.

    python pipeline/build_scripts/fix_button_labels.py [--site site] [--font C:/Windows/Fonts/ARIALNBI.TTF]
"""
import argparse
import json
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage

# atlas -> frame -> list of (search box x0,y0,x1,y1 in sprite pixels of the upscaled frame, new text or None to only paint out, dark threshold, optional 'clear' = background is transparent, wipe the box; 'fill' = flat paper, fill the box)
BUTTONS = {
    'diploma-sprites-0': {
        '15': [((8, 64, 78, 84), 'AFDRUKKEN', 100), ((9, 106, 58, 119), None, 175, 'fill')],
        '16': [((0, 88, 78, 106), 'SLUITEN', 100, 'clear')],
    },
    'album-sprites-0': {
        '56': [((0, 94, 112, 112), 'IMPORTEREN', 100, 'clear')],
        '59': [((0, 94, 106, 112), 'EXPORTEREN', 100, 'clear')],
        '50': [((0, 88, 78, 106), 'SLUITEN', 100, 'clear')],
    },
    'plugin-sprites-0': {
        '1': [((0, 88, 78, 106), 'SLUITEN', 100, 'clear')],
    },
    # miel2 (--site site2): the paper that comes out of the printer on the diploma page
    'm08-sprites-0': {
        '17': [((10, 108, 60, 120), 'DIPLOMA', 175, 'fill')],
    },
}


def paint_out(rgba, box, thresh, mode=None):
    x0, y0, x1, y1 = box
    sub = rgba[y0:y1, x0:x1].astype(float)
    luma = sub[..., :3].mean(axis=2)
    mask = (luma < thresh) & (sub[..., 3] > 0) | ((sub[..., 3] < 255) & (sub[..., 3] > 0) & (luma < thresh + 60))
    mask = ndimage.binary_dilation(mask, iterations=2)
    ys, xs = np.nonzero(mask)
    bbox = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
    out = rgba.copy()
    if mode == 'clear':  # transparent background: wipe the whole box
        out[y0:y1, x0:x1] = 0
        return out, (bbox[0] + x0, bbox[1] + y0, bbox[2] + x0, bbox[3] + y0)
    if mode == 'fill':  # flat paper: fill the whole box with the paper colour
        paper = sub[luma > 215]
        out[y0:y1, x0:x1] = paper.mean(axis=0).round().astype(np.uint8)
        return out, (bbox[0] + x0, bbox[1] + y0, bbox[2] + x0, bbox[3] + y0)
    h = sub.shape[0]
    for x in range(sub.shape[1]):
        col = mask[:, x]
        if not col.any():
            continue
        good = np.nonzero(~col)[0]
        if len(good) == 0:
            continue
        for c in range(4):
            out[y0:y1, x0 + x, c] = np.interp(np.arange(h), good, sub[good, x, c]).round()
    return out, (bbox[0] + x0, bbox[1] + y0, bbox[2] + x0, bbox[3] + y0)


def draw_label(rgba, bbox, text, font_path):
    x0, y0, x1, y1 = bbox
    w, h = x1 - x0, y1 - y0
    S = 8
    font = ImageFont.truetype(font_path, 100)
    probe = Image.new('L', (1400, 300), 0)
    ImageDraw.Draw(probe).text((50, 50), text, font=font, fill=255)
    ink = probe.crop(probe.getbbox())
    ink = ink.resize((w * S, h * S), Image.LANCZOS).resize((w, h), Image.LANCZOS)
    a = np.asarray(ink, dtype=float)[..., None] / 255
    region = rgba[y0:y1, x0:x1].astype(float)
    dark = np.array([20, 20, 30, 255], dtype=float)
    out = region.copy()
    out[..., :3] = region[..., :3] * (1 - a) + dark[:3] * a
    out[..., 3] = np.maximum(region[..., 3], a[..., 0] * 255)
    rgba[y0:y1, x0:x1] = out.round().astype(np.uint8)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--site', default='site')
    ap.add_argument('--font', default='C:/Windows/Fonts/ARIALNBI.TTF')
    args = ap.parse_args()
    assets = Path(args.site) / 'assets'
    for atlas_name, frames in BUTTONS.items():
        if not (assets / f'{atlas_name}.json').exists():
            continue  # an atlas of the other game
        meta = json.loads((assets / f'{atlas_name}.json').read_text())
        png = assets / f'{atlas_name}.png'
        image = png if png.exists() else png.with_suffix('.webp')  # site2 holds WebP
        atlas = np.array(Image.open(image).convert('RGBA'))
        for key, labels in frames.items():
            f = meta['frames'][key]['frame']
            sprite = atlas[f['y']:f['y'] + f['h'], f['x']:f['x'] + f['w']].copy()
            for box, text, thresh, *mode in labels:
                sprite, bbox = paint_out(sprite, box, thresh, mode[0] if mode else None)
                if text:
                    draw_label(sprite, bbox, text, args.font)
                print(atlas_name, key, text, bbox)
            atlas[f['y']:f['y'] + f['h'], f['x']:f['x'] + f['w']] = sprite
        Image.fromarray(atlas).save(image, lossless=True, exact=True)


if __name__ == '__main__':
    main()
