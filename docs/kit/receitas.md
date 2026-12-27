# Receitas

Cada receita é um **sistema**: um objeto com `reset`, `update` e `render`. Copie a base uma vez e acrescente as que precisar, na ordem em que devem ser desenhadas.

## Base

```js main.js
const { createGame, createRandom, createCamera, createTileMap, moveAndCollide, approach, clamp, circlesOverlap, rectsOverlap, distance } = OGVKit;

const WIDTH = 640;
const HEIGHT = 360;
const random = createRandom();
const systems = [];
const player = { x: 100, y: 100, w: 22, h: 28, vx: 0, vy: 0 };

const game = createGame({
  canvas: document.getElementById('game'),
  width: WIDTH,
  height: HEIGHT,
  actions: { jump: { keys: ['Space'], gamepad: ['confirm'] } },
  save: { version: 1, defaults: { best: 0 } },
  scenes: {
    play: {
      enter: (game) => systems.forEach((system) => system.reset?.(game)),
      update: (game, dt) => systems.forEach((system) => system.update?.(game, dt)),
      render: (game, ctx) => systems.forEach((system) => system.render?.(game, ctx)),
    },
  },
});
addEventListener('load', () => game.start());
```

## Plataforma com pulo justo

Duas tolerâncias fazem o pulo parecer certo: ele ainda funciona logo depois da borda e é lembrado se o botão vier um pouco cedo.

```js
const level = createTileMap(
  [
    '                        ',
    '                        ',
    '            ###         ',
    '                        ',
    '      ###          ###  ',
    '                        ',
    '########################',
  ],
  { tileSize: 32, solid: '#' }
);

systems.push({
  reset() {
    Object.assign(player, { x: 40, y: 100, vx: 0, vy: 0 });
    this.coyote = this.buffer = 0;
  },
  update(game, dt) {
    player.vx = approach(player.vx, game.input.axis('left', 'right') * 210, 1800 * dt);
    this.coyote -= dt;
    this.buffer = game.input.pressed('jump') ? 0.12 : this.buffer - dt;
    if (this.buffer > 0 && this.coyote > 0) {
      player.vy = -560;
      this.buffer = this.coyote = 0;
    }
    const rising = player.vy < 0 && game.input.held('jump');
    player.vy = Math.min(player.vy + (rising ? 1500 : 3000) * dt, 800);
    const hit = moveAndCollide(player, player.vx * dt, player.vy * dt, level);
    if (hit.left || hit.right) player.vx = 0;
    if (hit.up || hit.down) player.vy = 0;
    if (hit.down) this.coyote = 0.09;
  },
  render(game, ctx) {
    ctx.fillStyle = '#7bc47f';
    for (let row = 0; row < level.rows; row += 1) {
      for (let column = 0; column < level.columns; column += 1) {
        if (level.isSolid(column, row)) ctx.fillRect(column * 32, row * 32, 32, 32);
      }
    }
    ctx.fillStyle = '#4cc9f0';
    ctx.fillRect(player.x, player.y, player.w, player.h);
  },
});
```

`moveAndCollide` resolve um eixo de cada vez e nunca atravessa um bloco, mesmo em alta velocidade.

## Câmera que segue e treme

```js
const world = { w: 1600, h: HEIGHT };
const camera = createCamera({ width: WIDTH, height: HEIGHT }, { reducedMotion: game.reducedMotion });

systems.push({
  update(game, dt) {
    camera.follow(player, dt, { level: world });
    if (game.input.pressed('cancel')) camera.shake(8);
  },
  render(game, ctx) {
    camera.draw(ctx, () => {
      ctx.fillStyle = '#ffffff33';
      for (let x = 0; x < world.w; x += 100) ctx.fillRect(x, 0, 2, world.h);
    });
  },
});
```

Tudo o que pertence ao mundo é desenhado dentro de `camera.draw`. O placar fica fora. Com `reducedMotion`, `shake` não faz nada.

## Partículas

```js
let particles = [];

function burst(x, y, color, amount = 14) {
  if (game.reducedMotion) return;
  for (let i = 0; i < amount; i += 1) {
    const angle = random.range(0, Math.PI * 2);
    const speed = random.range(40, 180);
    particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1, color });
  }
}

systems.push({
  reset: () => (particles = []),
  update(game, dt) {
    if (game.input.pressed('confirm')) burst(player.x, player.y, '#ffd166');
    for (const p of particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 300 * dt;
      p.life -= dt * 1.6;
    }
    particles = particles.filter((p) => p.life > 0).slice(-300);
  },
  render(game, ctx) {
    for (const p of particles) {
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
  },
});
```

O limite de 300 evita que uma sequência de explosões derrube o desempenho.

