"""
Remake the lettering on the road signs of the upscaled map atlases (and on the yard mailbox label).

ESRGAN smears the small lettering on the road signs baked into the map backgrounds, and the originals are only a few
pixels high. For every sign listed in SIGNS this script
  1. takes the sign from the original (non-upscaled) atlas,
  2. measures where the old letters were (position, angle, size of each line of text),
  3. paints the letters out of the board and upscales the clean board with Lanczos,
  4. draws the sign text again with a condensed bold font, in the measured place and angle,
  5. blends the result over the upscaled atlas with a soft edge.

    python pipeline/build_scripts/fix_map_signs.py [--site site] [--original site_original] [--font ARIALNB.TTF]

Run it from the repo root. It reads the original atlases and rewrites site/assets/map-sprites-*.png and yard-sprites-0.png in place. It must
run on the ESRGAN output: restore the PNGs first (`git checkout site/assets/map-sprites-*.png`) if you want a clean
start; running it again over its own output gives the same signs.

SIGNS entries: (frame key, x, y, w, h, lines, text_box). The box is in original pixels, relative to the frame, and
holds the whole sign. `lines` is the text, one string per line of the sign. `text_box` (x0, y0, x1, y1, relative to
the sign box) limits where old letters are looked for; use it when the board has other dark marks (JACKY has an arrow).
"""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from scipy import ndimage
from scipy.spatial import Delaunay

SIGNS = [
    (4, 412, 266, 35, 15, ['BORIS'], None),
    (8, 361, 311, 70, 17, ['VITAMIENEILAND'], None),
    (9, 92, 49, 62, 32, ['VITAMIENEILAND'], None),
    (9, 216, 211, 41, 20, ['VILLA', 'BOSKREKEL'], None),
    (9, 222, 350, 34, 44, ['AUTOSHOW'], None),
    (12, 335, 322, 41, 31, ['ZEE'], None),
    (14, 408, 19, 55, 30, ['VITAMIENEILAND'], None),
    (15, 554, 23, 34, 21, ['JACKY'], (3, 2, 32, 11)),
    (16, 345, 5, 80, 26, ['SCHROOTLAND'], None),
    (16, 2, 29, 65, 20, ['AUTOSHOW'], None),
    (16, 236, 29, 32, 38, ['VILLA', 'BOSKREKEL'], None),
    (20, 487, 72, 35, 28, ['PEGGY'], None),
    (21, 228, 288, 62, 58, ['FRUITSAPFABRIEK'], None),
    (22, 319, 357, 45, 32, ['DE PITSTOP'], None),
]
# Other atlases with a small sign baked into a background: atlas name -> entries like SIGNS.
OTHER_SIGNS = {
    # the mailbox in the yard background
    'yard-sprites-0': [(6, 75, 350, 30, 26, ['MIEL', 'MONTEUR'], None)],
}
PAD = 3
SUPER = 4  # supersampling of the lettering
FILL = 0.9  # lettering size relative to the measured old letters, so it keeps a margin to the outline
MAX_STRETCH = 1.12  # how far a line may be squeezed or stretched to fill its measured length
BOARD = (248, 248, 246)
INK = (28, 24, 24)


def board_interior(rgb: np.ndarray, box, neutral=False) -> np.ndarray:
    """White inside of the sign board, outline excluded, letters filled in."""
    white = rgb.min(axis=2) >= 160
    if neutral:  # board on a cream background: the board is grey-white, the background is tinted
        white &= (rgb.max(axis=2) - rgb.min(axis=2)) <= 40
    lab, n = ndimage.label(white)
    x, y, w, h = box
    counts = np.bincount(lab[y:y + h, x:x + w].ravel(), minlength=n + 1)
    counts[0] = 0
    board = ndimage.binary_fill_holes(lab == counts.argmax())
    if neutral:  # the label is a convex quad; the hull also covers letters that touch its edge
        inside = np.zeros_like(white)
        inside[y:y + h, x:x + w] = True
        ys, xs = np.nonzero(white & inside)
        hull = Delaunay(np.stack([xs, ys], axis=1))
        gy, gx = np.mgrid[:board.shape[0], :board.shape[1]]
        board = hull.find_simplex(np.stack([gx.ravel(), gy.ravel()], axis=1)) >= 0
        board = board.reshape(gx.shape)
    # letters that touch the outline leave notches in the board; close them without growing past the outline
    board = ndimage.binary_closing(np.pad(board, 4), structure=np.ones((3, 3)), iterations=3)[4:-4, 4:-4]
    return ndimage.binary_erosion(board, iterations=1 if neutral else 2)


def measure_lines(rgb, interior, box, text_box, count):
    """Return one (cx, cy, along, perp) per text line and the reading angle in radians (y axis down)."""
    dark = (rgb.max(axis=2) < 130) & interior
    if text_box:
        x, y = box[0], box[1]
        keep = np.zeros_like(dark)
        keep[y + text_box[1]:y + text_box[3], x + text_box[0]:x + text_box[2]] = True
        dark &= keep
    ys, xs = np.nonzero(dark)
    pts = np.stack([xs, ys], axis=1).astype(float) + 0.5
    mean = pts.mean(axis=0)
    # reading direction: principal axis of the letters, pointing right
    _, _, vt = np.linalg.svd(pts - mean, full_matrices=False)
    d = vt[0] if vt[0][0] >= 0 else -vt[0]
    if abs(d[0]) < 1e-6:
        d = np.array([0.0, 1.0])
    angle = np.arctan2(d[1], d[0])
    n = np.array([-d[1], d[0]])
    along = (pts - mean) @ d
    perp = (pts - mean) @ n
    if count == 1:
        groups = [np.ones(len(pts), bool)]
    else:
        centers = np.linspace(perp.min(), perp.max(), count)
        for _ in range(20):
            idx = np.abs(perp[:, None] - centers[None, :]).argmin(axis=1)
            centers = np.array([perp[idx == i].mean() for i in range(count)])
        order = np.argsort(centers)
        groups = [idx == i for i in order]
    lines = []
    for g in groups:
        a0, a1 = along[g].min(), along[g].max() + 1
        p0, p1 = perp[g].min(), perp[g].max() + 1
        center = mean + d * (a0 + a1) / 2 + n * (p0 + p1) / 2
        lines.append((center[0], center[1], a1 - a0, p1 - p0))
    return lines, angle, dark


