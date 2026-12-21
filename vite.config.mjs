import { defineConfig } from 'vite'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const src = path.join(here, 'src')
// MULLE_SITE=site2 makes the dev server serve the boat game (dev2.cmd)
const site = path.join(here, process.env.MULLE_SITE || 'site')

// Imports look like `import MulleGame from 'game'` and `from 'objects/sprite'`: bare names resolve inside src/.
const aliases = fs.readdirSync(src, { withFileTypes: true }).map((e) => {
  const name = e.isDirectory() ? e.name : path.parse(e.name).name
  const target = path.join(src, e.name)
  if (e.isDirectory()) return { find: new RegExp('^' + name + '/'), replacement: target.replace(/\\/g, '/') + '/' }
  if (e.name.endsWith('.js')) return { find: new RegExp('^' + name + '$'), replacement: target.replace(/\\/g, '/') }
  return null
}).filter(Boolean)

// site/index.html and site2/index.html load the classic `bundle.js`. In dev, swap it for the source entry as an ES module.
const devEntry = {
  name: 'mulle-dev-entry',
  apply: 'serve',
  transformIndexHtml: {
    order: 'pre', // before Vite turns `bundle.js` into `/bundle.js`
    handler (html) {
      return html.replace(/<script src="\/?bundle\.js[^"]*"><\/script>/, '<script type="module" src="/@fs/' + encodeURI(path.join(src, 'index.js').replace(/\\/g, '/')) + '"></script>')
    }
  }
}

export default defineConfig(({ command, mode }) => ({
  // Dev serves site/ as static files. Build and tests run from the repo root. Build writes the classic script site/bundle.js.
  root: command === 'serve' && mode !== 'test' ? site : here,
  cacheDir: path.join(here, 'node_modules', '.vite'),
  publicDir: false,
  plugins: [devEntry],
  resolve: { alias: aliases },
  server: {
    port: 8080,
    fs: { allow: [here, site] },
    watch: { ignored: ['**/assets/**', '**/data/**', '**/ui/**', '**/score/**'] }
  },
  build: {
    // MULLE_OUT redirects the bundle (parallel work with e2e.cmd-style runs, see docs/build-and-run.md)
    outDir: command === 'build' ? (process.env.MULLE_OUT ? path.resolve(process.env.MULLE_OUT) : site) : path.join(here, 'dist'),
    emptyOutDir: false,
    copyPublicDir: false,
    sourcemap: false,
    rolldownOptions: { treeshake: { manualPureFunctions: mode === 'development' ? [] : ['console.debug'] } },
    lib: {
      entry: path.join(src, 'index.js'),
      name: 'MulleBundle',
      formats: ['iife'],
      fileName: () => 'bundle.js'
    }
  },
  test: {
    dir: path.join(here, 'tests', 'unit')
  }
}))
