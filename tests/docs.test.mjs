import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';
import { validateOgvManifest } from '../dist/format/index.js';
import * as kit from '../dist/kit/index.js';
import { createTestRuntime, createTestStorage } from '../dist/testing/index.js';
import { errorsPage, readmePage } from '../scripts/build-docs.mjs';
import { anchors, blocks, checkApiNames, checkCodeCompiles, checkCommands, checkErrorCodes, cliHelp, prose } from './doc-checks.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const docs = path.join(root, 'docs');
const read = async (file) => (await fs.readFile(file, 'utf8')).replace(/\r\n/g, '\n');
const index = JSON.parse(await read(path.join(docs, 'index.json')));
const pages = new Map();
for (const track of index.tracks) {
  for (const article of track.articles) {
    const id = `${track.id}/${article.slug}`;
    pages.set(id, { ...article, text: await read(path.join(docs, `${id}.md`)).catch(() => '') });
  }
}

test('o catálogo e os arquivos são os mesmos, e cada página começa com o próprio título', async () => {
  const files = [];
  for (const track of index.tracks) {
    for (const file of await fs.readdir(path.join(docs, track.id))) files.push(`${track.id}/${file.replace(/\.md$/, '')}`);
  }
  assert.deepEqual(files.sort(), [...pages.keys()].sort());
  for (const [id, page] of pages) assert.equal(page.text.split('\n')[0], `# ${page.title}`, id);
  for (const target of Object.values(index.aliases)) assert(pages.has(target), target);
});

test('a versão, o índice de erros e o README foram gerados', async () => {
  assert.equal(index.version, (await read(path.join(root, 'VERSION'))).trim(), 'rode "npm run docs"');
  assert.equal(pages.get('referencia/erros').text, errorsPage(), 'rode "npm run docs"');
  assert.equal(await read(path.join(docs, 'README.md')), await readmePage(), 'rode "npm run docs"');
});

test('todo link interno leva a uma página e a um título que existem', () => {
  for (const [id, page] of pages) {
    for (const [, href] of prose(page.text).matchAll(/\]\(([^)]+)\)/g)) {
      if (/^https?:/.test(href)) continue;
      const [file, anchor] = href.split('#');
      const target = file ? path.posix.join(path.posix.dirname(id), file).replace(/\.md$/, '') : id;
      assert(pages.has(target), `${id}: ${href}`);
      if (anchor) assert(anchors(pages.get(target).text).has(anchor), `${id}: ${href}`);
    }
  }
});

test('todo código de erro citado existe', () => checkErrorCodes(pages, ['UV_HANDLE_CLOSING']));

test('todo comando ogv usa subcomandos e opções que existem', () => {
  const help = cliHelp();
  const reference = pages.get('referencia/cli').text;
  const checked = checkCommands(pages, help);
  assert(checked > 80, String(checked));
  for (const [, name] of help.matchAll(/^\s+ogv (release \w+|keys \w+|\w+)/gm)) {
    const [group, sub] = name.split(' ');
    const listed = reference.includes(`ogv ${name}`) || (sub && new RegExp(`ogv ${group} [^\\n]*\\b${sub}\\b`).test(reference));
    assert(listed || name === 'keys help', `referencia/cli não cita "ogv ${name}"`);
  }
});

test('os métodos de OGV e as funções do kit citados existem, e a referência cita todos', async () => {
  const { ogv, close } = createTestRuntime();
  checkApiNames(pages, ogv);
  const sdk = pages.get('referencia/sdk').text;
  for (const [module, methods] of Object.entries(ogv)) {
    if (typeof methods !== 'object' || !methods) continue;
    const section = sdk.split(`\n## ${module}\n`)[1]?.split('\n## ')[0];
    assert(section, `referencia/sdk: falta ${module}`);
    for (const method of Object.keys(methods)) assert(section.includes(`${method}(`), `referencia/sdk: falta ${module}.${method}`);
  }
  const api = pages.get('kit/api').text;
  for (const name of Object.keys(kit)) assert(api.includes(name), `kit/api: falta ${name}`);
  close();
});

test('os blocos de código compilam e os manifestos completos são válidos', () => {
  checkCodeCompiles(pages);
  const manifest = JSON.parse(blocks(pages.get('referencia/manifesto-e-formato').text).find((b) => b.lang === 'json').code);
  const result = validateOgvManifest(manifest);
  assert.equal(result.valid, true, JSON.stringify(result.errors));
});

test('os testes de exemplo passam', async () => {
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'ogv-docs-'));
  const examples = blocks(pages.get('testar/testes-automaticos').text).filter((b) => b.label === 'test');
  assert.equal(examples.length, 3);
  const files = await Promise.all(
    examples.map(async ({ code }, i) => {
      const file = path.join(folder, `exemplo-${i}.test.mjs`);
      await fs.writeFile(
        file,
        code.replace(/'@brnalemusic\/ogv-sdk\/(\w+)'/g, (_, name) => `'${pathToFileURL(path.join(root, 'dist', name, 'index.js'))}'`)
      );
      return file;
    })
  );
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const run = spawnSync(process.execPath, ['--test', ...files], { encoding: 'utf8', env });
  await fs.rm(folder, { recursive: true });
  assert.equal(run.status, 0, run.stdout + run.stderr);
});

