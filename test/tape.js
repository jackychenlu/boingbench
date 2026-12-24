// One list of inputs that every language plays back, so the results can be compared step by step.
import { readFileSync } from 'node:fs'
import { ENGINES } from '../src/export.js'
import { PARAMS, PRESETS, snap } from '../src/params.js'

export const templates = Object.fromEntries(
  Object.values(ENGINES).flatMap((e) => e.files.map((f) => [f, readFileSync(new URL(`../engines/${e.dir}/${f}`, import.meta.url), 'utf8')])),
)

function random(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 2 ** 32
  }
}

const each = (pick) => Object.fromEntries(PARAMS.map((p) => [p.key, pick(p)]))
const dice = random(7)

/** Presets, both ends of every slider, and some settings nobody would choose. */
export const CASES = {
  ...PRESETS,
  lowest: each((p) => p.min),
  highest: each((p) => p.max),
  ...Object.fromEntries(Array.from({ length: 13 }, (_, i) => [`random${i}`, each((p) => snap(p, p.min + dice() * (p.max - p.min)))])),
}

/** Steps of [dt, ground, ceiling, pressed, held, hit, axis]. Lengths are in tiles. */
export function makeTape(rate) {
  const next = random(rate)
  const steps = []
  let t = 0
  while (t < 9) {
    const dt = rate ? 1 / rate : 0.004 + next() * 0.03
    const during = (from, to) => t >= from && t < to
    const starts = (at) => t <= at && t + dt > at
    steps.push([
      dt,
      during(4.2, 6) ? -3.037 : 0, // the floor drops away, then comes back. An odd depth, so no landing is a tie
      during(6.6, 8) ? 1.4 : 99, // a low ceiling
      [0.2, 1.7, 2.25, 4.25, 6.7, 8.1].some(starts) ? 1 : 0, // full, tap, mash, late, under the ceiling, frozen
      during(0.2, 1.4) || during(1.7, 1.74) || during(2.25, 3.2) || during(4.25, 4.6) || during(6.7, 7.4) || during(8.1, 9) ? 1 : 0,
      [0.4, 0.43, 3.4, 5, 8.07].some(starts) ? 1 : 0,
      // Run, stop, turn round on the floor and in the air, and a stick pushed halfway.
      during(0.1, 1.1) || during(2, 2.5) || during(4.3, 5.2) ? 1 : during(1.5, 2) || during(2.5, 3.1) || during(6.7, 7.2) ? -1 : during(3.3, 3.8) || during(5.2, 5.6) ? 0.5 : 0,
    ])
    t += dt
  }
  return steps
}

export const TAPES = { '50 steps a second': makeTape(50), '60 steps a second': makeTape(60), '144 steps a second': makeTape(144), 'uneven steps': makeTape(0) }

/** Plays a tape. The C# and GDScript probes do exactly this. */
export function play(boing, tape, tile = 1) {
  let x = 0
  let y = 0
  let onFloor = true
  return tape.map(([dt, ground, ceiling, pressed, held, hit, axis]) => {
    if (hit) boing.hit()
    const gameDt = boing.tick(dt)
    y += boing.move(gameDt, onFloor, pressed === 1, held === 1)
    x += boing.run(gameDt, axis)
    onFloor = y <= ground * tile
    if (onFloor) y = ground * tile
    if (y >= ceiling * tile) {
      y = ceiling * tile
      boing.bumpHead()
    }
    return [y / tile, boing.velocity / tile, boing.scaleX, boing.scaleY, boing.shakeX / tile, boing.shakeY / tile,
      boing.shakeAngle, boing.timeScale, Number(boing.jumped), Number(boing.landed), boing.runVelocity / tile, x / tile]
  })
}

export const COLUMNS = ['y', 'velocity', 'scaleX', 'scaleY', 'shakeX', 'shakeY', 'shakeAngle', 'timeScale', 'jumped', 'landed', 'runVelocity', 'x']

/** Loads an exported boing.js as a module. */
export async function load(text) {
  return (await import('data:text/javascript;base64,' + Buffer.from(text).toString('base64'))).Boing
}
