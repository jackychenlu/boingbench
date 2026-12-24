// Runs the exported boing.js and player.js inside the real Phaser, without a window, and checks
// the character against the bench's own world.
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import { before, describe, test } from 'node:test'
import { JSDOM } from 'jsdom'
import { exportCode } from '../src/export.js'
import { PRESETS } from '../src/params.js'
import { World } from '../src/world.js'
import { templates } from './tape.js'

const TILE = 32
const STEPS = 150
const LEAD = 300 // steps to settle on the floor before the input starts
const COURSE = [[-10, -4, 13, 4], [3, -4, 30, 2.5]] // a floor, then a drop to a lower one, in tiles
const WALLED = [[-10, -4, 40, 4], [2.125, 0, 1, 9]]

// What the player does, by step number.
const input = (i) => ({ right: i >= 10 && i < 70, jump: (i >= 20 && i < 46) || (i >= 96 && i < 98), hit: i === 30 })

function benchTrace(settings, course) {
  const world = new World(settings, course, { x: 0, y: 0 })
  return Array.from({ length: STEPS }, (_, i) => {
    const now = input(i)
    if (now.hit) world.boing.hit()
    world.step(1 / 60, { left: false, right: now.right, jump: now.jump })
    return [world.x, world.y, world.boing.scaleY, world.boing.shakeX, world.boing.timeScale, world.boing.runVelocity]
  })
}

/** @param perFrame physics steps in one drawn frame: 1 on a 60 Hz screen, 2 when the game runs at 30 */
async function phaserTrace(Phaser, settings, perFrame, course) {
  const dir = mkdtempSync(join(tmpdir(), 'boing-phaser-'))
  writeFileSync(join(dir, 'package.json'), '{"type":"module"}')
  for (const { name, text } of exportCode('phaser', settings, templates, TILE)) writeFileSync(join(dir, name), text)
  const { boingPlayer } = await import(join(dir, 'player.js'))

  return new Promise((resolve, reject) => {
    const game = new Phaser.Game({
      type: Phaser.HEADLESS, width: 800, height: 600, banner: false, audio: { noAudio: true }, autoFocus: false,
      physics: { default: 'arcade', arcade: { gravity: { y: 900 }, fps: 60 } }, // our player must ignore this gravity
      scene: {
        create() {
          try {
            const rect = (x, y, w, h) => this.add.rectangle((x + w / 2) * TILE, -(y + h / 2) * TILE, w * TILE, h * TILE)
            const body = rect(-World.WIDTH / 2, 0, World.WIDTH, World.HEIGHT)
            const view = this.add.rectangle(0, 0, 20, 30)
            this.physics.add.existing(body)
            for (const block of course) this.physics.add.collider(body, this.physics.add.existing(rect(...block), true))
            const keys = this.input.keyboard.addKeys('LEFT,RIGHT,SPACE')
            const player = boingPlayer(this, body, view, keys)
            const press = (key, down) => {
              if (down === key.isDown) return
              if (down) key.onDown({ timeStamp: 1, preventDefault() {} })
              else key.onUp({ timeStamp: 2, preventDefault() {} })
            }
            game.loop.stop() // we turn the crank ourselves
            const rows = []
            setTimeout(() => {
              try {
                this.physics.world.on('worldstep', () => rows.push([body.body.center.x / TILE, -body.body.bottom / TILE,
                  player.boing.scaleY, this.cameras.main.x / TILE, player.boing.timeScale, player.boing.runVelocity / TILE]))
                const frame = (1000 / 60) * perFrame
                for (let i = -LEAD; i <= STEPS; i += perFrame) {
                  const now = input(i)
                  press(keys.RIGHT, now.right)
                  press(keys.SPACE, now.jump)
                  if (now.hit) player.hit()
                  game.headlessStep(1000 + i * frame, frame)
                  assert.equal(rows.length, i + LEAD + perFrame, 'physics steps so far')
                  assert.equal(view.scaleY, player.boing.scaleY)
                }
                game.destroy(true)
                resolve(rows)
              } catch (e) { reject(e) }
            }, 0)
          } catch (e) { reject(e) }
        },
      },
    })
  })
}

describe('the exported player in the real Phaser', () => {
  const require = createRequire(import.meta.url)
  before(() => {
    const dom = new JSDOM('<body></body>', { pretendToBeVisual: true, url: 'http://localhost/' })
    const { window } = dom
    // Phaser looks for a canvas while it starts, but draws nothing in headless mode.
    const context = new Proxy({}, { get: (_, k) => (k === 'getImageData' ? () => ({ data: [0, 0, 0, 0] }) : k === 'measureText' ? () => ({ width: 0 }) : () => context) , set: () => true })
    window.HTMLCanvasElement.prototype.getContext = () => context
    // jsdom does not load pictures. Phaser waits for three tiny built-in ones before it starts.
    window.Image = class { width = 1; height = 1; set src(_) { setTimeout(() => this.onload?.(), 0) } }
    for (const k of ['window', 'document', 'navigator', 'Image', 'HTMLElement', 'HTMLCanvasElement', 'HTMLVideoElement', 'Element', 'Event', 'KeyboardEvent', 'XMLHttpRequest', 'screen', 'requestAnimationFrame', 'cancelAnimationFrame']) {
      Object.defineProperty(globalThis, k, { value: k === 'window' ? window : window[k], configurable: true, writable: true })
    }
  })

  for (const [version, file] of [['4', 'phaser'], ['3', 'phaser3/dist/phaser.js']]) {
    test(`Phaser ${version} moves the character exactly like the bench`, async () => {
      const Phaser = require(file)
      assert.equal(Phaser.VERSION[0], version)
      const runs = [...Object.entries(PRESETS).map((p) => [...p, COURSE]), ['heavy, into a wall', PRESETS.heavy, WALLED]]
      for (const [id, settings, course] of runs) for (const perFrame of [1, 2]) {
        const bench = benchTrace(settings, course)
        const real = await phaserTrace(Phaser, settings, perFrame, course)
        assert.ok(Math.max(...bench.map((r) => r[1])) > 1.4, 'the character leaves the ground')
        assert.ok(bench.some((r) => r[4] < 1), 'there is a hit-stop')
        bench.forEach((row, i) => {
          const place = real[i + LEAD + 1] // Phaser moves a body in the step after its speed is set
          const look = real[i + LEAD]
          const got = [place[0], place[1], look[2], look[3], look[4], look[5]]
          got.forEach((v, c) => assert.ok(Math.abs(v - row[c]) < 1e-6, `${id}, ${perFrame} per frame, step ${i}, value ${c}: ${v} instead of ${row[c]}`))
        })
      }
    })
  }
})
