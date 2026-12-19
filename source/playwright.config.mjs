import { defineConfig } from '@playwright/test'

// MULLE_PORT, MULLE_OVERLAY and MULLE_TAG let several runs go side by side (separate server, bundle and result folders).
const port = Number(process.env.MULLE_PORT) || 37466
const tag = process.env.MULLE_TAG ? '-' + process.env.MULLE_TAG : ''
const base = `http://127.0.0.1:${port}`

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'tests/e2e/.results' + tag,
  snapshotPathTemplate: '{testDir}/__screenshots__/{arg}{ext}',
  timeout: 60000,
  workers: 2,
  fullyParallel: true,
  retries: 0,
  reporter: [['list'], ['html', { outputFolder: 'tests/e2e/.report' + tag, open: 'never' }]],
  use: {
    baseURL: base,
    viewport: { width: 1400, height: 1100 },
    launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] },
    trace: 'retain-on-failure'
  },
  expect: { toMatchSnapshot: { maxDiffPixelRatio: 0.005, threshold: 0.2 } },
  webServer: {
    command: 'node tests/e2e/serve.mjs',
    url: base + '/index.html',
    reuseExistingServer: true
  },
  projects: [{ name: 'chromium' }]
})
