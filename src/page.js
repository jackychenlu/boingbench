import templates from 'templates' // the files in engines/, see build.mjs
import { Autopilot, COURSE, START, STEP, arc } from './course.js'
import { draw } from './draw.js'
import { ENGINES, exportCode } from './export.js'
import { GROUPS, PARAMS, PRESETS, decode, encode, snap } from './params.js'
import { TEXT } from './text.js'
import { World } from './world.js'

const $ = (id) => document.getElementById(id)
const framed = (() => { try { return window.top !== window.self } catch { return true } })()
const memory = {
  get(key) { try { return localStorage.getItem('boingbench-' + key) } catch { return null } },
  set(key, value) { try { localStorage.setItem('boingbench-' + key, value) } catch { /* private mode */ } },
}

let lang = memory.get('lang') ?? (navigator.language?.startsWith('zh') ? 'zh' : 'en')
let settings = decode(location.hash) ?? decode(memory.get('settings') ?? '') ?? { ...PRESETS.snappy }
let base = presetOf(settings) ?? 'snappy'
let group = 'jump'
// Two sets to compare. `settings` is always the one in use, the other waits here.
let side = 'a'
let other = decode(memory.get('other') ?? '')
let engine = memory.get('engine') in ENGINES ? memory.get('engine') : 'phaser'
let tile = 32

function presetOf(s) {
  return Object.keys(PRESETS).find((id) => PARAMS.every((p) => PRESETS[id][p.key] === s[p.key]))
}

// ---- The stage ----

const world = new World(settings, COURSE, START)
const pilot = new Autopilot()
const keys = { left: false, right: false, jump: false }
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const show = { auto: !calm, slow: false, shake: !calm }
const camera = { x: START.x + 2, y: 2 }
let tilesHigh = 7
let tapped = false // a press shorter than one step still counts
let smash = null
let chunks = []
let before = { x: world.x, y: world.y }
let safe = START
let walked = 0
let time = 0
let arcs = []
let arcFrom = null

const canvas = $('stage')
const context = canvas.getContext('2d')
let colors = {}

function readColors() {
  // A custom property comes back as it was written, "light-dark(#ffc61a,#2b1038)", and a canvas ignores that.
  // `color` comes back worked out for the theme in use, so each one goes through the canvas's own `color`.
  const style = getComputedStyle(canvas)
  colors = Object.fromEntries(['sky', 'sun', 'far', 'near', 'block', 'blockTop', 'arc', 'tapArc', 'ink', 'shade', 'shine', 'crate',
    'crateEdge', 'spark', 'eye', 'rubber', 'sleeve', 'stripe', 'mallet'].map((k) => {
    canvas.style.color = `var(--${k})`
    return [k, style.color]
  }))
  canvas.style.color = ''
}

function startSmash() {
  if (!smash || smash.age > smash.impact + 0.05) smash = { x: 0, y: 0, age: 0, impact: 0.13, flash: 0, done: false }
}

function step() {
  let now = { ...keys, jump: keys.jump || tapped }
  tapped = false
  if (show.auto) {
    const plan = pilot.next(world, STEP)
    now = plan.keys
    if (plan.smash) startSmash()
  }
  before = { x: world.x, y: world.y }
  const dt = world.step(STEP, now)
  if (world.onFloor) {
    walked += Math.abs(world.x - before.x)
    if (Math.abs(world.x - 15.5) > 2.2) safe = { x: world.x, y: world.y }
  }
  if (world.y < -5) {
    Object.assign(world, { x: safe.x, y: safe.y, onFloor: true })
    world.boing.velocity = 0
    world.boing.runVelocity = 0
    before = { ...safe }
  }

  if (smash) {
    smash.x = world.x + world.facing * 0.98
    if (!smash.done) smash.y = world.y
    smash.age += dt
    smash.flash = Math.max(0, smash.flash - dt)
    if (!smash.done && smash.age >= smash.impact) {
      smash.done = true
      smash.flash = 0.07
      world.boing.hit()
      chunks = Array.from({ length: 16 }, (_, i) => ({
        x: smash.x, y: smash.y + 0.2 + Math.random() * 0.6, turn: i, spin: (Math.random() - 0.5) * 20, color: i % 3,
        vx: world.facing * (2 + Math.random() * 8) - 1, vy: 2 + Math.random() * 7, size: 0.1 + Math.random() * 0.2, life: 0.9,
      }))
    }
    if (smash.age > 0.6) smash = null
  }
  for (const p of chunks) {
    p.vy -= 26 * dt
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.turn += p.spin * dt
    p.life -= dt
  }
  chunks = chunks.filter((p) => p.life > 0)
}

