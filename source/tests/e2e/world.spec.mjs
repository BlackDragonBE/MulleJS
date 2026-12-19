// Golden-master test of every drivable map object (@slow).
// Record: set MULLE_RECORD=1 && e2e.cmd world.spec
import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { open, ready } from './helpers.mjs'

const file = path.join(path.dirname(fileURLToPath(import.meta.url)), 'golden', 'visits.json')
const record = process.env.MULLE_RECORD === '1'
const golden = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { ids: [], results: {}, unstable: [] }

async function visit (page, id) {
  await open(page, { scene: 'garage' })
  await ready(page, 'garage')
  await page.evaluate(() => dbg.world({ car: 'strong' }))
  try {
    return await page.evaluate(i => dbg.visit(i).then(r => ({ result: r.result })), id)
  } catch (e) {
    return { result: 'error: ' + e.message.split('\n')[0] }
  }
}

if (record) {
  test('record visits @slow', async ({ browser }) => {
    test.setTimeout(0)
    const seed = await browser.newPage({ baseURL: process.env.MULLE_BASE_URL || 'http://127.0.0.1:' + (process.env.MULLE_PORT || 37466) })
    await open(seed, { scene: 'garage' })
    await ready(seed, 'garage')
    const ids = await seed.evaluate(() => Object.keys(game.mulle.ObjectsDB)
      .filter(k => game.mulle.ObjectsDB[k].DirResource).map(Number).sort((a, b) => a - b))
    await seed.close()
    const out = { ids, results: {}, unstable: [] }
    for (const id of ids) {
      const runs = []
      for (let i = 0; i < 2; i++) {
        const page = await browser.newPage({ baseURL: process.env.MULLE_BASE_URL || 'http://127.0.0.1:' + (process.env.MULLE_PORT || 37466) })
        runs.push((await visit(page, id)).result)
        await page.close()
      }
      if (runs[0] === runs[1]) out.results[id] = runs[0]
      else out.unstable.push(id)
      console.log(id, runs.join(' | '))
    }
    fs.writeFileSync(file, JSON.stringify(out, null, 1))
  })
} else {
  for (const id of golden.ids.filter(i => !golden.unstable.includes(i))) {
    test(`visit ${id} @slow`, async ({ page }) => {
      const r = await visit(page, id)
      expect(r.result).toBe(golden.results[id])
    })
  }
}
