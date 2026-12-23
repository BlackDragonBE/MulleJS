import { test, expect } from '@playwright/test'
import { site, site2, waitScene, gameToPage, tapGame, finger, watch } from './helpers.mjs'
import { LIFT_CSS } from '../../src/input/tap.js'

const center = async (page, name) => {
  const box = await page.locator(`[data-drive=${name}]`).boundingBox()
  expect(box.width).toBeGreaterThanOrEqual(64)
  expect(box.height).toBeGreaterThanOrEqual(64)
  return [box.x + box.width / 2, box.y + box.height / 2]
}

test('miel1: drive, turn and reverse with the buttons, then reach home', async ({ page }, info) => {
  const errors = watch(page)
  await page.goto(site(info) + '/index.html?dev=Raak&scene=garage')
  await waitScene(page, 'garage')
  await expect(page.locator('[data-drive=gas]')).toBeHidden()
  await page.evaluate(() => dbg.world({ car: 'strong' }))
  await expect(page.locator('[data-drive=gas]')).toBeVisible()
  const touch = await finger(page)
  const car = () => page.evaluate(() => { const c = game.mulle.activeScene.driveCar; return { speed: c.speed, direction: c.direction, x: c.x, y: c.y } })

  await touch.down(1, ...await center(page, 'gas'))
  await expect.poll(async () => (await car()).speed).toBeGreaterThan(0)
  // two thumbs: steer while the gas stays down, and slide from left to right without lifting
  const heading = (await car()).direction
  await touch.down(2, ...await center(page, 'left'))
  await expect.poll(async () => (await car()).direction).not.toBe(heading)
  await touch.move(2, ...await center(page, 'right'))
  await expect.poll(() => page.evaluate(() => game.mulle.activeScene.driveCar.Steering)).toBe(1)
  await touch.up(2)
  await touch.up(1)

  // As with the Down key, the first press brakes to a stop and the next one reverses
  const reverse = await center(page, 'reverse')
  await expect.poll(async () => {
    await touch.down(3, ...reverse)
    await page.waitForTimeout(400)
    const { speed } = await car()
    await touch.up(3)
    return speed
  }, { timeout: 20000 }).toBeLessThan(0)

  await page.locator('.menu-btn').tap()
  await expect(page.locator('[data-drive=gas]')).toBeHidden()
  await page.locator('.pause .panel .button', { hasText: 'Verder' }).tap()

  // home: the toolbox opens on the first tap and holds the way home
  await tapGame(page, 630, 430)
  await expect.poll(() => page.evaluate(() => game.mulle.activeScene.toolbox.isShowing)).toBe(true)
  await tapGame(page, 248, 180)
  await waitScene(page, 'garage')
  expect(errors()).toEqual([])
})

test('miel1: a tap leaves a part, a drag snaps it above the finger', async ({ page }, info) => {
  const errors = watch(page)
  await page.goto(site(info) + '/index.html?dev=Vast&scene=yard')
  await waitScene(page, 'yard')

  // a part that fits the car as it is, lying on the garage floor
  const id = await page.evaluate(async () => {
    game.mulle.user.Junk.shopFloor = {}
    game.mulle.goto('garage')
    await dbg.ready('garage')
    const car = game.mulle.activeScene.car
    const free = Object.values(game.mulle.PartsDB).find(p => !p.MorphsTo && p.Requires && p.UseView && car.areTheseFree(p.Requires))
    game.mulle.user.Junk.shopFloor = { [free.partId]: { x: 140, y: 400, t: 1 } }
    game.mulle.goto('yard')
    await dbg.ready('yard')
    game.mulle.user.Junk.shopFloor = { [free.partId]: { x: 140, y: 400, t: 1 } }
    game.mulle.goto('garage')
    await dbg.ready('garage')
    return free.partId
  })
  await waitScene(page, 'garage')
  const floorPart = () => page.evaluate(() => {
    const p = game.mulle.activeScene.junkParts.list[0]
    return p && { x: p.x, y: p.y, cx: p.x - p.displayOriginX + p.width / 2, cy: p.y - p.displayOriginY + p.height / 2 }
  })
  await page.waitForTimeout(1500) // the part may still fall to the floor
  const before = await floorPart()

  // a tap with a few pixels of wobble
  const touch = await finger(page)
  const at = await gameToPage(page, before.cx, before.cy)
  await touch.down(1, at.x, at.y)
  await touch.move(1, at.x + 5, at.y + 4)
  await touch.up(1)
  await page.waitForTimeout(300)
  expect(await floorPart()).toEqual(before)

  const target = await page.evaluate(() => {
    const p = game.mulle.activeScene.junkParts.list[0]
    return p.snapCenters(p.selfCandidate)[0]
  })
  const canvas = await page.locator('#player canvas').boundingBox()
  const end = await gameToPage(page, target.x, target.y + LIFT_CSS * 480 / canvas.height)
  await touch.down(2, at.x, at.y)
  for (let i = 1; i <= 10; i++) await touch.move(2, at.x + (end.x - at.x) * i / 10, at.y + (end.y - at.y) * i / 10)
  const held = await floorPart()
  expect(Math.abs(held.y - target.y)).toBeLessThan(3)
  await touch.up(2)
  await expect.poll(() => page.evaluate(i => game.mulle.user.Car.Parts.includes(i), id)).toBe(true)
  expect(errors()).toEqual([])
})

test('miel2: sail and reverse with the buttons, open the toolbox with one tap and go home', async ({ page }, info) => {
  const errors = watch(page)
  await page.goto(site2(info) + '/index.html?dev=Zeil')
  await waitScene(page, 'quay')
  await page.evaluate(() => game.mulle.goto('shipyard'))
  await waitScene(page, 'shipyard')
  await page.evaluate(() => {
    const proto = Object.getPrototypeOf(game.mulle.activeScene.boat)
    const rebuild = proto.rebuild
    proto.rebuild = function () {
      rebuild.call(this)
      Object.assign(this.properties, { engine: 1, rudder: 1, steerpart: 1, fuelvolume: 4, fuelconsumption: 1, power: 100 })
    }
    game.mulle.user.boat.parts = [game.cache.json.get('DatacstDB').WoodHullsDB[0]]
    game.mulle.goto('world')
  })
  await waitScene(page, 'world')
  await expect(page.locator('[data-drive=gas]')).toBeVisible()
  // what the buttons make the boat do
  await page.evaluate(() => {
    const scene = game.mulle.activeScene
    const loop = scene.craft.loop.bind(scene.craft)
    scene.craft.loop = input => {
      window.__input = input
      return loop(input)
    }
  })
  const touch = await finger(page)
  const input = () => page.evaluate(() => window.__input && [window.__input.turn, window.__input.throttle])

  await touch.down(1, ...await center(page, 'gas'))
  await touch.down(2, ...await center(page, 'right'))
  await expect.poll(input).toEqual([1, 1])
  await touch.up(2)
  await touch.up(1)
  await touch.down(3, ...await center(page, 'reverse'))
  await expect.poll(input).toEqual([0, -1])
  await touch.up(3)
  await expect.poll(input).toEqual([0, 0])

  await tapGame(page, 620, 450)
  await expect.poll(() => page.evaluate(() => game.mulle.activeScene.mouseMaster.objects.some(o => o.dragToWhere === 'ReturnHome'))).toBe(true)
  await tapGame(page, 248, 188)
  await waitScene(page, 'quay')
  expect(errors()).toEqual([])
})
