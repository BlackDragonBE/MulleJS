import { chromium } from '@playwright/test'
import { open, ready } from './helpers.mjs'
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] })
const page = await b.newPage({ baseURL: 'http://127.0.0.1:' + (process.env.MULLE_PORT || 37466), viewport: { width: 1400, height: 1100 } })
const [scene, key, js] = process.argv.slice(2)
await open(page, { scene })
page.on('console', m => { if (m.type() !== 'debug' && m.type() !== 'log') console.log('[c]', m.type(), m.text().slice(0, 300)) })
try { await ready(page, key || scene) } catch (e) { console.log('READY FAIL', e.message.slice(0, 300)) }
if (js) console.log(JSON.stringify(await page.evaluate(js), null, 1))
console.log('errors', page.__errors)
if (process.env.SHOT) { const el = await page.$('#debug-car'); await (el && process.env.EL ? el.screenshot({ path: process.env.SHOT }) : page.screenshot({ path: process.env.SHOT })) }
await b.close()
