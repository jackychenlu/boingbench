import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Boing } from '../engines/phaser/boing.js'
import { Autopilot, COURSE, START, STEP, arc } from '../src/course.js'
import { exportCode } from '../src/export.js'
import { PARAMS, PRESETS, decode, encode, snap } from '../src/params.js'
import { World } from '../src/world.js'
import { load, templates } from './tape.js'

const near = (a, b, off, what) => assert.ok(Math.abs(a - b) <= off, `${what}: ${a} instead of ${b}`)
const boingWith = (settings) => Object.assign(new Boing(), settings)
const STILL = { left: false, right: false, jump: false }

/** Jumps from flat ground at a given rate. */
function jump(settings, rate, holdFor = 9) {
  const boing = boingWith(settings)
  let [y, top, t] = [0, 0, 0]
  do {
    y += boing.move(1 / rate, t === 0, t === 0, t < holdFor)
    top = Math.max(top, y)
    t += 1 / rate
  } while (y > 0)
  return { top, time: t, landing: -boing.velocity }
}

test('a jump is as high as the slider says, at any step rate', () => {
  for (const [id, s] of Object.entries(PRESETS)) {
    const gravity = (2 * s.jumpHeight) / s.riseTime ** 2
    for (const rate of [30, 50, 60, 144, 1000]) {
      const { top, time } = jump(s, rate)
      assert.ok(top <= s.jumpHeight + 1e-9, `${id} at ${rate}: never higher`)
      near(top, s.jumpHeight, (s.fallBoost * gravity) / rate ** 2 / 2, `${id} at ${rate}: height`)
      near(time, jump(s, 5000).time, 1 / rate + 1e-3, `${id} at ${rate}: time in the air`)
    }
  }
})

test('an early release gives a lower jump', () => {
  assert.ok(jump(PRESETS.precise, 60, 0.05).top < 0.6 * jump(PRESETS.precise, 60).top)
  near(jump(PRESETS.heavy, 60, 0.05).top, jump(PRESETS.heavy, 60).top, 1e-9, 'at 1× releasing changes nothing')
})

test('the fall has a top speed', () => {
  const boing = boingWith({ ...PRESETS.floaty })
  boing.move(0.1, false, false, false)
  for (let i = 0; i < 200; i++) boing.move(1 / 60, false, false, false)
  near(boing.velocity, -PRESETS.floaty.maxFall, 1e-9, 'speed')
})

test('coyote time and the jump buffer last as long as set', () => {
  for (const [wait, jumps] of [[4, true], [6, false]]) { // 0.08 s is 4.8 steps
    const late = boingWith(PRESETS.snappy)
    late.move(STEP, true, false, false)
    for (let i = 0; i < wait - 1; i++) late.move(STEP, false, false, false)
    late.move(STEP, false, true, true)
    assert.equal(late.jumped, jumps, `pressed ${wait} steps after the ledge`)
  }
  for (const [wait, jumps] of [[6, true], [7, false]]) { // 0.1 s is 6 steps exactly
    const early = boingWith(PRESETS.snappy)
    for (let i = 0; i < 30; i++) early.move(STEP, false, false, false)
    early.move(STEP, false, true, true)
    for (let i = 0; i < wait - 1; i++) early.move(STEP, false, false, true)
    early.move(STEP, true, false, true)
    assert.equal(early.jumped, jumps, `landed ${wait} steps after the press`)
  }
})

test('one press never jumps twice', () => {
  const world = new World({ ...PRESETS.precise, coyote: 0.25, buffer: 0.25 }, COURSE, START)
  let jumps = 0
  for (let i = 0; i < 240; i++) {
    world.step(STEP, { ...STILL, jump: true })
    jumps += Number(world.boing.jumped)
  }
  assert.equal(jumps, 1)
})

