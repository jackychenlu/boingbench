// Draws the bench. All shapes are made here, there are no picture files.
import { COURSE } from './course.js'
import { World } from './world.js'

const box = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fill() }

/**
 * @param c 2D context, already scaled to CSS pixels
 * @param s what to show: width, height, x, y, boing, facing, smash, chunks, arcs, camera, tilesHigh, shake, colors
 */
export function draw(c, s) {
  const { width, height, boing, colors: k } = s
  const u = height / s.tilesHigh // pixels per tile
  const { x: camX, y: camY } = s.camera // tile at the middle of the picture

  c.save()
  c.fillStyle = k.sky
  c.fillRect(0, 0, width, height)
  c.translate(width / 2, height / 2)
  if (s.shake) {
    c.translate(boing.shakeX * u, -boing.shakeY * u)
    c.rotate((boing.shakeAngle * Math.PI) / 180)
  }

  // Far away: a low sun and two rows of round hills, slower than the ground.
  c.fillStyle = k.sun
  c.beginPath()
  c.arc(width * 0.27, (camY - 4.4) * u * 0.4, u * 2.6, 0, 7)
  c.fill()
  for (const [depth, color, size, base] of [[0.25, k.far, 4.6, -2.6], [0.45, k.near, 3.2, -2.2]]) {
    c.fillStyle = color
    const every = size * 1.55
    const first = Math.floor((camX * depth - width / u / 2) / every) - 1
    for (let i = first; i < first + width / u / every + 3; i++) {
      c.beginPath()
      c.ellipse((i * every - camX * depth) * u, (camY * depth - base) * u, size * u, size * (0.72 + 0.2 * Math.sin(i * 2.4)) * u, 0, 0, 7)
      c.fill()
    }
    c.fillRect(-width, (camY * depth - base) * u, width * 2, height * 2)
  }

  // From here on, one unit is one tile and up is positive.
  c.scale(u, -u)
  c.translate(-camX, -camY)

  for (const [x, y, w, h] of COURSE) {
    c.fillStyle = k.block
    box(c, x, y, w, h, h > 1 ? 0 : 0.16)
    c.fillStyle = k.blockTop
    if (w > 1) box(c, x, y + h - 0.16, w, 0.16, 0.08)
  }

  for (const [i, a] of s.arcs.entries()) {
    c.fillStyle = i ? k.tapArc : k.arc
    a.points.forEach(([x, y], n) => {
      if (n % 2) return
      c.beginPath()
      c.arc(x, y, i ? 0.05 : 0.075, 0, 7)
      c.fill()
    })
  }
  if (s.arcs[0]) ruler(c, s, k)

  c.fillStyle = k.shade
  if (s.shadowY !== null) {
    const small = Math.max(0.3, 1 - (s.y - s.shadowY) * 0.13)
    c.beginPath()
    c.ellipse(s.x, s.shadowY - 0.02, 0.5 * small, 0.09 * small, 0, 0, 7)
    c.fill()
  }

  if (s.smash && s.smash.age < s.smash.impact) crate(c, s.smash, k)
  for (const p of s.chunks) {
    c.save()
    c.translate(p.x, p.y)
    c.rotate(p.turn)
    c.globalAlpha = Math.min(1, p.life * 3)
    c.fillStyle = p.color === 0 ? k.crate : p.color === 1 ? k.crateEdge : k.spark
    c.fillRect(-p.size / 2, -p.size / 2, p.size, p.size)
    c.restore()
  }
  hero(c, s, k)
  if (s.smash?.flash > 0) star(c, s.smash.x, s.smash.y + 0.5, 0.5 + s.smash.flash * 5, k.spark)
  c.restore()
}