def text_layer(text, size, font_path):
    """Ink of `text`, cropped tight, scaled to height `size[1]`. Width follows the font, within MAX_STRETCH of `size[0]`."""
    font = ImageFont.truetype(font_path, 200)
    probe = Image.new('L', (200 * (len(text) + 2), 400), 0)
    ImageDraw.Draw(probe).text((100, 50), text, font=font, fill=255, stroke_width=1, stroke_fill=255)
    bbox = probe.getbbox()
    ink = probe.crop(bbox)
    width = ink.width * size[1] / ink.height
    width = min(max(width, size[0] / MAX_STRETCH), size[0] * MAX_STRETCH)
    return ink.resize((max(1, round(width)), max(1, round(size[1]))), Image.LANCZOS)


def remake(orig_img, frame, box, lines_text, text_box, scale, font_path, neutral=False):
    x, y, w, h = box
    x0, y0 = max(x - PAD, 0), max(y - PAD, 0)
    x1, y1 = min(x + w + PAD, frame['w']), min(y + h + PAD, frame['h'])
    crop = orig_img.crop((frame['x'] + x0, frame['y'] + y0, frame['x'] + x1, frame['y'] + y1))
    rgb = np.array(crop).astype(int)
    local = (x - x0, y - y0, w, h)
    interior = board_interior(rgb, local, neutral)
    lines, angle, dark = measure_lines(rgb, interior, local, text_box, len(lines_text))

    # clean board: flat white inside the outline
    clean = np.array(crop)
    # a text_box keeps the other marks of the board (JACKY's underline and arrow): only the letters are painted out
    clean[ndimage.binary_dilation(dark if text_box else interior, iterations=2 if neutral else 1)] = BOARD
    big = Image.fromarray(clean).resize((crop.width * scale, crop.height * scale), Image.LANCZOS).convert('RGBA')

    # lettering, drawn upright at SUPER x the final size, rotated, then shrunk
    S = scale * SUPER
    layer = Image.new('L', (crop.width * S, crop.height * S), 0)
    for text, (cx, cy, along, perp) in zip(lines_text, lines):
        ink = text_layer(text, (along * S * FILL, perp * S * FILL), font_path)
        rotated = ink.rotate(-np.degrees(angle), resample=Image.BICUBIC, expand=True)
        layer.paste(255, (round(cx * S - rotated.width / 2), round(cy * S - rotated.height / 2)), rotated)
    layer = layer.resize(big.size, Image.LANCZOS)
    big.paste(Image.new('RGBA', big.size, INK + (255,)), (0, 0), layer)

    # soft edge: board plus its outline only, so the dithered original background stays out of the smooth upscale
    board = ndimage.binary_dilation(interior, iterations=3 if neutral else 4)
    alpha = Image.fromarray((board * 255).astype('uint8')).resize(big.size, Image.BILINEAR)
    alpha = alpha.filter(ImageFilter.GaussianBlur(scale))
    return big, alpha, (x0, y0)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--site', type=Path, default=Path('site'))
    ap.add_argument('--original', type=Path, default=Path('site_original'))
    ap.add_argument('--font', default='C:/Windows/Fonts/ARIALNB.TTF')
    args = ap.parse_args()

    atlases = {'map-sprites-0': SIGNS, 'map-sprites-1': SIGNS, **OTHER_SIGNS}
    for name, signs in atlases.items():
        orig_meta = json.loads((args.original / 'assets' / f'{name}.json').read_text())
        up_meta = json.loads((args.site / 'assets' / f'{name}.json').read_text())
        scale = int(up_meta['meta']['scale'])
        orig_img = Image.open(args.original / 'assets' / f'{name}.png').convert('RGB')
        up_path = args.site / 'assets' / f'{name}.png'
        up_img = Image.open(up_path).convert('RGBA')
        changed = False
        for key, x, y, w, h, lines_text, text_box in signs:
            if str(key) not in orig_meta['frames']:
                continue
            of = orig_meta['frames'][str(key)]['frame']
            uf = up_meta['frames'][str(key)]['frame']
            big, alpha, (x0, y0) = remake(orig_img, of, (x, y, w, h), lines_text, text_box, scale, args.font, name in OTHER_SIGNS)
            pos = (uf['x'] + x0 * scale, uf['y'] + y0 * scale)
            region = up_img.crop(pos + (pos[0] + big.width, pos[1] + big.height))
            region.paste(big, (0, 0), alpha)
            up_img.paste(region, pos)
            changed = True
        if changed:
            up_img.save(up_path, optimize=True)
            print('patched', up_path)


if __name__ == '__main__':
    main()
