# Overview

## Layout

```
dev.cmd          Live-reload dev server (Vite, port 8080)
rebuild.cmd      Production build to site/bundle.js
test.cmd         Runs the Vitest unit tests
play.cmd         Static server for site/ on 127.0.0.1:37465 (needs Python)
source/          Project source (upstream: mulle.js by MrBrax)
  src/           Game JS (ES modules, Phaser CE)
  build_scripts/ Python/JS tools for asset extraction and conversion
  audiosprite/   Audio sprite tooling
  server/        Small Node server (server.js) and Dockerfile
  data/          Source JSON data (maps, missions, objects, parts, worlds)
  info/, progress/  Static HTML pages
  vite.config.mjs  Vite config: dev server, bundle build, test setup
  tests/         Vitest unit tests for pure logic (struct/, util/)
  package.json   npm scripts and dependencies
site/            Served game with upscaled assets: index.html, bundle.js, assets/, data/, ui/, score/
site_original/   Original (non-upscaled) game files
audit/           Audit reports: original Lingo vs JS port
  lingo/         Extracted Lingo scripts per movie (00.CXT, 02.DXR, ...)
docs/            This documentation
```

## Facts

- Engine: Phaser CE 2.9 (`phaser.min.js` is loaded by `site/index.html`, not bundled).
- Bundler: Vite 8 (lib mode, IIFE output). Tests: Vitest. Entry is `source/src/index.js`.
- `source/` is not a git repo root. The parent folder has no git repo either.
