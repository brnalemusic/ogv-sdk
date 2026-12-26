import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { CliUsageError, parseArgs } from '../dist/cli/args.js';
import { parseOgvIgnore, readProjectFiles } from '../dist/cli/project-files.js';
import { testProjectFiles } from '../dist/cli/tester.js';
import { createProjectTemplate, inspectOgvPackage, packProject } from '../dist/format/packager.js';
import { scanFileSecrets } from '../dist/format/secrets.js';
import { createZipArchive } from '../dist/format/zip.js';
import { generateEd25519KeyPair } from '../dist/trust.js';

const binPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'ogv.mjs');
const enc = new TextEncoder();

function runBin(args, options = {}) {
  return spawnSync(process.execPath, [binPath, ...args], {
    encoding: 'utf8',
    cwd: options.cwd,
    env: { ...process.env, OGV_NO_UPDATE_CHECK: '1', OGV_TOKEN: '', ...options.env },
  });
}

async function withTempDir(fn) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ogv-safety-'));
  try {
    await fn(dir);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

function template() {
  const files = new Map();
  for (const [name, content] of Object.entries(
    createProjectTemplate({ id: 'safe-game', name: 'Safe Game', type: 'game', developerName: 'Dev' })
  )) {
    if (name !== '.keep') files.set(name, typeof content === 'string' ? enc.encode(content) : content);
  }
  return files;
}

async function writeProject(dir) {
  for (const [name, bytes] of template()) {
    await fs.mkdir(path.dirname(path.join(dir, name)), { recursive: true });
    await fs.writeFile(path.join(dir, name), bytes);
  }
}

test('scanFileSecrets reconhece os formatos de chave privada e o token de CI', async () => {
  const pair = await generateEd25519KeyPair();
  const b64 = pair.privateKeyPkcs8Base64;
  const pem = `-----BEGIN PRIVATE KEY-----\n${b64}\n-----END PRIVATE KEY-----\n`;
  const json = JSON.stringify(pair, null, 2);
  const samples = {
    json: enc.encode(json),
    'json escapado': enc.encode(JSON.stringify({ key: JSON.stringify(pair) })),
    pem: enc.encode(pem),
    'pem escapado em js': enc.encode(`const k = ${JSON.stringify(pem)};`),
    'pem openssh': enc.encode(pem.replaceAll('PRIVATE KEY', 'OPENSSH PRIVATE KEY')),
    base64: enc.encode(`x="${b64}"`),
    der: Buffer.concat([Buffer.from([0x30, 0x2e]), Buffer.from(b64, 'base64')]),
    'utf-16 do PowerShell': Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(json, 'utf16le')]),
  };
  for (const [name, bytes] of Object.entries(samples)) {
    const alerts = scanFileSecrets('k', new Uint8Array(bytes));
    assert.deepEqual(alerts.map((a) => a.code), ['PRIVATE_KEY_EMBEDDED'], name);
    assert.ok(!alerts[0].message.includes(b64), 'o alerta não pode repetir o segredo');
  }
  assert.equal(scanFileSecrets('c', enc.encode(`ogv_ci_${'a1'.repeat(24)}`))[0].code, 'CI_TOKEN_EMBEDDED');
});

test('scanFileSecrets não acusa chave pública, texto sobre PEM ou o próprio template', async () => {
  const pair = await generateEd25519KeyPair();
  const harmless = [
    JSON.stringify({ keyId: pair.keyId, publicKeySpkiBase64: pair.publicKeySpkiBase64 }),
    "if (s.startsWith('-----BEGIN PRIVATE KEY-----')) parse(s);",
    'const { privateKeyPkcs8Base64 } = key; token.startsWith("ogv_ci_")',
  ];
  for (const text of harmless) assert.deepEqual(scanFileSecrets('a.js', enc.encode(text)), []);
  for (const [name, bytes] of template()) assert.deepEqual(scanFileSecrets(name, bytes), [], name);
});

test('chave dentro do projeto bloqueia pack e inspect acusa pacote antigo', async () => {
  const pair = await generateEd25519KeyPair();
  const files = template();
  files.set('ogvkey_teste.json', enc.encode(JSON.stringify(pair)));
  const packed = await packProject(files);
  assert.equal(packed.ok, false);
  assert.ok(packed.errors.some((e) => e.code === 'PRIVATE_KEY_EMBEDDED' && e.path === 'ogvkey_teste.json'));

  const oldPackage = await createZipArchive([...files].map(([name, data]) => ({ path: name, data })));
  const report = await inspectOgvPackage(oldPackage);
  assert.equal(report.valid, false);
  assert.ok(report.securityAlerts.some((a) => a.code === 'PRIVATE_KEY_EMBEDDED' && a.severity === 'critical'));

  await withTempDir(async (dir) => {
    await writeProject(dir);
    await fs.writeFile(path.join(dir, 'ogvkey_teste.json'), JSON.stringify(pair));
    for (const command of [['pack'], ['build'], ['test'], ['validate'], ['release', 'create']]) {
      const res = runBin([...command, dir]);
      assert.equal(res.status, 1, command.join(' '));
      assert.match(res.stderr, /PRIVATE_KEY_EMBEDDED/, command.join(' '));
      assert.ok(!`${res.stdout}${res.stderr}`.includes(pair.privateKeyPkcs8Base64));
    }
    assert.ok(!(await fs.readdir(dir)).some((name) => name.endsWith('.ogv')));

    const file = path.join(dir, 'antigo.ogv');
    await fs.writeFile(file, oldPackage);
    const inspected = runBin(['inspect', file]);
    assert.equal(inspected.status, 1);
    assert.match(inspected.stderr, /revogue/);
  });
});

