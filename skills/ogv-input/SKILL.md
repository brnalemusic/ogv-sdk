---
name: ogv-input
version: "0.1.0-beta"
description: Suporte adaptativo a teclado, mouse, controle (Gamepad API), touch e teclado virtual no OGV.
triggers: [input, controle, gamepad, teclado, touch, joystick, rumble, bindings]
---

# Skill: `ogv-input`

## Objetivo
Garantir que jogos e aplicativos OGV sejam totalmente operáveis com teclado, mouse, controle e touch sem conflitos com o Shell.

## Condições de utilização
Use ao implementar controles de jogo, menus internos, atalhos ou entrada textual.

## Instruções
1. Escute `OGV.input.onMethodChange(method)` para adaptar glifos/dicas de botão na UI.
2. Escute `OGV.input.onGamepadAction(({ action, pressed }) => ...)` para ações normalizadas (`confirm`, `cancel`, `menu`, `up`, `down`, `left`, `right`).
3. Use `OGV.input.getGamepads()` apenas quando precisar de leitura contínua de eixos analógicos (sempre aplique deadzone `>= 0.18`).
4. Para entrada textual acionada por controle, chame `OGV.keyboard.requestInput()`.
5. Forneça controles touch discretos quando `method === 'touch'`.

## APIs disponíveis
- `OGV.input.getActiveMethod()`
- `OGV.input.onMethodChange(cb)`
- `OGV.input.getGamepads()`
- `OGV.input.onGamepadAction(cb)`
- `OGV.input.rumble(durationMs, intensity, index)`
- `OGV.input.getBindings()`
- `OGV.keyboard.requestInput(options)`

## Exemplos executáveis
```js
const off = window.OGV?.input.onGamepadAction((ev) => {
  if (!ev.pressed) return;
  if (ev.action === 'up') move(0, -1);
  if (ev.action === 'down') move(0, 1);
  if (ev.action === 'confirm') start();
  if (ev.action === 'menu') togglePause();
});
```

## Restrições
- Não assuma que controle conectado está sendo usado; respeite `getActiveMethod()`.
- Não capture `Tab`/`Escape` sem oferecer caminho claro de pausa/saída.

## Erros comuns
- Ignorar deadzone de analógico causando movimento fantasma (drift).
- Falta de botões touch em dispositivos móveis.

## Critérios de validação
- Operação completa em teclado, controle (simulado ou físico) e touch.

## Referências
- `docs/ogv/SDK_REFERENCE.md#input`
