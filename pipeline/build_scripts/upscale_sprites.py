"""
Upscale every extracted sprite PNG to 2x with an ESRGAN model running in a local ComfyUI.

    python build_scripts/upscale_sprites.py <cst_out_new> <out_dir> [--model RealESRGAN_x4plus.pth]

The model runs at 4x and ComfyUI shrinks the result to 2x (ImageScaleBy lanczos 0.5), which is cleaner
than a native 2x model. Sprites use a white colour key, so transparent pixels are first filled with the
colour of the nearest opaque pixel (no white halos), and the alpha channel is upscaled separately.
Existing outputs are skipped, so an interrupted run can be resumed.
"""
import argparse
import io
import sys
import time
from pathlib import Path

import numpy as np
import requests
from PIL import Image
from scipy import ndimage

COMFY = 'http://127.0.0.1:8188'


def fill_transparent(rgba: np.ndarray) -> np.ndarray:
    """Replace the colour of transparent pixels with the nearest opaque colour."""
    opaque = rgba[..., 3] >= 128
    if opaque.all() or not opaque.any():
        return rgba[..., :3]
    idx = ndimage.distance_transform_edt(~opaque, return_distances=False, return_indices=True)
    return rgba[idx[0], idx[1], :3]


def upscale_alpha(alpha: Image.Image) -> Image.Image:
    w, h = alpha.size
    values = set(np.unique(np.array(alpha)).tolist())
    if values <= {0, 255}:
        # hard colour-key mask: smooth the edge at 4x, then box-filter down for clean anti-aliasing
        big = alpha.resize((w * 4, h * 4), Image.BICUBIC).point(lambda v: 255 if v >= 128 else 0)
        return big.resize((w * 2, h * 2), Image.BOX)
    return alpha.resize((w * 2, h * 2), Image.LANCZOS)


def comfy_upscale(rgb: Image.Image, model: str, name: str) -> Image.Image:
    buf = io.BytesIO()
    rgb.save(buf, 'PNG')
    r = requests.post(f'{COMFY}/upload/image', files={'image': (name, buf.getvalue(), 'image/png')},
                      data={'overwrite': 'true'})
    r.raise_for_status()
    workflow = {
        '1': {'class_type': 'LoadImage', 'inputs': {'image': r.json()['name']}},
        '2': {'class_type': 'UpscaleModelLoader', 'inputs': {'model_name': model}},
        '3': {'class_type': 'ImageUpscaleWithModel', 'inputs': {'upscale_model': ['2', 0], 'image': ['1', 0]}},
        '4': {'class_type': 'ImageScaleBy',
              'inputs': {'image': ['3', 0], 'upscale_method': 'lanczos', 'scale_by': 0.5}},
        '5': {'class_type': 'PreviewImage', 'inputs': {'images': ['4', 0]}},
    }
    r = requests.post(f'{COMFY}/prompt', json={'prompt': workflow})
    r.raise_for_status()
    pid = r.json()['prompt_id']
    while True:
        hist = requests.get(f'{COMFY}/history/{pid}').json()
        if pid in hist:
            break
        time.sleep(0.1)
    outputs = hist[pid]['outputs']
    if '5' not in outputs:
        raise RuntimeError(f'ComfyUI failed for {name}: {hist[pid].get("status")}')
    info = outputs['5']['images'][0]
    data = requests.get(f'{COMFY}/view', params=info).content
    return Image.open(io.BytesIO(data)).convert('RGB')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('src', type=Path)
    ap.add_argument('dst', type=Path)
    ap.add_argument('--model', default='RealESRGAN_x4plus.pth')
    args = ap.parse_args()

    files = sorted(args.src.glob('*/*/*.png'))
    print(len(files), 'sprites')
    done = skipped = 0
    t0 = time.time()
    for n, f in enumerate(files, 1):
        out = args.dst / f.relative_to(args.src)
        if out.exists():
            skipped += 1
            continue
        out.parent.mkdir(parents=True, exist_ok=True)

        rgba = np.array(Image.open(f).convert('RGBA'))
        h, w = rgba.shape[:2]
        alpha = Image.fromarray(rgba[..., 3])
        if alpha.getextrema()[1] == 0:  # fully transparent
            Image.new('RGBA', (w * 2, h * 2), (0, 0, 0, 0)).save(out)
            continue

        rgb = Image.fromarray(fill_transparent(rgba))
        big = comfy_upscale(rgb, args.model, 'mulle_tmp.png')
        if big.size != (w * 2, h * 2):
            big = big.resize((w * 2, h * 2), Image.LANCZOS)
        result = big.convert('RGBA')
        if alpha.getextrema()[0] < 255:
            result.putalpha(upscale_alpha(alpha))
        result.save(out)
        done += 1
        if done % 50 == 0:
            print(f'{n}/{len(files)}  {done} done  {time.time() - t0:.0f}s', flush=True)
    print(f'finished: {done} upscaled, {skipped} skipped, {time.time() - t0:.0f}s')


if __name__ == '__main__':
    sys.exit(main())
