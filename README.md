<div align="center">

<h1>boingbench 🦘</h1>

<p align="center">
  <img src="https://img.shields.io/badge/exports%20to-Phaser%20%C2%B7%20Godot%20%C2%B7%20Unity-d81e4a?style=for-the-badge" alt="exports to: Phaser · Godot · Unity">
  <img src="https://img.shields.io/badge/page-one%20HTML%20file-ffb000?style=for-the-badge" alt="page: one HTML file">
  <img src="https://img.shields.io/badge/node-22%2B-339933?style=for-the-badge" alt="node: 22+">
  <img src="https://img.shields.io/badge/license-MIT-2b1038?style=for-the-badge" alt="license: MIT">
</p>

<h3>English | <a href="README.zh-TW.md">繁體中文</a></h3>

Tune a jump until it <b>feels right</b>, then take the code to Phaser, Godot or Unity.

<br>

![A pink rubber jumps along a dotted path, then smashes a crate](docs/bench.gif)

</div>

You move sliders while the character jumps and smashes crates. A dotted line shows the next jump before you make it. When it feels right, you copy two files.

> [!WARNING]
> In Chromium 158 the scenery behind the character is drawn **black**: sky, ground and dotted line don't show. See [Known problem](#known-problem-).

## Features 🎯

- [x] **Tune while you play:** the change is in the very next jump
- [x] **A dotted line** shows where the next jump goes
- [x] **Five presets** to start from: snappy, floaty, heavy, rubbery and precise
- [x] **Compare A and B** with one key while you play
- [x] **Share the feel with a link:** all settings fit in a short code at the end of the address
- [x] **Two files per engine**, and the code is yours with no conditions
- [x] **Same jump at any step rate**, checked against the real Phaser and Godot

| Group | What you set |
| :-- | :-- |
| Jump | height, time to the top, heavier fall, early release, coyote time, jump buffer, fall speed |
| Run | speed, time to full speed, time to stop, control in the air |
| Squash | stretch at take-off, squash on landing, how fast it wobbles and settles |
| Shake | distance, tilt, speed, length |
| Hit-stop | freeze, speed while frozen, how fast it comes back |

![The panel beside the game, with the presets, the A and B switch and the sliders](docs/sliders.png)

To compare two feels, press **B**: it starts as a copy. Change it, then press **C** while you play to switch between A and B.

## Requirements 📦

| You need | For |
| :-- | :-- |
| Node 22 or later | Building the page |
| Phaser 3 or 4, Godot 4, or Unity 2021.2 or later | The exported files |
| .NET 10 SDK and Godot 4 | Only the tests that compare the languages |

## Quick start 🚀

```sh
git clone https://github.com/jackychenlu/boingbench.git
cd boingbench
npm install
npm run dev
```

`npm run build` writes `dist/index.html`, the whole bench in one file. Only the web fonts come from outside, and it works without them.

## How it works 🧭

```mermaid
flowchart LR
    S["Sliders"] --> N["Your numbers"]
    N --> B["boing.js<br>the maths"]
    B --> P["The page you play"]
    N --> X{"Export"}
    X --> J["Phaser<br>boing.js + player.js"]
    X --> G["Godot<br>boing.gd + player.gd"]
    X --> U["Unity<br>Boing.cs + BoingPlayer.cs"]
```

The page runs the same `boing.js` that you export, so it has no maths of its own that could disagree.

## What you get 📤

Each engine gets two files. One holds the maths and your numbers. The other connects it to the engine, and its first lines say how.

| Engine | Maths | Connection |
| :-- | :-- | :-- |
| Phaser 3 and 4, Arcade Physics | `boing.js` | `player.js` |
| Godot 4 | `boing.gd` | `player.gd` |
| Unity 2021.2 or later, 2D | `Boing.cs` | `BoingPlayer.cs` |

The exported code is yours. You can use it anywhere, with no credit.

## Does it feel the same in the engine? ✅

That is the point of this project, so here is what has been checked and what has not.

