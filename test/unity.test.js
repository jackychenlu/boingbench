// Unity cannot run here. This compiles BoingPlayer.cs against small stand-ins for Unity's classes,
// in every combination of its #if branches, and checks that it moves the character like the bench.
import assert from 'node:assert/strict'
import { execFile, spawnSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { promisify } from 'node:util'
import { exportCode } from '../src/export.js'
import { PRESETS } from '../src/params.js'
import { World } from '../src/world.js'
import { templates } from './tape.js'

const run = promisify(execFile)
const here = import.meta.dirname
const skip = spawnSync('dotnet', ['--version'], { stdio: 'ignore' }).error ? 'dotnet is not installed' : false

function benchTrace() {
  const world = new World(PRESETS.heavy, [[-50, -4, 100, 4]], { x: 0, y: 0 })
  return Array.from({ length: 90 }, (_, i) => {
    if (i === 12) world.boing.hit()
    world.step(1 / 50, { left: false, right: true, jump: i >= 5 })
    return [world.x, world.y, world.boing.scaleY, -world.boing.shakeX]
  })
}

test('BoingPlayer.cs compiles and runs against stand-ins', { skip, concurrency: true }, async (t) => {
  const expected = benchTrace()
  const variants = ['', 'UNITY_6000_0_OR_NEWER', 'ENABLE_INPUT_SYSTEM', 'UNITY_6000_0_OR_NEWER;ENABLE_INPUT_SYSTEM']
  await Promise.all(variants.map((defines) => t.test(defines || 'older Unity, old input', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'boing-unity-'))
    for (const f of ['UnityStandIn.cs', 'PlayerProbe.cs', 'Probe.csproj']) copyFileSync(join(here, 'csharp', f), join(dir, f))
    for (const { name, text } of exportCode('unity', PRESETS.heavy, templates)) writeFileSync(join(dir, name), text)
    const { stdout } = await run('dotnet', ['run', '--project', dir, `-p:DefineConstants="${defines.replace(';', '%3B')}"`], { env: { ...process.env, DOTNET_CLI_TELEMETRY_OPTOUT: '1', DOTNET_NOLOGO: '1' } })
    const [branches, ...lines] = stdout.trimEnd().split('\n')
    assert.equal(branches, defines && defines + ';')
    const rows = lines.map((l) => l.split(' ').map(Number))
    assert.equal(rows.length, expected.length)
    expected.forEach((row, i) => row.forEach((v, c) => assert.ok(Math.abs(rows[i][c] - v) < 1e-3, `step ${i}, value ${c}: ${rows[i][c]} instead of ${v}`)))
  })))
})
