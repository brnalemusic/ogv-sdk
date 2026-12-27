# Tutorial: do init à Loja

Você vai criar **Farol**, um jogo de defesa contra meteoros, e enviá-lo para revisão. São sete partes. O jogo já roda ao fim da primeira, e cada parte acrescenta uma coisa.

## Prepare o projeto

```bash
ogv init farol --template canvas --name "Farol"
ogv dev farol
```

Deixe `ogv dev` rodando. Apague todo o conteúdo de `farol/main.js`: vamos escrevê-lo do zero. O kit de jogo já está em `vendor/ogv-kit.js`.

> [!TIP]
> Acrescente cada bloco abaixo **no fim** de `main.js`, na ordem. O jogo começa no evento `load`, depois que o arquivo inteiro foi lido.

## 1. Uma tela inicial

O jogo tem um tamanho fixo em unidades próprias, 480 × 720, e o kit o ajusta a qualquer tela. Cada **cena** tem `update`, para a lógica, e `render`, para o desenho.

```js main.js
const { createGame, createRandom, circlesOverlap, clamp } = OGVKit;

const WIDTH = 480;
const HEIGHT = 720;
const random = createRandom();
const scenes = {};
const systems = []; // cada parte do jogo entra aqui

function text(ctx, value, x, y, size, align = 'center') {
  ctx.fillStyle = '#fff4d6';
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

scenes.menu = {
  update(game) {
    if (game.input.pressed('fire') || game.input.pointer.pressed) game.go('play');
  },
  render(game, ctx) {
    text(ctx, 'Farol', WIDTH / 2, 260, 64);
    text(ctx, 'Espaço, A ou toque para começar', WIDTH / 2, 340, 22);
    text(ctx, `Recorde: ${game.saves.data.best}`, WIDTH / 2, 390, 22);
  },
};

scenes.play = {
  enter: (game) => systems.forEach((system) => system.reset?.(game)),
  update: (game, dt) => systems.forEach((system) => system.update?.(game, dt)),
  render: (game, ctx) => systems.forEach((system) => system.render?.(game, ctx)),
};

const game = createGame({
  canvas: document.getElementById('game'),
  width: WIDTH,
  height: HEIGHT,
  background: '#101a3a',
  scenes,
  first: 'menu',
  actions: { fire: { keys: ['Space'], gamepad: ['confirm'] } },
  touch: [
    { action: 'left', label: '←', side: 'left' },
    { action: 'right', label: '→', side: 'left' },
    { action: 'fire', label: 'Fogo', side: 'right' },
  ],
  save: { version: 1, defaults: { best: 0 } },
});

addEventListener('load', () => game.start());
```

`actions` dá um nome à intenção. `fire` é a barra de espaço, o botão A do controle ou o botão na tela, e o resto do código só pergunta por `fire`. As ações `left`, `right`, `up`, `down`, `confirm` e `cancel` já existem.

## 2. O farol se move

`dt` é o tempo do passo, em segundos. Multiplicar a velocidade por ele mantém o jogo igual em telas de 60 e 144 Hz.

```js main.js
const lighthouse = { x: WIDTH / 2, y: HEIGHT - 70, r: 22 };

systems.push({
  reset() {
    lighthouse.x = WIDTH / 2;
  },
  update(game, dt) {
    lighthouse.x += game.input.axis('left', 'right') * 360 * dt;
    lighthouse.x = clamp(lighthouse.x, lighthouse.r, WIDTH - lighthouse.r);
  },
  render(game, ctx) {
    ctx.fillStyle = '#fff4d6';
    ctx.fillRect(lighthouse.x - 12, lighthouse.y - 10, 24, 50);
    ctx.fillStyle = '#ffb703';
    ctx.beginPath();
    ctx.arc(lighthouse.x, lighthouse.y - 14, 16, 0, Math.PI * 2);
    ctx.fill();
  },
});
```

Teste com as setas, com o controle simulado do `ogv dev` e com **Celular em pé** no seletor de tela.

## 3. Os tiros

Segurar o botão atira a cada 0,18 segundo. Tiros que saem da tela são descartados.

```js main.js
let shots = [];

systems.push({
  reset() {
    shots = [];
    this.cooldown = 0;
  },
  update(game, dt) {
    this.cooldown -= dt;
    if (game.input.held('fire') && this.cooldown <= 0) {
      this.cooldown = 0.18;
      shots.push({ x: lighthouse.x, y: lighthouse.y - 34, r: 5 });
      game.audio.tone({ frequency: 720, slideTo: 420, seconds: 0.08, volume: 0.06 });
    }
    for (const shot of shots) shot.y -= 620 * dt;
    shots = shots.filter((shot) => shot.y > -20);
  },
  render(game, ctx) {
    ctx.fillStyle = '#ffd166';
    for (const shot of shots) ctx.fillRect(shot.x - 2, shot.y - 9, 4, 18);
  },
});
```

`audio.tone` cria um som sem arquivo. Ele já respeita o volume, o mudo e a pausa do console.

## 4. Os meteoros

O intervalo entre meteoros cai conforme a pontuação sobe. É toda a curva de dificuldade do jogo, em uma linha.

