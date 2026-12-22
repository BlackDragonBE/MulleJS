/**
 * Loading bar: a car that drives along a road to the finish flag, or in the boat game a boat that sails to it.
 * Vector only, so it works before any asset is loaded.
 * @module loadbar
 */

import config from 'games/index'

const X = 170 // left edge of the road or water
const W = 300
const Y = 424 // where the wheels touch the road, and the water line
const TRAVEL = W - 70 // the vehicle stops just before the flag

const WHEEL_R = 6

function drawWheel (g, x, angle) {
  const y = Y - WHEEL_R
  g.fillStyle(0x111111).fillCircle(x, y, WHEEL_R)
  g.fillStyle(0xcfd3d8).fillCircle(x, y, 3)
  // spoke, turns with the distance driven
  const dx = Math.cos(angle) * 3
  const dy = Math.sin(angle) * 3
  g.lineStyle(1, 0x444444).lineBetween(x - dx, y - dy, x + dx, y + dy)
}

function drawFlag (g) {
  const x = X + W - 18
  g.fillStyle(0xcfd3d8).fillRect(x - 2, Y - 30, 2, 28)
  for (let col = 0; col < 3; col++) {
    for (let row = 0; row < 3; row++) {
      g.fillStyle((col + row) % 2 ? 0x111111 : 0xffffff).fillRect(x + col * 5, Y - 30 + row * 5, 5, 5)
    }
  }
}

function drawCar (g, p) {
  const car = X + 6 + p * TRAVEL

  // road with lane marks, the driven part lights up
  g.fillStyle(0x4a4d57).fillRoundedRect(X, Y - 2, W, 12, 4)
  for (let x = X + 8; x < X + W - 12; x += 24) {
    g.fillStyle(x < car ? 0xf4e04d : 0x8a8d96).fillRect(x, Y + 3, 12, 2)
  }

  drawFlag(g)

  // car: body, cabin, window, head light
  g.fillStyle(0xd9382f).fillRoundedRect(car, Y - 18, 44, 12, 4)
  g.fillRoundedRect(car + 8, Y - 29, 23, 14, { tl: 8, tr: 8, bl: 0, br: 0 })
  g.fillStyle(0xbfe6ff).fillRoundedRect(car + 19, Y - 26, 9, 8, { tl: 1, tr: 5, bl: 1, br: 1 })
  g.fillRoundedRect(car + 11, Y - 26, 6, 8, { tl: 5, tr: 1, bl: 1, br: 1 })
  g.fillStyle(0xfff3a0).fillCircle(car + 42, Y - 13, 2)

  const angle = p * TRAVEL / WHEEL_R
  drawWheel(g, car + 10, angle)
  drawWheel(g, car + 34, angle)
}

function drawBoat (g, p) {
  const boat = X + 6 + p * TRAVEL
  const y = Y + Math.round(Math.sin(p * 40) * 1.5) // bobs while it sails

  drawFlag(g)

  // boat: mast with pennant, cabin with portholes, chimney, hull
  g.fillStyle(0xcfd3d8).fillRect(boat + 29, y - 31, 2, 22)
  g.fillStyle(0xf4e04d).fillTriangle(boat + 29, y - 31, boat + 29, y - 23, boat + 19, y - 27)
  g.fillStyle(0x222222).fillRect(boat + 7, y - 24, 6, 6)
  g.fillStyle(0xd9382f).fillRect(boat + 7, y - 22, 6, 7)
  g.fillStyle(0xffffff).fillRoundedRect(boat + 5, y - 17, 27, 11, { tl: 5, tr: 5, bl: 0, br: 0 })
  g.fillStyle(0x3f7fc4).fillCircle(boat + 13, y - 11, 2.5).fillCircle(boat + 23, y - 11, 2.5)
  g.fillStyle(0xd9382f).fillPoints([
    { x: boat, y: y - 8 }, { x: boat + 48, y: y - 10 }, { x: boat + 38, y: y + 3 }, { x: boat + 6, y: y + 3 }
  ], true)

  // water in front of the hull, with foam that lights up in the sailed part
  g.fillStyle(0x2f6fb5).fillRoundedRect(X, Y, W, 11, 4)
  for (let x = X + 8; x < X + W - 12; x += 24) {
    g.lineStyle(2, x < boat ? 0xffffff : 0x6f9fd4)
    g.beginPath().moveTo(x, Y + 6).lineTo(x + 6, Y + 3).lineTo(x + 12, Y + 6).strokePath()
  }
}

/**
 * @param {Phaser.GameObjects.Graphics} g
 * @param {number} p Progress, 0..1
 */
export function drawLoadBar (g, p) {
  g.clear()

  // panel, keeps the bar readable on top of a transition still
  g.fillStyle(0x1b1e2e, 0.92).fillRoundedRect(X - 14, Y - 42, W + 28, 60, 14)
  g.lineStyle(2, 0xf4e04d).strokeRoundedRect(X - 14, Y - 42, W + 28, 60, 14)

  if (config.id === 'miel2') drawBoat(g, p)
  else drawCar(g, p)
}
