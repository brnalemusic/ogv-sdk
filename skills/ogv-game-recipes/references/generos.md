# Receitas por gênero

Complementa [receitas.md](receitas.md). Aqui a base já tem menu, pausa do jogador, fim e recorde. Copie a base inteira para `main.js` e acrescente **no fim** os sistemas do seu gênero, na ordem em que devem ser desenhados.

## Base

Cada sistema tem `reset`, `update` e `render`, todos opcionais. `finish(points)` encerra a partida.

```js main.js
const { createGame, createRandom, clamp, approach, circlesOverlap, rectsOverlap, pointInRect, createTileMap, moveAndCollide } = OGVKit;

const WIDTH = 640;
const HEIGHT = 360;
const TITLE = 'Meu Jogo';
const random = createRandom();
const systems = [];
let paused = false;

function text(ctx, value, x, y, size = 20, align = 'center', color = '#ffffff') {
  ctx.fillStyle = color;
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

const accept = (input) => input.pressed('confirm') || input.pointer.pressed;

const scenes = {
  menu: {
    update(game) {
      if (accept(game.input)) game.go('play');
    },
    render(game, ctx) {
      text(ctx, TITLE, WIDTH / 2, 130, 44);
      text(ctx, 'Enter, A ou toque para jogar', WIDTH / 2, 200);
      text(ctx, `Recorde: ${game.saves.data.best}`, WIDTH / 2, 236);
    },
  },
  play: {
    enter(game) {
      paused = false;
      for (const system of systems) system.reset?.(game);
    },
    update(game, dt) {
      if (game.input.pressed('pause')) paused = !paused;
      if (paused) return;
      for (const system of systems) system.update?.(game, dt);
    },
    render(game, ctx) {
      for (const system of systems) system.render?.(game, ctx);
      if (!paused) return;
      ctx.fillStyle = '#000000aa';
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      text(ctx, 'Pausado', WIDTH / 2, HEIGHT / 2, 36);
    },
  },
  over: {
    enter(game, { points }) {
      this.points = points;
      this.record = points > game.saves.data.best;
      if (!this.record) return;
      game.saves.data.best = points;
      game.saves.save();
    },
    update(game) {
      // A espera evita recomeçar com o botão que ainda estava sendo apertado.
      if (game.time > 0.5 && accept(game.input)) game.go('play');
    },
    render(game, ctx) {
      text(ctx, this.record ? 'Novo recorde!' : 'Fim de jogo', WIDTH / 2, 130, 40);
      text(ctx, `Pontos: ${this.points}`, WIDTH / 2, 190, 26);
      text(ctx, 'Enter, A ou toque para tentar de novo', WIDTH / 2, 236);
    },
  },
};

const game = createGame({
  canvas: document.getElementById('game'),
  width: WIDTH,
  height: HEIGHT,
  scenes,
  first: 'menu',
  actions: { pause: { keys: ['KeyP'], gamepad: ['menu'] } },
  save: { version: 1, defaults: { best: 0 } },
});

const finish = (points) => game.go('over', { points });
addEventListener('load', () => game.start());
```

## Tiro com ondas, vidas e invencibilidade

Cada onda só começa quando a anterior termina, e fica maior. Depois de um golpe, 1,2 segundo de invencibilidade evita perder duas vidas de uma vez.