// A ruler that stands under the top of the jump, with a mark for every tile.
function ruler(c, s, k) {
  const { points, top } = s.arcs[0]
  const [x0, y0] = points[0]
  const x = points.find(([, y]) => y === top)?.[0] ?? x0
  const rise = top - y0
  if (rise < 0.2) return
  c.fillStyle = k.ink
  c.fillRect(x - 0.025, y0, 0.05, rise)
  for (let n = 0; n <= rise; n++) c.fillRect(x - 0.13, y0 + n - 0.02, 0.26, 0.04)
  c.fillRect(x - 0.3, top - 0.03, 0.6, 0.06)
}

function crate(c, { x, y, age, impact }, k) {
  const grow = Math.min(1, (age / impact) * 2.5)
  c.save()
  c.translate(x, y + 0.45)
  c.scale(grow, grow)
  c.fillStyle = k.crateEdge
  box(c, -0.45, -0.45, 0.9, 0.9, 0.08)
  c.fillStyle = k.crate
  for (let i = 0; i < 3; i++) c.fillRect(-0.36, -0.35 + i * 0.25, 0.72, 0.2)
  c.fillStyle = k.crateEdge
  c.rotate(0.78)
  c.fillRect(-0.48, -0.06, 0.96, 0.12)
  c.restore()
}

function star(c, x, y, size, color) {
  c.fillStyle = color
  c.beginPath()
  for (let i = 0; i < 16; i++) {
    const r = i % 2 ? size * 0.42 : size * (i % 4 ? 0.8 : 1)
    c.lineTo(x + Math.cos((i * Math.PI) / 8 + 0.2) * r, y + Math.sin((i * Math.PI) / 8 + 0.2) * r)
  }
  c.fill()
}

// A rubber: two-coloured, in a paper sleeve, with small feet and a mallet.
function hero(c, s, k) {
  const { boing, smash } = s
  const w = World.WIDTH
  const h = World.HEIGHT
  c.save()
  c.translate(s.x, s.y)
  c.scale(boing.scaleX * s.facing, boing.scaleY)

  c.fillStyle = k.eye
  const air = !s.onFloor
  const stride = air ? 0.1 : Math.sin(s.walked * 7) * 0.12
  box(c, -0.27 + stride, air ? -0.02 : 0, 0.24, 0.16, 0.07)
  box(c, 0.05 - stride, air ? 0.05 : 0, 0.24, 0.16, 0.07)

  c.save()
  c.beginPath()
  c.roundRect(-w / 2, 0.1, w, h - 0.1, [0.16, 0.16, 0.24, 0.24])
  c.clip()
  c.fillStyle = k.rubber
  c.fillRect(-w, 0, w * 2, h * 1.2)
  c.fillStyle = k.sleeve
  c.fillRect(-w, 0, w * 2, 0.4)
  c.fillStyle = k.stripe
  c.fillRect(-w, 0.33, w * 2, 0.07)
  c.fillStyle = k.shade
  c.fillRect(-w / 2, 0, 0.13, h * 1.2)
  c.fillStyle = k.shine
  c.fillRect(w / 2 - 0.12, 0.46, 0.06, 0.34)
  c.restore()

  const blink = s.time % 3.1 < 0.1
  c.fillStyle = k.eye
  for (const x of [0.02, 0.24]) {
    c.beginPath()
    c.ellipse(x, 0.68, 0.055, blink ? 0.012 : 0.1, 0, 0, 7)
    c.fill()
  }

  // The mallet comes over the head and stays down for a moment after the blow.
  const swing = smash ? Math.min(1, smash.age / smash.impact) : 0
  const away = smash ? Math.max(0, 1 - Math.max(0, smash.age - smash.impact) * 5) : 0
  if (away > 0) {
    c.translate(0.2, 0.42)
    c.rotate(1.5 - swing * swing * 1.75)
    c.globalAlpha = away
    c.fillStyle = k.crateEdge
    c.fillRect(0, -0.045, 0.62, 0.09)
    c.fillStyle = k.mallet
    box(c, 0.5, -0.27, 0.36, 0.54, 0.08)
  }
  c.restore()
}
