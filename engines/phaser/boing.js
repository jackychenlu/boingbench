// @header
// The maths of the jump, the squash, the shake and the hit-stop. It knows nothing about Phaser.
// Once per physics step: dt = tick(step), rise = move(dt, ...), then along = run(dt, axis).
// When something is hit: hit().

const TAU = Math.PI * 2
const LONG_AGO = 99

export class Boing {
  // Jump
  jumpHeight = 3.2 // @unit
  riseTime = 0.34 // seconds from the floor to the top
  fallBoost = 1.8 // gravity on the way down, compared with the way up
  cutBoost = 3 // gravity on the way up once the button is released
  coyote = 0.08 // seconds you can still jump after leaving a ledge
  buffer = 0.1 // seconds a press is remembered before landing
  maxFall = 22 // @unit per second
  // Run
  runSpeed = 8 // @unit per second
  runUp = 0.08 // seconds from standing to full speed
  runStop = 0.06 // seconds from full speed to standing
  airControl = 0.8 // how much of that counts in the air, 0 is none
  // Squash and stretch
  jumpStretch = 0.24 // 0.24 means 24% taller at take-off
  landSquash = 0.3 // 0.3 means 30% shorter on landing
  wobbleSpeed = 5 // wobbles per second
  wobbleDamp = 0.45 // near 0 keeps wobbling, near 1 stops at once
  // Shake
  shakeSize = 0.24 // @unit
  shakeTilt = 1.5 // degrees
  shakeSpeed = 16 // shakes per second
  shakeTime = 0.26 // seconds
  // Hit-stop
  stopTime = 0.07 // seconds
  stopSpeed = 0 // game speed meanwhile, 0 is a full freeze
  stopEase = 0.04 // seconds to get back to full speed

  // Read these after tick(), move() and run()
  timeScale = 1
  shakeX = 0
  shakeY = 0
  shakeAngle = 0
  velocity = 0 // up is positive
  runVelocity = 0 // right is positive
  scaleX = 1
  scaleY = 1
  jumped = false
  landed = false

  _stopAge = LONG_AGO
  _shakeAge = LONG_AGO
  _wobbleAge = 0
  _wobbleSize = 0
  _sincePress = LONG_AGO
  _sinceFloor = LONG_AGO
  _grounded = true

  /** Call it when a blow lands. A hit during a freeze does not make the freeze longer. */
  hit() {
    if (this._stopAge >= this.stopTime - 0.0001) this._stopAge = 0
    this._shakeAge = 0
  }

  /** Call it when the head touches a ceiling. */
  bumpHead() {
    this.velocity = Math.min(this.velocity, 0)
  }

  /** Call it when the side touches a wall: 1 for a wall on the right, -1 for one on the left. */
  bumpWall(side) {
    if (this.runVelocity * side > 0) this.runVelocity = 0
  }

  /** Give it real seconds. Returns game seconds: fewer during a hit-stop, 0 in a full freeze. */
  tick(dt) {
    let gameDt = dt
    if (this._stopAge < this.stopTime + this.stopEase) {
      gameDt = this._stopClock(this._stopAge + dt) - this._stopClock(this._stopAge)
      this._stopAge += dt
    }
    if (dt > 0) this.timeScale = gameDt / dt

    this.shakeX = this.shakeY = this.shakeAngle = 0
    if (this._shakeAge < this.shakeTime) {
      const left = 1 - this._shakeAge / this.shakeTime
      const a = TAU * this.shakeSpeed * this._shakeAge
      const size = this.shakeSize * left * left
      this.shakeX = size * (0.65 * Math.cos(a) + 0.35 * Math.cos(1.73 * a + 2))
      this.shakeY = size * (0.65 * Math.sin(1.21 * a + 1) + 0.35 * Math.sin(0.83 * a))
      this.shakeAngle = this.shakeTilt * left * left * Math.sin(0.9 * a + 2.5)
      this._shakeAge += dt
    }
    return gameDt
  }

