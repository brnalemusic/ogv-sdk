import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  assertVersionStrictlyGreater,
  compareSemverStrict,
  parseSemver,
  suggestNextVersion,
} from '../dist/semver.js';
import {
  sha256HexOfString,
  verifyReleaseDeveloperSignature,
} from '../dist/trust.js';
import { inspectOgvPackage } from '../dist/format/packager.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const binPath = path.join(root, 'bin', 'ogv.mjs');

function runBin(args, env = {}) {
  return spawnSync(process.execPath, [binPath, ...args], {
    encoding: 'utf8',
    env: { ...process.env, OGV_NO_UPDATE_CHECK: '1', ...env },
  });
}

function runBinAsync(args, env = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [binPath, ...args], {
      env: { ...process.env, OGV_NO_UPDATE_CHECK: '1', ...env },
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => {
      stdout += String(chunk);
    });
    child.stderr.on('data', (chunk) => {
      stderr += String(chunk);
    });
    child.on('close', (status) => {
      resolve({ status, stdout, stderr });
    });
  });
}

test('SemVer 2.0.0: precedência estrita, pré-releases e sugestões', () => {
  assert.ok(parseSemver('2.0.0-alpha.1+build.123'));
  assert.equal(parseSemver('01.0.0'), null);
  assert.equal(compareSemverStrict('2.0.0-alpha.1', '2.0.0-beta.2'), -1);
  assert.equal(compareSemverStrict('2.0.0-beta.2', '2.0.0-beta.10'), -1);
  assert.equal(compareSemverStrict('2.0.0-rc.1', '2.0.0'), -1);
  assert.equal(compareSemverStrict('1.0.0+a', '1.0.0+b'), 0);
  assert.throws(() => assertVersionStrictlyGreater('1.0.0', '1.0.0'));
  assert.equal(suggestNextVersion('1.2.3', 'minor'), '1.3.0');
  assert.equal(suggestNextVersion('2.0.0-beta.1', 'beta'), '2.0.0-beta.2');
});

