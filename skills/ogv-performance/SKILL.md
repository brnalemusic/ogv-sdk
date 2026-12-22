---
name: ogv-performance
description: Melhore primeiro frame, fluidez, memória e tamanho de pacote em jogos e apps OGV.
---

## Objetivo

Corrigir gargalos demonstráveis em boot, interação ou renderização.

1. Meça no Runtime e em hardware modesto. Separe tempo de carregamento, script, renderização e GPU.
2. Priorize o primeiro frame e sinalize `ready()` com a UI utilizável. Carregue recursos locais caros conforme necessidade.
3. Use `requestAnimationFrame`, aplique teto de DPR quando útil, evite alocações por tick e limite a frequência de RPC. Pause loop, áudio e timers quando suspenso e limpe recursos ao sair.
4. Otimize o peso de mídia sem quebrar requisitos dos PNGs da Loja; respeite redução de movimento.

## Critérios de validação

Compare antes/depois no mesmo dispositivo e cenário. Exercite pausa, reabertura e input; relate o que foi medido.

Consulte [Jogos e performance](https://chatvespera.vercel.app/ogv/docs?doc=primeiro-jogo).