  /** Give it game seconds from tick(). Returns how far to move up in this step. */
  move(dt, onFloor, pressed, held) {
    this.jumped = false
    this.landed = false
    if (dt <= 0) onFloor = this._grounded // frozen: nothing moved, so keep the last answer
    const grounded = onFloor && this.velocity <= 0
    if (grounded) {
      if (!this._grounded) {
        this.landed = true
        this._wobble(-this.landSquash * Math.min(1, -this.velocity / this._landingSpeed()))
      }
      this.velocity = 0
      this._sinceFloor = 0
    }
    this._grounded = grounded

    if (pressed) this._sincePress = 0
    // The 0.0001 keeps rounding from deciding when a window ends exactly on a step.
    if (this._sincePress <= this.buffer + 0.0001 && this._sinceFloor <= this.coyote + 0.0001) {
      this.jumped = true
      this.velocity = (2 * this.jumpHeight) / this.riseTime
      this._wobble(this.jumpStretch)
      this._sincePress = LONG_AGO
      this._sinceFloor = LONG_AGO
      this._grounded = false
    }
    const rise = this._fly(dt, held)

    const w = TAU * this.wobbleSpeed * this._wobbleAge
    const fade = this._wobbleSize * Math.exp(-this.wobbleDamp * w)
    this.scaleY = 1 + fade * Math.cos(w * Math.sqrt(1 - this.wobbleDamp * this.wobbleDamp))
    this.scaleX = 1 / this.scaleY
    this._wobbleAge = Math.min(this._wobbleAge + dt, LONG_AGO)
    this._sincePress = Math.min(this._sincePress + dt, LONG_AGO)
    this._sinceFloor = Math.min(this._sinceFloor + dt, LONG_AGO)
    return rise
  }

  /** Call it after move(). Axis is -1 for left to 1 for right. Returns how far to move right in this step. */
  run(dt, axis) {
    const target = axis * this.runSpeed
    const control = this._grounded ? 1 : this.airControl
    let along = 0
    // Exact for any step length too. Turning round has two parts: slow down, then speed up.
    for (let part = 0; part < 2 && dt > 0 && control > 0 && this.runVelocity !== target; part++) {
      const back = this.runVelocity * target <= 0 && this.runVelocity !== 0
      const slowing = back || Math.abs(this.runVelocity) > Math.abs(target)
      const goal = back ? 0 : target
      const change = goal - this.runVelocity
      const time = ((slowing ? this.runStop : this.runUp) / control) * (Math.abs(change) / this.runSpeed)
      if (time > dt) {
        const end = this.runVelocity + (change * dt) / time
        along += ((this.runVelocity + end) / 2) * dt
        this.runVelocity = end
        return along
      }
      along += ((this.runVelocity + goal) / 2) * time
      this.runVelocity = goal
      dt -= time
    }
    return along + this.runVelocity * dt
  }

  // Exact for any step length. It splits the step where gravity changes, so the
  // jump is as high at 50 steps per second as it is at 144.
  _fly(dt, held) {
    const up = (2 * this.jumpHeight) / (this.riseTime * this.riseTime)
    const down = up * this.fallBoost
    let rise = 0
    if (this.velocity > 0) {
      const g = held ? up : up * this.cutBoost
      const top = this.velocity / g
      const t = Math.min(dt, top)
      rise += this.velocity * t - 0.5 * g * t * t
      this.velocity = dt >= top ? 0 : this.velocity - g * t
      dt -= t
    }
    if (dt > 0) {
      const t = Math.min(dt, Math.max(0, (this.maxFall + this.velocity) / down))
      rise += this.velocity * t - 0.5 * down * t * t
      this.velocity -= down * t
      rise += this.velocity * (dt - t)
    }
    return rise
  }

  // The speed of a landing after a full jump on flat ground.
  _landingSpeed() {
    const down = ((2 * this.jumpHeight) / (this.riseTime * this.riseTime)) * this.fallBoost
    return Math.min(this.maxFall, Math.sqrt(2 * down * this.jumpHeight))
  }

  // Game seconds that pass in the first t real seconds after a hit.
  _stopClock(t) {
    const stopped = Math.min(t, this.stopTime)
    const easing = Math.min(Math.max(t - this.stopTime, 0), this.stopEase)
    const after = Math.max(t - this.stopTime - this.stopEase, 0)
    let clock = this.stopSpeed * (stopped + easing) + after
    if (easing > 0) clock += ((1 - this.stopSpeed) * easing * easing) / (2 * this.stopEase)
    return clock
  }

  _wobble(size) {
    this._wobbleSize = size
    this._wobbleAge = 0
  }
}
