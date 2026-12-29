import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { OGV_PACKAGE_VERSION } from '../dist/version.js';
import { compareSemverExact, performSelfUpdate } from '../dist/cli/updater.js';
import { testProjectFiles } from '../dist/cli/tester.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const binPath = path.join(root, 'bin', 'ogv.mjs');

function runBin(args, env = {}) {
  return spawnSync(process.execPath, [binPath, ...args], {
    encoding: 'utf8',
    env: { ...process.env, OGV_NO_UPDATE_CHECK: '1', ...env },
  });
}

test('compareSemverExact ordena pré-releases corretamente', () => {
  assert.equal(compareSemverExact('0.1.0-beta.1', '0.1.0-beta.2'), -1);
  assert.equal(compareSemverExact('0.1.0-beta.2', '0.1.0-beta.10'), -1);
  assert.equal(compareSemverExact('0.1.0-beta.10', '0.1.0'), -1);
  assert.equal(compareSemverExact('0.1.0-beta.1', '0.1.0-beta.1'), 0);
  assert.equal(compareSemverExact('0.2.0', '0.1.9'), 1);
  assert.equal(compareSemverExact('v0.1.0-beta.1', '0.1.0-beta.2'), -1);
});

test('VERSION está sincronizado em todos os arquivos do pacote e site', async () => {
  const version = (await fs.readFile(path.join(root, 'VERSION'), 'utf8')).trim();
  const pkg = JSON.parse(await fs.readFile(path.join(root, 'package.json'), 'utf8'));
  const siteVersion = JSON.parse(await fs.readFile(path.join(root, 'site', 'version.json'), 'utf8'));
  const browserSdk = await fs.readFile(path.join(root, 'browser', 'ogv-sdk.js'), 'utf8');

  assert.equal(version, OGV_PACKAGE_VERSION);
  assert.equal(pkg.version, version);
  assert.equal(siteVersion.version, version);
  assert.match(browserSdk, new RegExp(`var VERSION = '${version.replace(/\./g, '\\.')}'`));
});

