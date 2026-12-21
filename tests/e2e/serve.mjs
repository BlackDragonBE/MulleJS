// Zero-dependency static server for site/ on 127.0.0.1:37466 (the play port is 37465).
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// MULLE_ROOT_DIR: another web root (the boat game is served from site2/, see playwright.miel2.config.mjs)
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', process.env.MULLE_ROOT_DIR || 'site')
// MULLE_OVERLAY: a folder searched first, for a bundle built with MULLE_OUT. MULLE_PORT: another port.
const overlay = process.env.MULLE_OVERLAY ? path.resolve(process.env.MULLE_OVERLAY) : null
const port = Number(process.env.MULLE_PORT) || 37466
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ogg': 'audio/ogg',
  '.css': 'text/css',
  '.map': 'application/json'
}

http.createServer((req, res) => {
  let rel
  try { rel = decodeURIComponent(new URL(req.url, 'http://x').pathname) } catch (e) { res.writeHead(400).end(); return }
  if (rel === '/') rel = '/index.html'
  const file = path.resolve(root, '.' + rel)
  if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403).end(); return }
  const over = overlay && path.resolve(overlay, '.' + rel)
  const pick = over && fs.existsSync(over) && fs.statSync(over).isFile() ? over : file
  fs.readFile(pick, (err, data) => {
    if (err) { res.writeHead(404).end('not found'); return }
    res.writeHead(200, { 'Content-Type': types[path.extname(pick)] || 'application/octet-stream', 'Cache-Control': 'no-store' })
    res.end(data)
  })
}).listen(port, '127.0.0.1', () => console.log('e2e server on http://127.0.0.1:' + port))
