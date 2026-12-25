import { defineConfig, devices } from '@playwright/test'

// Both games on a phone profile (touch, coarse pointer), in Chromium.
// Run: npx playwright test -c playwright.phone.config.mjs   (needs current bundles: tools\rebuild.cmd)
const port = Number(process.env.MULLE_PHONE_PORT) || 37472
const port2 = port + 1

// the descriptor without its browser type: these tests run in Chromium
const phone = { ...devices['iPhone 13 landscape'] }
delete phone.defaultBrowserType

export default defineConfig({
  testDir: 'tests/phone',
  outputDir: 'tests/phone/.results',
  timeout: 120000,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: { ...phone, launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] } },
  metadata: { site: `http://127.0.0.1:${port}`, site2: `http://127.0.0.1:${port2}` },
  webServer: [
    { command: 'node tests/e2e/serve.mjs', url: `http://127.0.0.1:${port}/index.html`, env: { MULLE_PORT: String(port) } },
    { command: 'node tests/e2e/serve.mjs', url: `http://127.0.0.1:${port2}/index.html`, env: { MULLE_PORT: String(port2), MULLE_ROOT_DIR: 'site2' } }
  ],
  projects: [{ name: 'phone' }]
})
