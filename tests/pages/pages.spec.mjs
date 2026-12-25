import { test, expect } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'

const running = (page, scene) => page.waitForFunction(k => window.dbg && dbg.scene() === k, scene, { timeout: 60000 })
const ready = (page, scene) => page.evaluate(k => dbg.ready(k), scene)

async function download (page, path) {
  await page.goto(path)
  await page.locator('#settings button', { hasText: 'Offline spelen' }).click()
  await expect(page.locator('#settings button', { hasText: 'Klaar voor offline' })).toBeVisible({ timeout: 120000 })
}

test('both games start without internet after the download', async ({ page, context }) => {
  await download(page, '/index.html')
  await download(page, '/miel2/index.html')
  await context.setOffline(true)
  const failed = []
  // a page change aborts what the page before still loads
  page.on('requestfailed', request => {
    const reason = request.failure().errorText
    if (reason !== 'net::ERR_ABORTED') failed.push(reason + ' ' + request.url())
  })
  for (const [path, scene] of [['/index.html', 'garage'], ['/miel2/index.html', 'quay']]) {
    await page.goto(path + '?dev=Off')
    await running(page, scene)
    await ready(page, scene)
  }
  expect(failed).toEqual([])
})

test('a browser without Ogg plays the MP3 copies', async ({ page }) => {
  await page.addInitScript(() => {
    const can = HTMLMediaElement.prototype.canPlayType
    HTMLMediaElement.prototype.canPlayType = function (type) {
      return type.includes('ogg') ? '' : can.call(this, type)
    }
  })
  await page.goto('/index.html?dev=Mp3')
  await running(page, 'garage')
  await ready(page, 'garage')
  const sounds = await page.evaluate(() => performance.getEntriesByType('resource')
    .map(entry => new URL(entry.name).pathname).filter(path => /\.(mp3|ogg)$/.test(path)))
  expect(sounds.filter(path => path.endsWith('.mp3')).length).toBeGreaterThan(0)
  expect(sounds.filter(path => path.endsWith('.ogg'))).toEqual([])
})

test('each game links to the other one', async ({ page }) => {
  await page.goto('/index.html')
  await page.locator('#settings a', { hasText: 'Speel ook: Recht door Zee!' }).click()
  await expect(page).toHaveTitle('Miel Monteur - Recht door Zee!')
  await page.locator('#settings a', { hasText: "Speel ook: Bouwt Auto's!" }).click()
  await expect(page).toHaveTitle("Miel Monteur Bouwt Auto's")
})

// last: it changes the served bundle
test('an update stores the changed bundle', async ({ page }) => {
  await page.goto('/index.html')
  await page.evaluate(() => navigator.serviceWorker.ready)
  fs.appendFileSync('tmp/pages/bundle.js', ' ')
  execFileSync(process.platform === 'win32' ? 'python' : 'python3', ['tools/make_sw.py', 'tmp/pages', 'miel1', '--exclude', 'miel2'])
  const hash = createHash('sha256').update(fs.readFileSync('tmp/pages/bundle.js')).digest('hex').slice(0, 10)
  await page.reload()
  // the page reloads by itself when the new worker takes over, which ends a running evaluate
  await expect.poll(() => page.evaluate(async h => !!await (await caches.open('miel1-files')).match('bundle.js?h=' + h), hash).catch(() => false),
    { timeout: 30000 }).toBe(true)
})
