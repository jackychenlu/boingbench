// The bench's own little world: solid boxes and one character. Lengths in tiles, up is positive.
import { Boing } from '../engines/phaser/boing.js'

export class World {
  static WIDTH = 0.8
  static HEIGHT = 1

  /** @param boxes [left, bottom, width, height] of everything solid */
  constructor(settings, boxes, start) {
    this.boing = Object.assign(new Boing(), settings)
    this.boxes = boxes
    this.start = start
    this.reset()
  }

  reset() {
    this.x = this.start.x // middle of the feet
    this.y = this.start.y
    this.facing = 1
    this.onFloor = true
    this.onCeiling = false
    this.wall = 0 // 1 on the right, -1 on the left
    this.held = false
  }

  /** One physics step, in the same order as the exported player scripts. */
  step(seconds, keys) {
    const { boing } = this
    if (this.onCeiling) boing.bumpHead()
    if (this.wall) boing.bumpWall(this.wall)
    const dt = boing.tick(seconds)
    const rise = boing.move(dt, this.onFloor, keys.jump && !this.held, keys.jump)
    this.held = keys.jump
    const axis = Number(keys.right) - Number(keys.left)
    if (axis) this.facing = axis
    this.#moveX(boing.run(dt, axis))
    this.#moveY(rise)
    return dt
  }

  #hits(x, y) {
    const half = World.WIDTH / 2 - 1e-9
    return this.boxes.filter(([l, b, w, h]) => x + half > l && x - half < l + w && y + 1e-9 < b + h && y + World.HEIGHT - 1e-9 > b)
  }

  #moveX(by) {
    const to = this.x + by
    const wall = by && this.#hits(to, this.y)
    this.wall = wall?.length ? Math.sign(by) : 0
    if (!this.wall) this.x = to
    else if (by > 0) this.x = Math.min(...wall.map(([l]) => l)) - World.WIDTH / 2
    else this.x = Math.max(...wall.map(([l, , w]) => l + w)) + World.WIDTH / 2
  }

  #moveY(by) {
    const to = this.y + by
    const block = this.#hits(this.x, to)
    this.onFloor = by < 0 && block.length > 0
    this.onCeiling = by > 0 && block.length > 0
    if (this.onFloor) this.y = Math.max(...block.map(([, b, , h]) => b + h))
    else if (this.onCeiling) this.y = Math.min(...block.map(([, b]) => b)) - World.HEIGHT
    else this.y = to
  }
}
