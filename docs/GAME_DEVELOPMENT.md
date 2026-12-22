# Desenvolver um jogo OGV

É possível empacotar jogos HTML com DOM, Canvas 2D ou código compilado/bundlado para o navegador. Comece com a [CLI](GETTING_STARTED.md) e um jogo que rode sem rede. WebGL, WebGPU e WASM exigem detecção de suporte e teste real do navegador; `manifest.graphics` não habilita recursos no dispositivo.

## Separe simulação, renderização e persistência

| Responsabilidade | Estratégia |
| --- | --- |
| Entrada | Converta teclado, controle e toque no mesmo conjunto de ações (mover, confirmar, pausar). |
| Simulação | Atualize com passo de tempo controlado; mantenha um estado reproduzível para testes de colisão e pontuação. |
| Renderização | Ajuste o desenho à viewport e à densidade; não mude o tamanho lógico da arena a cada resize. |
| Áudio | Inicie depois de gesto; aplique `OGV.audio.getVolume()` e `isMuted()` e suspenda ao pausar. |
| Saves | Grave recordes e progresso em transições importantes, como game over ou fim de fase. |

Modele tela inicial, partida, pausa, derrota/vitória e reinício. A pausa do usuário e a suspensão do Shell podem coexistir: retomar o Shell não deve desfazer uma pausa que o jogador ativou no menu do jogo.

## Loop cooperativo

Exemplo para um título que define `update(dt)`, `draw()` e `clearHeldInput()`. O mesmo controle de loop serve para pausa e encerramento.

```js
const ogv = window.OGV;
let frame = null;
let last = null;
let shellPaused = false;
let playerPaused = false;

function tick(now) {
  const dt = last === null ? 0 : Math.min((now - last) / 1000, 0.05);
  last = now;
  update(dt);
  draw();
  frame = requestAnimationFrame(tick);
}

function syncLoop() {
  if (shellPaused || playerPaused) {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = last = null;
    clearHeldInput();
    return;
  }
  if (frame === null) frame = requestAnimationFrame(tick);
}

ogv?.lifecycle.onPause(() => { shellPaused = true; syncLoop(); });
ogv?.lifecycle.onResume(() => { shellPaused = false; syncLoop(); });
ogv?.lifecycle.onBeforeExit(() => { shellPaused = true; syncLoop(); });

draw();
syncLoop();
if (ogv) void ogv.lifecycle.ready().catch(console.error);
```

Faça o menu atualizar `playerPaused` e chamar `syncLoop()`. Para jogos que dependem de precisão determinística, use um acumulador de passo fixo com teto de subpassos por frame.

## Performance e controles

- Use `requestAnimationFrame`, dimensione o buffer do Canvas pelo DPR e limite-o quando a taxa de pixels prejudicar o dispositivo; considere começar com teto 2. Um DPR de 2 quadruplica a área do buffer em relação a DPR 1.
- Meça o tempo até o primeiro frame e os frames lentos em hardware real. Em 60 Hz o orçamento de frame inteiro é cerca de 16,7 ms. Reduza texturas, trabalho por frame ou efeitos conforme o gargalo observado.
- Prefira assets locais compactos, evite alocações por frame e não faça RPC a cada evento de pointer. Defina qualidade ou fallback quando a GPU for uma dependência.
- Em Canvas, mantenha botões reais para controles de menu e reinício, textos legíveis e um estado de foco perceptível. Veja a [matriz de entrada](INPUT.md).
- Ao retomar após pausa, resetar o relógio evita um salto da simulação. Reavalie layout depois de resize e respeite redução de movimento também fora da partida.

## Checklist de entrega

Verifique boot e restart sem reload, controle físico, toque, pausa de áudio, persistência depois de reabrir, taxa de quadros em telefone e novas permissões. Comece pelos exemplos [Snake e Dodge](https://github.com/brnalemusic/ogv-sdk/tree/main/examples) e finalize com a [matriz de testes](TESTING.md).