```js main.js
let meteors = [];
let score = 0;

systems.push({
  reset() {
    meteors = [];
    score = 0;
    this.next = 0.6;
  },
  update(game, dt) {
    this.next -= dt;
    if (this.next <= 0) {
      this.next = Math.max(0.28, 1 - score * 0.015);
      const r = random.range(14, 30);
      meteors.push({ x: random.range(r, WIDTH - r), y: -r, r, speed: random.range(110, 170) + score * 2 });
    }
    for (const meteor of meteors) meteor.y += meteor.speed * dt;

    for (const meteor of meteors) {
      const shot = shots.find((item) => circlesOverlap(item, meteor));
      if (!shot) continue;
      shots.splice(shots.indexOf(shot), 1);
      meteor.hit = true;
      score += 1;
      game.audio.tone({ frequency: 180, slideTo: 70, seconds: 0.16, type: 'triangle' });
    }
    meteors = meteors.filter((meteor) => !meteor.hit);

    const lost = meteors.some((meteor) => meteor.y > HEIGHT - 30 || circlesOverlap(meteor, lighthouse));
    if (lost) game.go('over', { score });
  },
  render(game, ctx) {
    ctx.fillStyle = '#ef7674';
    for (const meteor of meteors) {
      ctx.beginPath();
      ctx.arc(meteor.x, meteor.y, meteor.r, 0, Math.PI * 2);
      ctx.fill();
    }
    text(ctx, String(score), WIDTH / 2, 44, 34);
  },
});
```

## 5. Fim de jogo e recorde

`game.saves.data` é um objeto comum. Mude-o e chame `save()`. O kit também grava quando o jogador pausa.

```js main.js
scenes.over = {
  enter(game, result) {
    this.score = result.score;
    this.record = result.score > game.saves.data.best;
    if (this.record) {
      game.saves.data.best = result.score;
      game.saves.save();
    }
  },
  update(game) {
    // A espera evita recomeçar sem querer, com o botão de fogo ainda apertado.
    if (game.time > 0.6 && (game.input.pressed('fire') || game.input.pointer.pressed)) game.go('play');
  },
  render(game, ctx) {
    text(ctx, this.record ? 'Novo recorde!' : 'O farol caiu', WIDTH / 2, 270, 46);
    text(ctx, `Meteoros: ${this.score}`, WIDTH / 2, 335, 28);
    text(ctx, 'Espaço, A ou toque para tentar de novo', WIDTH / 2, 395, 20);
  },
};
```

Faça um recorde, clique em **Reiniciar** no `ogv dev` e confira que ele continua lá.

## 6. Faíscas

Um efeito a mais, e só para quem quer: `game.reducedMotion` diz se o jogador pediu menos movimento.

```js main.js
let sparks = [];

systems.push({
  reset() {
    sparks = [];
    this.seen = 0;
  },
  update(game, dt) {
    if (score > this.seen && !game.reducedMotion) {
      for (let i = 0; i < 10; i += 1) {
        sparks.push({ x: random.range(0, WIDTH), y: 0, vy: random.range(80, 220), life: 0.7 });
      }
    }
    this.seen = score;
    for (const spark of sparks) {
      spark.y += spark.vy * dt;
      spark.life -= dt;
    }
    sparks = sparks.filter((spark) => spark.life > 0);
  },
  render(game, ctx) {
    ctx.fillStyle = '#ffd166';
    for (const { x, y, life } of sparks) {
      ctx.globalAlpha = life;
      ctx.fillRect(x, y, 3, 10);
    }
    ctx.globalAlpha = 1;
  },
});
```

O jogo está completo. Pause, retome, mude o volume e jogue uma partida inteira só com o controle.

## 7. Da pasta à Loja

Abra `manifest.json`. Escolha um `id` que seja só seu, porque ele **não pode mudar** depois da primeira release, e escreva a descrição que os jogadores vão ler.

```json
{
  "id": "seu-estudio.farol",
  "name": "Farol",
  "description": "Proteja o farol de uma chuva de meteoros que não para de acelerar.",
  "developer": { "id": "seu-estudio", "name": "Seu Estúdio" }
}
```

O modelo cria imagens provisórias. Faça uma arte grande, com pelo menos 1680 × 720, e gere os três tamanhos:

```bash
ogv media resize arte.png farol --force
ogv test farol
```

Agora conecte a conta, crie a sua chave de assinatura e envie:

```bash
ogv login
ogv keys new --register
ogv publish farol --notes "Primeira versão" --submit --confirm-review-terms
```

A CLI testa, empacota, assina, envia e confere o pacote no servidor. A última opção confirma os [termos da revisão](https://chatvespera.vercel.app/ogv/docs/publicar/revisao), que leva cerca de 10 dias úteis.

```bash
ogv release status --app seu-estudio.farol
```

> [!IMPORTANT]
> Guarde uma cópia da chave com `ogv keys push`. Ela é cifrada com uma senha que só você conhece.

## O que fazer agora

- Acrescente [câmera, inimigos e partículas](https://chatvespera.vercel.app/ogv/docs/kit/receitas).
- Escreva um [teste automático](https://chatvespera.vercel.app/ogv/docs/testar/testes-automaticos) para a pontuação.
- Prepare a [primeira atualização](https://chatvespera.vercel.app/ogv/docs/operar/versoes).
