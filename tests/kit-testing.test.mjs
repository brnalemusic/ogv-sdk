import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import * as kit from '../dist/kit/index.js';
import { createTestRuntime, createTestStorage } from '../dist/testing/index.js';

const settle = () => new Promise((resolve) => setTimeout(resolve, 5));

test('o loop roda a mesma quantidade de passos em qualquer taxa de quadros', () => {
  for (const fps of [30, 60, 144]) {
    let steps = 0;
    const loop = kit.createLoop({ update: () => (steps += 1), render: () => {} });
    for (let i = 0; i < fps; i += 1) loop.advance(1000 / fps);
    assert(Math.abs(steps - 60) <= 1, `${fps} fps: ${steps} passos`);
  }
  let steps = 0;
  kit.createLoop({ update: () => (steps += 1), render: () => {} }).advance(10_000);
  assert.equal(steps, 5, 'uma travada não simula todo o tempo perdido');
});

test('a colisão para no bloco, encosta exatamente e não atravessa em alta velocidade', () => {
  const map = kit.createTileMap(['#    #', '#    #', '######'], { tileSize: 32, solid: '#' });
  const body = { x: 40, y: 0, w: 22, h: 28 };
  assert.deepEqual(kit.moveAndCollide(body, 0, 5000, map), { left: false, right: false, up: false, down: true });
  assert.equal(body.y, 36);
  assert.equal(kit.moveAndCollide(body, 5000, 0, map).right, true);
  assert.equal(body.x, 5 * 32 - 22);
  assert.equal(kit.moveAndCollide(body, -5000, 0, map).left, true);
  assert.equal(body.x, 32);
  assert.equal(kit.moveAndCollide(body, 0, 1, map).down, true);
  assert.equal(kit.moveAndCollide(body, 10, 0, map).right, false, 'anda encostado no chão');
});

test('sorteio com semente se repete e respeita os limites', () => {
  const roll = () => {
    const random = kit.createRandom(42);
    return Array.from({ length: 50 }, () => random.int(1, 6));
  };
  assert.deepEqual(roll(), roll());
  assert(roll().every((value) => value >= 1 && value <= 6));
  assert.deepEqual([...kit.createRandom(1).shuffle([1, 2, 3, 4])].sort(), [1, 2, 3, 4]);
});

test('tweens chegam ao valor final, são substituídos e param com clear', async () => {
  const tweens = kit.createTweens();
  const box = { x: 0 };
  const first = tweens.to(box, { x: 10 }, 1);
  tweens.update(0.5);
  const second = tweens.to(box, { x: 100 }, 1);
  assert.equal(await first, false);
  tweens.update(1);
  assert.equal(await second, true);
  assert.equal(box.x, 100);
  let ran = 0;
  tweens.after(1, () => (ran += 1));
  const cancel = tweens.after(1, () => (ran += 10));
  cancel();
  tweens.update(1.1);
  tweens.update(1.1);
  assert.equal(ran, 1);
});

test('controle vira ação, pausa solta tudo e um toque rápido conta', () => {
  const runtime = createTestRuntime();
  const input = kit.createInput({ ogv: runtime.ogv });
  runtime.gamepad('left', true);
  assert.equal(input.axis('left', 'right'), -1);
  assert.equal(input.pressed('left'), true);
  input.endStep();
  assert.equal(input.pressed('left'), false);
  assert.equal(input.held('left'), true);
  void runtime.ogv.lifecycle.ready();
  runtime.pause();
  assert.equal(input.held('left'), false);
  runtime.resume();
  runtime.gamepad('confirm');
  assert.equal(input.held('confirm'), false);
  assert.equal(input.pressed('confirm'), true);
  input.press('left', 'touch');
  input.press('left', 'key');
  input.release('left', 'touch');
  assert.equal(input.held('left'), true, 'outra fonte ainda segura a ação');
  input.destroy();
  runtime.close();
});

