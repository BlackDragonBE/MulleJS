import { test, expect } from '@playwright/test'
import { site, site2, waitScene, watch } from './helpers.mjs'

// A pad with the standard mapping that the test moves
const fakePad = () => {
  const button = () => ({ pressed: false, value: 0 })
  const pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, button) }
  window.__pad = pad
  navigator.getGamepads = () => window.__pad ? [window.__pad] : []
}

const B = { a: 0, b: 1, x: 2, y: 3, lt: 6, rt: 7, start: 9, up: 12, down: 13, left: 14, right: 15 }
const frames = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))

const hold = async (page, name, on = true) => {
  await page.evaluate(([i, on]) => { window.__pad.buttons[i] = { pressed: on, value: on ? 1 : 0 } }, [B[name], on])
  await frames(page)
}

const press = async (page, name) => {
  await hold(page, name)
  await hold(page, name, false)
}

/** Steer the cursor with the stick to a point in game pixels */
async function moveTo (page, x, y) {
  await page.evaluate(([x, y]) => new Promise((resolve, reject) => {
    const until = performance.now() + 15000
    const step = () => {
      const at = game.mulle.input.cursor
      const dx = x - at.x
      const dy = y - at.y
      const length = Math.hypot(dx, dy)
      if (length < 7) {
        window.__pad.axes = [0, 0, 0, 0]
        return resolve()
      }
      // gentle near the target
      const push = length > 60 ? 1 : 0.45
      window.__pad.axes = [dx / length * push, dy / length * push, 0, 0]
      if (performance.now() > until) return reject(new Error('cursor does not arrive'))
      requestAnimationFrame(step)
    }
    step()
  }), [x, y])
  await frames(page)
}

const clickAt = async (page, x, y) => {
  await moveTo(page, x, y)
  await press(page, 'a')
}

/** Type on the letter board: D-pad to each letter would be long, so walk the focus and press A */
async function typeName (page, name) {
  const board = page.locator('.letters')
  await expect(board).toBeVisible()
  await frames(page)
  for (const letter of [...name.toUpperCase(), 'Klaar']) {
    for (let i = 0; ; i++) {
      const [row, column, wantRow, wantColumn] = await page.evaluate(text => {
        const items = [...document.querySelectorAll('.letters button')]
        const want = items.find(b => b.textContent === text).getBoundingClientRect()
        const now = document.activeElement.getBoundingClientRect()
        return [now.top + now.height / 2, now.left + now.width / 2, want.top + want.height / 2, want.left + want.width / 2]
      }, letter)
      if (await page.evaluate(() => document.activeElement.textContent) === letter) break
      expect(i).toBeLessThan(40)
      await press(page, wantRow - row > 15 ? 'down' : row - wantRow > 15 ? 'up' : wantColumn > column ? 'right' : 'left')
    }
    await press(page, 'a')
  }
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(fakePad)
})

