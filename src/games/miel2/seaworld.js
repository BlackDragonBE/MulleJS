import { findMember } from './members'

const WIDTH = 316
const HEIGHT = 198

// World.randomizeDestinations. The first cast member of this name (#1943) lists
// [map, stage position] pairs. Different pickups can compete for the same spot.
function randomDestinations (locations) {
  const chosen = {}
  const used = new Set()
  for (const [id, candidates] of Object.entries(locations)) {
    let count = 0
    let spot
    for (const [map, pos] of candidates) {
      const key = `${map.x},${map.y}:${pos.x},${pos.y}`
      if (used.has(key)) continue
      // Uniform among free spots, like shuffling then taking the first free one.
      count++
      if (Math.random() < 1 / count) {
        chosen[id] = map
        spot = key
      }
    }
    if (spot) used.add(spot)
  }
  return chosen
}

export default class SeaWorld {
  constructor (scene) {
    this.scene = scene
    this.world = scene.game.mulle.WorldsDB['Da Hood']
    const misc = scene.game.cache.json.get('MiscDB')
    // Kept for the whole voyage; the scene drops mulle.rDests when a new one starts
    this.rDests = scene.game.mulle.rDests ??= randomDestinations(misc['RandomDestinationsListDa Hood#1943'])
    const { x, y } = this.world.StartMap
    this.move(x, y)
  }

  // World coordinates are one-based; 0 in the grid is a hole, not open water.
  move (x, y) {
    const id = this.world.map[y - 1]?.[x - 1]
    if (!id) return false
    this.x = x
    this.y = y
    this.map = this.scene.game.mulle.MapsDB[id]
    this.pixels = null
    return true
  }

  draw () {
    const fog = this.map.Special?.Fog
    this.scene.setMember(18, fog ? null : this.map.UnderMapImage).setPosition(320, 202)
    this.scene.setMember(34, fog ? null : this.map.MapImage).setPosition(320, 202)
    this.scene.setMember(44, fog ? 'FogPic' : null).setPosition(321, 202)
  }

  // The atlas stores the original topology bytes as opaque grayscale pixels.
  readTopology () {
    if (!this.context) {
      const canvas = document.createElement('canvas')
      canvas.width = WIDTH
      canvas.height = HEIGHT
      this.context = canvas.getContext('2d', { willReadFrequently: true })
    }
    const { frame } = findMember(this.scene.game, this.map.Topology)
    this.context.drawImage(frame.source.image, frame.cutX, frame.cutY, WIDTH, HEIGHT, 0, 0, WIDTH, HEIGHT)
    this.pixels = this.context.getImageData(0, 0, WIDTH, HEIGHT).data
  }

  depth (x, y) {
    if (this.map.Topology === '30t999v0') return 240
    // DepthChecker subtracts the stage border and indexes the text from 1.
    const col = Math.trunc((x - 4) / 2) - 1
    const row = Math.trunc((y - 4) / 2) - 1
    if (col < 0 || col >= WIDTH || row < 0 || row >= HEIGHT) return 0
    if (!this.pixels) this.readTopology()
    return this.pixels[(row * WIDTH + col) * 4]
  }
}
