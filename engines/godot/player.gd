# @header
# Connects boing.gd to a CharacterBody2D in Godot 4. Keep both files in the same folder.
#
#   Player (CharacterBody2D, this script)
#   |- CollisionShape2D
#   |- View (Node2D, placed at the feet, so it squashes towards the floor)
#      |- your sprite
#
# Pick your Camera2D in the inspector to get the shake. When a blow lands, call boing.hit().
extends CharacterBody2D

const Boing = preload("boing.gd")

@export var camera: Camera2D

var boing := Boing.new()

@onready var view: Node2D = $View


func _ready() -> void:
	if camera:
		camera.ignore_rotation = false


func _physics_process(delta: float) -> void:
	if is_on_ceiling():
		boing.bump_head()
	if is_on_wall():
		boing.bump_wall(-sign(get_wall_normal().x))
	var dt: float = boing.tick(delta)
	var pressed := Input.is_action_just_pressed("ui_accept")
	var held := Input.is_action_pressed("ui_accept")
	var rise: float = boing.move(dt, is_on_floor(), pressed, held)
	var axis := Input.get_axis("ui_left", "ui_right")
	var along: float = boing.run(dt, axis)
	velocity = Vector2(along, -rise) / delta
	move_and_slide()

	view.scale = Vector2(boing.scale_x, boing.scale_y)
	if camera:
		# The camera goes the opposite way to the picture.
		camera.offset = Vector2(-boing.shake_x, boing.shake_y)
		camera.rotation_degrees = -boing.shake_angle

# Anything else that should freeze with the hit multiplies its speed by boing.time_scale.
