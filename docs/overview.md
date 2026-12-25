# Overview

## Layout

```
dev.cmd          Live-reload dev server (Vite, port 8080)
play.cmd         Static server for site/ on 127.0.0.1:37465 (PowerShell, no install)
play2.cmd        Same for site2/ (miel2) on 127.0.0.1:37470
tools/           rebuild.cmd, test.cmd, e2e.cmd, serve.ps1, stamp_bundle.ps1, dump_scores.py, build_pages.py (online build)
src/             Game JS (ES modules, Phaser 4). Entry: src/index.js
tests/           unit/ (Vitest, pure logic) and e2e/ (Playwright)
pipeline/        Asset extraction from the original game (Python). Not needed to play or to change the JS.
  build_scripts/ build.py, lingo_extractor.py, upscale and sign-fix scripts
  data/          Source JSON data (maps, missions, objects, parts, worlds, subtitles)
  extract.py     Entry point for the extraction (with mulle.py)
site/            Served game with upscaled assets: index.html, bundle.js, assets/, data/, ui/, score/
site_original/   Original (non-upscaled) assets, data and UI images
audit/           Audit reports: original Lingo vs JS port
  lingo/         Extracted Lingo scripts per movie (00.CXT, 02.DXR, ...)
docs/            This documentation
vite.config.mjs, playwright.config.mjs, package.json
```

## Facts

- Engine: **Phaser 4.3.0** (npm package `phaser`, pinned in `package.json`, bundled into `site/bundle.js` by Vite). WebGL renderer. See [architecture.md](architecture.md) for how the game is built on it.
- Bundler: Vite 8 (lib mode, IIFE output). Tests: Vitest and Playwright. Entry is `src/index.js`.
- Origin: based on [Limero/mulle.js](https://github.com/Limero/mulle.js) (original mulle.js by MrBrax). Branch `main` holds the Phaser 4 port. The old Phaser CE 2.20 version is in the history before merge `f3a72d3`. The old layout had a `source/` folder. Its contents now sit in the repo root and in `pipeline/`.