test('release create repetido gera o mesmo SHA-256 e exclui artefatos da CLI', async () => {
  await withTempDir(async (dir) => {
    await writeProject(dir);
    await fs.writeFile(path.join(dir, '.env.local'), 'SEGREDO=1');
    const first = runBin(['release', 'create', dir, '--local', '--json']);
    assert.equal(first.status, 0, first.stderr);
    await fs.writeFile(path.join(dir, 'safe-game-0.1.0.ogv.sig.json'), '{}');
    const second = runBin(['release', 'create', '--local', dir, '--json']);
    assert.equal(second.status, 0, second.stderr);
    assert.equal(JSON.parse(first.stdout).sha256, JSON.parse(second.stdout).sha256);
    assert.deepEqual([...(await readProjectFiles(dir)).keys()].sort(), [...template().keys()].sort());
  });
});

test('.ogvignore exclui arquivos e pastas, com negação e âncora', async () => {
  const ignored = parseOgvIgnore('# notas\r\n*.psd\r\n/rascunho/\r\ndocs/**/*.md\r\n!docs/final/LEIA.md\r\nnivel?.tmp');
  assert.equal(ignored('arte/capa.psd', false), true);
  assert.equal(ignored('rascunho', true), true);
  assert.equal(ignored('src/rascunho', true), false);
  assert.equal(ignored('docs/a/b.md', false), true);
  assert.equal(ignored('docs/b.md', false), true);
  assert.equal(ignored('docs/final/LEIA.md', false), false);
  assert.equal(ignored('nivel1.tmp', false), true);
  assert.equal(ignored('main.js', false), false);

  await withTempDir(async (dir) => {
    await writeProject(dir);
    await fs.mkdir(path.join(dir, 'rascunho'));
    await fs.writeFile(path.join(dir, 'rascunho', 'a.txt'), 'a');
    await fs.writeFile(path.join(dir, '.ogvignore'), 'rascunho/\n');
    assert.deepEqual([...(await readProjectFiles(dir)).keys()].sort(), [...template().keys()].sort());
  });
});

test('parseArgs não consome argumentos com flags booleanas e recusa opções inválidas', () => {
  assert.deepEqual(parseArgs(['create', '--local', './jogo', '--channel=beta', '--json']), {
    positionals: ['create', './jogo'],
    flags: { local: true, channel: 'beta', json: true },
  });
  assert.deepEqual(parseArgs(['--upload=false', '--upload=true']).flags, { upload: true });
  assert.deepEqual(parseArgs(['--upload', '--upload=false']).flags, {});
  assert.deepEqual(parseArgs(['--notes', '-correções', '--', '--x']), {
    positionals: ['--x'],
    flags: { notes: '-correções' },
  });
  assert.throws(() => parseArgs(['--chanel', 'beta']), /Você quis dizer --channel\?/);
  assert.throws(() => parseArgs(['--key', '--json']), /--key exige um valor/);
  assert.throws(() => parseArgs(['--json=talvez']), CliUsageError);
});

test('opção inválida e --help não executam o comando', async () => {
  await withTempDir(async (dir) => {
    await writeProject(dir);
    const before = (await fs.readdir(dir)).sort();
    const typo = runBin(['pack', dir, '--ouut', 'x.ogv']);
    assert.equal(typo.status, 1);
    assert.match(typo.stderr, /--out\?/);
    const help = runBin(['pack', dir, '--help']);
    assert.equal(help.status, 0, help.stderr);
    assert.match(help.stdout, /Uso:/);
    assert.deepEqual((await fs.readdir(dir)).sort(), before);
  });
});

test('keygen sem --out salva a chave fora da pasta atual', async () => {
  await withTempDir(async (dir) => {
    const home = path.join(dir, 'home');
    const project = path.join(dir, 'jogo');
    await fs.mkdir(home);
    await fs.mkdir(project);
    const res = runBin(['release', 'keygen', '--json'], {
      cwd: project,
      env: { HOME: home, USERPROFILE: home },
    });
    assert.equal(res.status, 0, res.stderr);
    const { keyFile, keyId } = JSON.parse(res.stdout);
    assert.equal(keyFile, path.join(home, '.ogv', 'keys', `${keyId}.json`));
    assert.deepEqual(await fs.readdir(project), []);
  });
});

test('ogv test reconhece lifecycle.ready() no template e com encadeamento opcional', async () => {
  const lifecycle = async (files) =>
    (await testProjectFiles(files)).checks.find((c) => c.name === 'sdk-lifecycle')?.status;
  const files = template();
  assert.equal(await lifecycle(files), 'pass');
  assert.match(new TextDecoder().decode(files.get('README.md')), /`ogv test \.`/);
  files.set('main.js', enc.encode('window.OGV?.lifecycle?.ready?.();'));
  assert.equal(await lifecycle(files), 'pass');
  files.set('main.js', enc.encode('start();'));
  assert.equal(await lifecycle(files), 'warn');
});
