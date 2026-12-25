# Data and assets

## Runtime data (`site/data/`)

JSON generated from the original game: `maps`, `missions`, `objects`, `parts`, `worlds` (each as `.array.json` and `.hash.json`), plus `part_names.json`, `82.DXR-animations.json`, `score/`, `subtitles/`. The source copies are in `pipeline/data/`. The game reads the `.hash.json` files.

## Assets (`site/assets/`)

**Image format.** The texture atlases of `site/assets` and `site2/assets` are lossless WebP (about 40% smaller than the PNG files). `python tools/to_webp.py site site2` converts every `assets/**/*.png` (not `topography*`, which the game reads as pixel data, and not `loading.png` or `ui/*.png`, which CSS and the boot scene load as PNG). It checks that the alpha and every visible pixel are identical, deletes the PNG and rewrites the file names in the JSON files. WebP drops only the colour under fully transparent pixels. Run it again after `pipeline/` (miel1: `python tools/to_webp.py site`) or `iso/tools/install_miel2.py` (miel2: it runs the tool itself) has written PNG atlases. `site_original/` and `site2_original/` keep the PNG files.

`site/start.webp` and `site2/start.webp` are the backgrounds of the "Klik om te starten" screen: the title card of each game, copied by hand from the atlases (`menu-sprites-0` frame `29`, `m12-sprites-1` frame `4`) and saved at 1280 x 960.

Per scene groups: `<name>.json`, `<name>-sprites-N.json/.webp` (texture atlases, lossless WebP, see above), `<name>-audio.json/.ogg` (audio sprites), and `<name>-strings.json`. `assets/topography/topography.png` encodes terrain for driving: R channel `0` flat, `1..11` altitude, `16` holes, `32` mud, `240` wall.

## Extraction pipeline (needs the original game, not in this repo)

Tools in `pipeline/`: `extract.py`, `mulle.py`, `build_scripts/` (`build.py`, `lingo_extractor.py`, `convert_image.py`, `upscale_sprites.py`, `topography.py`, `palette.py`, `MulleResource.py`). The audio sprite code is in `build_scripts/assets/audiosprite/`. Dependencies: Python 3, ImageMagick, ffmpeg (install the Python packages in `pipeline/pyproject.toml`).

## Lingo sources

`audit/lingo/<MOVIE>/` has extracted scripts for the original movies (`00.CXT`, `02.DXR` ... `13.DXR`). Use them as ground truth for original behavior.

`pipeline/build_scripts/lingo_extractor.py` regenerates them with [ProjectorRays](https://github.com/ProjectorRays/ProjectorRays) v0.2.0 or newer. Put the executable on `PATH` as `projectorrays`. The script runs `projectorrays decompile <movie> -o <dir> --dump-scripts`. A test run on all movies from the ISO gave output identical to `audit/lingo/`.

## Game ISO

The original game ISO is not in the repo. You must own the game. Mount the ISO, then run `python extract.py <mounted dir>` from `pipeline/` to extract assets.

## Upscaled vs original

`site/` has upscaled sprites. `site_original/` has the original ones. Upscaled atlases set `meta.scale` (for example 2) in their JSON. `src/engine/atlas.js` divides frame sizes by this scale, so the game still works in original pixels. `pipeline/build_scripts/upscale_sprites.py` makes the upscaled sprites. `pipeline/build_scripts/upscale_atlas.py <assets dir> <atlas names>` upscales a finished scale-1 atlas in place (needs ComfyUI on port 8188).

## Map sign fix

ESRGAN smears the lettering on the road signs baked into the map backgrounds, and the original letters are only a few pixels high. `pipeline/build_scripts/fix_map_signs.py` measures each old sign in `site_original/`, paints the letters out, and draws the text again with Arial Narrow Bold at the same place and angle over `site/assets/map-sprites-*.png`. After a re-upscale of the map, run `git checkout site/assets/map-sprites-*.png` if you need a clean start, then `python pipeline/build_scripts/fix_map_signs.py` from the repo root. The signs and their text are listed in the script. The same script also redraws the "MIEL MONTEUR" label of the yard mailbox in `site/assets/yard-sprites-0.png` (`OTHER_SIGNS`); after a re-upscale of the yard atlas, run `git checkout site/assets/yard-sprites-0.png` first if you need a clean start. The font is read from `C:/Windows/Fonts` (`--font` changes it).

## Button label fix

ESRGAN also smears the small labels on buttons: "AFDRUKKEN" and "SLUITEN" on the diploma page (`diploma-sprites-0`), "IMPORTEREN", "EXPORTEREN" and "SLUITEN" in the photo album (`album-sprites-0`), "SLUITEN" in the plugin scene (`plugin-sprites-0`), and "DIPLOMA" on the print button of miel2 (`m08-sprites-0`, run with `--site site2`). `pipeline/build_scripts/fix_button_labels.py` paints the old letters out and draws the text again with Arial Narrow Bold Italic. The sprites and search boxes are listed in `BUTTONS` in the script. After a re-upscale of one of these atlases, run `git checkout site/assets/<atlas>.png` if you need a clean start, then `python pipeline/build_scripts/fix_button_labels.py` from the repo root. Run it on a clean atlas, because a second run paints out the new letters too.
