import { test, expect } from '@playwright/test'
import { site, site2, waitScene } from './helpers.mjs'

const loseContext = page => page.evaluate(() => { game.renderer.gl.getExtension('WEBGL_lose_context').loseContext() })

test('a lost WebGL context reloads the page to the same player', async ({ page }, info) => {
  await page.goto(site(info) + '/index.html')
  await waitScene(page, 'intro')
  await page.evaluate(() => {
    game.mulle.user = game.mulle.createUser('Verlies')
    game.mulle.goto('garage')
  })
  await waitScene(page, 'garage')
  await Promise.all([page.waitForEvent('load'), loseContext(page)])
  await waitScene(page, 'garage')
  expect(await page.evaluate(() => game.mulle.user.UserId)).toBe('Verlies')
})

test('miel2: a lost WebGL context reloads the page to the same player', async ({ page }, info) => {
  await page.goto(site2(info) + '/index.html')
  await waitScene(page, 'lbstart')
  await page.evaluate(() => {
    game.mulle.login('Verlies')
    game.mulle.goto('shipyard')
  })
  await waitScene(page, 'shipyard')
  await Promise.all([page.waitForEvent('load'), loseContext(page)])
  await waitScene(page, 'shipyard')
  expect(await page.evaluate(() => game.mulle.findUserName('verlies') !== null && game.mulle.user !== null)).toBe(true)
})

test('hiding the page saves what the scene shows', async ({ page }, info) => {
  await page.goto(site(info) + '/index.html?dev=Weg&scene=yard')
  await waitScene(page, 'yard')
  await page.evaluate(() => {
    game.mulle.user.Junk.shopFloor = { 82: { x: 200, y: 400, t: 1 } }
    game.mulle.goto('garage')
  })
  await waitScene(page, 'garage')
  const saved = await page.evaluate(() => {
    game.mulle.activeScene.junkParts.list[0].x += 7
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' })
    document.dispatchEvent(new Event('visibilitychange'))
    return JSON.parse(localStorage.mulle_SaveData).Weg.Junk.shopFloor[82].x
  })
  expect(saved).toBe(207)
})
