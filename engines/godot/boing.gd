# @header
# The maths of the jump, the squash, the shake and the hit-stop. It knows nothing about nodes.
# Once per physics step: dt = tick(delta), rise = move(dt, ...), then along = run(dt, axis).
# When something is hit: hit().

const LONG_AGO = 99.0

# Jump
var jump_height: float = 3.2 # @unit
var rise_time: float = 0.34 # seconds from the floor to the top
var fall_boost: float = 1.8 # gravity on the way down, compared with the way up
var cut_boost: float = 3.0 # gravity on the way up once the button is released
var coyote: float = 0.08 # seconds you can still jump after leaving a ledge
var buffer: float = 0.1 # seconds a press is remembered before landing
var max_fall: float = 22.0 # @unit per second
# Run
var run_speed: float = 8.0 # @unit per second
var run_up: float = 0.08 # seconds from standing to full speed
var run_stop: float = 0.06 # seconds from full speed to standing
var air_control: float = 0.8 # how much of that counts in the air, 0 is none
# Squash and stretch
var jump_stretch: float = 0.24 # 0.24 means 24% taller at take-off
var land_squash: float = 0.3 # 0.3 means 30% shorter on landing
var wobble_speed: float = 5.0 # wobbles per second
var wobble_damp: float = 0.45 # near 0 keeps wobbling, near 1 stops at once
# Shake
var shake_size: float = 0.24 # @unit
var shake_tilt: float = 1.5 # degrees
var shake_speed: float = 16.0 # shakes per second
var shake_time: float = 0.26 # seconds
# Hit-stop
var stop_time: float = 0.07 # seconds
var stop_speed: float = 0.0 # game speed meanwhile, 0 is a full freeze
var stop_ease: float = 0.04 # seconds to get back to full speed

# Read these after tick(), move() and run()
var time_scale: float = 1.0
var shake_x: float = 0.0
var shake_y: float = 0.0
var shake_angle: float = 0.0
var velocity: float = 0.0 # up is positive
var run_velocity: float = 0.0 # right is positive
var scale_x: float = 1.0
var scale_y: float = 1.0
var jumped: bool = false
var landed: bool = false

var _stop_age: float = LONG_AGO
var _shake_age: float = LONG_AGO
var _wobble_age: float = 0.0
var _wobble_size: float = 0.0
var _since_press: float = LONG_AGO
var _since_floor: float = LONG_AGO
var _grounded: bool = true


# Call it when a blow lands. A hit during a freeze does not make the freeze longer.
func hit() -> void:
	if _stop_age >= stop_time - 0.0001:
		_stop_age = 0.0
	_shake_age = 0.0


# Call it when the head touches a ceiling.
func bump_head() -> void:
	velocity = min(velocity, 0.0)


# Call it when the side touches a wall: 1 for a wall on the right, -1 for one on the left.
func bump_wall(side: float) -> void:
	if run_velocity * side > 0.0:
		run_velocity = 0.0


# Give it real seconds. Returns game seconds: fewer during a hit-stop, 0 in a full freeze.
func tick(dt: float) -> float:
	var game_dt: float = dt
	if _stop_age < stop_time + stop_ease:
		game_dt = _stop_clock(_stop_age + dt) - _stop_clock(_stop_age)
		_stop_age += dt
	if dt > 0.0:
		time_scale = game_dt / dt

	shake_x = 0.0
	shake_y = 0.0
	shake_angle = 0.0
	if _shake_age < shake_time:
		var left: float = 1.0 - _shake_age / shake_time
		var a: float = 2.0 * PI * shake_speed * _shake_age
		var size: float = shake_size * left * left
		shake_x = size * (0.65 * cos(a) + 0.35 * cos(1.73 * a + 2.0))
		shake_y = size * (0.65 * sin(1.21 * a + 1.0) + 0.35 * sin(0.83 * a))
		shake_angle = shake_tilt * left * left * sin(0.9 * a + 2.5)
		_shake_age += dt
	return game_dt


