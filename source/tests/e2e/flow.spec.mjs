import { test, expect } from '@playwright/test'
import { open, ready, clickGame, dragGame, expectNoErrors } from './helpers.mjs'

const scene = page => page.evaluate(() => dbg.scene())
const waitScene = (page, key, timeout) =>
  page.waitForFunction(k => window.dbg && dbg.scene() === k, key, { timeout })

test('intro to menu', async ({ page }) => {
  await open(page)
  await ready(page, 'intro')
  await clickGame(page, 320, 240)
  await page.evaluate(() => dbg.until(() => dbg.scene() === 'menu', 60000))
  expect(await scene(page)).toBe('menu')
  expectNoErrors(page)
})

test('menu login', async ({ page }) => {
  await open(page, { scene: 'menu' })
  await ready(page, 'menu')
  const input = page.locator('#player input')  // type attribute is unset for the default text field
  await input.waitFor({ timeout: 10000 })
  await input.fill('Flow')
  await input.press('Enter')
  // The intro cutscene ends on a click
  await page.waitForTimeout(500)
  await clickGame(page, 320, 240)
  await page.waitForFunction(() => dbg.scene() !== 'menu', null, { timeout: 30000 })
  const users = await page.evaluate(() => Object.keys(JSON.parse(localStorage.mulle_SaveData)))
  expect(users).toContain('Flow')
  expectNoErrors(page)
})

test('garage to junk door', async ({ page }) => {
  await open(page, { scene: 'garage' })
  await ready(page, 'garage')
  // Junk door button: 03.DXR #34 at (320, 240), hit area x +154..+248, y -228..-74, so its centre is (521, 89)
  await clickGame(page, 521, 89)
  await waitScene(page, 'junk', 10000)
  expectNoErrors(page)
})

test('junk drag', async ({ page }) => {
  await open(page, { scene: 'junk' })
  await ready(page, 'junk')
  const parts = await page.evaluate(() => dbg.junkParts())
  expect(parts.length).toBeGreaterThan(0)
  const top = parts[parts.length - 1]
  await dragGame(page, [top.x, top.y], [top.x + 40, top.y])
  const after = await page.evaluate(() => dbg.junkParts())
  const moved = after.find(p => p.id === top.id)
  const dx = moved.x - top.x
  expect(dx).toBeGreaterThanOrEqual(30)
  expect(dx).toBeLessThanOrEqual(50)
  expectNoErrors(page)
})

test('debug panel', async ({ page }) => {
  await open(page, { scene: 'garage' })
  await ready(page, 'garage')
  const select = page.locator('#debug select').first()
  await expect(select.locator('option[value=yard]')).toHaveCount(1)
  await select.selectOption('yard')
  await page.locator('#debug button', { hasText: /^go$/ }).click()
  await waitScene(page, 'yard', 10000)
  expectNoErrors(page)
})
