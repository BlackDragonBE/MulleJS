import { expect } from '@playwright/test'

export async function open (page, { scene, seed = 1, dev = 'Test' } = {}) {
  page.__errors = []
  page.on('pageerror', e => page.__errors.push('pageerror: ' + e.message))
  page.on('console', m => { if (m.type() === 'error') page.__errors.push('console: ' + m.text()) })
  const q = scene ? `?dev=${dev}&scene=${scene}&seed=${seed}` : `?seed=${seed}`
  await page.goto('/index.html' + q)
}

export const ready = (page, key) => page.evaluate(k => dbg.ready(k), key)

export async function snap (page) {
  await page.evaluate(() => dbg.freeze())
  const url = await page.evaluate(() => dbg.snapshot())
  return Buffer.from(url.split(',')[1], 'base64')
}

export async function gameToPage (page, x, y) {
  const box = await page.locator('#player canvas').boundingBox()
  return { x: box.x + x * box.width / 640, y: box.y + y * box.height / 480 }
}

export async function clickGame (page, x, y) {
  const p = await gameToPage(page, x, y)
  await page.mouse.move(p.x, p.y)
  await page.mouse.down()
  await page.mouse.up()
}

export async function dragGame (page, [x1, y1], [x2, y2]) {
  const a = await gameToPage(page, x1, y1)
  const b = await gameToPage(page, x2, y2)
  await page.mouse.move(a.x, a.y)
  await page.mouse.down()
  for (let i = 1; i <= 10; i++) await page.mouse.move(a.x + (b.x - a.x) * i / 10, a.y + (b.y - a.y) * i / 10)
  await page.mouse.up()
}

export function expectNoErrors (page) {
  expect(page.__errors).toEqual([])
}
