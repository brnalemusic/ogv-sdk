---
name: ogv-kit
description: Referência prática do OGVKit (vendor/ogv-kit.js), o kit de jogo do OGV - createGame, cenas, entrada por ações, toque, sprites, som, saves, câmera, mapas de blocos e colisão. Use sempre que escrever ou corrigir código de um jogo 2D para o Open Gaming Vespera.
---

# Kit de jogo

`OGVKit` resolve loop de passo fixo, escala de tela, teclado, controle, toque, som, carregamento, saves e pausa. Não tem dependências.

## Quando usar

Em todo jogo Canvas 2D. Em WebGL, use partes: `createLoop`, `createInput`, `createSaves`, `createAudio`.

Não use em aplicativos com HTML (`ogv-application-development`). Não misture `createGame` com um `requestAnimationFrame` seu.

## Contrato

```js main.js
const { createGame, createRandom, clamp, circlesOverlap } = OGVKit;

const random = createRandom();
let player;
let coin;
let points;

const play = {
  enter(game, data) {
    // Roda ao entrar na cena. Todo o estado da partida nasce aqui.
    player = { x: 320, y: 180, r: 14 };
    coin = { x: 100, y: 100, r: 9 };
    points = 0;
  },
  update(game, dt) {
    // 60 vezes por segundo, com dt fixo. Toda a lógica fica aqui.
    const { input } = game;
    player.x = clamp(player.x + input.axis('left', 'right') * 240 * dt, 14, 626);
    player.y = clamp(player.y + input.axis('up', 'down') * 240 * dt, 14, 346);
    if (circlesOverlap(player, coin)) {
      points += 1;
      coin = { x: random.range(20, 620), y: random.range(20, 340), r: 9 };
      game.audio.tone({ frequency: 660, slideTo: 990 });
    }
    if (input.pressed('cancel')) game.go('menu');
  },
  render(game, ctx) {
    // A cada quadro. Só desenha.
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(coin.x - 9, coin.y - 9, 18, 18);
    ctx.fillStyle = '#4cc9f0';
    ctx.fillRect(player.x - 14, player.y - 14, 28, 28);
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Pontos ${points}`, 16, 28);
  },
};

const menu = {
  update(game) {
    if (game.input.pressed('confirm') || game.input.pointer.pressed) game.go('play');
  },
  render(game, ctx) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 28px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Enter, A ou toque para jogar', 320, 180);
  },
};

const game = createGame({
  canvas: document.getElementById('game'),
  width: 640, // unidades do jogo, não pixels
  height: 360,
  background: '#101a3a',
  scenes: { menu, play },
  first: 'menu',
  actions: { dash: { keys: ['ShiftLeft'], gamepad: ['shoulder_r'] } },
  touch: [
    { action: 'left', label: '←', side: 'left' },
    { action: 'right', label: '→', side: 'left' },
    { action: 'up', label: '↑', side: 'right' },
    { action: 'down', label: '↓', side: 'right' },
  ],
  save: { version: 1, defaults: { best: 0 } },
});
game.start();
```

O que mais se usa. A lista completa está em [api.md](references/api.md):

| Preciso de | Use |
| --- | --- |
| Segurar, apertar, direção | `input.held(a)`, `input.pressed(a)`, `input.axis(neg, pos)` |
| Mouse ou dedo | `input.pointer`: `{ x, y, down, pressed }`, em unidades do jogo |
| Trocar de cena | `game.go('nome', dados)` |
| Tempo na cena | `game.time`, em segundos. Continua se o próprio jogo pausar: some `dt` para o tempo de partida |
| Animar, esperar | `game.tweens.to(obj, { x: 10 }, 0.3)`, `game.tweens.after(1, fn)` |
| Som sem arquivo | `game.audio.tone({ frequency, slideTo, seconds, type, volume })` |
| Som com arquivo | `game.audio.play('nome', { volume, rate, loop })`, que devolve `{ stop }` |
| Imagem | `game.assets.images.nome`, declarada em `assets.images` |
| Progresso | `game.saves.data`, `await game.saves.save()`, `game.saves.persistent` |
| Colisão | `rectsOverlap`, `circlesOverlap`, `pointInRect`, `distance` |
| Blocos sólidos | `createTileMap`, `moveAndCollide` |
| Câmera | `createCamera`: `follow`, `shake`, `draw` |
| Acaso | `createRandom(semente)`: `next`, `range`, `int`, `pick`, `shuffle` |

Ações que já existem: `left`, `right`, `up`, `down` (setas e WASD), `confirm` (Enter, Espaço, A) e `cancel` (Escape, Backspace, B). Botões do controle: `confirm`, `cancel`, `menu`, `up`, `down`, `left`, `right`, `shoulder_l`, `shoulder_r`.

**Formas:** retângulo é `{ x, y, w, h }` pelo canto superior esquerdo; círculo é `{ x, y, r }` pelo centro.

## Fluxo

1. Confirme que o HTML carrega `./vendor/ogv-kit.js` **antes** de `./main.js`.
2. Escolha `width` e `height`: 640 × 360 para jogo deitado, 480 × 720 em pé, 720 × 720 para tabuleiros. O kit amplia e põe faixas; nunca use `innerWidth`.
3. Declare só ações novas; as padrão continuam valendo.
4. Imagens, sons e JSON vão em `assets`, com caminhos a partir da raiz. Quando a primeira cena entra, tudo está carregado. Exemplos em [entrada-e-recursos.md](references/entrada-e-recursos.md).
5. Mudou o formato do save? Aumente `version` e escreva `migrate(data, fromVersion)`.

## Erros comuns

- **`pressed` em `render`.** Só vale durante o `update`.
- **Uma tecla em duas ações.** Espaço já é `confirm`. Se `jump` também usa Espaço, não trate as duas na mesma cena.
- **Tratar `moveAndCollide` como teste.** Ele **move** o corpo e devolve os lados tocados. Não some a velocidade antes. O corpo precisa de `w` e `h`.
- **`camera.follow` com círculo.** O alvo precisa de `w` e `h`; sem eles a posição vira `NaN`.
- **Esperar `tweens` depois de trocar de cena.** A troca cancela todos.
- **`() =>` com `this`.** Em cenas que guardam estado em `this`, use `update(game, dt) {}`.
- **`circlesOverlap` com retângulo.** Não há função mista: use a caixa do círculo com `rectsOverlap`.
- **Fechar o `ctx` pela metade.** Todo `save()` precisa de `restore()`. Restaure `globalAlpha` e `textAlign`.
- **Usar `game` antes de existir.** Dentro das cenas, prefira o parâmetro `game`.
- **`ctx.shadowBlur` e `filter`** a cada quadro: muito lentos em celulares.
- **Salvar a cada ponto.** Salve no fim da partida ou da fase; o kit também grava ao pausar.

## Aceite

- [ ] Existe uma só chamada a `createGame` e a `start()`.
- [ ] Todo nome tirado de `OGVKit` está em [api.md](references/api.md).
- [ ] `render` não altera o estado do jogo.
- [ ] `ogv test` termina com `OK`, e o teste de `ogv-testing` passa.
