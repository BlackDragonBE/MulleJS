// Phaser CE is a browser global in the game. Logic modules only use Phaser.Point.
globalThis.Phaser = {
  Point: class Point {
    constructor (x = 0, y = 0) {
      this.x = x
      this.y = y
    }
  }
}

// The game logs on every state change.
console.debug = () => {}
console.log = () => {}
