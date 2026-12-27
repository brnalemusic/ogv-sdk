const { createGame, createTileMap, moveAndCollide, createCamera, approach } = OGVKit;

const WIDTH = 640;
const HEIGHT = 360;
const TILE = 32;

// # chão   o moeda   ^ espinho   @ início   > saída
// Pulo: até 3 blocos de altura e 5 de distância. Mantenha as fases dentro disso.
const LEVELS = [
  [
    '                                        ',
    '                                        ',
    '                                        ',
    '                                        ',
    '                      o                 ',
    '            o        ###        o       ',
    '           ###               o  ##      ',
    '       o                    ##          ',
    ' @    ##        ^      ^              > ',
    '##########   ############  #############',
    '##########   ############  #############',
  ],
  [
    '                                        ',
    '                                      > ',
    '                                 o   ###',
    '                                ###     ',
    '                         o   ##         ',
    '                    o   ###             ',
    '              o    ###                  ',
    '         o   ###                        ',
    ' @      ###        ^    ^    ^          ',
    '#####   ################################',
    '#####   ################################',
  ],
];

const GRAVITY = 1500;
const JUMP_SPEED = 560;
const RUN_SPEED = 210;
const COYOTE_TIME = 0.09; // ainda pula logo depois de sair da borda
const JUMP_BUFFER = 0.12; // lembra o pulo apertado pouco antes de tocar o chão

let map;
let player;
let start;
let camera;
let coins;

function text(ctx, value, x, y, size, align = 'center') {
  ctx.fillStyle = '#ffffff';
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

const menu = {
  update(game) {
    if (game.input.pressed('jump') || game.input.pressed('confirm') || game.input.pointer.pressed) {
      game.go('play', { level: game.saves.data.level });
    }
  },
  render(game, ctx) {
    text(ctx, '{{name}}', WIDTH / 2, 130, 40);
    text(ctx, 'Setas ou direcional para andar, Espaço ou A para pular', WIDTH / 2, 190, 16);
    text(ctx, `Jogar a fase ${game.saves.data.level + 1}`, WIDTH / 2, 240, 20);
  },
};

const play = {
  enter(game, { level }) {
    this.level = level;
    map = createTileMap(LEVELS[level], { tileSize: TILE, solid: '#' });
    coins = 0;
    for (let row = 0; row < map.rows; row += 1) {
      for (let column = 0; column < map.columns; column += 1) {
        if (map.at(column, row) === '@') start = { x: column * TILE + 4, y: row * TILE + 4 };
      }
    }
    player = { ...start, w: 22, h: 28, vx: 0, vy: 0, coyote: 0, buffer: 0, facing: 1 };
    camera = createCamera({ width: WIDTH, height: HEIGHT }, { reducedMotion: game.reducedMotion });
  },
  respawn(game) {
    Object.assign(player, start, { vx: 0, vy: 0 });
    camera.shake(10);
    game.audio.tone({ frequency: 200, slideTo: 80, seconds: 0.25 });
  },
  update(game, dt) {
    const { input } = game;
    const direction = input.axis('left', 'right');
    if (direction) player.facing = direction;
    player.vx = approach(player.vx, direction * RUN_SPEED, 1800 * dt);

    player.coyote -= dt;
    player.buffer = input.pressed('jump') ? JUMP_BUFFER : player.buffer - dt;
    if (player.buffer > 0 && player.coyote > 0) {
      player.vy = -JUMP_SPEED;
      player.buffer = player.coyote = 0;
      game.audio.tone({ frequency: 320, slideTo: 520 });
    }
    // Soltar o botão cedo faz um pulo menor.
    const gravity = player.vy < 0 && !input.held('jump') ? GRAVITY * 2 : GRAVITY;
    player.vy = Math.min(player.vy + gravity * dt, 800);

    const contacts = moveAndCollide(player, player.vx * dt, player.vy * dt, map);
    if (contacts.left || contacts.right) player.vx = 0;
    if (contacts.up || contacts.down) player.vy = 0;
    if (contacts.down) player.coyote = COYOTE_TIME;

    for (const { column, row, tile } of map.touching(player)) {
      if (tile === 'o') {
        map.set(column, row, ' ');
        coins += 1;
        game.audio.tone({ frequency: 880, slideTo: 1320 });
      } else if (tile === '^' && player.y + player.h > row * TILE + TILE / 2) {
        this.respawn(game);
        break;
      } else if (tile === '>') {
        const next = this.level + 1;
        game.saves.data.level = next < LEVELS.length ? next : 0;
        game.saves.save();
        if (next < LEVELS.length) game.go('play', { level: next });
        else game.go('won');
        break;
      }
    }
    if (player.y > map.rows * TILE + 80) this.respawn(game);
    camera.follow(player, dt, { level: { w: map.columns * TILE, h: map.rows * TILE } });
  },
  render(game, ctx) {
    camera.draw(ctx, () => {
      for (let row = 0; row < map.rows; row += 1) {
        for (let column = 0; column < map.columns; column += 1) {
          const x = column * TILE;
          const y = row * TILE;
          const tile = map.at(column, row);
          if (tile === '#') {
            ctx.fillStyle = map.at(column, row - 1) === '#' ? '#3d5a45' : '#7bc47f';
            ctx.fillRect(x, y, TILE, TILE);
          } else if (tile === 'o') {
            ctx.fillStyle = '#ffd166';
            ctx.beginPath();
            ctx.arc(x + TILE / 2, y + TILE / 2, 8, 0, Math.PI * 2);
            ctx.fill();
          } else if (tile === '^') {
            ctx.fillStyle = '#ef476f';
            ctx.beginPath();
            ctx.moveTo(x + 4, y + TILE);
            ctx.lineTo(x + TILE / 2, y + 12);
            ctx.lineTo(x + TILE - 4, y + TILE);
            ctx.fill();
          } else if (tile === '>') {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(x + 6, y - TILE, 4, TILE * 2);
            ctx.fillStyle = '#ef476f';
            ctx.fillRect(x + 10, y - TILE, 20, 14);
          }
        }
      }
      ctx.fillStyle = '#4cc9f0';
      ctx.fillRect(player.x, player.y, player.w, player.h);
      ctx.fillStyle = '#0b1026';
      ctx.fillRect(player.x + (player.facing > 0 ? 14 : 4), player.y + 8, 4, 6);
    });
    text(ctx, `Fase ${this.level + 1}   Moedas: ${coins}`, 16, 22, 16, 'left');
  },
};

const won = {
  update(game) {
    if (game.time > 0.5 && (game.input.pressed('confirm') || game.input.pointer.pressed)) game.go('menu');
  },
  render(game, ctx) {
    text(ctx, 'Você chegou ao fim!', WIDTH / 2, 160, 36);
    text(ctx, 'Enter, A ou toque para voltar', WIDTH / 2, 215, 18);
  },
};

const game = createGame({
  canvas: document.getElementById('game'),
  width: WIDTH,
  height: HEIGHT,
  background: '#1b2a4a',
  scenes: { menu, play, won },
  actions: { jump: { keys: ['Space', 'ArrowUp', 'KeyW'], gamepad: ['confirm'] } },
  touch: [
    { action: 'left', label: '←', side: 'left' },
    { action: 'right', label: '→', side: 'left' },
    { action: 'jump', label: 'Pular', side: 'right' },
  ],
  save: { version: 1, defaults: { level: 0 } },
});

game.start();