test('CLI end-to-end: version, init, validate, build, test, pack, inspect', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ogv-sdk-cli-'));
  const projDir = path.join(tmpDir, 'demo-game');
  const outPkg = path.join(tmpDir, 'demo-game.ogv');

  try {
    const vRes = runBin(['--version']);
    assert.equal(vRes.status, 0, vRes.stderr);
    assert.equal(vRes.stdout.trim(), OGV_PACKAGE_VERSION);

    const initRes = runBin(['init', projDir, '--id', 'demo-game', '--name', 'Demo Game', '--type', 'game']);
    assert.equal(initRes.status, 0, initRes.stderr);

    const valRes = runBin(['validate', projDir]);
    assert.equal(valRes.status, 0, valRes.stderr);

    const buildRes = runBin(['build', projDir]);
    assert.equal(buildRes.status, 0, buildRes.stderr);

    const testRes = runBin(['test', projDir]);
    assert.equal(testRes.status, 0, testRes.stderr);

    const packRes = runBin(['pack', projDir, '--out', outPkg]);
    assert.equal(packRes.status, 0, packRes.stderr);
    const packJson = JSON.parse(packRes.stdout);
    assert.equal(packJson.ok, true);
    assert.equal(packJson.id, 'demo-game');

    const inspRes = runBin(['inspect', outPkg]);
    assert.equal(inspRes.status, 0, inspRes.stderr);
    const inspJson = JSON.parse(inspRes.stdout);
    assert.equal(inspJson.valid, true);
    assert.equal(inspJson.sha256, packJson.sha256);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test('todos os 7 pacotes .ogv de referência passam em ogv inspect', async () => {
  const distDir = path.join(root, 'examples', 'dist');
  const files = (await fs.readdir(distDir)).filter((f) => f.endsWith('.ogv')).sort();
  assert.equal(files.length, 7);

  for (const file of files) {
    const res = runBin(['inspect', path.join(distDir, file)]);
    assert.equal(res.status, 0, `${file}: ${res.stderr}`);
    const parsed = JSON.parse(res.stdout);
    assert.equal(parsed.valid, true, `${file} deveria ser válido`);
  }
});

test('ogv test detecta eval(), script externo e imagens PNG obrigatórias ausentes', async () => {
  const enc = new TextEncoder();
  const manifest = {
    schemaVersion: 1,
    id: 'bad-app',
    name: 'Bad App',
    description: 'Teste de segurança',
    version: '0.1.0',
    developer: { id: 'dev', name: 'Dev' },
    type: 'application',
    entry: 'index.html',
    minRuntimeVersion: '0.1.0',
    sdkVersion: '0.1.0',
    inputMethods: ['keyboard', 'mouse'],
    orientations: ['any'],
    permissions: [],
    icons: { default: 'icon.svg' },
    covers: { landscape: 'cover.svg' },
    offlineCompatible: true,
  };
  const files = new Map([
    ['manifest.json', enc.encode(JSON.stringify(manifest))],
    ['icon.svg', enc.encode('<svg xmlns="http://www.w3.org/2000/svg"/>')],
    ['cover.svg', enc.encode('<svg xmlns="http://www.w3.org/2000/svg"/>')],
    [
      'index.html',
      enc.encode('<!doctype html><script src="https://evil.example/a.js"></script><script>eval("1+1")</script>'),
    ],
  ]);

  const res = await testProjectFiles(files);
  assert.equal(res.ok, false);
  assert.ok(res.checks.some((c) => c.name === 'manifest' && c.status === 'fail'));
  assert.match(res.checks.find((c) => c.name === 'manifest')?.detail ?? '', /PNG|banner/i);

  // Now with valid PNG media in assets/, verify external-refs, security-scan and store-media
  const { createProceduralOgvPng } = await import('../dist/format/media.js');
  const validMediaManifest = {
    ...manifest,
    icons: { default: 'assets/icon.png' },
    covers: { landscape: 'assets/cover.png', banner: 'assets/banner.png' },
  };
  const filesWithPng = new Map([
    ['manifest.json', enc.encode(JSON.stringify(validMediaManifest))],
    ['assets/icon.png', createProceduralOgvPng({ kind: 'icon', seed: 'bad-app' })],
    ['assets/cover.png', createProceduralOgvPng({ kind: 'cover', seed: 'bad-app' })],
    ['assets/banner.png', createProceduralOgvPng({ kind: 'banner', seed: 'bad-app' })],
    [
      'index.html',
      enc.encode('<!doctype html><script src="https://evil.example/a.js"></script><script>eval("1+1")</script>'),
    ],
  ]);
  const res2 = await testProjectFiles(filesWithPng);
  assert.equal(res2.ok, false);
  assert.ok(res2.checks.some((c) => c.name === 'store-media' && c.status === 'pass'));
  assert.ok(res2.checks.some((c) => c.name === 'external-refs' && c.status === 'fail'));
  assert.ok(res2.checks.some((c) => c.name === 'security-scan' && c.status === 'fail'));
});

test('performSelfUpdate funciona de forma segura em modo offline/mock', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error('offline');
  };
  try {
    const res = await performSelfUpdate({ checkOnly: true, dryRun: true, timeoutMs: 200 });
    assert.equal(res.ok, false);
    assert.equal(res.check.offline, true);
    assert.equal(res.updated, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('limites de pacote suportam jogos grandes até 200 MiB compactados', async () => {
  const {
    MAX_PACKAGE_COMPRESSED_BYTES,
    MAX_PACKAGE_UNCOMPRESSED_BYTES,
    MAX_SINGLE_FILE_BYTES,
  } = await import('../dist/constants.js');
  const { explainOgvError } = await import('../dist/error-catalog.js');

  assert.equal(MAX_PACKAGE_COMPRESSED_BYTES, 200 * 1024 * 1024);
  assert.equal(MAX_PACKAGE_UNCOMPRESSED_BYTES, 600 * 1024 * 1024);
  assert.equal(MAX_SINGLE_FILE_BYTES, 100 * 1024 * 1024);
  assert.match(explainOgvError('UPLOAD_TOO_LARGE')?.cause ?? '', /200 MiB/);
  assert.match(explainOgvError('UPLOAD_TOO_LARGE')?.action ?? '', /200 MiB/);
  assert.match(explainOgvError('ZIP_TOO_LARGE')?.cause ?? '', /200 MiB/);
});
