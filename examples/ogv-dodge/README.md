# Orbit Dodge (`ogv-dodge`)

Minimalist 60fps arcade obstacle-dodge game built strictly against the public **Open Gaming Vespera (OGV)** SDK (`window.OGV`) and `.ogv` v1 format specification.

## Features
- Obsidian Canvas 2D renderer (`#09090B` / `#F4F4F6` / `#38BDF8`), DPR capped at 2, zero external assets or fonts, zero `eval`.
- Smooth 2D evasion inside a responsive circular orbital arena (landscape & portrait).
- Progressive obstacle waves: geometric shards, aimed darts, curving pulse orbs, and sweeping split gates.
- Near-miss graze bonus system with particles and synthesized Web Audio API feedback (respecting `OGV.audio`).
- Persistent high score via `OGV.storage` (`storage` permission).
- Achievement unlock after surviving 15 seconds: `survivor-15s` via `OGV.achievements.unlock()`.
- Cooperative pause/resume via `OGV.lifecycle.onPause()` / `onResume()`, resize handling via `OGV.lifecycle.onResize()`, and `OGV.lifecycle.ready()` on boot.
- Full input support: Keyboard (`WASD` / Arrows / `Space` / `Enter` / `P` / `Esc`), Mouse drag, Gamepad (`OGV.input.onGamepadAction` + throttled `getGamepads()` analog axes), and Touch drag + discrete D-pad buttons.

## CLI Workflow
```bash
npm run ogv -- validate ./ogv-examples/ogv-dodge
npm run ogv -- build ./ogv-examples/ogv-dodge --out ./ogv-examples/ogv-dodge/.ogv-build
npm run ogv -- pack ./ogv-examples/ogv-dodge --out ./public/ogv/examples/ogv-dodge-0.1.0.ogv
npm run ogv -- inspect ./public/ogv/examples/ogv-dodge-0.1.0.ogv
```
