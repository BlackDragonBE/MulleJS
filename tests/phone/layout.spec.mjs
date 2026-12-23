import { test, expect } from '@playwright/test'
import { site, site2, sceneKey, waitScene, tapGame, watch } from './helpers.mjs'

/** The picture fills the short side of the screen */
async function expectFills (page) {
  const view = page.viewportSize()
  await expect.poll(async () => {
    const box = await page.locator('#player canvas').boundingBox()
    return view.width > view.height ? Math.round(box.height) : Math.round(box.width)
  }).toBeGreaterThanOrEqual(Math.min(view.width, view.height) - 2)
  await expect(page.locator('#settings')).toBeHidden()
  await expect(page.locator('.menu-btn')).toBeVisible()
}

const portrait = { width: 390, height: 664 }

test('miel1: a new player logs in and the picture fills the screen', async ({ page }, info) => {
  const errors = watch(page)
  await page.goto(site(info) + '/index.html?scene=menu')
  await page.goto(site(info) + '/index.html')
  await waitScene(page, 'intro')
  await tapGame(page, 320, 240)
  await waitScene(page, 'menu')
  await expectFills(page)
  await expect(page.locator('#devtools')).toBeHidden()

  const input = page.locator('#player input')
  await input.tap()
  await expect(input).toBeFocused()
  await input.fill('Telefoon')
  await input.press('Enter')
  await expect.poll(() => page.evaluate(() => Object.keys(JSON.parse(localStorage.mulle_SaveData || '{}')))).toContain('Telefoon')

  await page.setViewportSize(portrait)
  await expectFills(page)
  expect(errors()).toEqual([])
})

test('miel2: a new player types a name in a field and logs in', async ({ page }, info) => {
  const errors = watch(page)
  await page.goto(site2(info) + '/index.html')
  await waitScene(page, 'lbstart')
  await tapGame(page, 320, 240)
  await waitScene(page, 'login')
  await expectFills(page)

  const input = page.locator('#player input')
  await input.tap()
  await expect(input).toBeFocused()
  await input.fill('Schipper')
  await input.press('Enter')
  await expect.poll(() => sceneKey(page)).not.toBe('login')
  await expect(input).toHaveCount(0)
  expect(await page.evaluate(() => Object.keys(JSON.parse(localStorage.miel2_SaveData)))).toContain('Schipper')
  expect(errors()).toEqual([])
})

test('pause menu stops the game and holds the settings', async ({ page }, info) => {
  const errors = watch(page)
  await page.goto(site(info) + '/index.html?dev=Menu&scene=garage')
  await waitScene(page, 'garage')
  await page.locator('.menu-btn').tap()
  const panel = page.locator('.pause .panel')
  await expect(panel).toBeVisible()
  expect(await page.evaluate(() => game.isPaused)).toBe(true)
  for (const name of ['Verder spelen', 'Back-up maken', 'Back-up terugzetten', 'Volledig scherm']) {
    await expect(panel.getByRole('button', { name })).toBeVisible()
  }
  await panel.getByRole('button', { name: 'Ondertitels: aan' }).tap()
  expect(await page.evaluate(() => game.mulle.settings.subtitles)).toBe(false)
  await panel.getByRole('button', { name: 'Verder spelen' }).tap()
  await expect(panel).toBeHidden()
  expect(await page.evaluate(() => game.isPaused)).toBe(false)
  expect(errors()).toEqual([])
})
