---
name: ogv-input
description: Implemente ações de teclado, mouse, gamepad e toque, navegação por foco e teclado virtual.
---

## Objetivo

Permitir a tarefa principal com cada entrada anunciada, em harmonia com o Shell.

1. Mapeie as modalidades para ações do título. `OGV.input.getActiveMethod()` e `onMethodChange` orientam glifos; um controle conectado não é necessariamente o método ativo.
2. Use `onGamepadAction(({ action, pressed, index }) => …)` para ações discretas. Trate soltura para estados mantidos e deadzone ao usar eixos crus com `getGamepads()`.
3. Preserve foco, semântica dos botões e atalhos do Shell. Para texto acionado por controle, aguarde `keyboard.requestInput()` e aplique apenas quando `submitted`.
4. Trate `rumble()` como opcional; exige `gamepad` e hardware compatível. Limpe estado mantido em pausa e desconexão.

## Critérios de validação

Teste navegação sem mouse, troca de dispositivo, cancelamento, retomada, toque e controle físico.

Consulte [Entrada](https://chatvespera.vercel.app/ogv/docs?doc=entrada-e-teclado-virtual).
