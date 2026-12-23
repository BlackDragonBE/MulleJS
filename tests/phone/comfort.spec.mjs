import { test, expect } from '@playwright/test'
import { site, site2, waitScene, gameToPage, tapGame, finger, watch } from './helpers.mjs'

async function drag (page, from, to) {
  const touch = await finger(page)
  const a = await gameToPage(page, ...from)
  const b = await gameToPage(page, ...to)
  await touch.down(1, a.x, a.y)
  for (let i = 1; i <= 8; i++) await touch.move(1, a.x + (b.x - a.x) * i / 8, a.y + (b.y - a.y) * i / 8)
  await page.waitForTimeout(100)
  await touch.up(1)
}

const users = page => page.evaluate(() => Object.keys(game.mulle.UsersDB).sort())
const answer = (page, text) => page.locator('.confirm .button', { hasText: text }).tap()

test('miel1: deleting a player asks first; a name, Verder and Overslaan reach the garage', async ({ page }, info) => {
  const errors = watch(page)
  await page.goto(site(info) + '/index.html?dev=Wim&scene=garage')
  await waitScene(page, 'garage')
  await page.evaluate(() => { game.mulle.createUser?.('Anna'); game.mulle.goto('menu') })
  await waitScene(page, 'menu')
  expect(await users(page)).toEqual(['Anna', 'Wim'])

  await drag(page, [365, 74], [540, 410])
  await expect(page.locator('.confirm')).toBeVisible()
  await answer(page, 'Nee')
  expect(await users(page)).toEqual(['Anna', 'Wim'])

  await drag(page, [365, 74], [540, 410])
  await answer(page, 'Ja')
  expect(await users(page)).toEqual(['Wim'])

  const next = page.locator('.continue-btn')
  await expect(next).toBeHidden()
  await tapGame(page, 365, 74) // one tap picks the name
  await expect(next).toBeVisible()
  await next.tap()
  const skip = page.locator('.skip-btn')
  await expect(skip).toBeVisible()
  await skip.tap()
  await waitScene(page, 'garage')
  await expect(skip).toBeHidden()
  expect(errors()).toEqual([])
})

test('miel2: a tap on a name shows Verder, and deleting asks first', async ({ page }, info) => {
  const errors = watch(page)
  await page.goto(site2(info) + '/index.html?dev=Kees')
  await waitScene(page, 'quay')
  await page.evaluate(() => game.mulle.goto('login'))
  await waitScene(page, 'login')
  await expect(page.locator('.continue-btn')).toBeHidden()

  await drag(page, [360, 79], [220, 150])
  await expect(page.locator('.confirm')).toBeVisible()
  await answer(page, 'Nee')
  expect(await users(page)).toEqual(['Kees'])

  await tapGame(page, 360, 79)
  await page.locator('.continue-btn').tap()
  await page.waitForFunction(() => game.mulle.activeScene.scene.key !== 'login')
  expect(errors()).toEqual([])
})

test('click to carry: a tap picks a part up, the next one drops it, the same place puts it back', async ({ page }, info) => {
  const errors = watch(page)
  await page.goto(site(info) + '/index.html?dev=Cor&scene=yard')
  await waitScene(page, 'yard')
  await page.locator('.menu-btn').tap()
  await page.locator('.pause .button', { hasText: 'Klikken om te dragen: uit' }).tap()
  await page.locator('.pause .button', { hasText: 'Verder' }).tap()
  await page.evaluate(async () => {
    game.mulle.user.Junk.shopFloor = { 17: { x: 140, y: 400, t: 1 } }
    game.mulle.goto('garage')
    await dbg.ready('garage')
    game.mulle.user.Junk.shopFloor = { 17: { x: 140, y: 400, t: 1 } }
    game.mulle.goto('yard')
    await dbg.ready('yard')
    game.mulle.user.Junk.shopFloor = { 17: { x: 140, y: 400, t: 1 } }
    game.mulle.goto('garage')
    await dbg.ready('garage')
  })
  await page.waitForTimeout(1500)
  const part = () => page.evaluate(() => {
    const p = game.mulle.carried?.part || game.mulle.activeScene.junkParts.list[0]
    return { x: p.x, y: p.y, cx: p.x - p.displayOriginX + p.width / 2, cy: p.y - p.displayOriginY + p.height / 2, carried: !!game.mulle.carried }
  })
  const before = await part()

  await tapGame(page, before.cx, before.cy)
  expect((await part()).carried).toBe(true)
  await tapGame(page, before.cx, before.cy)
  expect(await part()).toEqual(before)

  await tapGame(page, before.cx, before.cy)
  await tapGame(page, 250, 420) // the second tap lets it go somewhere else
  await page.waitForTimeout(1500)
  const after = await part()
  expect(after.carried).toBe(false)
  expect(Math.abs(after.x - 250)).toBeLessThan(5)
  expect(errors()).toEqual([])
})

for (const [name, url] of [['miel1', site], ['miel2', site2]]) {
  test(`${name}: the manifest installs full screen with its own id and icons`, async ({ page }, info) => {
    await page.goto(url(info) + '/index.html')
    const manifest = await page.evaluate(async () => {
      const link = document.querySelector('link[rel=manifest]')
      const data = await (await fetch(link.href)).json()
      data.sizes = await Promise.all(data.icons.map(async icon => {
        const bitmap = await createImageBitmap(await (await fetch(new URL(icon.src, link.href))).blob())
        return `${bitmap.width}x${bitmap.height}`
      }))
      return data
    })
    expect(manifest.display).toBe('fullscreen')
    expect(manifest.id).toBe(name === 'miel1' ? 'miel-monteur-autos' : 'miel-monteur-boten')
    expect(manifest.sizes).toEqual(['192x192', '512x512'])
  })
}
