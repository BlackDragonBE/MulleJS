export const site = info => info.config.metadata.site
export const site2 = info => info.config.metadata.site2

// Collects page errors and failed requests (the favicon does not exist)
export function watch (page) {
  const errors = []
  page.on('pageerror', e => errors.push('pageerror: ' + e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 200) + ' ' + (m.location().url || '')) })
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ': ' + r.url()) })
  return () => errors.filter(e => !e.includes('favicon'))
}

export const sceneKey = page => page.evaluate(() => window.game?.scene.getScenes(true).find(s => s.scene.key !== 'prefetch')?.scene.key)

export const waitScene = (page, key, timeout = 60000) =>
  page.waitForFunction(k => {
    const s = window.game?.mulle.activeScene
    return s?.scene.key === k && s.sys.settings.status === 5
  }, key, { timeout })

export async function gameToPage (page, x, y) {
  const box = await page.locator('#player canvas').boundingBox()
  return { x: box.x + x * box.width / 640, y: box.y + y * box.height / 480 }
}

export async function tapGame (page, x, y) {
  const p = await gameToPage(page, x, y)
  await page.touchscreen.tap(p.x, p.y)
}

/** A finger held on the page: real touch events through the DevTools protocol (Chromium) */
export async function finger (page) {
  const cdp = await page.context().newCDPSession(page)
  const points = new Map()
  const send = type => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...points.values()] })
  return {
    async down (id, x, y) { points.set(id, { id, x, y }); await send('touchStart') },
    async move (id, x, y) { points.set(id, { id, x, y }); await send('touchMove') },
    async up (id) {
      const point = points.get(id)
      points.delete(id)
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: points.size ? [point] : [] })
    }
  }
}
