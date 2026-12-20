import { test, expect } from '@playwright/test'
import { open, ready, snap, expectNoErrors } from './helpers.mjs'
import { SCENES, EXCLUDED } from './scenes.mjs'

for (const scene of SCENES.filter(s => !(s in EXCLUDED))) {
  test(`visual ${scene}`, async ({ page }) => {
    await open(page, { scene })
    await ready(page, scene)
    expect(await snap(page)).toMatchSnapshot(`${scene}.png`)
    expectNoErrors(page)
  })
}

test('visual world-strong', async ({ page }) => {
  await open(page, { scene: 'garage' })
  await ready(page, 'garage')
  await page.evaluate(() => dbg.world({ car: 'strong' }))
  expect(await snap(page)).toMatchSnapshot('world-strong.png')
  expectNoErrors(page)
})