```js atirador
const ship = { x: 60, y: HEIGHT / 2, r: 12 };
let shots = [];
let foes = [];
let points = 0;
let lives = 3;
let wave = 0;

systems.push({
  reset() {
    Object.assign(ship, { x: 60, y: HEIGHT / 2 });
    shots = [];
    foes = [];
    points = wave = 0;
    lives = 3;
    this.reload = this.safe = 0;
  },
  update(game, dt) {
    const { input } = game;
    ship.y = clamp(ship.y + input.axis('up', 'down') * 260 * dt, ship.r, HEIGHT - ship.r);
    if (input.pointer.down) ship.y = approach(ship.y, clamp(input.pointer.y, ship.r, HEIGHT - ship.r), 260 * dt);

    this.reload -= dt;
    this.safe -= dt;
    if ((input.held('confirm') || input.pointer.down) && this.reload <= 0) {
      this.reload = 0.2;
      shots.push({ x: ship.x + ship.r, y: ship.y, r: 4 });
      game.audio.tone({ frequency: 700, slideTo: 420, seconds: 0.07, volume: 0.08 });
    }

    if (!foes.length) {
      wave += 1;
      for (let i = 0; i < 3 + wave; i += 1) {
        foes.push({ x: WIDTH + 30 + i * 46, y: random.range(30, HEIGHT - 30), r: 13, life: 1 + Math.floor(wave / 4), speed: 60 + wave * 8 });
      }
    }

    for (const shot of shots) shot.x += 520 * dt;
    for (const foe of foes) {
      foe.x -= foe.speed * dt;
      const shot = shots.find((item) => !item.used && circlesOverlap(item, foe));
      if (shot) {
        shot.used = true;
        foe.life -= 1;
        if (foe.life <= 0) points += 10;
      }
      const escaped = foe.x < -foe.r;
      if (escaped || circlesOverlap(foe, ship)) {
        foe.life = 0;
        if (this.safe <= 0) {
          lives -= 1;
          this.safe = 1.2;
          game.audio.tone({ frequency: 200, slideTo: 60, seconds: 0.3, type: 'sawtooth' });
        }
      }
    }
    // Marque durante o laço e remova depois: apagar no meio pula elementos.
    shots = shots.filter((shot) => !shot.used && shot.x < WIDTH + 10);
    foes = foes.filter((foe) => foe.life > 0);
    if (lives <= 0) finish(points);
  },
  render(game, ctx) {
    ctx.fillStyle = '#ffd166';
    for (const { x, y } of shots) ctx.fillRect(x - 5, y - 2, 10, 4);
    ctx.fillStyle = '#ef476f';
    for (const { x, y, r } of foes) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = this.safe > 0 ? 0.45 : 1;
    ctx.fillStyle = '#4cc9f0';
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, ship.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    text(ctx, `Onda ${wave}   Pontos ${points}   Vidas ${lives}`, 14, 20, 16, 'left');
  },
});
```

## Grade com cursor, toque e desfazer

Serve para trocar peças, marcar casas ou posicionar unidades. O estado é um vetor simples, então desfazer é guardar cópias.

```js grade
const COLUMNS = 6;
const ROWS = 5;
const CELL = 52;
const COLORS = ['#ef476f', '#ffd166', '#06d6a0', '#4cc9f0'];
const LEFT = (WIDTH - COLUMNS * CELL) / 2;
const TOP = 62;
let board = [];
let history = [];

const cellAt = (index) => ({ x: LEFT + (index % COLUMNS) * CELL, y: TOP + Math.floor(index / COLUMNS) * CELL, w: CELL, h: CELL });

/** Casas vizinhas da mesma cor, a partir de uma. */
function group(start) {
  const found = new Set([start]);
  const pending = [start];
  while (pending.length) {
    const index = pending.pop();
    const column = index % COLUMNS;
    const near = [index - COLUMNS, index + COLUMNS];
    if (column > 0) near.push(index - 1);
    if (column < COLUMNS - 1) near.push(index + 1);
    for (const next of near) {
      if (next < 0 || next >= board.length || found.has(next) || board[next] !== board[start]) continue;
      found.add(next);
      pending.push(next);
    }
  }
  return [...found];
}

/** As peças de cima caem nos espaços. */
function settle() {
  for (let column = 0; column < COLUMNS; column += 1) {
    const kept = [];
    for (let row = ROWS - 1; row >= 0; row -= 1) {
      const value = board[row * COLUMNS + column];
      if (value !== null) kept.push(value);
    }
    for (let row = ROWS - 1; row >= 0; row -= 1) board[row * COLUMNS + column] = kept.shift() ?? null;
  }
}

const hasMove = () => board.some((value, index) => value !== null && group(index).length > 1);

systems.push({
  reset() {
    board = Array.from({ length: COLUMNS * ROWS }, () => random.int(0, COLORS.length - 1));
    history = [];
    this.cursor = 0;
    this.points = 0;
  },
  choose(game, index) {
    if (board[index] === null) return;
    const cells = group(index);
    if (cells.length < 2) return game.audio.tone({ frequency: 160, seconds: 0.08 });
    history.push({ board: [...board], points: this.points });
    for (const cell of cells) board[cell] = null;
    this.points += cells.length ** 2;
    settle();
    game.audio.tone({ frequency: 440 + cells.length * 40, slideTo: 880 });
    if (!hasMove()) finish(this.points);
  },
  update(game) {
    const { input } = game;
    const column = this.cursor % COLUMNS;
    const row = Math.floor(this.cursor / COLUMNS);
    const move = (negative, positive) => Number(input.pressed(positive)) - Number(input.pressed(negative));
    this.cursor =
      clamp(row + move('up', 'down'), 0, ROWS - 1) * COLUMNS + clamp(column + move('left', 'right'), 0, COLUMNS - 1);
    if (input.pressed('cancel') && history.length) ({ board, points: this.points } = history.pop());
    if (input.pressed('confirm')) this.choose(game, this.cursor);
    else if (input.pointer.pressed) {
      const index = board.findIndex((_, i) => pointInRect(input.pointer, cellAt(i)));
      if (index >= 0) this.choose(game, (this.cursor = index));
    }
  },
  render(game, ctx) {
    board.forEach((value, index) => {
      const { x, y, w, h } = cellAt(index);
      if (value !== null) {
        ctx.fillStyle = COLORS[value];
        ctx.fillRect(x + 3, y + 3, w - 6, h - 6);
        // A cor não pode ser a única diferença entre as peças.
        text(ctx, '●■▲◆'[value], x + w / 2, y + h / 2, 20, 'center', '#00000088');
      }
      if (index !== this.cursor) return;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
    });
    text(ctx, `Pontos ${this.points}`, LEFT, 34, 18, 'left');
    text(ctx, 'B ou Backspace desfaz', WIDTH - LEFT, 34, 14, 'right');
  },
});
```

