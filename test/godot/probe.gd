extends SceneTree
# The GDScript half of the comparison. See ../tape.js. The test copies the exported boing.gd
# files next to this one as case_<name>.gd, and the tapes as <name>.tape.


func _init() -> void:
	var files := Array(DirAccess.get_files_at("res://"))
	var cases := files.filter(func(f): return f.begins_with("case_") and f.ends_with(".gd"))
	var out := FileAccess.open("res://out.txt", FileAccess.WRITE)
	for tape_name in files.filter(func(f): return f.ends_with(".tape")):
		var tape := []
		for line in FileAccess.get_file_as_string("res://" + tape_name).split("\n", false):
			tape.append(line.split_floats(" "))
		for case_name in cases:
			var boing = load("res://" + case_name).new()
			out.store_line("# %s @ %s" % [case_name.trim_prefix("case_").trim_suffix(".gd"), tape_name.trim_suffix(".tape")])
			var x := 0.0
			var y := 0.0
			var on_floor := true
			for v in tape:
				if v[5] == 1.0:
					boing.hit()
				var dt: float = boing.tick(v[0])
				y += boing.move(dt, on_floor, v[3] == 1.0, v[4] == 1.0)
				x += boing.run(dt, v[6])
				on_floor = y <= v[1]
				if on_floor:
					y = v[1]
				if y >= v[2]:
					y = v[2]
					boing.bump_head()
				out.store_line("%.6f %.6f %.6f %.6f %.6f %.6f %.6f %.6f %d %d %.6f %.6f" % [y, boing.velocity, boing.scale_x, boing.scale_y,
					boing.shake_x, boing.shake_y, boing.shake_angle, boing.time_scale, int(boing.jumped), int(boing.landed), boing.run_velocity, x])
	out.close()
	quit()