function updateArcs() {
  const from = world.onFloor ? { x: world.x, y: world.y, speed: world.boing.runVelocity } : arcFrom?.from
  if (!from) return
  const facing = show.auto ? (from.x < 4 ? 1 : -1) : world.facing
  const sign = `${from.x.toFixed(2)} ${from.y} ${from.speed.toFixed(2)} ${facing} ${encode(settings)}`
  if (arcFrom?.sign === sign) return
  arcFrom = { sign, from }
  arcs = [arc(settings, from, facing, 9), arc(settings, from, facing, 0.05)]
}

function groundBelow(x, y) {
  const tops = COURSE.filter(([l, , w]) => x > l && x < l + w).map(([, b, , h]) => b + h).filter((t) => t <= y + 0.01)
  return tops.length ? Math.max(...tops) : null
}

function render(alpha, seconds) {
  const width = canvas.clientWidth
  const height = canvas.clientHeight
  if (!width || !height) return
  const ratio = Math.min(window.devicePixelRatio || 1, 2)
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
  }
  context.setTransform(ratio, 0, 0, ratio, 0, 0)

  const x = before.x + (world.x - before.x) * alpha
  const y = before.y + (world.y - before.y) * alpha
  const follow = 1 - Math.exp(-6 * seconds)
  // Zoom out until a full jump fits, and until a phone sees at least 9 tiles across.
  const wanted = Math.max(6.4, settings.jumpHeight + 3.2, (9 * height) / width)
  tilesHigh += (wanted - tilesHigh) * follow
  const ground = world.onFloor ? world.y : Math.min(arcFrom?.from.y ?? 0, y)
  const tilesWide = (tilesHigh * width) / height
  const aim = show.auto ? 3 : x + world.facing * tilesWide * 0.12
  camera.x += (Math.max(-3 + tilesWide / 2, Math.min(36 - tilesWide / 2, aim)) - camera.x) * follow
  camera.y += (ground + tilesHigh / 2 - 1.5 - camera.y) * follow

  draw(context, {
    width, height, x, y, boing: world.boing, facing: world.facing, onFloor: world.onFloor, walked, time, smash, chunks, arcs,
    camera, tilesHigh, shake: show.shake, colors, shadowY: groundBelow(x, y),
  })
}

let last = 0
let owed = 0
function frame(now) {
  const seconds = Math.min((now - last) / 1000, 0.1)
  last = now
  time += seconds
  owed += seconds * (show.slow ? 0.2 : 1)
  while (owed >= STEP) {
    step()
    owed -= STEP
  }
  updateArcs()
  render(owed / STEP, seconds)
  requestAnimationFrame(frame)
}

// ---- The controls ----

const round = (n, digits) => Number(n.toFixed(digits))

function showNumbers() {
  const t = TEXT[lang]
  const flat = { x: START.x, y: 0 }
  const full = arc(settings, flat, 1, 9)
  const tap = arc(settings, flat, 1, 0.05)
  // Worked out, not measured: the path above can land on a step.
  const up = (2 * settings.jumpHeight) / settings.riseTime ** 2
  const down = up * settings.fallBoost
  const toMax = settings.maxFall / down
  const fallen = 0.5 * down * toMax ** 2
  const fall = fallen >= settings.jumpHeight ? Math.sqrt((2 * settings.jumpHeight) / down) : toMax + (settings.jumpHeight - fallen) / settings.maxFall
  const air = settings.riseTime + fall
  $('readout').textContent = t.readout(settings.jumpHeight, round(air, 2), round(air * settings.runSpeed, 1), round(Math.min(tap.top, full.top), 1))

  for (const p of PARAMS) {
    const input = $(p.key)
    if (Number(input.value) !== settings[p.key]) input.value = settings[p.key]
    const [name, unit] = t.param[p.key]
    $(p.key + '-value').textContent = `${settings[p.key]}${unit && ' ' + unit}`
    input.setAttribute('aria-label', name)
    input.setAttribute('aria-valuetext', $(p.key + '-value').textContent)
    input.style.setProperty('--at', `${((settings[p.key] - p.min) / (p.max - p.min)) * 100}%`)
  }
  const preset = presetOf(settings)
  for (const id of Object.keys(PRESETS)) $('preset-' + id).setAttribute('aria-pressed', String(id === preset))
  $('reset').disabled = preset === base
  $('code').textContent = encode(settings)
  showSides()
  showExport()
}