## Direção por deslize

Para jogos em que cada gesto é um passo, como cobrinha e labirintos. O deslize vira a mesma direção do teclado e do controle.

```js deslize
const STEP = 0.12;
const SIZE = 20;
let snake = [];
let fruit = null;

const freeCell = () => {
  let cell;
  do cell = { x: random.int(0, WIDTH / SIZE - 1), y: random.int(0, HEIGHT / SIZE - 1) };
  while (snake.some((part) => part.x === cell.x && part.y === cell.y));
  return cell;
};

systems.push({
  reset() {
    snake = [{ x: 8, y: 9 }, { x: 7, y: 9 }, { x: 6, y: 9 }];
    fruit = freeCell();
    this.direction = { x: 1, y: 0 };
    this.queue = [];
    this.wait = STEP;
    this.start = null;
  },
  turn(x, y) {
    const last = this.queue.at(-1) ?? this.direction;
    // Ignora a volta de 180 graus e guarda no máximo duas curvas.
    if (this.queue.length < 2 && (x !== 0) !== (last.x !== 0)) this.queue.push({ x, y });
  },
  update(game, dt) {
    const { input } = game;
    if (input.pressed('left')) this.turn(-1, 0);
    if (input.pressed('right')) this.turn(1, 0);
    if (input.pressed('up')) this.turn(0, -1);
    if (input.pressed('down')) this.turn(0, 1);

    const { pointer } = input;
    if (pointer.pressed) this.start = { x: pointer.x, y: pointer.y };
    if (this.start) {
      const dx = pointer.x - this.start.x;
      const dy = pointer.y - this.start.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) > 24) {
        if (Math.abs(dx) > Math.abs(dy)) this.turn(Math.sign(dx), 0);
        else this.turn(0, Math.sign(dy));
        this.start = { x: pointer.x, y: pointer.y };
      }
    }
    // Só depois de medir: um gesto rápido pode terminar neste mesmo passo.
    if (!pointer.down) this.start = null;

    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait += STEP;
    this.direction = this.queue.shift() ?? this.direction;
    const head = { x: snake[0].x + this.direction.x, y: snake[0].y + this.direction.y };
    const outside = head.x < 0 || head.y < 0 || head.x >= WIDTH / SIZE || head.y >= HEIGHT / SIZE;
    const ate = head.x === fruit.x && head.y === fruit.y;
    // A ponta da cauda sai do lugar neste passo, a menos que a cobra cresça.
    const body = ate ? snake : snake.slice(0, -1);
    if (outside || body.some((part) => part.x === head.x && part.y === head.y)) return finish(snake.length - 3);
    snake = [head, ...body];
    if (ate) {
      fruit = freeCell();
      game.audio.tone({ frequency: 660, slideTo: 990 });
    }
  },
  render(game, ctx) {
    ctx.fillStyle = '#ef476f';
    ctx.fillRect(fruit.x * SIZE + 2, fruit.y * SIZE + 2, SIZE - 4, SIZE - 4);
    snake.forEach((part, index) => {
      ctx.fillStyle = index ? '#06d6a0' : '#b7f7df';
      ctx.fillRect(part.x * SIZE + 1, part.y * SIZE + 1, SIZE - 2, SIZE - 2);
    });
  },
});
```

