import { PARAMS, encode } from './params.js'

// `files` are the names in engines/. The first one holds the numbers.
export const ENGINES = {
  phaser: { name: 'Phaser', dir: 'phaser', files: ['boing.js', 'player.js'], pixels: true, comment: '//' },
  godot: { name: 'Godot 4', dir: 'godot', files: ['boing.gd', 'player.gd'], pixels: true, comment: '#' },
  unity: { name: 'Unity', dir: 'unity', files: ['Boing.cs', 'BoingPlayer.cs'], pixels: false, comment: '//' },
}

const snake = (key) => key.replace(/[A-Z]/g, (c) => '_' + c.toLowerCase())

const WRITE = {
  phaser: (key, n) => [`  ${key} = `, String(n)],
  godot: (key, n) => [`var ${snake(key)}: float = `, Number.isInteger(n) ? `${n}.0` : String(n)],
  unity: (key, n) => [`    public float ${key} = `, `${n}f`],
}

/**
 * Puts the settings into the engine's files.
 * @param templates {name: text} for every file in engines/
 * @param tile pixels per tile, for engines that count in pixels
 */
export function exportCode(engineId, settings, templates, tile = 32) {
  const engine = ENGINES[engineId]
  const scale = engine.pixels ? tile : 1
  const unit = engine.pixels ? 'pixels' : 'units'
  const header = [
    'Made with boingbench. This file is yours: use it anywhere, no credit needed.',
    `${engine.comment} Settings: ${encode(settings)}` + (engine.pixels ? `, ${tile} pixels per tile` : ', 1 unit per tile'),
  ].join('\n')

  return engine.files.map((name, i) => {
    let text = templates[name].replace('@header', () => header).replaceAll('@unit', unit)
    if (i === 0) {
      for (const p of PARAMS) {
        const n = Number((settings[p.key] * (p.isLength ? scale : 1)).toFixed(4))
        const [start, value] = WRITE[engineId](p.key, n)
        const at = text.indexOf('\n' + start)
        if (at < 0) throw new Error(`${name} has no line for ${p.key}`)
        const from = at + 1 + start.length
        const length = /^[\d.]+f?/.exec(text.slice(from))[0].length
        text = text.slice(0, from) + value + text.slice(from + length)
      }
    }
    return { name, text }
  })
}