test('a hit-stop takes the time it should, at any rate, even if hits pile up', () => {
  const s = { ...PRESETS.heavy, stopTime: 0.2, stopSpeed: 0.1, stopEase: 0.1 }
  const lost = 0.2 * 0.9 + 0.1 * 0.45
  for (const rate of [30, 50, 60, 144]) {
    const boing = boingWith(s)
    let game = 0
    const steps = Math.round(0.6 * rate)
    boing.hit()
    for (let i = 0; i < steps; i++) {
      if (i / rate < 0.15) boing.hit() // more hits during the freeze
      game += boing.tick(1 / rate)
    }
    near(game, steps / rate - lost, 1e-9, `game time at ${rate}`)
    assert.equal(boing.timeScale, 1)
  }
})

test('a press during a full freeze is kept, and the floor is not forgotten', () => {
  const boing = boingWith({ ...PRESETS.heavy, buffer: 0 })
  boing.move(STEP, true, false, false)
  boing.move(0, false, false, false) // frozen, and the engine cannot tell where the floor is
  assert.equal(boing.landed, false)
  boing.move(0, false, true, true)
  assert.equal(boing.jumped, true)
})

test('the shake stays inside its size and stops', () => {
  const boing = boingWith(PRESETS.heavy)
  boing.hit()
  for (let i = 0; i < 40; i++) {
    boing.tick(STEP)
    assert.ok(Math.abs(boing.shakeX) <= PRESETS.heavy.shakeSize && Math.abs(boing.shakeY) <= PRESETS.heavy.shakeSize)
    assert.ok(Math.abs(boing.shakeAngle) <= PRESETS.heavy.shakeTilt)
  }
  assert.deepEqual([boing.shakeX, boing.shakeY, boing.shakeAngle], [0, 0, 0])
})

/** Runs right for `on` seconds, then lets go. Returns how far it got and how long it took to stop. */
function dash(settings, rate, on) {
  const boing = boingWith(settings)
  let [x, t] = [0, 0]
  for (let i = 0; i < Math.round(on * rate); i++, t += 1 / rate) {
    boing.move(1 / rate, true, false, false)
    x += boing.run(1 / rate, 1)
  }
  const speed = boing.runVelocity
  let stop = 0
  while (boing.runVelocity > 0) {
    x += boing.run(1 / rate, 0)
    stop += 1 / rate
  }
  return { x, speed, stop }
}

test('running reaches full speed and stops in the time that was set, at any step rate', () => {
  const s = { ...PRESETS.heavy, runSpeed: 6, runUp: 0.4, runStop: 0.2 }
  for (const rate of [30, 50, 60, 144]) {
    const { x, speed, stop } = dash(s, rate, 1)
    near(speed, 6, 1e-9, 'speed')
    near(x, 6 * (1 - 0.4 / 2 + 0.2 / 2), 1e-9, `distance at ${rate}`)
    near(stop, 0.2, 1 / rate, `time to stop at ${rate}`)
    if (rate % 5 === 0) near(dash(s, rate, 0.2).speed, 3, 1e-9, 'half the time gives half the speed')
  }
  near(dash({ ...s, runUp: 0, runStop: 0 }, 60, 1).x, 6, 1e-9, 'at once')
})

test('control in the air, walls and turning round', () => {
  const air = (airControl) => {
    const boing = boingWith({ ...PRESETS.heavy, runUp: 0.4, airControl })
    boing.move(STEP, false, false, false)
    boing.run(0.1, 1)
    return boing.runVelocity
  }
  assert.equal(air(0), 0)
  near(air(0.5), air(1) / 2, 1e-9, 'half the control')

  const boing = boingWith({ ...PRESETS.heavy, runSpeed: 6, runUp: 0.3, runStop: 0.1 })
  boing.move(STEP, true, false, false)
  boing.run(1, 1)
  boing.bumpWall(-1)
  assert.equal(boing.runVelocity, 6, 'a wall behind changes nothing')
  near(boing.run(0.1 + 0.3, -1), 0.3 - 0.9, 1e-9, 'slow down, then the other way, in one step')
  near(boing.runVelocity, -6, 1e-9, 'speed')
  boing.bumpWall(-1)
  assert.equal(boing.runVelocity, 0)
})