## Pulo na parede, inimigo derrotado por cima e ponto de retorno

`moveAndCollide` só acusa a parede enquanto o corpo anda contra ela. Para saber se há uma ao lado, pergunte ao mapa.

```js ninja
// # bloco   e inimigo   c ponto de retorno   > saída   @ início
const TILE = 24;
const MAP = [
  '##########################',
  '#            #           #',
  '#            #           #',
  '#            #           #',
  '#            #         > #',
  '#            #    ########',
  '#            #    ########',
  '#            #    ########',
  '#            #    ########',
  '#            #    ########',
  '#            #    ########',
  '#                 ########',
  '# @     e   c     ########',
  '##########################',
  '##########################',
];
const hero = { x: 0, y: 0, w: 16, h: 20, vx: 0, vy: 0, wall: 0, ground: false };
let map = null;
let foes = [];

systems.push({
  reset() {
    map = createTileMap(MAP, { tileSize: TILE, solid: '#' });
    foes = [];
    for (let row = 0; row < map.rows; row += 1) {
      for (let column = 0; column < map.columns; column += 1) {
        const tile = map.at(column, row);
        if (tile === '@') this.checkpoint = { x: column * TILE, y: row * TILE };
        if (tile === 'e') foes.push({ x: column * TILE, y: row * TILE + 8, w: 20, h: 16, direction: -1, alive: true });
      }
    }
    this.time = 0;
    this.deaths = 0;
    this.respawn();
  },
  respawn() {
    Object.assign(hero, this.checkpoint, { vx: 0, vy: 0, wall: 0, ground: false });
    this.coyote = this.buffer = this.lock = 0;
  },
  update(game, dt) {
    const { input } = game;
    this.time += dt;
    this.coyote -= dt;
    this.lock -= dt;
    this.buffer = input.pressed('confirm') || input.pressed('up') ? 0.12 : this.buffer - dt;

    // Logo depois do pulo na parede o comando fica preso, ou o jogador voltaria a ela.
    if (this.lock <= 0) hero.vx = approach(hero.vx, input.axis('left', 'right') * 200, 1800 * dt);

    const solidAt = (x) => [hero.y + 2, hero.y + hero.h - 2].some((y) => map.isSolid(Math.floor(x / TILE), Math.floor(y / TILE)));
    hero.wall = solidAt(hero.x - 1) ? -1 : solidAt(hero.x + hero.w + 1) ? 1 : 0;

    if (this.buffer > 0 && this.coyote > 0) {
      hero.vy = -480;
      this.buffer = this.coyote = 0;
      game.audio.tone({ frequency: 320, slideTo: 520 });
    } else if (this.buffer > 0 && hero.wall && !hero.ground) {
      hero.vy = -460;
      hero.vx = -hero.wall * 230;
      this.lock = 0.16;
      this.buffer = 0;
      game.audio.tone({ frequency: 420, slideTo: 640 });
    }

    const rising = hero.vy < 0 && (input.held('confirm') || input.held('up'));
    const sliding = hero.vy > 0 && hero.wall && input.axis('left', 'right') === hero.wall;
    hero.vy = Math.min(hero.vy + (rising ? 1400 : 2400) * dt, sliding ? 90 : 700);

    const bottom = hero.y + hero.h;
    const hit = moveAndCollide(hero, hero.vx * dt, hero.vy * dt, map);
    if (hit.left || hit.right) hero.vx = 0;
    if (hit.up || hit.down) hero.vy = 0;
    hero.ground = hit.down;
    if (hit.down) this.coyote = 0.09;

    for (const foe of foes) {
      const ahead = Math.floor((foe.direction > 0 ? foe.x + foe.w + 1 : foe.x - 1) / TILE);
      const row = Math.floor((foe.y + foe.h / 2) / TILE);
      if (map.isSolid(ahead, row) || !map.isSolid(ahead, row + 1)) foe.direction *= -1;
      foe.x += foe.direction * 40 * dt;
      if (!rectsOverlap(hero, foe)) continue;
      // Conta como pisão se os pés vinham de cima, e não pela posição final.
      if (hero.vy > 0 && bottom <= foe.y + 8) {
        foe.alive = false;
        hero.vy = -320;
        game.audio.tone({ frequency: 240, slideTo: 90 });
      } else {
        this.deaths += 1;
        return this.respawn();
      }
    }
    foes = foes.filter((foe) => foe.alive);

    for (const { column, row, tile } of map.touching(hero)) {
      if (tile === 'c') this.checkpoint = { x: column * TILE, y: row * TILE };
      if (tile === '>') return finish(Math.max(1, Math.round(600 - this.time * 10)));
    }
  },
  render(game, ctx) {
    for (let row = 0; row < map.rows; row += 1) {
      for (let column = 0; column < map.columns; column += 1) {
        const tile = map.at(column, row);
        const color = { '#': '#3d5a80', c: '#ffd166', '>': '#06d6a0' }[tile];
        if (!color) continue;
        ctx.fillStyle = color;
        if (tile === '#') ctx.fillRect(column * TILE, row * TILE, TILE, TILE);
        else ctx.fillRect(column * TILE + 9, row * TILE, 6, TILE);
      }
    }
    ctx.fillStyle = '#ef476f';
    for (const { x, y, w, h } of foes) ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#f59e6c';
    ctx.fillRect(hero.x, hero.y, hero.w, hero.h);
    text(ctx, `${this.time.toFixed(1)} s`, WIDTH - 8, 12, 14, 'right');
  },
});
```

