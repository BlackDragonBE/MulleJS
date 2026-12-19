// MIGRATION-TEMP: one-off. Converts site/assets/<n>.json (Phaser CE packs) to <n>-pack.json (Phaser 4 packs).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'site', 'assets')
let count = 0
for (const f of fs.readdirSync(dir)) {
  if (!f.endsWith('.json') || f.endsWith('-pack.json')) continue
  const n = f.slice(0, -5)
  let data
  try { data = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) } catch (e) { continue }
  if (!data || !Array.isArray(data[n]) || !data[n].every(e => e && (e.type === 'atlasJSONHash' || e.type === 'audiosprite'))) continue
  const files = data[n].map(e => e.type === 'atlasJSONHash'
    ? { type: 'atlas', key: e.key, textureURL: e.textureURL, atlasURL: e.atlasURL }
    : { type: 'audioSprite', key: e.key, jsonURL: e.jsonURL, audioURL: [].concat(e.urls) })
  fs.writeFileSync(path.join(dir, n + '-pack.json'), JSON.stringify({ [n]: { files } }))
  count++
}
console.log('converted', count, 'packs')
