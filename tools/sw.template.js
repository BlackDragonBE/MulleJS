// Service worker of one game: it keeps the files of the game, for play without internet.
// tools/make_sw.py fills in the game id and the table of files and writes sw.js. Do not edit that copy.
const CACHE = '__ID__-files'
// path -> [hash, bytes]
const FILES = __FILES__
// what the start screen needs
const SHELL = ['index.html', 'bundle.js', 'style.css', 'start.webp', 'loading.png', 'cursors.css']

// A changed file gets a new key, so an update fetches only what changed
const keyOf = path => new URL(path + '?h=' + FILES[path][0], self.registration.scope).href

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => Promise.all(SHELL.filter(path => Object.hasOwn(FILES, path)).map(async path => {
    const response = await fetch(path, { cache: 'reload' })
    if (!response.ok) throw new Error(path + ' ' + response.status)
    await cache.put(keyOf(path), response)
  }))))
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    const current = new Set(Object.keys(FILES).map(keyOf))
    for (const request of await cache.keys()) {
      if (!current.has(request.url)) await cache.delete(request)
    }
    await self.clients.claim()
  })())
})

// The page says when an update may take over (src/util/offline.js)
self.addEventListener('message', event => {
  if (event.data === 'activate') self.skipWaiting()
})

async function answer (path, request) {
  const cache = await caches.open(CACHE)
  const key = keyOf(path)
  const hit = await cache.match(key)
  if (hit) return hit
  const response = await fetch(request.url, { cache: 'no-cache' })
  if (response.ok) {
    // a full storage must not break the game
    try { await cache.put(key, response.clone()) } catch (e) {}
  }
  return response
}

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  const scope = new URL(self.registration.scope)
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return
  const path = decodeURIComponent(url.pathname.slice(scope.pathname.length)) || 'index.html'
  if (Object.hasOwn(FILES, path)) event.respondWith(answer(path, request))
})