No celular, passe `touch` a `createGame` com `left`, `right` e `confirm` (rótulo "Pular"). Para guardar o melhor tempo, compare como na receita seguinte: menor é melhor, e `undefined` quer dizer sem recorde.

### Um robô que termina a fase

Decida a cada quadro pelo que o jogo sabe. Se ele termina, a fase é possível; se ele também termina **sem** pulo na parede, a parede não serve para nada.

```js robo
let direction = 'right';
await game.run(30, () => {
  game.key('Space', false);
  if (game.read('game.scene') !== 'play') return; // terminou
  const { x, wall, ground, foe } = game.read('({ x: hero.x, wall: hero.wall, ground: hero.ground, foe: foes[0]?.x ?? 9999 })');
  // O robô conhece a fase: só escala depois da entrada do poço.
  const inShaft = x > 336;
  const touching = inShaft && wall === (direction === 'right' ? 1 : -1);
  const foeAhead = foe > x && foe - x < 60;
  if (ground && (touching || foeAhead)) game.key('Space', true);
  else if (!ground && touching) {
    game.key('Space', true);
    direction = direction === 'right' ? 'left' : 'right';
  } else if (!ground) game.key('Space', true);
  if (ground) direction = 'right';
  game.key('ArrowRight', direction === 'right');
  game.key('ArrowLeft', direction === 'left');
});
```

`run` chama a função **antes** de cada passo de 1/60 de segundo.

## Empurrar caixas, com fases e recorde por fase

Um quebra-cabeça sem derrota: vence quem termina, e o recorde é o **menor** número de passos. As regras ficam em funções puras, para o teste provar que toda fase tem solução.

