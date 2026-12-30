// Loads the built page and uses it like a person would. jsdom has no layout, so this does not check looks.
import assert from 'node:assert/strict'
import { afterEach, describe, test } from 'node:test'
import { createCanvas } from '@napi-rs/canvas'
import { JSDOM } from 'jsdom'
import { makePage } from '../build.mjs'
import { PRESETS, decode, encode } from '../src/params.js'
import { load } from './tape.js'

const html = await makePage()
let dom

function open({ hash = '', languages = 'zh-TW', reduced = false, stored = {} } = {}) {
  const errors = []
  const copied = []
  const frames = []
  const canvas = createCanvas(390, 260)
  dom = new JSDOM(html, {
    url: `https://example.test/${hash}`, runScripts: 'dangerously',
    beforeParse(w) {
      w.addEventListener('error', (e) => errors.push(e.error ?? e.message))
      Object.defineProperty(w.navigator, 'language', { value: languages })
      Object.defineProperty(w.navigator, 'clipboard', { value: { writeText: async (t) => { copied.push(t) } } })
      w.matchMedia = (q) => ({ matches: reduced && q.includes('reduce'), addEventListener() {} })
      w.requestAnimationFrame = (f) => frames.push(f)
      w.PointerEvent ??= class extends w.MouseEvent {}
      for (const [k, v] of Object.entries(stored)) w.localStorage.setItem('boingbench-' + k, v)
      Object.defineProperty(w.HTMLCanvasElement.prototype, 'clientWidth', { value: 390 })
      Object.defineProperty(w.HTMLCanvasElement.prototype, 'clientHeight', { value: 260 })
      w.HTMLCanvasElement.prototype.getContext = () => canvas.getContext('2d')
    },
  })
  const { document } = dom.window
  let clock = 0
  const $ = (id) => document.getElementById(id)
  return {
    $, errors, copied, window: dom.window,
    pixel: (x, y) => [...canvas.getContext('2d').getImageData(x, y, 1, 1).data],
    run(seconds) {
      for (let i = 0; i < seconds * 60; i++) frames.shift()((clock += 1000 / 60))
      assert.deepEqual(errors, [])
    },
    slide(id, value) {
      $(id).value = value
      for (const type of ['input', 'change']) $(id).dispatchEvent(new dom.window.Event(type, { bubbles: true }))
    },
    pointer: (id, type) => $(id).dispatchEvent(new dom.window.PointerEvent(type, { bubbles: true, cancelable: true })),
    key: (type, code, target = document.body) => target.dispatchEvent(new dom.window.KeyboardEvent(type, { code, bubbles: true, cancelable: true })),
    get code() { return $('code').textContent },
  }
}

