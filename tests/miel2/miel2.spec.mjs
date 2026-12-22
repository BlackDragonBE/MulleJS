import { test, expect } from '@playwright/test'

// Collects page errors and failed requests (the favicon does not exist)
function watch (page) {
  const errors = []
  page.on('pageerror', e => errors.push('pageerror: ' + e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 200)) })
  page.on('requestfailed', r => errors.push('failed: ' + r.url()))
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ': ' + r.url()) })
  return () => errors.filter(e => !e.includes('favicon'))
}

const sceneKey = page => page.evaluate(() => window.game?.scene.getScenes(true)[0]?.sys.settings.key)
const waitScene = (page, key, timeout = 60000) =>
  page.waitForFunction(k => window.game?.scene.getScenes(true)[0]?.sys.settings.key === k, key, { timeout })

test('the start flow opens the login without failed requests', async ({ page }) => {
  const errors = watch(page)
  await page.goto('/index.html')
  await waitScene(page, 'lbstart', 90000)
  await page.locator('canvas').first().click()
  await waitScene(page, 'login', 90000)
  expect(errors()).toEqual([])
})

test('a new player builds a boat, sails, visits a destination and comes back', async ({ page }) => {
  const errors = watch(page)
  await page.goto('/index.html?dev=E2e')
  await waitScene(page, 'quay')

  // A new player has no boat: the shipyard is the way to the plans
  await page.evaluate(() => window.game.mulle.goto('shipyard'))
  await waitScene(page, 'shipyard')

  // A wooden hull with an engine, a rudder and a steering part (the parts of the boat are checked in tests/unit/boat.test.js)
  await page.evaluate(() => {
    const g = window.game
    const proto = Object.getPrototypeOf(g.scene.getScenes(true)[0].boat)
    const rebuild = proto.rebuild
    proto.rebuild = function () {
      rebuild.call(this)
      Object.assign(this.properties, { engine: 1, rudder: 1, steerpart: 1, fuelvolume: 4, fuelconsumption: 1, power: 100 })
    }
    g.mulle.user.boat.parts = [g.cache.json.get('DatacstDB').WoodHullsDB[0]]
    g.mulle.goto('quay')
  })
  await waitScene(page, 'quay')
  await page.waitForFunction(() => window.game.scene.getScenes(true)[0].boatHandler)

  // Click the sea: the show boat plays for a new power type, a click skips it, then the world starts
  const box = await page.locator('canvas').first().boundingBox()
  await page.mouse.click(box.x + box.width * 200 / 640, box.y + box.height * 80 / 480)
  const next = await page.waitForFunction(() => {
    const k = window.game.scene.getScenes(true)[0]?.sys.settings.key
    return k === 'showboat' || k === 'world' ? k : false
  }, null, { timeout: 60000 }).then(h => h.jsonValue())
  if (next === 'showboat') {
    await page.mouse.move(box.x + 50, box.y + 50)
    await page.mouse.down()
    await page.mouse.up()
  }
  await waitScene(page, 'world')

  // A destination and the way back
  await page.waitForFunction(() => window.game.scene.getScenes(true)[0].scene.key === 'world' && window.game.mulle.user)
  await page.evaluate(() => window.game.mulle.goto('dest77'))
  await waitScene(page, 'dest77')
  await waitScene(page, 'world', 150000)
  expect(errors()).toEqual([])
})