test('ogv release keygen, sign e verify + detecção de pacote adulterado', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ogv-release-sign-'));
  const keyFile = path.join(tmpDir, 'dev-key.json');
  const sigFile = path.join(tmpDir, 'snake-v2.sig.json');
  const ogvV2 = path.join(root, 'examples', 'dist', 'ogv-snake-0.2.0.ogv');

  try {
    const keyRes = runBin(['release', 'keygen', '--out', keyFile, '--json']);
    assert.equal(keyRes.status, 0, keyRes.stderr);
    const keySummary = JSON.parse(keyRes.stdout);
    assert.equal(keySummary.ok, true);
    assert.ok(keySummary.keyId.startsWith('ogvkey_'));

    const signRes = runBin([
      'release',
      'sign',
      ogvV2,
      '--key',
      keyFile,
      '--app-internal-id',
      'app_internal_snake',
      '--release-number',
      '2',
      '--channel',
      'beta',
      '--uid',
      'dev-uid-1',
      '--out',
      sigFile,
      '--json',
    ]);
    assert.equal(signRes.status, 0, signRes.stderr);
    const signOut = JSON.parse(signRes.stdout);
    assert.equal(signOut.ok, true);

    const ogvBytes = new Uint8Array(await fs.readFile(ogvV2));
    const inspection = await inspectOgvPackage(ogvBytes);
    assert.ok(inspection.manifest);
    const manifestSha256 = await sha256HexOfString(JSON.stringify(inspection.manifest));

    const validCheck = await verifyReleaseDeveloperSignature(
      {
        appInternalId: 'app_internal_snake',
        packageId: inspection.manifest.id,
        version: inspection.manifest.version,
        releaseNumber: 2,
        channel: 'beta',
        packageSha256: inspection.sha256,
        manifestSha256,
        developerKeyId: signOut.signature.keyId,
      },
      signOut.signature
    );
    assert.equal(validCheck.valid, true);

    const tamperedCheck = await verifyReleaseDeveloperSignature(
      {
        appInternalId: 'app_internal_snake',
        packageId: inspection.manifest.id,
        version: inspection.manifest.version,
        releaseNumber: 2,
        channel: 'beta',
        packageSha256: '0'.repeat(64),
        manifestSha256,
        developerKeyId: signOut.signature.keyId,
      },
      signOut.signature
    );
    assert.equal(tamperedCheck.valid, false);
    assert.equal(tamperedCheck.code, 'INVALID_SIGNATURE');
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test('ogv release validate --base compara v0.1.0 vs v0.2.0 e bloqueia downgrade/versão igual', () => {
  const ogvV1 = path.join(root, 'examples', 'dist', 'ogv-snake-0.1.0.ogv');
  const ogvV2 = path.join(root, 'examples', 'dist', 'ogv-snake-0.2.0.ogv');

  const okRes = runBin(['release', 'validate', ogvV2, '--base', ogvV1, '--json']);
  assert.equal(okRes.status, 0, okRes.stderr);
  const okJson = JSON.parse(okRes.stdout);
  assert.equal(okJson.ok, true);
  assert.ok(okJson.diffReport);
  assert.ok(okJson.diffReport.sensitiveFlags.includes('STORAGE_SCHEMA_CHANGED'));

  const sameRes = runBin(['release', 'validate', ogvV1, '--base', ogvV1, '--json']);
  assert.equal(sameRes.status, 1);

  const downRes = runBin(['release', 'validate', ogvV1, '--base', ogvV2, '--json']);
  assert.equal(downRes.status, 1);
});

test('ogv release fluxo HTTP completo contra servidor local (create, sign, submit, status, history, cancel, promote, rollout)', async () => {
  const calls = [];
  let reviewUnavailable = false;
  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const bodyStr = Buffer.concat(chunks).toString('utf8');
      calls.push({
        method: req.method,
        url: req.url,
        auth: req.headers.authorization,
        idempotencyKey: req.headers['idempotency-key'],
        body: bodyStr,
      });

      res.setHeader('Content-Type', 'application/json');

      if (req.headers.authorization === 'Bearer forbidden-token') {
        res.statusCode = 403;
        res.end(JSON.stringify({ error: 'Token sem escopo.', code: 'FORBIDDEN' }));
        return;
      }

      if (req.method === 'POST' && req.url === '/api/ogv/developer/upload') {
        res.statusCode = 201;
        res.end(JSON.stringify({ ok: true, version: { id: 'ver_2', version: '0.2.0', status: 'draft' } }));
        return;
      }
      if (req.method === 'GET' && req.url === '/api/ogv/developer/submissions') {
        if (reviewUnavailable) {
          res.statusCode = 403;
          res.end(JSON.stringify({ error: 'Sem acesso ao feedback.' }));
          return;
        }
        res.end(JSON.stringify({ submissions: [
          { id: 'other', appId: 'other-app', versionId: 'ver_2', reviewerNote: 'Privado' },
          { id: 'sub_1', appId: 'ogv-snake', versionId: 'ver_2', status: 'changes_requested',
            reviewerNote: 'Melhore a jogabilidade.\nSegunda linha.', updatedAt: '2026-12-22T22:00:00Z',
            history: [{ at: '2026-12-22T22:00:00Z', from: 'pending_review', to: 'changes_requested', note: 'Melhore a jogabilidade.', actorUid: 'private-uid' }] }
        ] }));
        return;
      }
      if (req.method === 'POST' && req.url === '/api/ogv/developer/submissions') {
        res.statusCode = 201;
        res.end(JSON.stringify({ submission: { id: 'sub_1', version: '0.2.0', status: 'pending_review' } }));
        return;
      }
      if (req.method === 'GET' && req.url === '/api/ogv/developer/apps/ogv-snake/releases/ver_2') {
        res.end(JSON.stringify({ version: { id: 'ver_2', version: '0.2.0', status: 'changes_requested', channel: 'beta' } }));
        return;
      }
      if (req.method === 'GET' && req.url?.startsWith('/api/ogv/developer/apps/ogv-snake/releases')) {
        res.statusCode = 200;
        res.end(
          JSON.stringify({
            appId: 'ogv-snake',
            versions: [
              { id: 'ver_2', version: '0.2.0', status: 'pending_review', channel: 'beta', releaseNumber: 2, packageSha256: 'a'.repeat(64) },
              { id: 'ver_1', version: '0.1.0', status: 'published', channel: 'stable', releaseNumber: 1, packageSha256: 'b'.repeat(64) },
            ],
          })
        );
        return;
      }
      if (req.method === 'POST' && req.url === '/api/ogv/developer/apps/ogv-snake/releases/ver_2') {
        res.statusCode = 200;
        res.end(JSON.stringify({ ok: true, version: { id: 'ver_2' } }));
        return;
      }
      if (req.method === 'POST' && req.url === '/api/ogv/developer/apps/ogv-snake/rollout') {
        res.statusCode = 200;
        res.end(JSON.stringify({ ok: true, channels: {} }));
        return;
      }

      res.statusCode = 404;
      res.end(JSON.stringify({ error: 'Not Found' }));
    });
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ogv-release-http-'));
  const keyFile = path.join(tmpDir, 'key.json');
  const sigFile = path.join(tmpDir, 'sig.json');
  const ogvV2 = path.join(root, 'examples', 'dist', 'ogv-snake-0.2.0.ogv');
  const commonEnv = { OGV_API_URL: baseUrl, OGV_TOKEN: 'ogv_ci_test_token' };

  try {
    await runBinAsync(['release', 'keygen', '--out', keyFile], commonEnv);

    // Local mode (no upload even with token when --local)
    const localCreate = await runBinAsync(['release', 'create', ogvV2, '--local', '--json'], commonEnv);
    assert.equal(localCreate.status, 0, localCreate.stderr);
    assert.equal(calls.length, 0);

    // Cleanup sidecar metadata created next to examples/dist
    await fs.rm(`${ogvV2}.release.json`, { force: true });

    // Upload create
    const upRes = await runBinAsync(
      ['release', 'create', ogvV2, '--upload', '--app=ogv-snake', '--channel=beta', '--json'],
      commonEnv
    );
    assert.equal(upRes.status, 0, upRes.stderr);
    assert.ok(calls.some((c) => c.url === '/api/ogv/developer/upload' && c.idempotencyKey));

    // Sign + upload
    const signRes = await runBinAsync(
      ['release', 'sign', ogvV2, '--key', keyFile, '--out', sigFile, '--upload', '--app', 'ogv-snake', '--version-id', 'ver_2', '--json'],
      commonEnv
    );
    assert.equal(signRes.status, 0, signRes.stderr);
    assert.ok(calls.some((c) => c.body.includes('"attach_signature"')));

    // Submit missing --confirm-review-terms must fail
    const badSubmit = await runBinAsync(['release', 'submit', '--app', 'ogv-snake', '--version-id', 'ver_2'], commonEnv);
    assert.equal(badSubmit.status, 1);

    // Submit with --confirm-review-terms succeeds with Idempotency-Key
    const subRes = await runBinAsync(
      ['release', 'submit', '--app', 'ogv-snake', '--version-id', 'ver_2', '--channel', 'beta', '--confirm-review-terms', '--json'],
      commonEnv
    );
    assert.equal(subRes.status, 0, subRes.stderr);
    assert.ok(calls.some((c) => c.url === '/api/ogv/developer/submissions' && c.idempotencyKey));

    // Status & history
    const stRes = await runBinAsync(['release', 'status', '--app', 'ogv-snake', '--version-id', 'ver_2'], commonEnv);
    assert.equal(stRes.status, 0, stRes.stderr);
    const statusPayload = JSON.parse(stRes.stdout);
    assert.equal(statusPayload.version.status, 'changes_requested');
    assert.equal(statusPayload.reviewLookup, 'ok');
    assert.equal(statusPayload.reviewByVersion.ver_2.reviewerNote, 'Melhore a jogabilidade.\nSegunda linha.');
    assert.equal(statusPayload.reviewByVersion.ver_2.history[0].to, 'changes_requested');
    assert.ok(!stRes.stdout.includes('Privado'));
    assert.ok(!stRes.stdout.includes('private-uid'));
    const allStatus = await runBinAsync(['release', 'status', '--app', 'ogv-snake', '--json'], commonEnv);
    assert.equal(allStatus.status, 0, allStatus.stderr);
    assert.equal(JSON.parse(allStatus.stdout).reviewByVersion.ver_1, null);
    const ttyPreload = path.join(tmpDir, 'tty.cjs');
    await fs.writeFile(ttyPreload, 'Object.defineProperty(process.stdout, "isTTY", {value: true});');
    const humanStatus = await runBinAsync(['release', 'status', '--app', 'ogv-snake', '--version-id', 'ver_2'],
      {...commonEnv, NODE_OPTIONS: `--require="${ttyPreload}"`});
    assert.equal(humanStatus.status, 0, humanStatus.stderr);
    assert.match(humanStatus.stdout, /Alterações solicitadas/);
    assert.match(humanStatus.stdout, /Melhore a jogabilidade/);
    assert.match(humanStatus.stdout, /Histórico/);
    reviewUnavailable = true;
    const fallback = await runBinAsync(['release', 'status', '--app', 'ogv-snake', '--version-id', 'ver_2', '--json'], commonEnv);
    assert.equal(fallback.status, 0, fallback.stderr);
    assert.equal(JSON.parse(fallback.stdout).reviewLookup, 'unavailable');
    assert.equal(JSON.parse(fallback.stdout).version.status, 'changes_requested');
    assert.match(fallback.stderr, /Não foi possível consultar/);
    reviewUnavailable = false;
    const histRes = await runBinAsync(['release', 'history', '--app', 'ogv-snake', '--limit', '1', '--json'], commonEnv);
    assert.equal(histRes.status, 0, histRes.stderr);
    assert.equal(JSON.parse(histRes.stdout).count, 1);

    // Cancel & promote
    const cancelRes = await runBinAsync(['release', 'cancel', '--app', 'ogv-snake', '--version-id', 'ver_2', '--reason', 'Ajuste'], commonEnv);
    assert.equal(cancelRes.status, 0, cancelRes.stderr);
    const promoRes = await runBinAsync(['release', 'promote', '--app', 'ogv-snake', '--version-id', 'ver_2', '--to', 'stable'], commonEnv);
    assert.equal(promoRes.status, 0, promoRes.stderr);

    // Rollout valid & invalid percentage
    const badRoll = await runBinAsync(['release', 'rollout', '--app', 'ogv-snake', '--channel', 'stable', '--action', 'start', '--percentage', '7'], commonEnv);
    assert.equal(badRoll.status, 1);
    const okRoll = await runBinAsync(['release', 'rollout', '--app', 'ogv-snake', '--channel', 'stable', '--action', 'start', '--percentage', '10'], commonEnv);
    assert.equal(okRoll.status, 0, okRoll.stderr);

    // HTTP 403 propagation
    const forbRes = await runBinAsync(['release', 'status', '--app', 'ogv-snake'], {
      OGV_API_URL: baseUrl,
      OGV_TOKEN: 'forbidden-token',
    });
    assert.equal(forbRes.status, 1);
    assert.match(forbRes.stderr, /403/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await fs.rm(tmpDir, { recursive: true, force: true });
    await fs.rm(`${ogvV2}.release.json`, { force: true });
  }
});