test('miel1: from the start screen to driving with the pad alone', async ({ page }, info) => {
  test.setTimeout(180000)
  const errors = watch(page)
  await page.goto(site(info) + '/index.html')
  await page.waitForFunction(() => window.game?.mulle.input && window.game.mulle.activeScene?.sys.settings.status === 5)
  await expect(page.locator('.sound-hint')).toBeHidden()

  // A skips the title card and the film
  for (let i = 0; i < 20; i++) {
    const at = await page.evaluate(() => [game.mulle.activeScene.scene.key, game.mulle.activeScene.phase])
    if (at[0] === 'menu' && at[1] === 'choose') break
    await press(page, 'a')
    await page.waitForTimeout(500)
  }
  await waitScene(page, 'menu')

  // the name field opens the letter board
  await press(page, 'down')
  await clickAt(page, 183, 74)
  await typeName(page, 'Pim')
  await page.waitForFunction(() => game.mulle.activeScene.phase !== 'choose')
  expect(await page.evaluate(() => Object.keys(game.mulle.UsersDB))).toContain('Pim')

  for (let i = 0; i < 20; i++) {
    if (await page.evaluate(() => game.mulle.activeScene.scene.key === 'garage')) break
    await press(page, 'a')
    await page.waitForTimeout(500)
  }
  await waitScene(page, 'garage')

  // a part that fits: A picks it up, the D-pad goes to its place on the car, A lets it go
  const id = await page.evaluate(async () => {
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
  await page.waitForTimeout(1500)
  const part = await page.evaluate(() => {
    const p = game.mulle.activeScene.junkParts.list[0]
    return { x: p.x - p.displayOriginX + p.width / 2, y: p.y - p.displayOriginY + p.height / 2 }
  })
  await clickAt(page, part.x, part.y)
  await expect.poll(() => page.evaluate(() => !!game.mulle.carried)).toBe(true)

  // B puts it back where it was
  await press(page, 'b')
  expect(await page.evaluate(() => [!!game.mulle.carried, game.mulle.activeScene.junkParts.length])).toEqual([false, 1])
  await page.waitForTimeout(300)
  await clickAt(page, part.x, part.y)
  await expect.poll(() => page.evaluate(() => !!game.mulle.carried)).toBe(true)

  const snap = await page.evaluate(() => {
    const p = game.mulle.carried.part
    return p.snapCenters(p.selfCandidate)[0]
  })
  await moveTo(page, snap.x, snap.y)
  await press(page, 'a')
  await expect.poll(() => page.evaluate(i => game.mulle.user.Car.Parts.includes(i), id)).toBe(true)

  // Start opens the menu and the D-pad moves through it; B closes it
  await press(page, 'start')
  await expect(page.locator('.pause')).toBeVisible()
  await frames(page)
  const first = await page.evaluate(() => document.activeElement.textContent)
  await press(page, 'down')
  expect(await page.evaluate(() => document.activeElement.textContent)).not.toBe(first)
  await press(page, 'b')
  await expect(page.locator('.pause')).toBeHidden()

  // RT drives, the stick steers; unplugging the pad while driving pauses
  await page.evaluate(() => dbg.world({ car: 'strong' }))
  await waitScene(page, 'world')
  await hold(page, 'rt')
  await expect.poll(() => page.evaluate(() => game.mulle.activeScene.driveCar.speed)).toBeGreaterThan(0)
  await page.evaluate(() => { window.__pad.axes = [-1, 0, 0, 0] })
  await expect.poll(() => page.evaluate(() => game.mulle.activeScene.driveCar.Steering)).toBe(-1)
  await expect(page.locator('[data-drive=gas]')).toBeHidden()
  await page.evaluate(() => {
    window.__pad = null
    window.dispatchEvent(new Event('gamepaddisconnected'))
  })
  await expect(page.locator('.pause')).toBeVisible()
  expect(errors()).toEqual([])
})

test('miel2: name on the letter board, carry a part and sail with the pad alone', async ({ page }, info) => {
  test.setTimeout(180000)
  const errors = watch(page)
  await page.goto(site2(info) + '/index.html')
  await page.waitForFunction(() => window.game?.mulle.input && window.game.mulle.activeScene?.sys.settings.status === 5)
  for (let i = 0; i < 20; i++) {
    if (await page.evaluate(() => game.mulle.activeScene.scene.key === 'login')) break
    await press(page, 'a')
    await page.waitForTimeout(700)
  }
  await waitScene(page, 'login')
  await page.waitForTimeout(500)
  const field = await page.evaluate(() => {
    const scene = game.mulle.activeScene
    const r = scene.nameInput.input.getBoundingClientRect()
    const c = game.canvas.getBoundingClientRect()
    return { x: (r.left + r.width / 2 - c.left) * 640 / c.width, y: (r.top + r.height / 2 - c.top) * 480 / c.height }
  })
  await press(page, 'down')
  await clickAt(page, field.x, field.y)
  await typeName(page, 'Sam')
  await page.waitForFunction(() => game.mulle.activeScene.scene.key !== 'login')

  // a part on the quay: A picks it up and it stays on the cursor, B puts it back
  await page.evaluate(() => {
    game.mulle.user.boat.parts = [game.cache.json.get('DatacstDB').WoodHullsDB[0]]
    const { junk } = game.mulle.user
    const id = Object.values(junk).flat()[0][0]
    for (const list of Object.values(junk)) list.splice(0, list.length, ...list.filter(p => p[0] !== id))
    // beside the spot where a present may lie by chance
    junk.Yard = [[id, 450, 380]]
    game.mulle.goto('yard')
  })
  await waitScene(page, 'yard')
  await page.waitForFunction(() => game.mulle.activeScene.junk?.parts.length && game.mulle.activeScene.junk.parts.every(p => !p.isMoving))
  const part = await page.evaluate(() => {
    const [a] = game.mulle.activeScene.junk.parts[0].mouseObject.areas
    return { x: (a[0] + a[2]) / 2, y: (a[1] + a[3]) / 2, count: game.mulle.user.junk.Yard.length }
  })
  await clickAt(page, part.x, part.y)
  await expect.poll(() => page.evaluate(() => !!game.mulle.activeScene.drag?.carrying)).toBe(true)
  await press(page, 'b')
  expect(await page.evaluate(() => [!!game.mulle.activeScene.drag, game.mulle.user.junk.Yard.length])).toEqual([false, part.count])

  // and A a second time at the same place does that too
  await page.waitForTimeout(1000)
  await clickAt(page, part.x, part.y)
  await press(page, 'a')
  expect(await page.evaluate(() => [!!game.mulle.activeScene.drag, game.mulle.user.junk.Yard.length])).toEqual([false, part.count])

  // RT sails
  await page.evaluate(() => {
    game.mulle.goto('shipyard')
  })
  await waitScene(page, 'shipyard')
  await page.evaluate(() => {
    const proto = Object.getPrototypeOf(game.mulle.activeScene.boat)
    const rebuild = proto.rebuild
    proto.rebuild = function () {
      rebuild.call(this)
      Object.assign(this.properties, { engine: 1, rudder: 1, steerpart: 1, fuelvolume: 4, fuelconsumption: 1, power: 100 })
    }
    game.mulle.goto('world')
  })
  await waitScene(page, 'world')
  await page.evaluate(() => {
    const scene = game.mulle.activeScene
    const loop = scene.craft.loop.bind(scene.craft)
    scene.craft.loop = input => {
      window.__input = input
      return loop(input)
    }
  })
  await hold(page, 'rt')
  await hold(page, 'right')
  await expect.poll(() => page.evaluate(() => window.__input && [window.__input.turn, window.__input.throttle])).toEqual([1, 1])
  expect(errors()).toEqual([])
})

test('the controls show while the pad is in use, and the triggers change the cursor speed', async ({ page }, info) => {
  const errors = watch(page)
  await page.goto(site(info) + '/index.html?dev=Snel&scene=garage')
  await waitScene(page, 'garage')
  const help = page.locator('.pad-help')
  await expect(help).toBeHidden()
  await press(page, 'up')
  await expect(help).toContainText('sneller')
  // every row has a picture that loads
  await expect.poll(() => help.locator('img').evaluateAll(images => images.length >= 7 && images.every(i => i.naturalWidth > 0))).toBe(true)

  // how far the cursor gets in a third of a second with the stick to the right
  const travel = () => page.evaluate(async () => {
    const at = game.mulle.input.cursor
    at.x = 20
    at.y = 470
    const start = performance.now()
    window.__pad.axes = [1, 0, 0, 0]
    await new Promise(resolve => setTimeout(resolve, 330))
    window.__pad.axes = [0, 0, 0, 0]
    return (at.x - 20) / (performance.now() - start)
  })
  const normal = await travel()
  await hold(page, 'rt')
  const fast = await travel()
  await hold(page, 'rt', false)
  await hold(page, 'lt')
  const slow = await travel()
  await hold(page, 'lt', false)
  expect(fast / normal).toBeGreaterThan(1.5)
  expect(slow / normal).toBeLessThan(0.65)

  await page.mouse.move(100, 100)
  await page.mouse.move(120, 120)
  await expect(help).toBeHidden()
  await press(page, 'up')
  await expect(help).toBeVisible()
  await page.keyboard.press('Shift')
  await expect(help).toBeHidden()

  await page.evaluate(() => dbg.world({ car: 'strong' }))
  await waitScene(page, 'world')
  await press(page, 'up')
  await expect(help).toContainText('gas')

  // a PlayStation pad gets its own pictures, also in the driving lesson
  await page.evaluate(() => { window.__pad.id = 'Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)' })
  await press(page, 'up')
  await expect(help.locator('img[alt=RT]')).toBeVisible()
  await expect.poll(() => page.evaluate(() => game.textures.exists('pad-playstation-rt'))).toBe(true)
  await page.evaluate(() => game.mulle.activeScene.startTutorial())
  await frames(page)
  expect(errors()).toEqual([])
})
