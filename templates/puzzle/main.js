const { createGame, createRandom, pointInRect } = OGVKit;

const SIZE = 720;
const GRID = 5;
const CELL = 100;
const GAP = 12;
const LEFT = (SIZE - GRID * CELL - (GRID - 1) * GAP) / 2;
const TOP = 120;

const cellRect = (index) => ({
  x: LEFT + (index % GRID) * (CELL + GAP),
  y: TOP + Math.floor(index / GRID) * (CELL + GAP),
  w: CELL,
  h: CELL,
});

/** Inverte uma luz e as vizinhas de cima, de baixo e dos lados. */
function toggle(lights, index) {
  const column = index % GRID;
  const row = Math.floor(index / GRID);
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const x = column + dx;
    const y = row + dy;
    if (x >= 0 && x < GRID && y >= 0 && y < GRID) lights[y * GRID + x] = !lights[y * GRID + x];
  }
}

/** Parte da solução e joga ao contrário: toda fase tem saída. */
function createLevel(level) {
  const random = createRandom(level * 7919);
  const lights = Array(GRID * GRID).fill(false);
  const cells = random.shuffle(lights.map((_, index) => index)).slice(0, Math.min(3 + level, 14));
  for (const index of cells) toggle(lights, index);
  return lights.some(Boolean) ? lights : createLevel(level + 1000);
}

function text(ctx, value, x, y, size, align = 'center') {
  ctx.fillStyle = '#fdf6e3';
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

const play = {
  enter(game) {
    this.level = game.saves.data.level;
    this.lights = createLevel(this.level);
    this.moves = 0;
    this.cursor = 12;
    this.usingCursor = game.ogv?.input.getActiveMethod() !== 'touch';
    this.solved = false;
  },
  choose(game, index) {
    toggle(this.lights, index);
    this.moves += 1;
    game.audio.tone({ frequency: this.lights[index] ? 520 : 390, type: 'triangle' });
    if (this.lights.some(Boolean)) return;
    this.solved = true;
    game.saves.data.level = this.level + 1;
    game.saves.save();
    game.audio.tone({ frequency: 520, slideTo: 1040, seconds: 0.4, type: 'triangle' });
    game.tweens.after(1.2, () => game.go('play'));
  },
  update(game) {
    const { input } = game;
    if (this.solved) return;
    if (input.pressed('restart')) return game.go('play');

    const column = this.cursor % GRID;
    const row = Math.floor(this.cursor / GRID);
    let next = this.cursor;
    if (input.pressed('left') && column > 0) next -= 1;
    if (input.pressed('right') && column < GRID - 1) next += 1;
    if (input.pressed('up') && row > 0) next -= GRID;
    if (input.pressed('down') && row < GRID - 1) next += GRID;
    if (next !== this.cursor) this.usingCursor = true;
    this.cursor = next;

    if (input.pressed('confirm')) this.choose(game, this.cursor);
    else if (input.pointer.pressed) {
      const index = this.lights.findIndex((_, i) => pointInRect(input.pointer, cellRect(i)));
      if (index >= 0) {
        this.cursor = index;
        this.usingCursor = false;
        this.choose(game, index);
      }
    }
  },
  render(game, ctx) {
    text(ctx, `Fase ${this.level}`, LEFT, 64, 32, 'left');
    text(ctx, `Jogadas: ${this.moves}`, SIZE - LEFT, 64, 24, 'right');
    this.lights.forEach((on, index) => {
      const { x, y, w, h } = cellRect(index);
      ctx.fillStyle = on ? '#ffb703' : '#23395b';
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 16);
      ctx.fill();
      if (this.usingCursor && index === this.cursor && !this.solved) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 5;
        ctx.stroke();
      }
    });
    text(ctx, this.solved ? 'Resolvido!' : 'Apague todas as luzes. R ou B recomeça.', SIZE / 2, 694, 20);
  },
};

const game = createGame({
  canvas: document.getElementById('game'),
  width: SIZE,
  height: SIZE,
  background: '#13233a',
  scenes: { play },
  actions: { restart: { keys: ['KeyR'], gamepad: ['cancel'] } },
  save: { version: 1, defaults: { level: 1 } },
});

game.start();