| | Checked by the tests | Not checked |
| :-- | :-- | :-- |
| Phaser | Both files run inside the real Phaser 3.90 and 4.3, without a window, at 60 and 30 frames a second. Position, run-up, squash, shake and game speed match the bench at every step. | How it looks on a screen. |
| Godot | Both files run inside the real Godot 4.8 with its own physics, without a window, at 50, 60 and 144 steps a second. The jump stays within 0.003 tiles of the bench. Squash, shake and game speed match too. | How it looks on a screen. Older versions of Godot 4. |
| Unity | `Boing.cs` is compiled as C# 9, runs on .NET 10 and matches the bench. `BoingPlayer.cs` compiles and moves correctly against small stand-ins for Unity's classes. | Anything inside Unity itself, including how it notices a wall. |

**No person has tried it by hand yet.** All of this compares numbers. Nobody has checked how the touch buttons work, or whether the five presets feel good to play. The page has been opened in headless Chromium 158 for the picture above, which is how the [black scenery](#known-problem-) was found.

The comparison plays the same button presses through every language: 20 groups of settings, including both ends of every slider, at 50, 60, 144 and uneven steps per second. It allows a difference of 0.002 tiles, or 0.2% for large numbers.

Two choices make this possible:

- **The step rate does not matter.** The usual way of adding gravity each step gives a different jump at 50 steps a second than at 60. This code works out each step exactly, so a jump of 3.2 tiles is 3.2 tiles everywhere.
- **The bench has no maths of its own.** It runs the same `boing.js` that you export.

If it feels different in your engine, please open an issue with your settings code.

## Good to know 💡

- Godot can notice a landing one step early or late, and a walk off a ledge one step late, because it keeps bodies a hair away from the floor.
- Links from before the Run group still open. Their character starts and stops at once, as it did then.
- If you exported before, take both files again: `player` now asks `boing` how far to run.
- The dotted line starts from the speed you have now, so it grows while you run up.
- Only the character and the camera know about the hit-stop. Multiply the speed of anything else that should freeze by `timeScale`.
- Collisions belong to your engine, so slopes, edges and moving platforms can behave differently.
- Screen shake makes some people ill. Give players a way to turn it off, for example by setting the shake size and tilt to 0. The bench starts without it for people who ask their system for less motion.

## Known problem 🐞

**Black scenery.** The page asks CSS for its colours and hands them to the canvas. The colours are written with `light-dark()`, and the canvas in Chromium 158 on Linux did not accept that, so sky, ground and dotted line stay black. The character, the sliders and the exported files are not affected. Other browsers have not been looked at.

## Questions 🤔

### ❓ It feels different in my engine

Take both files again if you exported before, and look at [Good to know](#good-to-know-). If that isn't it, please open an issue with your settings code.

### ❓ Some players feel sick from the shake

Give them a way to turn it off, for example by setting the shake size and tilt to 0.

### ❓ Slopes and moving platforms behave differently

Collisions belong to your engine, not to the exported files.

## Development 🛠️

```sh
npm test
```

The language checks need the .NET 10 SDK and Godot 4. Any that are missing are skipped, and the output says so. Set `GODOT=/path/to/godot` if `godot` is not on your path. The page tests run in jsdom, which has no layout, so they do not check how the page looks.

## Similar tools 🧰

- [GMTK Platformer Toolkit](https://gmtk.itch.io/platformer-toolkit) teaches how a jump works, with many more movement settings.
- [hitfeel](https://github.com/villager-dusk/hitfeel) tunes hit-stop, shake and sparks for punches, and exports code too.
- [Juicee](https://github.com/Kelpekk/Juicee) is a large set of effects for Godot 4.

## Credits and license 📝

The code and all drawings are original. The page loads [Rubik](https://fonts.google.com/specimen/Rubik) and [Noto Sans TC](https://fonts.google.com/noto/specimen/Noto+Sans+TC) from Google Fonts, both under the SIL Open Font License.

MIT licence for the bench. The files it exports come with no conditions.