/** Runs a browser script against the real kit and session, with a stub for drawing. */
const kitBundle = await read(path.join(root, 'browser/ogv-kit.js'));
async function play(code, options = {}) {
  const runtime = createTestRuntime({ manifest: { permissions: ['storage'] }, ...options });
  const noop = () => {};
  const element = () => ({
    style: {}, append: noop, remove: noop, setAttribute: noop, addEventListener: noop, removeEventListener: noop,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 640, height: 360 }),
    getContext: () => new Proxy({}, { get: (target, name) => target[name] ?? noop, set: (target, name, value) => Reflect.set(target, name, value) }),
  });
  let frames = [];
  const listeners = [];
  const context = vm.createContext({
    console: { ...console, warn: noop, error: noop },
    OGV: runtime.ogv,
    OGVKit: undefined,
    HTMLElement: class {}, HTMLButtonElement: class {},
    document: { getElementById: element, createElement: element, body: element() },
    addEventListener: (type, run) => type === 'load' && listeners.push(run),
    removeEventListener: noop,
    requestAnimationFrame: (run) => frames.push(run),
    cancelAnimationFrame: () => (frames = []),
    setTimeout, clearTimeout, TextDecoder,
  });
  context.window = context.globalThis = context;
  vm.runInContext(kitBundle, context);
  vm.runInContext(code, context);
  for (const run of listeners) run();
  for (let i = 0; i < 20; i += 1) await new Promise((resolve) => setImmediate(resolve));
  let now = 1;
  return {
    runtime,
    get: (expression) => vm.runInContext(expression, context),
    seconds(amount, each = noop) {
      for (let i = 0; i < amount * 60; i += 1) {
        each(i);
        const due = frames;
        frames = [];
        now += 1000 / 60;
        for (const run of due) run(now);
      }
    },
    check(label) {
      assert.deepEqual(runtime.errors, [], label);
      assert.equal(runtime.state, 'running', label);
    },
  };
}

const mainBlocks = (id) => blocks(pages.get(id).text).filter((b) => b.lang === 'js' && b.label === 'main.js').map((b) => b.code);

test('o tutorial roda ao fim de cada parte, e o jogo pronto tem partida, derrota e recorde', async () => {
  const parts = mainBlocks('comecar/primeiro-jogo');
  assert.equal(parts.length, 6);
  for (let count = 1; count < parts.length; count += 1) {
    const step = await play(parts.slice(0, count).join('\n'));
    step.seconds(1);
    step.runtime.gamepad('confirm');
    step.seconds(2);
    // Losing only exists from part 5 on.
    assert.equal(step.get('game.scene'), 'play', `parte ${count}`);
    step.check(`parte ${count}`);
    step.runtime.close();
  }
  const storage = createTestStorage();
  const game = await play(parts.join('\n'), { storage });
  assert.equal(game.get('game.scene'), 'menu');
  game.runtime.gamepad('confirm', true);
  // Sweep the screen while shooting until a meteor gets through.
  for (let i = 0; i < 120 && game.get('game.scene') !== 'over'; i += 1) {
    game.runtime.gamepad(i % 2 ? 'left' : 'right', false);
    game.runtime.gamepad(i % 2 ? 'right' : 'left', true);
    game.seconds(1);
  }
  assert.equal(game.get('game.scene'), 'over');
  const best = game.get('game.saves.data.best');
  assert(best > 0, 'a partida simulada precisa pontuar');
  game.runtime.pause();
  for (let i = 0; i < 20; i += 1) await new Promise((resolve) => setImmediate(resolve));
  game.runtime.resume();
  game.check('tutorial completo');
  game.runtime.close();
  const reopened = await play(parts.join('\n'), { storage });
  assert.equal(reopened.get('game.saves.data.best'), best, 'o recorde continua');
  reopened.runtime.close();
});

test('cada receita roda sozinha sobre a base, e todas juntas', async () => {
  const [base] = mainBlocks('kit/receitas');
  const recipes = blocks(pages.get('kit/receitas').text).filter((b) => b.lang === 'js' && !b.label).map((b) => b.code);
  assert.equal(recipes.length, 8);
  const actions = ['right', 'confirm', 'down', 'left', 'cancel', 'up', 'confirm'];
  for (const [i, recipe] of [...recipes, recipes.join('\n')].entries()) {
    const game = await play(`${base}\n${recipe}`);
    game.seconds(6, (frame) => frame % 25 === 0 && game.runtime.gamepad(actions[(frame / 25) % actions.length]));
    if (!game.runtime.exitRequested) game.check(`receita ${i + 1}`);
    assert.deepEqual(game.runtime.errors, []);
    game.runtime.close();
  }
  const [smallest] = mainBlocks('kit/primeiros-passos');
  const tiny = await play(smallest);
  tiny.runtime.gamepad('right', true);
  tiny.seconds(1);
  assert(tiny.get('x') > 250, 'o quadrado anda');
  tiny.check('o menor jogo possível');
  tiny.runtime.close();
});

test('nenhum texto ensina a instalação global que o npm 11 deixa quebrada', async () => {
  const { readdirSync, readFileSync, statSync } = await import('node:fs');
  const { fileURLToPath } = await import('node:url');
  const root = fileURLToPath(new URL('../', import.meta.url));
  const files = ['README.md', 'site/index.html', 'site/version.json'];
  for (const folder of ['docs', 'skills']) {
    for (const name of readdirSync(root + folder, { recursive: true })) {
      if (statSync(`${root}${folder}/${name}`).isFile()) files.push(`${folder}/${name}`);
    }
  }
  const broken = files.filter((name) => /(?:-g|--global) github:/.test(readFileSync(root + name, 'utf8').replaceAll('npm install -g github:…', '')));
  assert.deepEqual(broken, []);
});
