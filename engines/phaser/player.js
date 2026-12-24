// @header
// Connects Boing to Phaser with Arcade Physics.
//
//   const body = this.add.rectangle(100, 100, 24, 32).setVisible(false)   // what collides
//   const view = this.add.sprite(0, 0, 'hero')                            // what you see
//   this.physics.add.existing(body)
//   const player = boingPlayer(this, body, view, this.input.keyboard.addKeys('LEFT,RIGHT,SPACE'))
//   player.hit()                                                          // when a blow lands
//
// They are two objects because an Arcade body grows and shrinks with its sprite.
import { Boing } from './boing.js'

export function boingPlayer(scene, body, view, keys) {
  const boing = new Boing()
  const camera = scene.cameras.main
  const cameraX = camera.x
  const cameraY = camera.y
  let pressed = false
  const press = () => { pressed = true }

  body.body.setAllowGravity(false)
  view.setOrigin(0.5, 1) // squash towards the feet
  keys.SPACE.on('down', press)

  const step = (seconds) => {
    if (body.body.blocked.up) boing.bumpHead()
    if (body.body.blocked.right) boing.bumpWall(1)
    if (body.body.blocked.left) boing.bumpWall(-1)
    const dt = boing.tick(seconds)
    const rise = boing.move(dt, body.body.blocked.down, pressed, keys.SPACE.isDown)
    pressed = false
    const axis = Number(keys.RIGHT.isDown) - Number(keys.LEFT.isDown)
    const along = boing.run(dt, axis)
    body.body.setVelocity(along / seconds, -rise / seconds)
    camera.setPosition(cameraX + boing.shakeX, cameraY - boing.shakeY)
    camera.setAngle(boing.shakeAngle)
  }
  const draw = () => {
    view.setPosition(body.x, body.y + body.displayHeight / 2)
    view.setScale(boing.scaleX, boing.scaleY)
  }
  scene.physics.world.on('worldstep', step)
  scene.events.on('postupdate', draw)
  scene.events.once('shutdown', () => {
    keys.SPACE.off('down', press)
    scene.events.off('postupdate', draw)
  })

  // Anything else that should freeze with the hit multiplies its speed by boing.timeScale.
  return { boing, hit: () => boing.hit() }
}
