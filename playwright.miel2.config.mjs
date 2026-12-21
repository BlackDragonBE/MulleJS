import { defineConfig } from '@playwright/test'

// e2e of the boat game, served from site2/ as its own web root (port 37470; MULLE2_PORT changes it).
// Run: npx playwright test -c playwright.miel2.config.mjs   (needs a current site2/bundle.js: tools\rebuild.cmd)
const port = Number(process.env.MULLE2_PORT) || 37470
const base = `http://127.0.0.1:${port}`

export default defineConfig({
  testDir: 'tests/miel2',
  outputDir: 'tests/miel2/.results',
  timeout: 180000,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: base,
    viewport: { width: 1000, height: 800 },
    launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] }
  },
  webServer: {
    command: 'node tests/e2e/serve.mjs',
    url: base + '/index.html',
    reuseExistingServer: true,
    env: { MULLE_ROOT_DIR: 'site2', MULLE_PORT: String(port) }
  },
  projects: [{ name: 'chromium' }]
})