## Inimigo que patrulha e persegue

```js
let enemies = [];

systems.push({
  reset() {
    enemies = [{ x: 420, y: 160, w: 24, h: 24, home: 420, direction: 1 }];
  },
  update(game, dt) {
    for (const enemy of enemies) {
      const near = distance(enemy, player) < 140;
      if (near) enemy.direction = Math.sign(player.x - enemy.x) || 1;
      else if (Math.abs(enemy.x - enemy.home) > 80) enemy.direction = Math.sign(enemy.home - enemy.x);
      enemy.x += enemy.direction * (near ? 110 : 50) * dt;
      if (rectsOverlap(enemy, player)) game.go('play');
    }
  },
  render(game, ctx) {
    ctx.fillStyle = '#ef476f';
    for (const enemy of enemies) ctx.fillRect(enemy.x, enemy.y, enemy.w, enemy.h);
  },
});
```

A diferença de velocidade entre patrulha e perseguição já avisa o jogador do perigo. Um pequeno atraso antes de perseguir deixa o encontro mais justo.

## Menu para teclado, controle e toque

```js
const items = ['Jogar', 'Opções', 'Sair'];

systems.push({
  reset() {
    this.index = 0;
    this.chosen = null;
  },
  update(game) {
    const { input } = game;
    if (input.pressed('down')) this.index = (this.index + 1) % items.length;
    if (input.pressed('up')) this.index = (this.index + items.length - 1) % items.length;
    let choose = input.pressed('confirm');
    if (input.pointer.pressed) {
      const row = Math.floor((input.pointer.y - 120) / 48);
      if (items[row]) {
        this.index = row;
        choose = true;
      }
    }
    if (choose) this.chosen = items[this.index];
    if (this.chosen === 'Sair') game.ogv?.lifecycle.requestExit();
  },
  render(game, ctx) {
    ctx.font = '600 24px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    items.forEach((label, index) => {
      ctx.fillStyle = index === this.index ? '#ffd166' : '#ffffff';
      ctx.fillText(`${index === this.index ? '›' : ' '} ${label}`, 60, 144 + index * 48);
    });
  },
});
```

O item atual precisa ser óbvio sem depender só da cor: aqui, o sinal `›` também o marca.

## Placar com recorde

```js
let points = 0;
const shown = { value: 0 };

function addPoints(game, amount) {
  points += amount;
  game.tweens.to(shown, { value: points }, 0.3);
  if (points > game.saves.data.best) game.saves.data.best = points;
}

systems.push({
  reset() {
    points = shown.value = 0;
  },
  update(game) {
    if (game.input.pressed('confirm')) addPoints(game, 10);
  },
  render(game, ctx) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.round(shown.value)}  ·  recorde ${game.saves.data.best}`, WIDTH - 16, 24);
  },
});
```

Chame `game.saves.save()` no fim da partida, não a cada ponto. O kit também grava ao pausar.

## Dificuldade que acompanha o jogador

```js
const difficulty = { level: 0 };

systems.push({
  reset() {
    difficulty.level = 0;
    this.time = 0;
    this.obstacles = [];
    this.next = 1;
  },
  update(game, dt) {
    // Cresce rápido no começo e se estabiliza perto de 1.
    this.time += dt;
    difficulty.level = 1 - Math.exp(-this.time / 45);
    this.next -= dt;
    if (this.next <= 0) {
      this.next = 1.2 - difficulty.level * 0.8;
      this.obstacles.push({ x: WIDTH + 20, y: random.range(40, HEIGHT - 40), r: 14 });
    }
    for (const obstacle of this.obstacles) obstacle.x -= (140 + difficulty.level * 220) * dt;
    this.obstacles = this.obstacles.filter((obstacle) => obstacle.x > -30);
  },
  render(game, ctx) {
    ctx.fillStyle = '#ef7674';
    for (const { x, y, r } of this.obstacles) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  },
});
```

Mexa em uma variável por vez. Se intervalo e velocidade sobem juntos, fica difícil saber o que tornou o jogo injusto.

## Sons com variação

```js
const sounds = {
  coin: (game) => game.audio.tone({ frequency: random.range(840, 920), slideTo: 1320, seconds: 0.12 }),
  jump: (game) => game.audio.tone({ frequency: 320, slideTo: 520, seconds: 0.1 }),
  hurt: (game) => game.audio.tone({ frequency: 220, slideTo: 60, seconds: 0.35, type: 'sawtooth' }),
};

systems.push({
  update(game) {
    if (game.input.pressed('jump')) sounds.jump(game);
  },
});
```

Uma pequena variação de frequência evita que um efeito repetido canse.