test('squash keeps the area, depends on the fall and settles', () => {
  const drop = (from) => {
    const world = new World(PRESETS.rubbery, [[-9, -1, 18, 1]], { x: 0, y: from })
    let least = 1
    for (let i = 0; i < 400; i++) {
      world.step(STEP, STILL)
      least = Math.min(least, world.boing.scaleY)
      near(world.boing.scaleX * world.boing.scaleY, 1, 1e-9, 'area')
    }
    near(world.boing.scaleY, 1, 0.01, 'settled')
    return least
  }
  assert.ok(drop(0.5) > drop(2))
  near(drop(9), 1 - PRESETS.rubbery.landSquash, 1e-9, 'never more than the slider says')
})

test('codes survive a round trip, and bad ones are refused', () => {
  for (const s of Object.values(PRESETS)) {
    for (const p of PARAMS) assert.equal(snap(p, s[p.key]), s[p.key], `${p.key} is on a notch`)
    assert.deepEqual(decode(encode(s)), s)
    assert.match(encode(s), /^[a-z0-9-]+$/)
  }
  // Links from the first version still work, and that character still starts and stops at once.
  const old = decode('b1-27-24-8-4-8-10-17-12-12-15-8-7-12-6-12-13-7-0-2')
  assert.deepEqual(old, { ...PRESETS.snappy, runUp: 0, runStop: 0, airControl: 1 })
  const code = encode(PRESETS.snappy)
  assert.deepEqual(decode(`https://example.test/a?b=1#${code}`), PRESETS.snappy)
  for (const bad of ['', '#', 'b1', 'b1-1-2', code + '-1', code.replace('b2', 'b1'), code.replace('b2', 'b3'), 'b2-27-24-8-4-8-10-17-12-12-15-8-7-12-6-12-13-7-0-2', code.replace(/-\d+$/, '-999'), code + 'x', '<img>']) assert.equal(decode(bad), null, bad)
})

test('the exporter writes every number, in the engine’s units', async () => {
  const s = { ...PRESETS.floaty, jumpHeight: 4.7, stopSpeed: 0.35 }
  const js = new (await load(exportCode('phaser', s, templates, 16)[0].text))()
  for (const p of PARAMS) near(js[p.key], s[p.key] * (p.isLength ? 16 : 1), 1e-9, p.key)
  const [gd] = exportCode('godot', s, templates, 16)
  const [cs] = exportCode('unity', s, templates, 16)
  assert.match(gd.text, /var jump_height: float = 75\.2 # pixels/)
  assert.match(gd.text, /var fall_boost: float = 1\.1 /)
  assert.match(cs.text, /public float jumpHeight = 4\.7f; \/\/ units/)
  for (const id of ['phaser', 'godot', 'unity']) for (const { text } of exportCode(id, s, templates)) {
    assert.doesNotMatch(text, /@header|@unit|NaN|undefined/)
    assert.ok(text.includes(encode(s)))
  }
})

test('the demonstration jumps, hops and smashes with every preset, without falling off', () => {
  for (const [id, s] of Object.entries(PRESETS)) {
    const world = new World(s, COURSE, START)
    const pilot = new Autopilot()
    const count = { jumps: 0, smashes: 0 }
    for (let i = 0; i < 60 * 30; i++) {
      const { keys, smash } = pilot.next(world, STEP)
      world.step(STEP, keys)
      count.jumps += Number(world.boing.jumped)
      count.smashes += Number(smash)
      assert.ok(world.y >= 0 && world.x > -1 && world.x < 13, `${id}: ${world.x} ${world.y}`)
    }
    assert.ok(count.jumps >= 8 && count.smashes >= 4, `${id}: ${JSON.stringify(count)}`)
  }
})

test('the drawn path is the path the character takes', () => {
  const { points } = arc(PRESETS.snappy, START, 1, 9)
  const world = new World(PRESETS.snappy, COURSE, START)
  for (const [x, y] of points.slice(1)) {
    world.step(STEP, { left: false, right: true, jump: true })
    near(world.x, x, 1e-9, 'x')
    near(world.y, y, 1e-9, 'y')
  }
})
