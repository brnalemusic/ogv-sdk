---
name: ogv-game-development
description: Implemente jogos jogáveis em HTML ou Canvas, com loop cooperativo, entradas acessíveis e progresso.
---

## Objetivo

Criar um jogo `type: "game"` que preserve o estado no ciclo de vida do console.

1. Separe ações de entrada, simulação, renderização e persistência. Modele início, partida, pausa, resultado e reinício.
2. Use `requestAnimationFrame`, limite `dt` e evite loops duplicados. Em `onPause`, pare movimento/áudio e limpe input mantido; reinicie o relógio em `onResume`.
3. Implemente teclado, gamepad e toque para as ações principais. Redimensione a área de jogo e adapte DPR à capacidade do dispositivo.
4. Grave progresso ou recordes em checkpoints com `storage` ou `saves`, com permissão `storage`. Sinalize `ready()` quando o primeiro frame estiver utilizável.

## Critérios de validação

Partida completa, pausa/retomada, reinício, recorde persistente e entradas anunciadas verificados no pacote real.

Consulte [Desenvolvimento de jogos](https://chatvespera.vercel.app/ogv/docs?doc=primeiro-jogo).