```js empurrar
// # parede   . alvo   $ caixa   @ jogador   * caixa no alvo
const LEVELS = [
  ['######', '#    #', '# @$.#', '#    #', '######'],
  ['#######', '#  .  #', '# $$  #', '# @ . #', '#     #', '#######'],
];
const MOVES = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };

function parseLevel(rows) {
  const level = { walls: new Set(), goals: new Set(), boxes: [], player: null, columns: rows[0].length, rows: rows.length };
  rows.forEach((row, y) =>
    [...row].forEach((tile, x) => {
      const at = `${x},${y}`;
      if (tile === '#') level.walls.add(at);
      if (tile === '.' || tile === '*') level.goals.add(at);
      if (tile === '$' || tile === '*') level.boxes.push(at);
      if (tile === '@') level.player = at;
    })
  );
  return level;
}

/** Devolve a posição nova, ou null se o movimento não é possível. Nunca altera a atual. */
function push(level, state, [dx, dy]) {
  const [x, y] = state.player.split(',').map(Number);
  const next = `${x + dx},${y + dy}`;
  if (level.walls.has(next)) return null;
  if (!state.boxes.includes(next)) return { player: next, boxes: state.boxes };
  const beyond = `${x + dx * 2},${y + dy * 2}`;
  if (level.walls.has(beyond) || state.boxes.includes(beyond)) return null;
  return { player: next, boxes: state.boxes.map((box) => (box === next ? beyond : box)) };
}

const isSolved = (level, state) => state.boxes.every((box) => level.goals.has(box));

systems.push({
  index: 0,
  reset(game) {
    game.saves.data.steps ??= {}; // recorde por fase
    this.open();
  },
  open() {
    this.level = parseLevel(LEVELS[this.index]);
    this.state = { player: this.level.player, boxes: this.level.boxes };
    this.history = [];
    this.wait = 0;
    this.start = null;
  },
  move(game, name) {
    const next = push(this.level, this.state, MOVES[name]);
    if (!next) return game.audio.tone({ frequency: 140, seconds: 0.05 });
    this.history.push(this.state);
    this.state = next;
    if (!isSolved(this.level, next)) return;
    const { steps } = game.saves.data;
    const best = steps[this.index];
    // Sem recorde ainda, qualquer resultado vale; depois, só um menor.
    if (best === undefined || this.history.length < best) steps[this.index] = this.history.length;
    game.saves.save();
    game.audio.tone({ frequency: 520, slideTo: 1040, seconds: 0.3 });
    this.index += 1;
    if (this.index < LEVELS.length) this.open();
    else {
      this.index = 0;
      finish(LEVELS.length);
    }
  },
  update(game, dt) {
    const { input } = game;
    if (input.pressed('cancel') && this.history.length) this.state = this.history.pop();
    if (input.pressed('confirm')) return this.open();
    // Um passo ao apertar; segurando, repete depois de uma espera.
    this.wait -= dt;
    for (const name of Object.keys(MOVES)) {
      if (!input.pressed(name) && !(input.held(name) && this.wait <= 0)) continue;
      this.wait = input.pressed(name) ? 0.28 : 0.12;
      return this.move(game, name);
    }
    const { pointer } = input;
    if (pointer.pressed) this.start = { x: pointer.x, y: pointer.y };
    if (!this.start) return;
    const dx = pointer.x - this.start.x;
    const dy = pointer.y - this.start.y;
    if (!pointer.down) this.start = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    this.start = pointer.down ? { x: pointer.x, y: pointer.y } : null;
    this.move(game, Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down');
  },
  render(game, ctx) {
    const size = Math.floor(Math.min((WIDTH - 40) / this.level.columns, (HEIGHT - 90) / this.level.rows));
    const left = (WIDTH - size * this.level.columns) / 2;
    const cell = (at, color, inset) => {
      const [x, y] = at.split(',').map(Number);
      ctx.fillStyle = color;
      ctx.fillRect(left + x * size + inset, 50 + y * size + inset, size - inset * 2, size - inset * 2);
    };
    for (const at of this.level.walls) cell(at, '#3d4b6b', 0);
    for (const at of this.level.goals) cell(at, '#ffd166', size * 0.36);
    // No alvo, a caixa muda de cor e de tamanho.
    for (const at of this.state.boxes) cell(at, this.level.goals.has(at) ? '#06d6a0' : '#c98b5a', size * (this.level.goals.has(at) ? 0.18 : 0.08));
    cell(this.state.player, '#4cc9f0', size * 0.22);
    const best = game.saves.data.steps?.[this.index];
    text(ctx, `Fase ${this.index + 1}/${LEVELS.length}   Passos ${this.history.length}   Melhor ${best ?? '-'}`, WIDTH / 2, 24, 16);
    text(ctx, 'B desfaz, A recomeça, deslize para andar', WIDTH / 2, HEIGHT - 18, 14);
  },
});
```