# Give it game seconds from tick(). Returns how far to move up in this step.
func move(dt: float, on_floor: bool, pressed: bool, held: bool) -> float:
	jumped = false
	landed = false
	if dt <= 0.0:
		on_floor = _grounded # frozen: nothing moved, so keep the last answer
	var grounded: bool = on_floor and velocity <= 0.0
	if grounded:
		if not _grounded:
			landed = true
			_wobble(-land_squash * min(1.0, -velocity / _landing_speed()))
		velocity = 0.0
		_since_floor = 0.0
	_grounded = grounded

	if pressed:
		_since_press = 0.0
	# The 0.0001 keeps rounding from deciding when a window ends exactly on a step.
	if _since_press <= buffer + 0.0001 and _since_floor <= coyote + 0.0001:
		jumped = true
		velocity = 2.0 * jump_height / rise_time
		_wobble(jump_stretch)
		_since_press = LONG_AGO
		_since_floor = LONG_AGO
		_grounded = false
	var rise: float = _fly(dt, held)

	var w: float = 2.0 * PI * wobble_speed * _wobble_age
	var fade: float = _wobble_size * exp(-wobble_damp * w)
	scale_y = 1.0 + fade * cos(w * sqrt(1.0 - wobble_damp * wobble_damp))
	scale_x = 1.0 / scale_y
	_wobble_age = min(_wobble_age + dt, LONG_AGO)
	_since_press = min(_since_press + dt, LONG_AGO)
	_since_floor = min(_since_floor + dt, LONG_AGO)
	return rise


# Exact for any step length. It splits the step where gravity changes, so the
# jump is as high at 50 steps per second as it is at 144.
func _fly(dt: float, held: bool) -> float:
	var up: float = 2.0 * jump_height / (rise_time * rise_time)
	var down: float = up * fall_boost
	var rise: float = 0.0
	if velocity > 0.0:
		var g: float = up if held else up * cut_boost
		var top: float = velocity / g
		var t: float = min(dt, top)
		rise += velocity * t - 0.5 * g * t * t
		velocity = 0.0 if dt >= top else velocity - g * t
		dt -= t
	if dt > 0.0:
		var t: float = min(dt, max(0.0, (max_fall + velocity) / down))
		rise += velocity * t - 0.5 * down * t * t
		velocity -= down * t
		rise += velocity * (dt - t)
	return rise


# Call it after move(). Axis is -1 for left to 1 for right. Returns how far to move right in this step.
func run(dt: float, axis: float) -> float:
	var target: float = axis * run_speed
	var control: float = 1.0 if _grounded else air_control
	var along: float = 0.0
	# Exact for any step length too. Turning round has two parts: slow down, then speed up.
	for part in 2:
		if dt <= 0.0 or control <= 0.0 or run_velocity == target:
			break
		var back: bool = run_velocity * target <= 0.0 and run_velocity != 0.0
		var slowing: bool = back or abs(run_velocity) > abs(target)
		var goal: float = 0.0 if back else target
		var change: float = goal - run_velocity
		var time: float = (run_stop if slowing else run_up) / control * abs(change) / run_speed
		if time > dt:
			var end: float = run_velocity + change * dt / time
			along += (run_velocity + end) / 2.0 * dt
			run_velocity = end
			return along
		along += (run_velocity + goal) / 2.0 * time
		run_velocity = goal
		dt -= time
	return along + run_velocity * dt


# The speed of a landing after a full jump on flat ground.
func _landing_speed() -> float:
	var down: float = 2.0 * jump_height / (rise_time * rise_time) * fall_boost
	return min(max_fall, sqrt(2.0 * down * jump_height))


# Game seconds that pass in the first t real seconds after a hit.
func _stop_clock(t: float) -> float:
	var stopped: float = min(t, stop_time)
	var easing: float = min(max(t - stop_time, 0.0), stop_ease)
	var after: float = max(t - stop_time - stop_ease, 0.0)
	var clock: float = stop_speed * (stopped + easing) + after
	if easing > 0.0:
		clock += (1.0 - stop_speed) * easing * easing / (2.0 * stop_ease)
	return clock


func _wobble(size: float) -> void:
	_wobble_size = size
	_wobble_age = 0.0
