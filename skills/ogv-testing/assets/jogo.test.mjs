// Copie para tests/jogo.test.mjs, na pasta do jogo, e rode: node --test
// Funciona com jogos de canvas feitos com o kit. Ajuste só as constantes e acrescente as regras do seu jogo.
import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createTestStorage, openTestGame } from '@brnalemusic/ogv-sdk/testing';

const folder = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ACTIONS = ['left', 'confirm', 'right', 'up', 'confirm', 'down'];
/** Um ponto da primeira tela que reage ao toque, como o botão Jogar, em unidades do jogo. */
const TOUCH = { x: 320, y: 180 };

/** Alterna os botões do controle. `run` falha sozinho se o jogo parar com um erro. */
const mash = (game) => (frame) => {
  if (frame % 12 === 0) game.runtime.gamepad(ACTIONS[(frame / 12) % ACTIONS.length]);
};

test('abre, desenha algo e avisa que está pronto', async () => {
  const game = await openTestGame(folder);
  await game.run(0.5);
  assert.equal(game.runtime.state, 'running');
  assert(game.texts.length > 0, 'a primeira tela precisa dizer algo');
  game.close();
});

test('um minuto de botões ao acaso não quebra o jogo, em três partidas diferentes', async () => {
  for (const seed of [1, 2, 3]) {
    const game = await openTestGame(folder, { seed });
    await game.run(60, mash(game));
    game.close();
  }
});

test('começa com um toque', async () => {
  const game = await openTestGame(folder, { viewport: { width: 390, height: 844 } });
  await game.run(1); // se o menu espera antes de aceitar a entrada, dê tempo a ele
  const before = game.texts.join();
  game.pointer(TOUCH.x, TOUCH.y);
  await game.run(0.2);
  assert.notEqual(game.texts.join(), before, 'o toque precisa mudar a tela');
  game.close();
});

test('a pausa do console congela a partida', async () => {
  const game = await openTestGame(folder);
  game.runtime.gamepad('confirm');
  await game.run(1);
  const before = game.texts.join();
  game.runtime.pause();
  await game.run(3);
  assert.equal(game.texts.join(), before);
  game.runtime.resume();
  await game.run(1, mash(game));
  game.close();
});

test('joga até o fim sem a permissão de salvar', async () => {
  const game = await openTestGame(folder, { granted: [] });
  await game.run(30, mash(game));
  game.close();
});

test('abre de novo com o save anterior', async () => {
  const storage = createTestStorage();
  const first = await openTestGame(folder, { storage });
  await first.run(30, mash(first));
  first.runtime.pause(); // o kit grava ao pausar
  await first.run(0.1);
  first.close();
  const second = await openTestGame(folder, { storage });
  await second.run(1, mash(second));
  second.close();
});
