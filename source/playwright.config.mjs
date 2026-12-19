import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'tests/e2e/.results',
  snapshotPathTemplate: '{testDir}/__screenshots__/{arg}{ext}',
  timeout: 60000,
  workers: 2,
  fullyParallel: true,
  retries: 0,
  reporter: [['list'], ['html', { outputFolder: 'tests/e2e/.report', open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:37466',
    viewport: { width: 1400, height: 1100 },
    launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] },
    trace: 'retain-on-failure'
  },
  expect: { toMatchSnapshot: { maxDiffPixelRatio: 0.02, threshold: 0.2 } },
  webServer: {
    command: 'node tests/e2e/serve.mjs',
    url: 'http://127.0.0.1:37466/index.html',
    reuseExistingServer: true
  },
  projects: [{ name: 'chromium' }]
})
