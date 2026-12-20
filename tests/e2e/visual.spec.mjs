import { test, expect } from '@playwright/test'
import { open, ready, snap, expectNoErrors } from './helpers.mjs'
import { SCENES, EXCLUDED, STEPPED, GARAGE_CARS } from './scenes.mjs'

// Every scene is entered with dbg.enter: the loop stops before the scene's first update and then steps a fixed number of
// times. Voice lines, subtitles and talk animations follow real audio time, so a snapshot taken a few ms later would
// differ between fast and slow machines. A few steps (under 33 ms, the talk loop delay) never reach them.
for (const scene of SCENES.filter(s => !(s in EXCLUDED))) {
  test(`visual ${scene}`, async ({ page }) => {
    await open(page, { scene: 'garage' })
    await ready(page, 'garage')
    await page.evaluate(([key, frames]) => { dbg.game.sound.stopAll(); return dbg.enter(key, frames) }, [scene, STEPPED[scene] ?? 1])
    expect(await snap(page)).toMatchSnapshot(`${scene}.png`)
    expectNoErrors(page)
  })
}

for (const [name, car] of Object.entries(GARAGE_CARS)) {
  test(`visual garage-${name}`, async ({ page }) => {
    await open(page, { scene: 'garage' })
    await ready(page, 'garage')
    // Voice lines start after a real-time audio delay, so they would make the snapshot depend on machine speed. Keep the garage silent.
    await page.evaluate(c => {
      dbg.game.sound.stopAll()
      dbg.game.mulle.justStarted = false
      dbg.game.scene.getScene('garage').speak = () => false
      dbg.car(c)
      return dbg.enter('garage', 6)
    }, car)
    expect(await snap(page)).toMatchSnapshot(`garage-${name}.png`)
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
