import { describe, it, expect, vi } from 'vitest'
import { offlineFiles } from 'util/offline'

// memory.js reads the address of the page
vi.mock('engine/memory', () => ({ halfSize: false }))

const files = Object.fromEntries([
  'index.html', 'a-pack.json', 'a-pack.half.json', 'a.webp', 'a.half.webp', 'b.webp', 's.ogg', 's.mp3', 'only.ogg'
].map(path => [path, ['0', 1]]))

describe('offlineFiles', () => {
  it.each([
    [false, true, ['index.html', 'a-pack.json', 'a.webp', 'b.webp', 's.ogg', 'only.ogg']],
    [false, false, ['index.html', 'a-pack.json', 'a.webp', 'b.webp', 's.mp3', 'only.ogg']],
    [true, true, ['index.html', 'a-pack.half.json', 'a.half.webp', 'b.webp', 's.ogg', 'only.ogg']],
    [true, false, ['index.html', 'a-pack.half.json', 'a.half.webp', 'b.webp', 's.mp3', 'only.ogg']]
  ])('half %s, ogg %s', (half, ogg, expected) => {
    expect(offlineFiles(files, { half, ogg })).toEqual(expected)
  })
})
