// Probe for the boat game (miel2): node tests/e2e/probe2.mjs "<query>" "<js to run in the page>"
// Needs `python -m http.server 37470 --directory site2` (or MULLE2_PORT). Logs console errors and failed requests.
import { chromium } from '@playwright/test'
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] })
const page = await b.newPage({ viewport: { width: 1000, height: 800 } })
const errors = []
page.on('pageerror', e => errors.push('pageerror: ' + e.message))
page.on('console', m => { if (['error', 'warning'].includes(m.type())) errors.push(m.type() + ': ' + m.text().slice(0, 300)) })
page.on('requestfailed', r => errors.push('failed: ' + r.url()))
page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ': ' + r.url()) })
const [query = '', js, wait = '3000'] = process.argv.slice(2)
await page.goto(`http://127.0.0.1:${process.env.MULLE2_PORT || 37470}/index.html${query}`)
await page.waitForTimeout(+wait)
if (js) console.log(JSON.stringify(await page.evaluate(js), null, 1))
console.log('errors', errors.filter(e => !e.includes('favicon')))
if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT })
await b.close()