function showSides() {
  const t = TEXT[lang]
  for (const id of ['a', 'b']) $('side-' + id).setAttribute('aria-pressed', String(id === side))
  const same = !other || encode(other) === encode(settings)
  $('side-note').textContent = other ? t.sideKeys(side.toUpperCase()) : t.sideFirst
  $('copy-over').hidden = same
  $('copy-over').textContent = t.copyOver(side === 'a' ? 'B' : 'A')
}

function switchTo(next) {
  if (next === side) return
  const now = other ?? { ...settings }
  other = settings
  side = next
  memory.set('other', encode(other))
  change(now)
}

function showExport() {
  const e = ENGINES[engine]
  const files = exportCode(engine, settings, templates, tile)
  $('tile-row').hidden = !e.pixels
  $('checked').textContent = TEXT[lang].checked[engine]
  files.forEach(({ name, text }, i) => {
    $('file-name-' + i).textContent = name
    $('file-' + i).textContent = text
  })
  for (const id of Object.keys(ENGINES)) $('engine-' + id).setAttribute('aria-selected', String(id === engine))
}

function change(next, remember = true) {
  settings = next
  Object.assign(world.boing, settings)
  arcFrom = arcFrom && { ...arcFrom, sign: '' }
  showNumbers()
  if (!remember) return
  const code = encode(settings)
  memory.set('settings', code)
  try {
    if (framed) location.hash = code
    else history.replaceState(null, '', '#' + code)
  } catch { /* the code is still on the page */ }
}

function showText() {
  const t = TEXT[lang]
  document.documentElement.lang = lang === 'zh' ? 'zh-Hant' : 'en'
  for (const node of document.querySelectorAll('[data-t]')) node.textContent = t[node.dataset.t]
  for (const id of Object.keys(PRESETS)) $('preset-' + id).textContent = t.preset[id]
  for (const id of GROUPS) $('tab-' + id).textContent = t.group[id]
  for (const p of PARAMS) $(p.key + '-name').textContent = t.param[p.key][0]
  canvas.setAttribute('aria-label', t.stage)
  $('said').textContent = ''
  showNumbers()
}

function showGroup() {
  for (const id of GROUPS) {
    $('tab-' + id).setAttribute('aria-selected', String(id === group))
    $('panel-' + id).hidden = id !== group
  }
}

async function copy(text, button, fallback) {
  const old = button.textContent
  try {
    await navigator.clipboard.writeText(text)
    button.textContent = TEXT[lang].copied
  } catch {
    getSelection().selectAllChildren(fallback)
    button.textContent = TEXT[lang].selected
  }
  setTimeout(() => { button.textContent = old }, 1600)
}

function build() {
  $('presets').innerHTML = Object.keys(PRESETS).map((id) => `<button id="preset-${id}" type="button" aria-pressed="false"></button>`).join('')
  $('tabs').innerHTML = GROUPS.map((id) => `<button id="tab-${id}" type="button" role="tab" aria-controls="panel-${id}"></button>`).join('')
  $('panels').innerHTML = GROUPS.map((id) => `<div id="panel-${id}" class="sliders" role="tabpanel" aria-labelledby="tab-${id}">${PARAMS.filter((p) => p.group === id)
    .map((p) => `<label><span id="${p.key}-name"></span><output id="${p.key}-value" for="${p.key}"></output><input id="${p.key}" type="range" min="${p.min}" max="${p.max}" step="${p.step}"></label>`).join('')}</div>`).join('')
  $('engines').innerHTML = Object.entries(ENGINES).map(([id, e]) => `<button id="engine-${id}" type="button" role="tab" aria-controls="files">${e.name}</button>`).join('')
  $('files').innerHTML = [0, 1].map((i) => `<section class="file"><header><b id="file-name-${i}"></b><button id="copy-${i}" type="button" data-t="copy"></button></header><pre tabindex="0"><code id="file-${i}"></code></pre></section>`).join('')
}

function takeOver() {
  if (!show.auto) return
  show.auto = false
  $('auto').checked = false
}

