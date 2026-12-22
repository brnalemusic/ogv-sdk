---
name: ogv-performance
version: "0.1.0-beta"
description: Otimização de FPS, memória, assets e carregamento para hardware modesto e mobile no OGV.
triggers: [performance, fps, memoria, otimizacao, dpr, canvas, carregamento, bundle]
---

# Skill: `ogv-performance`

## Objetivo
Manter jogos e aplicativos OGV leves, com inicialização rápida e uso controlado de memória/GPU.

## Condições de utilização
Use ao otimizar loops gráficos, tamanho do pacote `.ogv`, áudio e animações.

## Instruções
1. Limite `devicePixelRatio` em `Math.min(window.devicePixelRatio || 1, 2)`.
2. Reutilize objetos e arrays em loops críticos para evitar GC spikes.
3. Prefira SVGs enxutos, áudio comprimido (`.ogg`/`.mp3`) ou Web Audio API procedural.
4. Libere listeners, timers e `requestAnimationFrame` em `OGV.lifecycle.onPause()` e `onBeforeExit()`.
5. Mantenha o pacote final bem abaixo de 50 MiB (ideal < 5 MiB para jogos simples).

## APIs disponíveis
- `OGV.lifecycle.onPause()`, `onResume()`, `onBeforeExit()`
- `OGV.display.isReducedMotion()`
- `OGV.storage.getQuota()`

## Exemplos executáveis
```js
const dpr = Math.min(window.devicePixelRatio || 1, 2);
function resizeCanvas(canvas, w, h) {
  canvas.width = Math.max(1, Math.floor(w * dpr));
  canvas.height = Math.max(1, Math.floor(h * dpr));
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
}
```

## Restrições
- Não use loops síncronos bloqueantes (`while(true)`).
- Não carregue grandes arrays de texturas sem liberar ao pausar/sair.

## Erros comuns
- Esquecer de cancelar `requestAnimationFrame` durante pausa.
- Criar novos objetos `CanvasGradient` ou `Image` em todo frame.

## Critérios de validação
- Sem vazamentos óbvios em ciclos de abrir/pausar/retomar/fechar.
- Tamanho comprimido otimizado e verificado via `ogv inspect`.

## Referências
- `docs/ogv/GETTING_STARTED.md`