test('o progresso sobrevive a fechar e abrir, migra e nunca apaga um save mais novo', async () => {
  const storage = createTestStorage();
  const open = () => createTestRuntime({ storage });
  let runtime = open();
  const v1 = kit.createSaves({ ogv: runtime.ogv, version: 1, defaults: { score: 0 } });
  await v1.load();
  v1.data.score = 7;
  const writes = [v1.save(), v1.save(), v1.save()];
  v1.data.score = 8;
  assert.deepEqual(await Promise.all(writes), [true, true, true]);
  runtime.close();

  runtime = open();
  const options = { ogv: runtime.ogv, version: 2, defaults: { points: 0, sound: true }, migrate: (data) => ({ points: data.score }) };
  const v2 = kit.createSaves(options);
  assert.deepEqual(await v2.load(), { points: 8, sound: true });
  assert.equal(await v2.save(), true);

  const old = kit.createSaves({ ogv: runtime.ogv, version: 1, defaults: { score: 0 } });
  const warn = console.warn;
  console.warn = () => {};
  await old.load();
  console.warn = warn;
  assert.equal(old.persistent, false);
  assert.equal(await old.save(), false);
  const again = kit.createSaves(options);
  assert.equal((await again.load()).points, 8);
  runtime.close();
});

test('sem o console, os saves funcionam na memória', async () => {
  const saves = kit.createSaves({ ogv: null, defaults: { list: [] } });
  (await saves.load()).list.push(1);
  assert.equal(saves.persistent, false);
  assert.deepEqual((await saves.load()).list, [], 'os valores iniciais não são alterados');
});

test('o runtime de testes aplica as regras reais do console', async () => {
  const runtime = createTestRuntime({
    manifest: { permissions: ['storage', 'notifications'] },
    granted: ['storage'],
    files: { 'assets/fase.json': '{"a":1}' },
    onPermissionRequest: (permission) => permission === 'notifications',
    onKeyboardRequest: () => 'Ana',
  });
  const { ogv } = runtime;
  await ogv.lifecycle.ready();
  assert.equal(runtime.state, 'running');
  await assert.rejects(ogv.notifications.show({ title: 'Oi' }));
  await ogv.permissions.request('notifications');
  await ogv.notifications.show({ title: 'Oi' });
  assert.equal(runtime.notifications.length, 1);
  assert.deepEqual(await ogv.keyboard.requestInput({}), { submitted: true, value: 'Ana' });
  assert.equal(new TextDecoder().decode(await ogv.system.readAsset('./assets/fase.json')), '{"a":1}');
  assert.equal(ogv.system.getAssetUrl('nada.png'), null);
  await assert.rejects(ogv.storage.set('grande', 'x'.repeat(5 * 1024 * 1024)));
  await ogv.lifecycle.reportError('quebrou');
  assert.equal(runtime.errors.length >= 1, true);
  const events = [];
  ogv.audio.onVolumeChange((value) => events.push(value));
  runtime.setVolume(0.3, true);
  assert.equal(events.length, 1);
  await ogv.lifecycle.requestExit();
  assert.equal(runtime.exitRequested, true);
  runtime.close();
  await settle();
});

test('o arquivo único do kit expõe os mesmos itens do módulo e não usa import', async () => {
  const code = await fs.readFile(new URL('../browser/ogv-kit.js', import.meta.url), 'utf8');
  const context = vm.createContext({});
  vm.runInContext(code, context);
  const names = Object.keys(context.OGVKit).filter((name) => name !== 'version').sort();
  assert.deepEqual(names, Object.keys(kit).sort());
  assert.equal(context.OGVKit.version, (await fs.readFile(new URL('../VERSION', import.meta.url), 'utf8')).trim());
});

test('o tremor termina mesmo com a câmera parada', () => {
  const camera = kit.createCamera({ width: 100, height: 100 });
  const offsets = [];
  const ctx = { save() {}, restore() {}, translate: (x, y) => offsets.push(Math.abs(x) + Math.abs(y)) };
  camera.shake(50, 0.25);
  for (let i = 0; i < 60; i += 1) camera.draw(ctx, () => {});
  assert(offsets.slice(0, 10).some((value) => value > 0));
  assert(offsets.slice(20).every((value) => value === 0));
});
