# OGV Snake

Minimalist obsidian Snake built exclusively with the public **OGV SDK (`0.1.0`)** and packaged with the official **`npm run ogv`** CLI.

## Features
- Obsidian visual identity (`#09090B` / `#F4F4F6` / `#38BDF8`) rendered with Canvas 2D (`devicePixelRatio` capped at `2`).
- Zero external assets, fonts, or network requests (`offlineCompatible: true`).
- Subtle synthesized Web Audio feedback respecting `OGV.audio.getVolume()`, `OGV.audio.isMuted()`, and a local mute toggle.
- Persistent high score via `OGV.storage` (`get` / `set`).
- Achievements via `OGV.achievements.unlock`:
  - `first-bite` — collect your first energy node (score `1`).
  - `score-10` — reach a score of `10` in a single run.
- Cooperative lifecycle management via `OGV.lifecycle.ready()`, `onPause()`, `onResume()`, `onBeforeExit()`, and `onResize()`.
- Full adaptive multi-input:
  - **Keyboard:** Arrows / `WASD`, `Space` / `Enter` to start/resume/restart, `P` / `Escape` to pause, `M` to mute, `R` to restart.
  - **Mouse:** Click UI buttons directly.
  - **Gamepad:** Normalized actions via `OGV.input.onGamepadAction` (`up`, `down`, `left`, `right`, `confirm`, `cancel`, `menu`).
  - **Touch:** Swipe gestures directly on the board plus a responsive D-Pad.
- Instant restart with zero page reload.

## Build & Package

```bash
npm run ogv -- validate ./ogv-examples/ogv-snake
npm run ogv -- build ./ogv-examples/ogv-snake --out ./ogv-examples/ogv-snake/.ogv-build
npm run ogv -- pack ./ogv-examples/ogv-snake --out ./public/ogv/examples/ogv-snake-0.1.0.ogv
npm run ogv -- inspect ./public/ogv/examples/ogv-snake-0.1.0.ogv
```
