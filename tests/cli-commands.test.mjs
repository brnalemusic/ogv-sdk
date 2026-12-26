import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { startDevServer } from '../dist/cli/dev.js';
import { validateOgvMediaPng, parsePngInfo } from '../dist/format/media.js';
import { explainOgvError, OGV_ERROR_CODES } from '../dist/error-catalog.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const concurrency = 4;

async function workspace(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ogv-cli2-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const env = { ...process.env, OGV_NO_UPDATE_CHECK: '1', OGV_HOME: path.join(dir, 'home'), OGV_API_URL: 'http://127.0.0.1:9' };
  for (const name of ['OGV_TOKEN', 'OGV_SIGNING_KEY', 'OGV_KEY_PASSPHRASE']) delete env[name];
  const run = (args, { extra = {}, onStderr } = {}) =>
    new Promise((resolve) => {
      const child = spawn(process.execPath, [path.join(root, 'bin', 'ogv.mjs'), ...args], { cwd: dir, env: { ...env, ...extra }, stdio: ['ignore', 'pipe', 'pipe'] });
      let stdout = '';
      let stderr = '';
      child.stdout.on('data', (chunk) => (stdout += chunk));
      child.stderr.on('data', (chunk) => {
        stderr += chunk;
        onStderr?.(stderr);
      });
      child.on('close', (status) => resolve({ status, stdout, stderr, all: stdout + stderr }));
    });
  return { dir, run, file: (...parts) => path.join(dir, ...parts) };
}