function listen() {
  for (const id of Object.keys(PRESETS)) $('preset-' + id).onclick = () => { base = id; change({ ...PRESETS[id] }) }
  for (const id of GROUPS) $('tab-' + id).onclick = () => { group = id; showGroup() }
  for (const id of Object.keys(ENGINES)) $('engine-' + id).onclick = () => { engine = id; memory.set('engine', id); showExport() }
  for (const p of PARAMS) {
    $(p.key).oninput = (e) => change({ ...settings, [p.key]: snap(p, Number(e.target.value)) }, false)
    $(p.key).onchange = () => change(settings)
  }
  for (const id of ['a', 'b']) $('side-' + id).onclick = () => switchTo(id)
  $('copy-over').onclick = () => { other = { ...settings }; memory.set('other', encode(other)); showSides() }
  $('reset').onclick = () => change({ ...PRESETS[base] })
  $('lang').onclick = () => { lang = lang === 'zh' ? 'en' : 'zh'; memory.set('lang', lang); showText() }
  for (const id of ['auto', 'slow', 'shake']) {
    $(id).checked = show[id]
    $(id).onchange = (e) => {
      show[id] = e.target.checked
      if (id === 'auto' && show.auto) { Object.assign(world, { x: START.x, y: 0, onFloor: true }); world.boing.runVelocity = 0 }
    }
  }
  $('tile').oninput = (e) => {
    const n = Number(e.target.value)
    if (n >= 1 && n <= 1024) { tile = n; showExport() }
  }
  for (const i of [0, 1]) $('copy-' + i).onclick = (e) => copy($('file-' + i).textContent, e.currentTarget, $('file-' + i))
  $('copy-code').onclick = (e) => copy(encode(settings), e.currentTarget, $('code'))
  $('copy-link').hidden = framed // inside a frame this address is not the one people open
  $('copy-link').onclick = (e) => copy(location.href.split('#')[0] + '#' + encode(settings), e.currentTarget, $('code'))
  $('load').onsubmit = (e) => {
    e.preventDefault()
    const found = decode($('paste').value)
    $('said').textContent = found ? TEXT[lang].loaded : TEXT[lang].bad
    if (!found) return
    base = presetOf(found) ?? base
    change(found)
    $('paste').value = ''
  }
  addEventListener('hashchange', () => {
    const found = decode(location.hash)
    if (found && encode(found) !== encode(settings)) change(found)
  })

  for (const name of ['left', 'right', 'jump']) {
    const button = $('pad-' + name)
    const set = (down) => (e) => {
      e.preventDefault()
      if (down) { takeOver(); if (name === 'jump') tapped = true }
      keys[name] = down
      button.classList.toggle('down', down)
    }
    button.addEventListener('pointerdown', (e) => { try { button.setPointerCapture(e.pointerId) } catch { /* a made-up pointer */ } set(true)(e) })
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, set(false))
    button.addEventListener('contextmenu', (e) => e.preventDefault())
  }
  $('pad-smash').addEventListener('pointerdown', (e) => { e.preventDefault(); takeOver(); startSmash() })
  $('pad-smash').addEventListener('contextmenu', (e) => e.preventDefault())

  const names = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'jump', ArrowUp: 'jump', KeyW: 'jump' }
  const busy = (e) => e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, button, pre, a')
  const pad = (e) => e.target.closest?.('.pad') // the buttons also work from the keyboard
  addEventListener('keydown', (e) => {
    if (pad(e) && (e.code === 'Space' || e.code === 'Enter')) {
      const name = e.target.id.slice(4)
      e.preventDefault()
      if (e.repeat) return
      takeOver()
      if (name === 'smash') startSmash()
      else keys[name] = true
      if (name === 'jump') tapped = true
      return
    }
    // Also while a slider has the focus: that is when you want to compare. Boxes that take text keep their C.
    const typing = e.target.matches?.('input[type=text], input[type=number]')
    if (e.code === 'KeyC' && !e.repeat && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) switchTo(side === 'a' ? 'b' : 'a')
    if (busy(e) && !pad(e)) return
    if (e.code === 'KeyX' || e.code === 'KeyJ') { if (!e.repeat) { takeOver(); startSmash() } }
    if (!(e.code in names)) return
    e.preventDefault()
    if (e.repeat) return
    takeOver()
    keys[names[e.code]] = true
    if (names[e.code] === 'jump') tapped = true
  })
  addEventListener('keyup', (e) => {
    if (pad(e) && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); keys[e.target.id.slice(4)] = false }
    if (e.code in names) keys[names[e.code]] = false
  })
  addEventListener('blur', () => Object.assign(keys, { left: false, right: false, jump: false }))
  // After using a slider or a button with the mouse, give the arrow keys back to the character.
  addEventListener('pointerup', () => setTimeout(() => { if (document.activeElement?.matches('input[type=range], input[type=checkbox], button')) document.activeElement.blur() }, 0))
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', readColors)
  new MutationObserver(readColors).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
}

build()
showGroup()
listen()
showText()
readColors()
requestAnimationFrame((now) => { last = now; frame(now) })
