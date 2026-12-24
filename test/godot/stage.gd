extends Node2D
# Runs the exported player.gd in Godot's own physics and writes down where it goes.
# stage.json holds the course, the size of the character and the keys for every step.

const Player = preload("player.gd")

var plan: Dictionary
var player: CharacterBody2D
var camera := Camera2D.new()
var step := 0
var out := FileAccess.open("res://out.txt", FileAccess.WRITE)


func _ready() -> void:
	plan = JSON.parse_string(FileAccess.get_file_as_string("res://stage.json"))
	Engine.physics_ticks_per_second = int(plan.rate)
	process_physics_priority = 1 # look at the player after it has moved
	for r in plan.course:
		add_box(StaticBody2D.new(), Vector2(r[2], r[3]), Vector2(r[0] + r[2] / 2, -(r[1] + r[3] / 2)))
	add_child(camera)
	player = Player.new()
	player.camera = camera
	var view := Node2D.new()
	view.name = "View"
	player.add_child(view)
	add_box(player, Vector2(plan.width, plan.height), Vector2(0, -plan.height / 2))


func add_box(body: PhysicsBody2D, size: Vector2, at: Vector2) -> void:
	var shape := CollisionShape2D.new()
	shape.shape = RectangleShape2D.new()
	shape.shape.size = size
	body.add_child(shape)
	body.position = at
	add_child(body)


func _physics_process(_delta: float) -> void:
	if step == 0:
		return
	out.store_line("%.6f %.6f %.6f %.6f %.6f %.6f" % [player.position.x, -(player.position.y + plan.height / 2),
		player.get_node("View").scale.y, camera.offset.x, player.boing.time_scale, player.boing.run_velocity])
	if step == plan.keys.size():
		out.close()
		get_tree().quit()


# Between two physics steps, which is when Godot hands over real key presses.
func _process(_delta: float) -> void:
	if step == plan.keys.size() or Engine.get_physics_frames() < step:
		return
	step += 1
	var now = plan.keys[step - 1]
	press("ui_right", now[0] == 1.0)
	press("ui_accept", now[1] == 1.0)
	if now[2] == 1.0:
		player.boing.hit()


func press(action: String, down: bool) -> void:
	if down and not Input.is_action_pressed(action):
		Input.action_press(action)
	elif not down and Input.is_action_pressed(action):
		Input.action_release(action)
