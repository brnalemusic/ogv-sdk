import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';
import * as kit from '../dist/kit/index.js';
import { createTestRuntime, openTestGame } from '../dist/testing/index.js';
import { COPIED, copiedReference, skillsIndex } from '../scripts/build-skills.mjs';
import { anchors, blocks, checkApiNames, checkCodeCompiles, checkCommands, checkErrorCodes, cliHelp, prose } from './doc-checks.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const skillsDir = path.join(root, 'skills');
const read = async (file) => (await fs.readFile(file, 'utf8')).replace(/\r\n/g, '\n');
/** Code inside list items is indented. */
const dedent = (text) =>
  text.replace(/^( +)```[\s\S]*?^\1```$/gm, (block, indent) => block.split('\n').map((line) => (line.startsWith(indent) ? line.slice(indent.length) : line)).join('\n'));

const names = (await fs.readdir(skillsDir, { withFileTypes: true })).filter((entry) => entry.isDirectory()).map((entry) => entry.name);
const pages = new Map(); // written by hand: SKILL.md and some references
const files = new Map(); // every file, by skill
for (const name of names) {
  const list = (await fs.readdir(path.join(skillsDir, name), { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(path.join(skillsDir, name), path.join(entry.parentPath ?? entry.path, entry.name)).replaceAll('\\', '/'));
  files.set(name, list);
  for (const file of list.filter((item) => item.endsWith('.md'))) {
    if (COPIED[name]?.[path.basename(file, '.md')] && file.startsWith('references/')) continue;
    pages.set(`${name}/${file}`, { text: dedent(await read(path.join(skillsDir, name, file))) });
  }
}
const skills = [...pages].filter(([id]) => id.endsWith('/SKILL.md'));

test('as 16 skills têm nome, descrição, tamanho e seções no mesmo formato', () => {
  assert.equal(skills.length, 16);
  for (const [id, { text }] of skills) {
    const [, name, description] = /^---\nname: (.+)\ndescription: (.+)\n---\n/.exec(text) ?? assert.fail(id);
    assert.equal(`${name}/SKILL.md`, id);
    assert(description.length >= 100 && description.length <= 500, `${id}: descrição com ${description.length} caracteres`);
    assert(!/: /.test(description), `${id}: ": " na descrição quebra o YAML`);
    const words = text.split(/\s+/).length;
    assert(words >= 600 && words <= 1300, `${id}: ${words} palavras`);
    const titles = [...prose(text).matchAll(/^## (.+)$/gm)].map(([, title]) => title);
    assert.deepEqual(titles, ['Quando usar', 'Contrato', 'Fluxo', 'Erros comuns', 'Aceite'], id);
  }
});

test('as referências copiadas e o índice foram gerados', async () => {
  for (const [name, copies] of Object.entries(COPIED)) {
    for (const [file, page] of Object.entries(copies)) {
      assert.equal(await read(path.join(skillsDir, name, 'references', `${file}.md`)), await copiedReference(name, page), 'rode "npm run docs"');
    }
  }
  assert.equal(await read(path.join(skillsDir, 'index.json')), await skillsIndex(), 'rode "npm run docs"');
});

test('todo arquivo é citado na skill, e todo link leva a algo que existe', async () => {
  for (const [name, list] of files) {
    const skill = pages.get(`${name}/SKILL.md`).text;
    for (const file of list) if (file !== 'SKILL.md') assert(skill.includes(`](${file})`), `${name}: ninguém cita ${file}`);
    for (const file of list.filter((item) => item.endsWith('.md'))) {
      const text = await read(path.join(skillsDir, name, file));
      for (const [, href] of prose(text).matchAll(/\]\(([^)]+)\)/g)) {
        const [target, anchor] = href.split('#');
        let content = text;
        if (href.startsWith('https://chatvespera.vercel.app/ogv/docs/')) {
          content = await read(path.join(root, 'docs', `${target.split('/ogv/docs/')[1]}.md`));
        } else if (/^https?:/.test(href)) continue;
        else if (target) {
          const local = path.posix.join(path.posix.dirname(file), target);
          assert(list.includes(local), `${name}/${file}: ${href}`);
          content = await read(path.join(skillsDir, name, local));
        }
        if (anchor) assert(anchors(content).has(anchor), `${name}/${file}: ${href}`);
      }
    }
  }
  for (const [id, { text }] of pages) {
    for (const [, name] of prose(text).matchAll(/`(ogv-[a-z-]+)`/g)) {
      if (name !== 'ogv-sdk') assert(names.includes(name), `${id}: ${name}`);
    }
  }
});

test('comandos, códigos, métodos e código citados existem', () => {
  assert(checkCommands(pages, cliHelp()) > 80);
  checkErrorCodes(pages);
  checkCodeCompiles(pages);
  const { ogv, close } = createTestRuntime();
  // This line lists the names that agents usually invent.
  const real = new Map([...pages].map(([id, { text }]) => [id, { text: text.replace(/^- \*\*Métodos que não existem:.*$/m, '') }]));
  assert.notEqual(real.get('ogv-sdk/SKILL.md').text, pages.get('ogv-sdk/SKILL.md').text);
  checkApiNames(real, ogv);
  const table = Object.fromEntries(
    [...pages.get('ogv-sdk/SKILL.md').text.split('**Síncronos:**')[0].matchAll(/^\| `(\w+)` \| (`\w+`(?:, `\w+`)*) \|$/gm)].map(([, module, list]) => [module, list.replace(/`/g, '').split(', ')])
  );
  for (const [module, methods] of Object.entries(ogv)) {
    if (typeof methods !== 'object' || !methods) continue;
    assert.deepEqual([...(table[module] ?? [])].sort(), Object.keys(methods).sort(), module);
  }
  for (const [id, { text }] of pages) {
    for (const [, name] of prose(text).matchAll(/`(create[A-Z]\w+|moveAndCollide|\w+Overlap)`/g)) {
      if (!['createTestRuntime', 'createTestStorage', 'createBackup'].includes(name)) assert(name in kit, `${id}: ${name}`);
    }
  }
  close();
});

async function project(template) {
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'ogv-skills-'));
  await run(['bin/ogv.mjs', 'init', folder, '--template', template, '--name', 'Teste']);
  return folder;
}
function run(args, cwd = root) {
  const env = { ...process.env, OGV_NO_UPDATE_CHECK: '1' };
  delete env.NODE_TEST_CONTEXT;
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { cwd, env });
    let output = '';
    for (const stream of [child.stdout, child.stderr]) stream.on('data', (chunk) => (output += chunk));
    child.on('close', (code) => (code ? reject(new Error(output)) : resolve(output)));
  });
}

test('cada receita de gênero é jogada do menu ao fim', async (t) => {
  const all = blocks(pages.get('ogv-game-recipes/references/generos.md').text).filter((b) => b.lang === 'js');
  const base = all.find((b) => b.label === 'main.js').code;
  const recipes = all.filter((b) => b.label && !['main.js', 'solucao', 'robo'].includes(b.label));
  assert.equal(recipes.length, 7);
  const folder = await project('canvas');
  for (const { label, code } of recipes) {
    await t.test(label, async () => {
      await fs.writeFile(path.join(folder, 'main.js'), base + code);
      const game = await openTestGame(folder, { seed: 7 });
      const actions = ['left', 'up', 'right', 'down', 'confirm'];
      game.key('Enter');
      await game.run(0.1);
      game.key('KeyP');
      await game.run(0.2);
      assert(game.texts.includes('Pausado'));
      game.key('KeyP');
      if (label === 'ninja') {
        const robot = all.find((b) => b.label === 'robo').code;
        await new Function('game', `return (async () => { ${robot} })()`)(game);
        assert.equal(game.read('game.scene'), 'over', game.read('JSON.stringify(hero)'));
        assert(game.read('game.saves.data.best') > 1);
        game.close();
        return;
      }
      if (label === 'empurrar') {
        // The search shown in the recipe solves every level, and the answer wins the real game.
        game.read(all.find((b) => b.label === 'solucao').code);
        const total = game.read('LEVELS.length');
        for (let index = 0; index < total; index += 1) {
          const path = game.read(`(() => { ${all.find((b) => b.code.startsWith('const level = ')).code.replace('LEVELS[0]', `LEVELS[${index}]`)} return solution; })()`);
          assert(path.length > 0, `fase ${index + 1}`);
          for (const name of path) {
            game.runtime.gamepad(name);
            await game.run(0.05);
          }
          assert.equal(game.read(`game.saves.data.steps[${index}]`), path.length);
        }
        assert.equal(game.read('game.scene'), 'over');
        await game.run(1);
        game.key('Enter');
        await game.run(0.1);
        game.pointer(100, 100, true);
        await game.run(0.05);
        game.pointer(100, 160, true);
        await game.run(0.1);
        assert.equal(game.read('systems[0].history.length'), 1, 'o deslize anda um passo');
        game.close();
        return;
      }
      const seen = new Set();
      await game.run(120, (frame) => {
        seen.add(game.read('game.scene'));
        if (frame % 12 === 0) game.runtime.gamepad(actions[Math.floor(game.read('Math.random() * 5'))]);
        if (frame % 40 === 0) game.pointer(game.read('Math.random() * WIDTH'), game.read('Math.random() * HEIGHT'), frame % 80 === 0);
      });
      assert(seen.has(label === 'dialogo' ? 'play' : 'over'), [...seen].join());
      if (label === 'dialogo') assert.equal(game.texts.length, 0, 'o diálogo termina');
      else assert(game.read('game.saves.data.best') > 0, 'a partida pontua');
      game.close();
    });
  }
  await fs.rm(folder, { recursive: true });
});

test('a mesma semente repete a partida, e o ponteiro arrasta sem tocar de novo', async () => {
  const folder = await project('canvas');
  const play = async (seed) => {
    const game = await openTestGame(folder, { seed });
    game.key('Enter');
    await game.run(3);
    const place = game.read('[gem.x, gem.y]').join();
    game.close();
    return place;
  };
  assert.equal(await play(5), await play(5));
  assert.notEqual(await play(5), await play(6));
  await fs.rm(folder, { recursive: true });
});

test('o exemplo da skill do kit é um jogo que roda', async () => {
  const folder = await project('canvas');
  const [example] = blocks(pages.get('ogv-kit/SKILL.md').text).filter((b) => b.label === 'main.js');
  await fs.writeFile(path.join(folder, 'main.js'), example.code);
  const game = await openTestGame(folder);
  game.key('Enter');
  await game.run(30, () => {
    const [dx, dy] = game.read('player ? [coin.x - player.x, coin.y - player.y] : [0, 0]');
    game.key('ArrowLeft', dx < -4);
    game.key('ArrowRight', dx > 4);
    game.key('ArrowUp', dy < -4);
    game.key('ArrowDown', dy > 4);
  });
  assert(game.read('points') > 5);
  game.close();
  await fs.rm(folder, { recursive: true });
});

test('o teste pronto passa nos três modelos de jogo e acusa um jogo quebrado', async () => {
  const asset = (await read(path.join(skillsDir, 'ogv-testing/assets/jogo.test.mjs'))).replace(
    "'@brnalemusic/ogv-sdk/testing'",
    `'${pathToFileURL(path.join(root, 'dist/testing/index.js'))}'`
  );
  const attempt = async (template, change = (code) => code) => {
    const folder = await project(template);
    await fs.mkdir(path.join(folder, 'tests'));
    await fs.writeFile(path.join(folder, 'tests/jogo.test.mjs'), asset);
    await fs.writeFile(path.join(folder, 'main.js'), change(await read(path.join(folder, 'main.js'))));
    try {
      await run(['--test', 'tests/jogo.test.mjs'], folder);
      assert(!(await run([path.join(root, 'bin/ogv.mjs'), 'inspect', await pack(folder)])).includes('jogo.test.mjs'), 'os testes ficam fora do pacote');
    } finally {
      await fs.rm(folder, { recursive: true });
    }
  };
  const pack = async (folder) => {
    const file = path.join(folder, 'saida.ogv');
    await run([path.join(root, 'bin/ogv.mjs'), 'pack', folder, '--out', file]);
    return file;
  };
  await Promise.all(['canvas', 'platformer', 'puzzle'].map((template) => attempt(template)));
  await assert.rejects(attempt('canvas', (code) => code.replace('circle(ctx, gem', 'circulo(ctx, gem')), /circulo is not defined/);
});

test('as técnicas de desempenho fazem o que dizem', () => {
  const code = blocks(pages.get('ogv-performance/references/tecnicas.md').text).map((b) => b.code).join('\n');
  const get = (expression) => vm.runInNewContext(`${code}\n;(${expression})`, { performance });
  const grid = get('createSpatialGrid(40)');
  const items = Array.from({ length: 400 }, (_, i) => ({ x: (i * 97) % 800, y: (i * 61) % 600 }));
  for (const item of items) grid.insert(item);
  for (const item of items.slice(0, 50)) {
    const near = new Set(grid.near(item.x, item.y));
    for (const other of items) if (Math.hypot(other.x - item.x, other.y - item.y) < 40) assert(near.has(other));
  }
  const pool = get('createPool(3, () => ({ x: 0 }))');
  for (let x = 1; x <= 4; x += 1) pool.spawn({ x });
  let active = 0;
  pool.each(() => (active += 1));
  assert.equal(active, 3);
  assert.equal(pool.items[0].x, 4);
  assert.equal(get('visible({ x: 900, y: 0 }, { x: 0, y: 0 }, 640, 360)'), false);
});
