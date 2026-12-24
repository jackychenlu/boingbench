// Every number the bench can set: its group, range and step. Lengths are in tiles.
export const PARAMS = [
  ['jumpHeight', 'jump', 0.5, 8, 0.1, true],
  ['riseTime', 'jump', 0.1, 0.8, 0.01],
  ['fallBoost', 'jump', 1, 4, 0.1],
  ['cutBoost', 'jump', 1, 8, 0.5],
  ['coyote', 'jump', 0, 0.25, 0.01],
  ['buffer', 'jump', 0, 0.25, 0.01],
  ['maxFall', 'jump', 5, 50, 1, true],
  ['runSpeed', 'run', 2, 16, 0.5, true],
  ['jumpStretch', 'squash', 0, 0.6, 0.02],
  ['landSquash', 'squash', 0, 0.6, 0.02],
  ['wobbleSpeed', 'squash', 1, 12, 0.5],
  ['wobbleDamp', 'squash', 0.1, 0.95, 0.05],
  ['shakeSize', 'shake', 0, 1, 0.02, true],
  ['shakeTilt', 'shake', 0, 10, 0.25],
  ['shakeSpeed', 'shake', 4, 24, 1],
  ['shakeTime', 'shake', 0, 1, 0.02],
  ['stopTime', 'stop', 0, 0.4, 0.01],
  ['stopSpeed', 'stop', 0, 0.5, 0.05],
  ['stopEase', 'stop', 0, 0.4, 0.02],
  // New ones go at the end: a code is the list of notches in this order.
  ['runUp', 'run', 0, 0.6, 0.02],
  ['runStop', 'run', 0, 0.6, 0.02],
  ['airControl', 'run', 0, 1, 0.05],
].map(([key, group, min, max, step, isLength = false]) => ({ key, group, min, max, step, isLength }))

export const GROUPS = ['jump', 'run', 'squash', 'shake', 'stop']

const make = (...values) => Object.fromEntries(PARAMS.map((p, i) => [p.key, values[i]]))

export const PRESETS = {
  snappy: make(3.2, 0.34, 1.8, 3, 0.08, 0.1, 22, 8, 0.24, 0.3, 5, 0.45, 0.24, 1.5, 16, 0.26, 0.07, 0, 0.04, 0.08, 0.06, 0.8),
  floaty: make(4.5, 0.58, 1.1, 1.5, 0.12, 0.12, 10, 6, 0.2, 0.2, 2.5, 0.3, 0.1, 0.5, 8, 0.4, 0.04, 0.2, 0.2, 0.3, 0.3, 0.5),
  heavy: make(2.2, 0.3, 2.6, 1, 0.05, 0.08, 34, 5, 0.1, 0.46, 3.5, 0.7, 0.5, 3, 12, 0.5, 0.16, 0, 0.1, 0.34, 0.2, 0.35),
  rubbery: make(3.8, 0.4, 1.4, 2, 0.1, 0.12, 18, 7, 0.5, 0.5, 4, 0.15, 0.2, 4, 9, 0.5, 0.06, 0.1, 0.14, 0.2, 0.24, 0.7),
  precise: make(3, 0.28, 1.3, 6, 0.06, 0.08, 20, 10, 0.1, 0.1, 8, 0.8, 0.06, 0, 20, 0.12, 0.03, 0, 0, 0, 0, 1),
}

const tidy = (n) => Number(n.toFixed(4))
const lastNotch = (p) => Math.round((p.max - p.min) / p.step)

/** The nearest value the slider can hold. */
export function snap(p, value) {
  const notch = Math.min(Math.max(Math.round((value - p.min) / p.step), 0), lastNotch(p))
  return tidy(p.min + notch * p.step)
}

/** Codes from before running had weight. Those characters start and stop at once. */
const FIRST_CODE = { length: 19, rest: { runUp: 0, runStop: 0, airControl: 1 } }

/** Settings as a short code: the notch of each slider. Only letters, digits and hyphens. */
export function encode(settings) {
  return ['b2', ...PARAMS.map((p) => Math.round((settings[p.key] - p.min) / p.step))].join('-')
}

/** Reads a code, or a link that ends in one. Returns null if it is not a complete, valid code. */
export function decode(text) {
  const found = /(?:^|#)b([12])((?:-\d{1,4})+)$/.exec(String(text).trim())
  if (!found) return null
  const notches = found[2].slice(1).split('-').map(Number)
  const params = found[1] === '1' ? PARAMS.slice(0, FIRST_CODE.length) : PARAMS
  if (notches.length !== params.length) return null
  if (notches.some((n, i) => n > lastNotch(params[i]))) return null
  return { ...FIRST_CODE.rest, ...Object.fromEntries(params.map((p, i) => [p.key, tidy(p.min + notches[i] * p.step)])) }
}
