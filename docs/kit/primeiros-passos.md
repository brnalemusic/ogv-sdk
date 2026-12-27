# Primeiros passos com o kit

O kit resolve o que todo jogo repete: loop, tela, entrada, som, carregamento, cenas e saves. É opcional, não tem dependências e você pode usar só uma parte.

## Inclua o kit

Os modelos do `ogv init` já trazem o arquivo. Em um projeto sem bundler:

```html
<canvas id="game"></canvas>
<script src="./vendor/ogv-kit.js"></script>
<script src="./main.js"></script>
```

O arquivo cria `OGVKit`, com todas as funções. Com bundler, importe só o que usar:

```js
import { createGame, clamp } from '@brnalemusic/ogv-sdk/kit';
```

## O menor jogo possível

```js main.js
const { createGame } = OGVKit;

let x = 160;

createGame({
  canvas: document.getElementById('game'),
  width: 320,
  height: 180,
  scenes: {
    play: {
      update(game, dt) {
        x += game.input.axis('left', 'right') * 120 * dt;
      },
      render(game, ctx) {
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(x - 8, 82, 16, 16);
      },
    },
  },
}).start();
```

`start()` avisa o console que o jogo está pronto, mostra o carregamento, lê o save, entra na primeira cena e cuida da pausa. Se algo falhar, o erro aparece na tela e no log da sessão.

## Coordenadas

`width` e `height` são o tamanho do jogo nas suas unidades. O kit amplia o desenho até caber na tela, com faixas nas bordas, e mantém a nitidez em telas densas. Você nunca lida com pixels do dispositivo.

Para pixel art, use `pixelArt: true`: a ampliação passa a ser por múltiplos inteiros.

## Cenas

| Função | Quando roda |
| --- | --- |
| `enter(game, data)` | Ao entrar na cena, com o que foi passado para `go` |
| `update(game, dt)` | 60 vezes por segundo, sempre com o mesmo `dt` |
| `render(game, ctx, alpha)` | A cada quadro da tela |
| `exit(game)` | Ao sair da cena |

Troque com `game.go('nome', dados)`. A mudança acontece no fim do passo atual, então o resto do `update` ainda roda.

Guarde a lógica em `update` e só desenhe em `render`. Em uma tela de 144 Hz, `render` roda mais vezes que `update`; mudar o jogo ali o deixaria mais rápido.

## Tempo

- `game.time` são os segundos desde a entrada na cena. Ele para na pausa do console, mas não em uma pausa feita pelo jogo: para o tempo de partida, some `dt`.
- `game.tweens.after(1.5, fn)` roda depois de um tempo **de jogo**, que para na pausa. `setTimeout` não para.
- `game.tweens.to(objeto, { x: 100 }, 0.4)` anima números de um objeto.

Ao trocar de cena, animações e esperas pendentes são canceladas.

## Usar só uma parte

Cada função existe sozinha. O modelo `webgl`, por exemplo, usa `createLoop`, `createInput` e `createSaves` com renderização própria. Veja a [API](api.md).
