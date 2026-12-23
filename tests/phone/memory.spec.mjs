import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import { site, site2, waitScene, watch } from './helpers.mjs'
import { SCENES } from '../e2e/scenes.mjs'

const MIEL2 = ['quay', 'shipyard', 'yard', 'shelf', 'blueprint', 'album', 'diploma', 'login', 'world', 'dest77', 'quay']

const textureMB = page => page.evaluate(() => dbg.textureMB())

/** Every sprite on the stage has its picture */
const missingTextures = page => page.evaluate(() => {
  const found = []
  const visit = o => {
    if (o.list) o.list.forEach(visit)
    else if (o.visible && o.texture?.key === '__MISSING') found.push(o.type)
  }
  game.mulle.activeScene.children.list.forEach(visit)
  return found.length
})

async function visit (page, key) {
  await page.evaluate(k => {
    const { mulle } = game
    mulle.user ??= Object.values(mulle.UsersDB)[0] // the menu logs out
    mulle.goto(k)
  }, key)
  await waitScene(page, key)
  await page.waitForTimeout(400)
  const mb = await textureMB(page)
  expect.soft(await missingTextures(page), key + ': sprites without a picture').toBe(0)
  return mb
}

/** Visit every scene twice; report the texture memory of each */
async function tour (page, keys) {
  const sizes = [{}, {}]
  for (const round of sizes) {
    for (const key of keys) round[key] = await visit(page, key)
  }
  return sizes
}

/** No growth on the second round. A few text textures differ by a megabyte. */
function expectStable ([first, second]) {
  for (const [key, mb] of Object.entries(first)) expect.soft(second[key] - mb, key).toBeLessThanOrEqual(2)
}

/** Put a hull with everything that sails on the player's boat */
const sailingBoat = page => page.evaluate(() => {
  const g = window.game
  const proto = Object.getPrototypeOf(g.mulle.activeScene.boat)
  const rebuild = proto.rebuild
  proto.rebuild = function () {
    rebuild.call(this)
    Object.assign(this.properties, { engine: 1, rudder: 1, steerpart: 1, fuelvolume: 4, fuelconsumption: 1, power: 100 })
  }
  g.mulle.user.boat.parts = [g.cache.json.get('DatacstDB').WoodHullsDB[0]]
  g.mulle.goto('quay')
})

const MIEL1 = [...SCENES.filter(k => !['intro', 'farewell', 'world'].includes(k)), 'garage']

async function miel1 (page, info, query = '') {
  await page.goto(site(info) + '/index.html?dev=Mem&scene=garage' + query)
  await waitScene(page, 'garage')
  const sizes = await tour(page, MIEL1)
  await page.evaluate(() => dbg.world({ car: 'strong' }))
  const world = await textureMB(page)
  console.log('miel1 texture MB', query, JSON.stringify({ ...sizes[0], world }))
  return { sizes, world }
}

async function miel2 (page, info, query = '') {
  await page.goto(site2(info) + '/index.html?dev=Mem' + query)
  await waitScene(page, 'quay')
  await visit(page, 'shipyard')
  await sailingBoat(page)
  await waitScene(page, 'quay')
  const sizes = await tour(page, ['shipyard', 'yard', 'shelf', 'blueprint', 'album', 'diploma', 'login', 'quay'])
  const sea = await visit(page, 'world')
  console.log('miel2 texture MB', query, JSON.stringify({ ...sizes[0], world: sea }))
  return { sizes, world: sea }
}

for (const [name, run] of [['miel1', miel1], ['miel2', miel2]]) {
  test(name + ': scenes drop the atlases of the scene before', async ({ page }, info) => {
    test.setTimeout(600000)
    const errors = watch(page)
    expectStable((await run(page, info)).sizes)
    expect(errors()).toEqual([])
  })

  test(name + ': half-size atlases keep every scene below 200 MB', async ({ page }, info) => {
    const half = name === 'miel1' ? 'site/assets/garage-pack.half.json' : 'site2/assets/m04-pack.half.json'
    test.skip(!fs.existsSync(half), 'run python tools/to_half.py site site2')
    test.setTimeout(600000)
    const errors = watch(page)
    const { sizes, world } = await run(page, info, '&half')
    expectStable(sizes)
    for (const [key, mb] of Object.entries({ ...sizes[0], world })) expect.soft(mb, key).toBeLessThan(200)
    expect(errors()).toEqual([])
  })
}
