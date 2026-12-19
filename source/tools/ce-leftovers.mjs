// MIGRATION-TEMP: counts Phaser CE leftovers. Exits 1 while any remain.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const source = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const repo = path.resolve(source, '..')

const walk = (dir, out = []) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) walk(p, out)
    else if (e.name.endsWith('.js')) out.push(p)
  }
  return out
}
const listDir = (dir, ext) => fs.readdirSync(dir).filter(f => f.endsWith(ext)).map(f => path.join(dir, f))

const files = [
  ...walk(path.join(source, 'src')),
  ...listDir(path.join(repo, 'site'), '.html'),
  ...listDir(path.join(source, 'src'), '.html'),
  path.join(source, 'package.json'),
  path.join(source, 'build_scripts', 'build.py'),
  path.join(source, '.github', 'workflows', 'versions.yml'),
  path.join(source, 'Dockerfile')
].filter(f => fs.existsSync(f))

const patterns = String.raw`Phaser\.(State|Point|Signal|Button|Sprite|Image|Group|Text|Rectangle|Circle|Timer|Easing|Keyboard|Cache|Loader|ScaleManager|AnimationParser|Frame|FrameData|AudioSprite|Physics|TileSprite|Animation)\b
PIXI\.
game\.state\b
\.state\.start\(
game\.add\.
game\.time\.events
game\.world\b
game\.debug\.
game\.make\.
game\.load\.
game\.cache\.get
\.events\.on[A-Z]
\.on[A-Z]\w*\.(add|addOnce|dispatch|remove|removeAll)\b
inputEnabled
loadTexture
frameName
\._frame\b
\.animations\.
regPoint
priorityID
useHandCursor
loadRender
Phaser\.Keyboard
phaser-ce
phaser\.min\.js
bundle-ce
MIGRATION-TEMP
atlasJSONHash
"audiosprite"`.split('\n').map(p => new RegExp(p, 'g'))

let total = 0
const perPattern = new Map(patterns.map(r => [r.source, 0]))
const perFile = new Map()
for (const f of files) {
  const text = fs.readFileSync(f, 'utf8')
  for (const r of patterns) {
    const n = (text.match(r) || []).length
    if (!n) continue
    total += n
    perPattern.set(r.source, perPattern.get(r.source) + n)
    perFile.set(f, (perFile.get(f) || 0) + n)
  }
}
console.log('By pattern:')
for (const [p, n] of perPattern) if (n) console.log(String(n).padStart(6), p)
console.log('By file:')
for (const [f, n] of [...perFile].sort((a, b) => b[1] - a[1])) console.log(String(n).padStart(6), path.relative(repo, f))
console.log('TOTAL', total)
process.exit(total > 0 ? 1 : 0)
