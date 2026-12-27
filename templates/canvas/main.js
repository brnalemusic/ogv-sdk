const { createGame, createRandom, circlesOverlap, clamp } = OGVKit;

// O jogo inteiro usa este tamanho; o kit ajusta à tela.
const WIDTH = 960;
const HEIGHT = 540;
const COLORS = { sky: '#0b1026', player: '#ffd166', gem: '#06d6a0', danger: '#ef476f', text: '#f8f9fa' };
const random = createRandom();

function text(ctx, value, x, y, size, align = 'center') {
  ctx.fillStyle = COLORS.text;
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function circle(ctx, { x, y, r }, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

const wantsToStart = (input) => input.pressed('confirm') || input.pointer.pressed;

const menu = {
  update(game) {
    if (wantsToStart(game.input)) game.go('play');
  },
  render(game, ctx) {
    text(ctx, '{{name}}', WIDTH / 2, 200, 56);
    text(ctx, 'Pegue o verde e desvie do vermelho', WIDTH / 2, 268, 24);
    text(ctx, 'Enter, A ou toque para jogar', WIDTH / 2, 340, 24);
    text(ctx, `Recorde: ${game.saves.data.best}`, WIDTH / 2, 392, 22);
  },
};

let player;
let gem;
let dangers;
let score;

const newGem = () => ({ x: random.range(60, WIDTH - 60), y: random.range(90, HEIGHT - 60), r: 14 });

function newDanger() {
  const speed = 140 + score * 8;
  const fromLeft = random.next() < 0.5;
  return {
    x: fromLeft ? -20 : WIDTH + 20,
    y: random.range(80, HEIGHT - 20),
    r: random.range(12, 24),
    vx: fromLeft ? speed : -speed,
  };
}

const play = {
  enter() {
    player = { x: WIDTH / 2, y: HEIGHT / 2, r: 18 };
    gem = newGem();
    dangers = [];
    score = 0;
    this.nextDanger = 1;
  },
  update(game, dt) {
    const { input } = game;
    let dx = input.axis('left', 'right');
    let dy = input.axis('up', 'down');
    // Com mouse ou toque, siga o ponteiro enquanto ele estiver pressionado.
    if (input.pointer.down) {
      dx = input.pointer.x - player.x;
      dy = input.pointer.y - player.y;
    }
    const length = Math.hypot(dx, dy);
    if (length > (input.pointer.down ? 6 : 0)) {
      player.x += (dx / length) * 340 * dt;
      player.y += (dy / length) * 340 * dt;
    }
    player.x = clamp(player.x, player.r, WIDTH - player.r);
    player.y = clamp(player.y, player.r, HEIGHT - player.r);

    if (circlesOverlap(player, gem)) {
      score += 1;
      gem = newGem();
      game.audio.tone({ frequency: 660, slideTo: 990 });
    }

    this.nextDanger -= dt;
    if (this.nextDanger <= 0) {
      dangers.push(newDanger());
      this.nextDanger = Math.max(0.35, 1.1 - score * 0.04);
    }
    for (const danger of dangers) danger.x += danger.vx * dt;
    dangers = dangers.filter((danger) => danger.x > -60 && danger.x < WIDTH + 60);

    if (dangers.some((danger) => circlesOverlap(player, danger))) {
      game.audio.tone({ frequency: 220, slideTo: 60, seconds: 0.4, type: 'sawtooth' });
      game.go('over', { score });
    }
  },
  render(game, ctx) {
    circle(ctx, gem, COLORS.gem);
    for (const danger of dangers) circle(ctx, danger, COLORS.danger);
    circle(ctx, player, COLORS.player);
    text(ctx, `Pontos: ${score}`, 24, 36, 26, 'left');
  },
};

const over = {
  enter(game, result) {
    this.score = result.score;
    this.record = result.score > game.saves.data.best;
    if (this.record) {
      game.saves.data.best = result.score;
      game.saves.save();
    }
  },
  update(game) {
    // Uma pausa curta evita recomeçar sem querer.
    if (game.time > 0.5 && wantsToStart(game.input)) game.go('play');
  },
  render(game, ctx) {
    text(ctx, this.record ? 'Novo recorde!' : 'Fim de jogo', WIDTH / 2, 210, 52);
    text(ctx, `Pontos: ${this.score}`, WIDTH / 2, 280, 30);
    text(ctx, 'Enter, A ou toque para tentar de novo', WIDTH / 2, 350, 24);
  },
};

const game = createGame({
  canvas: document.getElementById('game'),
  width: WIDTH,
  height: HEIGHT,
  background: COLORS.sky,
  scenes: { menu, play, over },
  save: { version: 1, defaults: { best: 0 } },
});

game.start();