test('CLI 2.0', { concurrency }, async (t) => {
  await t.test('init cria todos os modelos, que passam em ogv test, e não sobrescreve arquivos', async (t) => {
    const { run, file } = await workspace(t);
    await Promise.all(
      ['canvas', 'platformer', 'puzzle', 'webgl', 'app'].map(async (name) => {
        const created = await run(['init', name, '--template', name, '--name', `Jogo "${name}" </script>\${1}\``]);
        assert.equal(created.status, 0, created.all);
        const tested = await run(['test', name]);
        assert.equal(tested.status, 0, tested.all);
        assert.doesNotMatch(tested.all, /WARN|FAIL/);
      })
    );
    await fs.writeFile(file('canvas', 'main.js'), 'meu codigo');
    const refused = await run(['init', 'canvas', '--template', 'canvas']);
    assert.equal(refused.status, 1);
    assert.equal(await fs.readFile(file('canvas', 'main.js'), 'utf8'), 'meu codigo');
    assert.equal((await run(['init', 'canvas', '--template', 'canvas', '--force'])).status, 0);
    assert.match((await run(['init', 'x', '--template', 'nada'])).all, /canvas, platformer/);
  });

  await t.test('chaves: cria com senha, importa PEM e OpenSSH, escolhe padrão e exporta', async (t) => {
    const { run, file } = await workspace(t);
    const secret = { OGV_KEY_PASSPHRASE: 'uma senha comprida' };
    assert.match((await run(['keys', 'new'])).all, /PASSPHRASE_REQUIRED/);
    const created = JSON.parse((await run(['keys', 'new', '--label', 'A', '--json'], { extra: secret })).stdout);
    assert.equal(created.encrypted, true);
    assert.equal(created.isDefault, true);
    assert.doesNotMatch(await fs.readFile(created.file, 'utf8'), /privateKeyPkcs8Base64|MC4CAQAwBQYDK2Vw/);

    const pair = generateKeyPairSync('ed25519');
    await fs.writeFile(file('k.pem'), pair.privateKey.export({ type: 'pkcs8', format: 'pem' }));
    assert.equal((await run(['keys', 'import', 'k.pem', '--label', 'B', '--no-passphrase'])).status, 0);
    assert.match((await run(['keys', 'import', 'k.pem', '--no-passphrase'])).all, /já está neste computador/);
    const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 });
    await fs.writeFile(file('rsa.pem'), rsa.privateKey.export({ type: 'pkcs8', format: 'pem' }));
    assert.equal((await run(['keys', 'import', 'rsa.pem', '--no-passphrase'])).status, 1);

    const list = JSON.parse((await run(['keys', 'list', '--json'])).stdout);
    assert.deepEqual(list.keys.map((key) => [key.label, key.isDefault]).sort(), [['A', true], ['B', false]]);
    assert.equal((await run(['keys', 'use', 'B', '--app', 'meu-jogo'])).status, 0);
    assert.equal((await run(['keys', 'verify', 'A'], { extra: secret })).status, 0);
    const wrong = await run(['keys', 'verify', 'A'], { extra: { OGV_KEY_PASSPHRASE: 'senha errada mesmo' } });
    assert.equal(wrong.status, 1);
    assert.equal((await run(['keys', 'export', 'B', '--out', 'copia.json'])).status, 0);
    assert.equal((await run(['keys', 'export', 'B', '--out', 'copia.json'])).status, 1, 'não substitui um arquivo');
    assert.doesNotMatch((await run(['keys', 'export', 'B', '--public'])).stdout, /private/i);
  });

  await t.test('login: aceita só o state certo, guarda por servidor e não mostra o token', async (t) => {
    const { run, file } = await workspace(t);
    const token = `ogv_cli_${'a'.repeat(48)}`;
    let exchanged;
    const server = http.createServer(async (req, res) => {
      let body = '';
      for await (const chunk of req) body += chunk;
      res.setHeader('Content-Type', 'application/json');
      if (req.url.endsWith('/capabilities')) return res.end(JSON.stringify({ signatureVersions: [1, 2], auth: { browserLogin: true } }));
      if (req.url.endsWith('/device')) {
        exchanged = JSON.parse(body);
        return res.writeHead(201).end(JSON.stringify({ token, tokenId: 't', scopes: ['keys:read'], expiresAt: new Date(Date.now() + 864e5).toISOString() }));
      }
      if (req.url.endsWith('/keys')) {
        assert.equal(req.headers.authorization, `Bearer ${token}`);
        return res.end('{"keys":[]}');
      }
      res.writeHead(404).end('{}');
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    t.after(() => server.close());
    const extra = { OGV_API_URL: `http://127.0.0.1:${server.address().port}` };
    const answer = (query) => {
      let sent = false;
      return (text) => {
        const url = /(http\S+connect\?\S+)\n/.exec(text)?.[1];
        if (!url || sent) return;
        sent = true;
        const params = new URL(url).searchParams;
        const callback = `http://127.0.0.1:${params.get('port')}/callback?`;
        void fetch(`${callback}code=roubado&state=outro`)
          .then((res) => assert.equal(res.status, 400))
          .then(() => fetch(callback + new URLSearchParams({ ...query, state: params.get('state') })));
      };
    };
    const denied = await run(['login', '--no-open'], { extra, onStderr: answer({ error: 'access_denied' }) });
    assert.equal(denied.status, 1);
    assert.match(denied.all, /LOGIN_DENIED/);
    const ok = await run(['login', '--no-open'], { extra, onStderr: answer({ code: 'certo' }) });
    assert.equal(ok.status, 0, ok.all);
    assert.equal(exchanged.code, 'certo');
    assert(!ok.all.includes(token));
    assert((await fs.readFile(file('home', 'credentials.json'), 'utf8')).includes(token));
    assert.equal((await run(['whoami'], { extra })).status, 0);
    assert.match((await run(['whoami'])).all, /LOGIN_REQUIRED/, 'o token não vai para outro servidor');
    assert.equal((await run(['logout'], { extra })).status, 0);
    assert.match((await run(['whoami'], { extra })).all, /LOGIN_REQUIRED/);
  });

  await t.test('bump, media e doctor', async (t) => {
    const { run, file } = await workspace(t);
    await run(['init', 'jogo', '--template', 'canvas']);
    const version = async () => JSON.parse(await fs.readFile(file('jogo', 'manifest.json'), 'utf8')).version;
    assert.equal((await run(['bump', 'jogo', 'minor'])).status, 0);
    assert.equal(await version(), '0.2.0');
    assert.match((await run(['bump', 'jogo', '0.1.0'])).all, /VERSION_NOT_MONOTONIC/);
    assert.equal(await version(), '0.2.0');

    assert.equal((await run(['media', 'check', 'jogo'])).status, 0);
    const [banner] = (await fs.readdir(file('jogo', 'assets'))).filter((name) => name.includes('banner'));
    await fs.copyFile(file('jogo', 'assets', banner), file('arte.png'));
    assert.equal((await run(['media', 'resize', 'arte.png', 'jogo', '--slot', 'cover'])).status, 1, 'pede --force');
    const resized = await run(['media', 'resize', 'arte.png', 'jogo', '--slot', 'cover', '--force']);
    assert.equal(resized.status, 0, resized.all);
    const manifest = JSON.parse(await fs.readFile(file('jogo', 'manifest.json'), 'utf8'));
    const cover = new Uint8Array(await fs.readFile(file('jogo', manifest.covers.landscape)));
    assert.equal(parsePngInfo(cover).ok, true);
    assert.equal(validateOgvMediaPng(cover, 'cover', 'x', 'covers').errors.length, 0);

    const doctor = JSON.parse((await run(['doctor', 'jogo', '--json'])).stdout);
    assert.equal(doctor.findings.find((item) => item.name === 'Projeto').status, 'ok');
    assert.equal(doctor.findings.find((item) => item.name === 'Servidor').status, 'fail');
  });

  await t.test('explain, skills e comando digitado errado', async (t) => {
    const { run, file } = await workspace(t);
    for (const code of OGV_ERROR_CODES) {
      const { cause, action } = explainOgvError(code);
      assert(cause && action, code);
    }
    assert.match((await run(['explain', 'KEY_NOT_REGISTRED'])).all, /KEY_NOT_REGISTERED/);
    assert.match((await run(['pubish'])).all, /ogv publish/);
    assert.equal((await run(['skills', 'install', '.', '--agent', 'codex'])).status, 0);
    const [skill] = await fs.readdir(file('.agents', 'skills'));
    await fs.writeFile(file('.agents', 'skills', skill, 'SKILL.md'), 'meu');
    await run(['skills', 'install', '.', '--agent', 'codex']);
    assert.equal(await fs.readFile(file('.agents', 'skills', skill, 'SKILL.md'), 'utf8'), 'meu');
  });

  await t.test('test aponta o que só quebra dentro do console', async (t) => {
    const { run, file } = await workspace(t);
    await run(['init', 'jogo', '--template', 'app']);
    const html = await fs.readFile(file('jogo', 'index.html'), 'utf8');
    await fs.writeFile(file('jogo', 'index.html'), html.replace('</main>', '<form></form><img src="./assets/icon.png" /></main>'));
    const warned = await run(['test', 'jogo']);
    assert.match(warned.all, /FORM_SUBMIT_BLOCKED/);
    assert.match(warned.all, /RELATIVE_MEDIA_SRC/);
    await fs.writeFile(file('jogo', 'index.html'), html.replace('<script src="./main.js">', '<script type="module" src="./main.js">'));
    await fs.appendFile(file('jogo', 'main.js'), "\nimport { a } from './outro.js';\n");
    await fs.writeFile(file('jogo', 'outro.js'), 'export const a = 1;\n');
    const failed = await run(['test', 'jogo']);
    assert.equal(failed.status, 1);
    assert.match(failed.all, /RELATIVE_MODULE_IMPORT/);
  });

  await t.test('dev recarrega, recusa outros hosts e não entrega arquivos de fora', async (t) => {
    const { run, file } = await workspace(t);
    await run(['init', 'jogo', '--template', 'canvas']);
    await fs.writeFile(file('segredo.txt'), 'x');
    const dev = await startDevServer(file('jogo'), 0);
    t.after(() => dev.close());
    const get = (url, headers = {}) =>
      new Promise((resolve, reject) => {
        http.get(new URL(url, dev.url), { headers }, async (res) => {
          let body = '';
          for await (const chunk of res) body += chunk;
          resolve({ status: res.statusCode, body });
        }).on('error', reject);
      });
    assert.equal((await get('/')).status, 200);
    assert.equal((await get('/', { Host: 'site-malicioso.com' })).status, 403);
    assert.equal((await get('/__ogv/file?path=../segredo.txt')).status, 404);
    assert.equal((await get('/__ogv/dist/cli/login.js')).status, 404);
    assert.equal((await get('/__ogv/dist/runtime/index.js')).status, 200);
    const before = JSON.parse((await get('/__ogv/project')).body);
    assert.deepEqual(before.errors, []);
    await fs.writeFile(file('jogo', 'manifest.json'), '{ quebrado');
    let after = before;
    for (let i = 0; i < 50 && after.revision === before.revision; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 60));
      after = JSON.parse((await get('/__ogv/project')).body);
    }
    assert(after.errors.length > 0, 'mostra o erro em vez de cair');
  });
});
