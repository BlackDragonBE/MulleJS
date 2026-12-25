import { defineConfig } from '@playwright/test'

// The web root that GitHub Pages serves (both games, service workers, MP3 copies).
// Run: python tools/build_pages.py tmp/pages --fast, then npx playwright test -c playwright.pages.config.mjs
const port = Number(process.env.MULLE_PAGES_PORT) || 37474
const base = `http://127.0.0.1:${port}`

export default defineConfig({
  testDir: 'tests/pages',
  outputDir: 'tests/pages/.results',
  timeout: 180000,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: base,
    viewport: { width: 1400, height: 1100 },
    launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] }
  },
  webServer: {
    command: 'node tests/e2e/serve.mjs',
    url: base + '/index.html',
    reuseExistingServer: true,
    env: { MULLE_ROOT_DIR: 'tmp/pages', MULLE_PORT: String(port) }
  },
  projects: [{ name: 'chromium' }]
})