describe('the page', () => {
  afterEach(() => dom.window.close())

  test('starts in the reader’s language and plays by itself', () => {
    const page = open()
    assert.equal(page.$('pad-jump').textContent, '跳')
    page.run(12)
    page.$('lang').click()
    assert.equal(page.$('pad-jump').textContent, 'Jump')
    assert.equal(page.window.document.documentElement.lang, 'en')
    assert.equal(open({ languages: 'fr' }).$('pad-jump').textContent, 'Jump')
  })

  // The page writes its colours with light-dark(), and a canvas paints black when it is handed that as it is.
  test('the canvas gets its colours, and follows a change of theme', async () => {
    const page = open()
    page.run(1)
    assert.deepEqual(page.pixel(2, 2), [255, 198, 26, 255], 'the light sky')
    page.window.document.documentElement.dataset.theme = 'dark'
    await new Promise((r) => setTimeout(r)) // the page hears about it a moment later
    page.run(1)
    assert.deepEqual(page.pixel(2, 2), [43, 16, 56, 255], 'the dark sky')
  })

  test('every text exists in both languages', () => {
    const page = open()
    for (let i = 0; i < 2; i++) {
      assert.doesNotMatch(page.window.document.body.textContent.replace(/<script[^]*/, '').split('(() =>')[0], /undefined|NaN/)
      for (const node of page.window.document.querySelectorAll('[data-t], label span, #tabs button, #presets button')) assert.ok(node.textContent, node.outerHTML)
      page.$('lang').click()
    }
  })

  test('a slider changes the character, the code and the address', () => {
    const page = open()
    page.slide('jumpHeight', 5)
    assert.match(page.$('readout').textContent, /跳高 5 格/)
    assert.match(page.$('file-0').textContent, /jumpHeight = 160 /)
    assert.equal(page.window.location.hash, '#' + page.code)
    assert.equal(decode(page.code).jumpHeight, 5)
    page.$('reset').click()
    assert.equal(page.code, encode(PRESETS.snappy))
  })

  test('presets, and undo goes back to the chosen one', () => {
    const page = open()
    page.$('preset-heavy').click()
    assert.equal(page.$('preset-heavy').getAttribute('aria-pressed'), 'true')
    assert.equal(page.code, encode(PRESETS.heavy))
    page.slide('stopTime', 0.3)
    assert.equal(page.$('preset-heavy').getAttribute('aria-pressed'), 'false')
    page.$('reset').click()
    assert.equal(page.code, encode(PRESETS.heavy))
  })

  test('compares two sets, by button and with C, and remembers the other one', () => {
    const page = open({ languages: 'en' })
    assert.equal(page.$('copy-over').hidden, true)
    page.$('side-b').click()
    assert.equal(page.code, encode(PRESETS.snappy), 'B starts as a copy')
    page.slide('runUp', 0.5)
    const b = page.code
    assert.equal(page.$('copy-over').textContent, 'Overwrite A')
    page.key('keydown', 'KeyC')
    assert.equal(page.code, encode(PRESETS.snappy))
    assert.equal(page.$('side-a').getAttribute('aria-pressed'), 'true')
    assert.match(page.$('side-note').textContent, /changing A/)
    page.run(1)
    page.key('keydown', 'KeyC')
    assert.equal(page.code, b)
    page.key('keydown', 'KeyC', page.$('runUp'))
    assert.equal(page.code, encode(PRESETS.snappy), 'C also works on a slider')
    page.key('keydown', 'KeyC', page.$('paste'))
    assert.equal(page.code, encode(PRESETS.snappy), 'but is a letter in the code box')
    page.key('keydown', 'KeyC')
    page.$('copy-over').click()
    page.$('side-a').click()
    assert.equal(page.code, b)
    const later = open({ stored: { settings: encode(PRESETS.heavy), other: b } })
    later.$('side-b').click()
    assert.equal(later.code, b)
  })

  test('opens a shared link, and ignores a broken one', () => {
    const settings = { ...PRESETS.floaty, jumpHeight: 6.1 }
    assert.equal(open({ hash: '#' + encode(settings) }).code, encode(settings))
    assert.equal(open({ hash: '#b1-9999-1' }).code, encode(PRESETS.snappy))
    assert.equal(open({ stored: { settings: encode(PRESETS.precise) } }).code, encode(PRESETS.precise))
  })

  test('loads a pasted code and says so when it is wrong', () => {
    const page = open()
    const submit = (text) => {
      page.$('paste').value = text
      page.$('load').dispatchEvent(new page.window.Event('submit', { cancelable: true }))
    }
    submit('nonsense')
    assert.equal(page.$('said').textContent, '這不是完整的代碼')
    assert.equal(page.code, encode(PRESETS.snappy))
    submit(` https://example.test/#${encode(PRESETS.rubbery)} `)
    assert.equal(page.$('said').textContent, '載入了')
    assert.equal(page.code, encode(PRESETS.rubbery))
  })

  test('the copied code runs and holds the settings', async () => {
    const page = open()
    page.slide('coyote', 0.2)
    page.slide('tile', 16)
    page.$('copy-0').click()
    await new Promise((r) => setTimeout(r))
    const boing = new (await load(page.copied[0]))()
    assert.equal(boing.coyote, 0.2)
    assert.equal(boing.jumpHeight, 51.2)
    page.$('engine-unity').click()
    assert.match(page.$('file-0').textContent, /coyote = 0\.2f/)
    assert.match(page.$('file-0').textContent, /jumpHeight = 3\.2f/)
    assert.equal(page.$('tile-row').hidden, true)
    page.$('engine-godot').click()
    assert.match(page.$('file-0').textContent, /var coyote: float = 0\.2/)
    assert.equal(page.$('file-name-1').textContent, 'player.gd')
  })

  test('touch and keyboard take over from the demonstration', () => {
    for (const act of [(p) => p.pointer('pad-jump', 'pointerdown'), (p) => p.key('keydown', 'Space'), (p) => p.key('keydown', 'KeyX')]) {
      const page = open()
      assert.equal(page.$('auto').checked, true)
      act(page)
      assert.equal(page.$('auto').checked, false)
      page.run(3)
    }
  })

  test('arrow keys on a slider do not move the character', () => {
    const page = open()
    page.key('keydown', 'ArrowRight', page.$('coyote'))
    assert.equal(page.$('auto').checked, true)
  })

  test('with reduced motion, nothing starts or shakes by itself', () => {
    const page = open({ reduced: true })
    assert.equal(page.$('auto').checked, false)
    assert.equal(page.$('shake').checked, false)
    page.run(2)
  })

  test('survives the ends of every slider while playing', () => {
    const page = open()
    for (const end of ['min', 'max']) {
      for (const input of page.window.document.querySelectorAll('input[type=range]')) page.slide(input.id, input[end])
      page.run(8)
    }
  })
})