Para escolher a fase, faça uma cena com uma grade de números (receita "Menu") que muda `index` e chama `game.go('play')`. Libere a próxima quando `steps[fase]` existir.

### Prove que toda fase tem solução

Uma busca em largura devolve o **menor** número de passos, bom também como meta. Ponha no arquivo de testes e jogue a resposta no jogo de verdade:

```js solucao
/** `moves(state)` devolve pares [nome, próximo estado]. Devolve os nomes, ou null se não há saída. */
function solve(start, moves, done, limit = 300000) {
  const key = (state) => `${state.player}|${[...state.boxes].sort().join(' ')}`;
  const seen = new Map([[key(start), null]]);
  let frontier = [start];
  while (frontier.length && seen.size < limit) {
    const following = [];
    for (const state of frontier) {
      if (done(state)) {
        const path = [];
        for (let step = seen.get(key(state)); step; step = seen.get(step.from)) path.unshift(step.name);
        return path;
      }
      for (const [name, next] of moves(state)) {
        if (seen.has(key(next))) continue;
        seen.set(key(next), { name, from: key(state) });
        following.push(next);
      }
    }
    frontier = following;
  }
  return null;
}
```

```js
const level = parseLevel(LEVELS[0]);
const options = (state) => Object.entries(MOVES).map(([name, step]) => [name, push(level, state, step)]).filter(([, next]) => next);
const solution = solve({ player: level.player, boxes: level.boxes }, options, (state) => isSolved(level, state));
```

Depois, para cada nome, `game.runtime.gamepad(nome)` e `await game.run(0.1)`. A mesma ideia serve para qualquer quebra-cabeça: troque `key` e `moves`. Em plataforma, use um robô com um roteiro de teclas.

## Cronômetro e combo

Uma partida de tempo fixo, com multiplicador que cai se o jogador parar. Use com qualquer sistema que chame `score(valor)`.

```js cronometro
const ROUND = 60;
const match = { left: ROUND, points: 0, combo: 1, comboLeft: 0 };

function score(value) {
  match.points += value * match.combo;
  match.combo = Math.min(match.combo + 1, 8);
  match.comboLeft = 2;
}

systems.push({
  reset: () => Object.assign(match, { left: ROUND, points: 0, combo: 1, comboLeft: 0 }),
  update(game, dt) {
    if (game.input.pressed('confirm')) score(10);
    match.left -= dt;
    match.comboLeft -= dt;
    if (match.comboLeft <= 0) match.combo = 1;
    if (match.left <= 0) finish(match.points);
  },
  render(game, ctx) {
    ctx.fillStyle = match.left < 10 ? '#ef476f' : '#ffd166';
    ctx.fillRect(0, 0, WIDTH * (Math.max(match.left, 0) / ROUND), 5);
    text(ctx, `${Math.ceil(match.left)} s`, WIDTH - 14, 26, 20, 'right');
    text(ctx, `${match.points}  x${match.combo}`, 14, 26, 20, 'left');
  },
});
```

Troque a linha do `confirm` pelo evento do seu jogo.

## Diálogo

Texto que aparece aos poucos. O primeiro toque completa a fala; o segundo avança.

```js dialogo
const lines = [
  { who: 'Guarda', say: 'O farol apagou de novo.' },
  { who: 'Lia', say: 'Eu subo. Fique de olho no mar.' },
];

systems.push({
  reset() {
    this.index = 0;
    this.shown = 0;
  },
  update(game, dt) {
    const line = lines[this.index];
    if (!line) return;
    this.shown = Math.min(this.shown + 38 * dt, line.say.length);
    if (!accept(game.input)) return;
    if (this.shown < line.say.length) this.shown = line.say.length;
    else {
      this.index += 1;
      this.shown = 0;
    }
  },
  render(game, ctx) {
    const line = lines[this.index];
    if (!line) return;
    ctx.fillStyle = '#10131fee';
    ctx.fillRect(20, HEIGHT - 110, WIDTH - 40, 90);
    text(ctx, line.who, 40, HEIGHT - 88, 16, 'left', '#ffd166');
    text(ctx, line.say.slice(0, Math.floor(this.shown)), 40, HEIGHT - 54, 20, 'left');
  },
});
```

O canvas não quebra linhas: divida falas longas, ou meça com `ctx.measureText`.
