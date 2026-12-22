---
name: ogv-game-development
version: "0.1.0-beta"
description: Padrões para jogos HTML5/Canvas/WebGL/WebGPU/WASM no OGV com loop 60fps, pause, recordes e controles.
triggers: [jogo, game, canvas, webgl, sprite, score, arcade, snake, loop, fps]
---

# Skill: `ogv-game-development`

## Objetivo
Construir jogos responsivos, leves e compatíveis com teclado, mouse, controle e touch dentro do OGV Runtime.

## Condições de utilização
Use quando `manifest.type === "game"`.

## Instruções
1. Utilize `requestAnimationFrame` com `dt` limitado (`Math.min(0.05, dt)`) para estabilidade em diferentes taxas de atualização.
2. Pare o loop e mute o áudio em `OGV.lifecycle.onPause()` e retome em `OGV.lifecycle.onResume()`.
3. Adapte o `<canvas>` ao `devicePixelRatio` (teto `2`) e reaja a `window.resize` / `OGV.lifecycle.onResize()`.
4. Persista recordes com `OGV.storage` ou `OGV.saves.saveSlot('main', state)`.
5. Suporte **sempre** teclado (setas/WASD + Enter/Space + Escape/P), controle (D-pad/analógico + A/B/Start via `onGamepadAction` / Gamepad API) e controles touch limpos.
6. Ofereça reinício instantâneo sem recarregar a página.

## APIs disponíveis
- `OGV.lifecycle.ready()`, `onPause()`, `onResume()`, `onResize()`
- `OGV.input.getActiveMethod()`, `onMethodChange()`, `onGamepadAction()`, `rumble()`
- `OGV.storage.get()`, `set()` · `OGV.saves.saveSlot()`, `loadSlot()`
- `OGV.achievements.unlock()`

## Exemplos executáveis
```js
let running = true;
let last = performance.now();
window.OGV?.lifecycle.onPause(() => { running = false; });
window.OGV?.lifecycle.onResume(() => { running = true; last = performance.now(); requestAnimationFrame(tick); });
function tick(now) {
  if (!running) return;
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(tick);
}
window.OGV?.lifecycle.ready();
requestAnimationFrame(tick);
```

## Restrições
- Não use assets com direitos autorais; prefira SVG/Canvas procedural ou Web Audio API sintetizado.
- Não force taxa de quadros com `setInterval` agressivo.

## Erros comuns
- Deixar o jogo correndo após pausa do Shell.
- Não tratar perda de foco ou tela retrato mobile.
- Ignorar `gamepad` em `inputMethods` do manifesto.

## Critérios de validação
- Primeiro frame visível e `OGV.lifecycle.ready()` chamado.
- Pausa, retomada, game over, reinício e recorde persistente funcionais.
- Jogável com teclado, controle e touch.

## Referências
- `docs/ogv/GETTING_STARTED.md`
- `docs/ogv/SDK_REFERENCE.md`
