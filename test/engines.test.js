// Do the exported files calculate the same thing as the bench? The bench itself runs engines/phaser/boing.js.
// A language whose tools are missing is skipped, and the skip shows in the output.
import assert from 'node:assert/strict'
import { execFile, spawnSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, test } from 'node:test'
import { promisify } from 'node:util'
import { Boing } from '../engines/phaser/boing.js'
import { exportCode } from '../src/export.js'
import { PRESETS } from '../src/params.js'
import { CASES, COLUMNS, TAPES, load, play, templates } from './tape.js'

const run = promisify(execFile)
const here = import.meta.dirname
const missing = (cmd) => (spawnSync(cmd, ['--version'], { stdio: 'ignore' }).error ? `${cmd} is not installed` : false)
const bench = (settings, tape) => play(Object.assign(new Boing(), settings), tape)
const slug = (name) => name.replaceAll(' ', '_')
const PIXELS = 32
const godot = process.env.GODOT ?? 'godot' // Godot 4

function compare(name, got, expected, tolerance) {
  assert.equal(got.length, expected.length, `${name}: number of steps`)
  for (let i = 0; i < expected.length; i++) {
    for (let c = 0; c < COLUMNS.length; c++) {
      // Speeds reach 180 tiles a second at the slider ends, so allow for the size of the number.
      const allowed = tolerance * Math.max(1, Math.abs(expected[i][c]))
      const off = Math.abs(got[i][c] - expected[i][c])
      assert.ok(off <= allowed, `${name}, step ${i}, ${COLUMNS[c]}: ${got[i][c]} instead of ${expected[i][c]}`)
    }
  }
}

function writeTapes(dir, tile) {
  for (const [name, tape] of Object.entries(TAPES)) {
    const lines = tape.map(([dt, ground, ceiling, ...rest]) => [dt.toFixed(9), ground * tile, ceiling * tile, ...rest].join(' '))
    writeFileSync(join(dir, `${slug(name)}.tape`), lines.join('\n') + '\n')
  }
}

function checkOutput(text, tile, tolerance) {
  const runs = Object.fromEntries(text.split('# ').slice(1).map((part) => {
    const [title, ...lines] = part.trim().split('\n')
    return [title, lines.map((l) => l.split(' ').map((v, c) => ([0, 1, 4, 5, 10, 11].includes(c) ? v / tile : Number(v))))]
  }))
  assert.equal(Object.keys(runs).length, Object.keys(CASES).length * Object.keys(TAPES).length)
  for (const [id, settings] of Object.entries(CASES)) {
    for (const [rate, tape] of Object.entries(TAPES)) {
      compare(`${id} @ ${rate}`, runs[`${id} @ ${slug(rate)}`], bench(settings, tape), tolerance)
    }
  }
}

describe('exported code gives the same numbers as the bench', { concurrency: true }, () => {
  test('the tape reaches jumps, landings, cuts, freezes and the ceiling', () => {
    for (const settings of Object.values(PRESETS)) {
      const rows = bench(settings, TAPES['60 steps a second'])
      const sum = (c) => rows.reduce((n, r) => n + r[c], 0)
      assert.ok(sum(8) >= 5, 'jumps')
      assert.ok(sum(9) >= 4, 'landings')
      assert.ok(rows.some((r) => r[7] < 0.5), 'a hit-stop')
      assert.ok(rows.some((r) => r[0] === 1.4), 'touches the ceiling')
      assert.ok(rows.some((r) => r[10] === settings.runSpeed) && rows.some((r) => r[10] < -1), 'runs both ways')
    }
  })

  test('JavaScript', async () => {
    for (const [id, settings] of Object.entries(CASES)) {
      const Exported = await load(exportCode('phaser', settings, templates, PIXELS)[0].text)
      for (const [rate, tape] of Object.entries(TAPES)) {
        compare(`${id} @ ${rate}`, play(new Exported(), tape, PIXELS), bench(settings, tape), 1e-6)
      }
    }
  })

  test('C#, compiled as C# 9 on .NET 10', { skip: missing('dotnet') }, async () => {
    const dir = mkdtempSync(join(tmpdir(), 'boing-cs-'))
    for (const f of ['Probe.cs', 'Probe.csproj']) copyFileSync(join(here, 'csharp', f), join(dir, f))
    let table = 'using System; using System.Collections.Generic;\npublic static class Cases { public static readonly Dictionary<string, Func<IProbe>> All = new Dictionary<string, Func<IProbe>> {\n'
    for (const [id, settings] of Object.entries(CASES)) {
      const [{ text }] = exportCode('unity', settings, templates)
      const adapter = `public class Adapter : IProbe { readonly Boing b = new Boing(); public void Hit() => b.Hit(); public float Tick(float dt) => b.Tick(dt);
        public float Move(float dt, bool f, bool p, bool h) => b.Move(dt, f, p, h); public void BumpHead() => b.BumpHead(); public float Run(float dt, float axis) => b.Run(dt, axis);
        public float[] Read() => new[] { b.Velocity, b.ScaleX, b.ScaleY, b.ShakeX, b.ShakeY, b.ShakeAngle, b.TimeScale, b.Jumped ? 1f : 0f, b.Landed ? 1f : 0f, b.RunVelocity }; }`
      writeFileSync(join(dir, `Case_${id}.cs`), `namespace Case_${id} {\n${text}\n${adapter}\n}\n`)
      table += `{ "${id}", () => new Case_${id}.Adapter() },\n`
    }
    writeFileSync(join(dir, 'Cases.cs'), table + '}; }\n')
    writeTapes(dir, 1)
    await run('dotnet', ['run', '--project', dir, '--', dir, join(dir, 'out.txt')], { env: { ...process.env, DOTNET_CLI_TELEMETRY_OPTOUT: '1', DOTNET_NOLOGO: '1' } })
    checkOutput(readFileSync(join(dir, 'out.txt'), 'utf8'), 1, 2e-3)
  })

  test('GDScript, run in Godot 4', { skip: missing(godot) }, async () => {
    const dir = mkdtempSync(join(tmpdir(), 'boing-gd-'))
    for (const f of ['project.godot', 'probe.gd']) copyFileSync(join(here, 'godot', f), join(dir, f))
    for (const [id, settings] of Object.entries(CASES)) {
      writeFileSync(join(dir, `case_${id}.gd`), exportCode('godot', settings, templates, PIXELS)[0].text)
    }
    writeTapes(dir, PIXELS)
    const { stdout, stderr } = await run(godot, ['--headless', '--path', dir, '-s', 'res://probe.gd'], { timeout: 60_000 })
    assert.doesNotMatch(stdout + stderr, /SCRIPT ERROR|Parse Error|WARNING/)
    checkOutput(readFileSync(join(dir, 'out.txt'), 'utf8'), PIXELS, 2e-3)
  })
})
