// The place to try things in: [left, bottom, width, height] in tiles.
import { World } from './world.js'

export const COURSE = [
  [-3, -6, 17, 6], // the long floor
  [17, -6, 19, 6], // after a gap of 3
  [-3, 0, 1, 14], [35, 0, 1, 14], // walls
  [7, 1.4, 2.5, 0.5], [10.5, 2.8, 2.5, 0.5], // steps
  [20, 1.9, 3, 0.5], [24.5, 3.6, 3, 0.5],
  [29, 2.2, 4, 0.6], // a low ceiling, for short hops
]
export const START = { x: 1.5, y: 0 }
export const STEP = 1 / 60

/** The path of one jump, as the character would fly it. */
export function arc(settings, from, facing, holdFor) {
  const world = new World(settings, COURSE, from)
  world.boing.runVelocity = from.speed ?? 0
  const points = [[from.x, from.y]]
  let top = from.y
  for (let t = 0; t < 4; t += STEP) {
    world.step(STEP, { left: facing < 0, right: facing > 0, jump: t === 0 || t < holdFor })
    if (t > 0 && world.onFloor) break
    points.push([world.x, world.y])
    top = Math.max(top, world.y)
    if (world.y < -5) break
  }
  return { points, top }
}

/** Plays the bench by itself: a full jump, a short hop back, a smash, and again. */
export class Autopilot {
  #turn = 0
  #wait = 0.5
  #left = false

  next(world, dt) {
    const keys = { left: false, right: false, jump: false }
    const move = this.#turn % 3
    if (this.#wait > 0) {
      this.#wait -= dt
      return { keys, smash: false }
    }
    if (move === 2) {
      this.#turn++
      this.#wait = 1.3
      return { keys, smash: true }
    }
    if (!world.onFloor) this.#left = true
    else if (this.#left || world.y < -1) {
      this.#left = false
      this.#turn++
      this.#wait = 0.45
      return { keys, smash: false }
    }
    const goRight = move === 0 ? world.x < 4 : world.x < START.x - 0.6
    keys.right = goRight
    keys.left = !goRight && world.x > START.x
    keys.jump = move === 0 || !this.#left
    return { keys, smash: false }
  }
}
