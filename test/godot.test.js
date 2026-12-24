// Runs the exported boing.gd and player.gd in Godot 4 with its real physics, without a window,
// and checks the character against the bench's own world.
import assert from 'node:assert/strict'
import { execFile, spawnSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { promisify } from 'node:util'
import { exportCode } from '../src/export.js'
import { PRESETS } from '../src/params.js'
import { World } from '../src/world.js'
import { templates } from './tape.js'

const run = promisify(execFile)
const here = join(import.meta.dirname, 'godot')
const godot = process.env.GODOT ?? 'godot'
const skip = spawnSync(godot, ['--version'], { stdio: 'ignore' }).error ? `${godot} is not installed` : false

const TILE = 32
const LEAD = 5 // seconds to settle on the floor before the input starts
// A floor, then a drop to a lower one, in tiles. Every preset crosses the edge in the air.
const course = (settings) => {
  const world = new World(settings, [[-10, -4, 90, 4]], { x: 0, y: 0 })
  for (const [right, jump, hit] of keysAt(144).slice(0, Math.round(0.57 * 144))) {
    if (hit) world.boing.hit()
    world.step(1 / 144, { left: false, right: right === 1, jump: jump === 1 })
  }
  const edge = world.x - World.WIDTH / 2 + 0.013
  return [[-10, -4, 10 + edge, 4], [edge, -4, 30, 2.5]]
}

/** Right, jump and hit for every step. Times are between steps, so every rate sees the same. */
function keysAt(rate) {
  return Array.from({ length: 2.5 * rate }, (_, i) => {
    const t = (i + 0.5) / rate
    const within = (from, to) => Number(t > from && t < to)
    return [within(0.17, 1.2), within(0.33, 0.77) || within(1.6, 1.64), within(0.5, 0.5 + 1 / rate)]
  })
}

// Runs into a wall two tiles away. If the speed were kept, letting go would show it.
const walled = () => [[-10, -4, 40, 4], [2.13, 0, 1, 9]]

test('player.gd in Godot 4 moves the character like the bench', { skip, concurrency: true }, async (t) => {
  await Promise.all([50, 60, 144].flatMap((rate) => [...Object.entries(PRESETS), ['heavy, into a wall', PRESETS.heavy]].map(([id, settings]) => t.test(`${id} at ${rate} steps a second`, async () => {
    const boxes = id.includes('wall') ? walled() : course(settings)
    const keys = keysAt(rate)
    const dir = mkdtempSync(join(tmpdir(), 'boing-godot-'))
    for (const f of ['project.godot', 'stage.gd', 'stage.tscn']) copyFileSync(join(here, f), join(dir, f))
    for (const { name, text } of exportCode('godot', settings, templates, TILE)) writeFileSync(join(dir, name), text)
    writeFileSync(join(dir, 'stage.json'), JSON.stringify({
      rate, course: boxes.map((r) => r.map((n) => n * TILE)), width: World.WIDTH * TILE, height: World.HEIGHT * TILE,
      keys: [...Array(LEAD * rate).fill([0, 0, 0]), ...keys],
    }))
    const { stdout, stderr } = await run(godot, ['--headless', '--fixed-fps', String(rate), '--path', dir, 'res://stage.tscn'], { timeout: 60_000 })
    assert.doesNotMatch(stdout + stderr, /SCRIPT ERROR|Parse Error|WARNING/)
    const rows = readFileSync(join(dir, 'out.txt'), 'utf8').trim().split('\n').slice(LEAD * rate).map((l) => l.split(' ').map(Number))

    const world = new World(settings, boxes, { x: 0, y: 0 })
    const bench = keys.map(([right, jump, hit]) => {
      if (hit) world.boing.hit()
      world.step(1 / rate, { left: false, right: right === 1, jump: jump === 1 })
      return [world.x, world.y, world.boing.scaleY, -world.boing.shakeX, world.boing.timeScale, world.boing.runVelocity]
    })
    assert.equal(rows.length, bench.length)
    assert.ok(Math.max(...bench.map((r) => r[1])) > 1.4 && bench.some((r) => r[4] < 1), 'it jumps and freezes')
    if (id.includes('wall')) assert.ok(bench.filter((r) => Math.abs(r[0] - 1.73) < 1e-9).length > 20, 'it stands against the wall')
    else assert.ok(bench.at(-1)[1] < -1, 'it ends on the lower floor')
    const tiles = (row) => row.map((v, c) => ([0, 1, 3, 5].includes(c) ? v / TILE : v))
    const off = (row, i, c) => Math.abs(tiles(rows[Math.min(Math.max(i, 0), rows.length - 1)])[c] - row[c])
    bench.forEach((row, i) => row.forEach((v, c) => {
      // At a wall Godot can also be a few steps late to notice, so the speed creeps up a little before
      // it is cut. The character does not move meanwhile. Without the check it would reach 5 tiles a second.
      // Godot stops a body 0.08 pixels above the floor, so it can notice a landing one step early or late.
      const difference = c === 2 || c === 5 ? Math.min(off(row, i, c), off(row, i - 1, c), off(row, i + 1, c)) : off(row, i, c)
      assert.ok(difference < (c === 2 ? 0.005 : c === 5 ? (id.includes('wall') ? 1 : 0.2) : 0.003), `step ${i}, value ${c}: ${tiles(rows[i])[c]} instead of ${v}`)
    }))
  }))))
})
