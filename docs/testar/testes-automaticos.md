# Testes automáticos

`@brnalemusic/ogv-sdk/testing` roda a sessão real do console em Node, sem navegador. Você testa pausa, saves, permissões e controle em milissegundos.

```bash
npm install --save-dev github:brnalemusic/ogv-sdk
node --test
```

## O primeiro teste

```js test
import assert from 'node:assert/strict';
import test from 'node:test';
import { createTestRuntime, createTestStorage } from '@brnalemusic/ogv-sdk/testing';
import { createSaves } from '@brnalemusic/ogv-sdk/kit';

test('o recorde continua depois de fechar o jogo', async () => {
  const storage = createTestStorage();

  const first = createTestRuntime({ storage });
  const saves = createSaves({ ogv: first.ogv, defaults: { best: 0 } });
  await saves.load();
  saves.data.best = 42;
  assert.equal(await saves.save(), true);
  first.close();

  const second = createTestRuntime({ storage });
  const reopened = createSaves({ ogv: second.ogv, defaults: { best: 0 } });
  assert.equal((await reopened.load()).best, 42);
  second.close();
});
```

`runtime.ogv` é a mesma API de `window.OGV`. Passe-a para o seu código em vez de lê-la do global, e quase tudo fica testável.

## Permissão recusada e controle

```js test
import assert from 'node:assert/strict';
import test from 'node:test';
import { createTestRuntime } from '@brnalemusic/ogv-sdk/testing';
import { createInput, createSaves } from '@brnalemusic/ogv-sdk/kit';

test('sem a permissão, o jogo segue em memória', async () => {
  const runtime = createTestRuntime({ granted: [] });
  const saves = createSaves({ ogv: runtime.ogv, defaults: { best: 0 } });
  await saves.load();
  assert.equal(saves.persistent, false);
  runtime.close();
});

test('pausar solta os botões', async () => {
  const runtime = createTestRuntime();
  const input = createInput({ ogv: runtime.ogv });
  await runtime.ogv.lifecycle.ready();
  runtime.gamepad('right', true);
  assert.equal(input.axis('left', 'right'), 1);
  runtime.pause();
  assert.equal(input.held('right'), false);
  input.destroy();
  runtime.close();
});
```

## Opções

| Opção | Para |
| --- | --- |
| `manifest` | Partes do manifesto que importam para o teste |
| `granted` | Permissões concedidas. Sem ela, todas as do manifesto |
| `files` | Arquivos do pacote: `{ 'assets/fase.json': '{}' }` |
| `storage` | Dados compartilhados entre duas sessões |
| `onPermissionRequest` | A resposta do jogador ao pedido |
| `onKeyboardRequest` | O texto digitado, ou `null` para cancelar |
| `viewport` | Tamanho da tela |

## Ações e leituras

| Ação | Leitura |
| --- | --- |
| `pause()`, `resume()`, `close()` | `state` |
| `gamepad('confirm')` | `notifications` |
| `setVolume(0.5, true)` | `logs` e `errors` |
| `setInputMethod('touch')`, `resize(390, 844)` | `exitRequested` |

`gamepad(ação)` aperta e solta. Com `true` ou `false`, faz só uma parte.

## Jogue o jogo inteiro

`openTestGame` lê a pasta do jogo, roda os scripts do HTML e controla o tempo e a entrada. Uma partida de um minuto leva menos de um segundo:

```js
import { openTestGame } from '@brnalemusic/ogv-sdk/testing';

const game = await openTestGame('meu-jogo', { seed: 1 });
game.key('Enter');
await game.run(5, () => game.key('ArrowRight', true));
console.log(game.read('player.x'), game.texts);
game.close();
```

| Membro | Efeito |
| --- | --- |
| `run(segundos, cadaQuadro)` | Avança. Falha com a mensagem do erro se o jogo parar |
| `key(code, apertada)` | Teclado. Sem o segundo valor, aperta e solta |
| `pointer(x, y, apertado)` | Mouse ou dedo, em unidades do jogo |
| `read(expressão)` | Lê variáveis dos scripts |
| `texts` | Textos desenhados no último quadro |
| `runtime` | A sessão, com tudo o que está nas tabelas acima |

A mesma `seed` repete a mesma partida. Funciona com jogos em Canvas 2D; para WebGL e aplicativos com HTML, use `ogv dev`.

A skill `ogv-testing`, instalada por `ogv skills install`, traz um arquivo de testes pronto para qualquer jogo feito com o kit. Os modelos já deixam a pasta `tests/` fora do pacote.

## Teste a lógica do jogo

O loop do kit pode avançar sem tela:

```js test
import assert from 'node:assert/strict';
import test from 'node:test';
import { createLoop } from '@brnalemusic/ogv-sdk/kit';

test('o cronômetro chega a um segundo', () => {
  let seconds = 0;
  const loop = createLoop({ update: (dt) => (seconds += dt), render() {} });
  for (let i = 0; i < 60; i += 1) loop.advance(1000 / 60);
  assert(Math.abs(seconds - 1) < 0.02);
});
```

Separe regras (pontos, colisão, fases) do desenho. O desenho você confere com os olhos, no [`ogv dev`](ogv-dev.md).

## No CI

```bash
node --test
ogv test meu-jogo
```
