import { test, expect } from '@playwright/test'
import { open, ready, clickGame, dragGame, gameToPage, expectNoErrors } from './helpers.mjs'

const scene = page => page.evaluate(() => dbg.scene())
const waitScene = (page, key, timeout) =>
  page.waitForFunction(k => window.dbg && dbg.scene() === k, key, { timeout })

test('intro to menu', async ({ page }) => {
  await page.addInitScript(() => {
    const timer = setInterval(() => {
      if (window.dbg?.scene() !== 'intro') return
      window.__introAt = performance.now()
      clearInterval(timer)
    }, 10)
  })
  await open(page)
  await ready(page, 'intro')
  await page.waitForFunction(() => window.__introAt)
  // the car parts are not needed for the start screen
  expect(await page.evaluate(() => performance.getEntriesByType('resource')
    .filter(e => e.name.includes('carparts-') && e.startTime < window.__introAt).map(e => e.name))).toEqual([])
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

test('junk door hover is stable', async ({ page }) => {
  // The open door image is narrower than the closed one. The hit area must stay the closed door,
  // otherwise the door flickers between open and closed while the pointer is on its edge.
  await open(page, { scene: 'junk' })
  await ready(page, 'junk')
  await page.evaluate(() => {
    window.__events = []
    const door = game.mulle.activeScene.doorShop
    door.on('pointerover', () => window.__events.push('over'))
    door.on('pointerout', () => window.__events.push('out'))
  })
  // closed door spans x 8..56 in game pixels, the open door x 9..32
  for (const [x, y] of [[45, 200], [50, 250], [45, 300], [40, 200], [20, 200], [45, 205]]) {
    const p = await gameToPage(page, x, y)
    await page.mouse.move(p.x, p.y, { steps: 3 })
    await page.waitForTimeout(150)
  }
  expect(await page.evaluate(() => window.__events)).toEqual(['over'])
  const away = await gameToPage(page, 300, 200)
  await page.mouse.move(away.x, away.y)
  await page.waitForTimeout(150)
  expect(await page.evaluate(() => window.__events)).toEqual(['over', 'out'])
  expectNoErrors(page)
})

test('world mouse steering works before the pointer moves', async ({ page }) => {
  // Phaser fills pointer.worldX/worldY only while it hit-tests an event, so a scene must not poll them.
  await open(page, { scene: 'garage' })
  await ready(page, 'garage')
  const parked = await gameToPage(page, 300, 450)
  await page.mouse.move(parked.x, parked.y)
  await page.evaluate(() => dbg.world({ car: 'strong' }))
  await ready(page, 'world')
  await page.mouse.click(parked.x, parked.y) // ends the tutorial
  expect(await page.evaluate(() => dbg.pointer())).toEqual([300, 450])
  const target = await gameToPage(page, 450, 200)
  await page.mouse.move(target.x, target.y)
  expect(await page.evaluate(() => dbg.pointer())).toEqual([450, 200])
  await page.mouse.down()
  await page.waitForTimeout(1500)
  expect(await page.evaluate(() => game.mulle.activeScene.driveCar.speed)).toBeGreaterThan(0)
  await page.mouse.up()
  expectNoErrors(page)
})

test('yard garage door works when arriving by car', async ({ page }) => {
  // The door hit area is a rectangle relative to the sprite position, not to the frame corner.
  await open(page, { scene: 'garage' })
  await ready(page, 'garage')
  await page.evaluate(() => { game.mulle.user.toYardThroughDoor = false; dbg.go('yard') })
  await ready(page, 'yard')
  const p = await gameToPage(page, 600, 150)
  await page.mouse.move(p.x, p.y)
  await page.mouse.click(p.x, p.y)
  await waitScene(page, 'garage', 10000)
  expectNoErrors(page)
})

test('a failed download offers a new try', async ({ page }) => {
  // before the page loads: the garage fetches the junk yard ahead
  await page.route('**/junk-sprites-0*', route => route.abort())
  await open(page, { scene: 'garage' })
  await ready(page, 'garage')
  await page.evaluate(() => dbg.go('junk'))
  const block = page.locator('.overlay.block')
  await expect(block).toBeVisible({ timeout: 30000 })
  await page.unroute('**/junk-sprites-0*')
  await Promise.all([page.waitForEvent('load'), block.locator('button').click()])
  await ready(page, 'garage')
  expect(await page.evaluate(() => game.mulle.user.UserId)).toBe('Test')
})

test('P opens and closes the pause menu', async ({ page }) => {
  await open(page, { scene: 'garage' })
  await ready(page, 'garage')
  await page.keyboard.press('p')
  await expect(page.locator('.overlay.pause')).toBeVisible()
  expect(await page.evaluate(() => game.isPaused)).toBe(true)
  await expect(page.getByRole('button', { name: 'Verder spelen' })).toBeFocused()
  await page.keyboard.press('p')
  await expect(page.locator('.overlay.pause')).toBeHidden()
  expect(await page.evaluate(() => game.isPaused)).toBe(false)
  expectNoErrors(page)
})

test('P in the name field is a letter', async ({ page }) => {
  await open(page, { scene: 'menu' })
  await ready(page, 'menu')
  const input = page.locator('#player input')
  await input.waitFor({ timeout: 10000 })
  await input.press('p')
  await expect(input).toHaveValue('p')
  await expect(page.locator('.overlay.pause')).toBeHidden()
  expectNoErrors(page)
})
