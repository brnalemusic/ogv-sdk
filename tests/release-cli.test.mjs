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
  sha256CanonicalManifest,
  canonicalizeJson,
  signReleaseArtifact,
  generateEd25519KeyPair,
  verifyReleaseDeveloperSignature,
} from '../dist/trust.js';
import { inspectOgvPackage, packProject } from '../dist/format/packager.js';
import { createZipArchive, extractZipArchive } from '../dist/format/zip.js';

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

function reorderedManifest(value, offset) {
  if (Array.isArray(value)) return value.map((item, i) => reorderedManifest(item, offset + i + 1));
  if (value === null || typeof value !== 'object') return value;
  const entries = Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  const start = offset % (entries.length || 1);
  const ordered = [...entries.slice(start), ...entries.slice(0, start)];
  return Object.fromEntries(ordered.map(([key, item], i) => [key, reorderedManifest(item, offset + i + 1)]));
}

test('manifest digest canônico é recursivo, preserva arrays e muda com conteúdo', async () => {
  const a = { z: 1, n: [{ zebra: 7, a: 2 }, 'fim'], metadata: { b: false, a: null } };
  const b = { metadata: { a: null, b: false }, n: [{ a: 2, zebra: 7 }, 'fim'], z: 1 };
  assert.equal(canonicalizeJson(a), '{"metadata":{"a":null,"b":false},"n":[{"a":2,"zebra":7},"fim"],"z":1}');
  assert.equal(await sha256CanonicalManifest(a), await sha256HexOfString(canonicalizeJson(a)));
  assert.equal(await sha256CanonicalManifest(a), await sha256CanonicalManifest(b));
  assert.notEqual(await sha256CanonicalManifest(a), await sha256CanonicalManifest({ ...b, n: ['fim', b.n[0]] }));
  assert.notEqual(await sha256CanonicalManifest(a), await sha256CanonicalManifest({ ...b, z: 2 }));
});

test('ogv release keygen, sign e verify + detecção de pacote adulterado', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ogv-release-sign-'));
  const keyFile = path.join(tmpDir, 'dev-key.json');
  const sigFile = path.join(tmpDir, 'snake-v2.sig.json');
  const ogvV2 = path.join(root, 'examples', 'dist', 'ogv-snake-0.2.0.ogv');

  try {
    const publicFile = path.join(tmpDir, 'public.json');
    const keyRes = runBin(['release', 'keygen', '--out', keyFile, '--public-out', publicFile, '--json']);
    assert.equal(keyRes.status, 0, keyRes.stderr);
    const keySummary = JSON.parse(keyRes.stdout);
    assert.equal(keySummary.ok, true);
    assert.ok(keySummary.keyId.startsWith('ogvkey_'));
    assert.equal(JSON.parse(await fs.readFile(publicFile, 'utf8')).fingerprint, keySummary.fingerprint);
    assert.ok(!(await fs.readFile(publicFile, 'utf8')).includes('privateKeyPkcs8Base64'));
    const savedKey = await fs.readFile(keyFile, 'utf8');
    const duplicate = runBin(['release', 'keygen', '--out', keyFile, '--json']);
    assert.notEqual(duplicate.status, 0);
    assert.equal(await fs.readFile(keyFile, 'utf8'), savedKey);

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
    const manifestSha256 = await sha256CanonicalManifest(inspection.manifest);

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
  const fixture = await inspectOgvPackage(new Uint8Array(await fs.readFile(path.join(root, 'examples', 'dist', 'ogv-snake-0.2.0.ogv'))));
  // Simulate Firestore returning a different nested key order on each read.
  const manifest = fixture.manifest;
  let readSequence = 1;
  const manifestOrders = new Set();
  let wrongManifest = false;
  function readManifest(){
    const result = reorderedManifest(wrongManifest ? {...manifest, description: "alterado"} : manifest, readSequence++);
    manifestOrders.add(JSON.stringify(result));
    return result;
  }
  const remoteVersion = { id: 'ver_2', appId: 'ogv-snake', appInternalId: 'ogvapp_real', version: '0.2.0',
    releaseNumber: 17, channel: 'beta', status: 'draft', packageSha256: fixture.sha256, manifest, developerSignature: null };
  let registeredKey;
  let rejectSignature = false;
  let reviewUnavailable = false;
  let wrongHash = false;
  const viewVersion = () => ({ ...remoteVersion, manifest: readManifest(), packageSha256: wrongHash ? '0'.repeat(64) : remoteVersion.packageSha256 });
  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', async () => {
      const bodyStr = Buffer.concat(chunks).toString('utf8');
      calls.push({
        method: req.method,
        url: req.url,
        auth: req.headers.authorization,
        idempotencyKey: req.headers['idempotency-key'],
        body: bodyStr,
      });

      res.setHeader('Content-Type', 'application/json');

      if (req.headers.authorization === 'Bearer redirect-token') {
        res.statusCode = 307;
        res.setHeader('Location', '/unexpected-redirect');
        res.end();
        return;
      }
      if (req.headers.authorization === 'Bearer forbidden-token') {
        res.statusCode = 403;
        res.end(JSON.stringify({ error: 'Token sem escopo.', code: 'FORBIDDEN' }));
        return;
      }

      if (req.method === 'POST' && req.url === '/api/ogv/developer/upload') {
        res.statusCode = 201;
        res.end(JSON.stringify({ ok: true, app: {id: 'ogv-snake', internalId: 'ogvapp_real'}, version: viewVersion() }));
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
          { id: 'old', appId: 'ogv-snake', versionId: 'ver_2', status: 'pending_review',
            reviewerNote: 'Feedback antigo', updatedAt: '2026-12-21T22:00:00Z' },
          { id: 'sub_1', appId: 'ogv-snake', versionId: 'ver_2', status: 'changes_requested',
            reviewerNote: 'Melhore a jogabilidade.\nSegunda linha.\u001b\u202e', updatedAt: '2026-12-22T22:00:00Z',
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
        res.end(JSON.stringify({ version: viewVersion() }));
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
        const body = JSON.parse(bodyStr);
        if (body.action === 'attach_signature') {
          if (rejectSignature || body.signature.keyId !== registeredKey.keyId) {
            res.statusCode = 400;
            res.end(JSON.stringify({error: 'Chave pública não registrada', code: 'KEY_NOT_REGISTERED'}));
            return;
          }
          const verified = await verifyReleaseDeveloperSignature({
            appInternalId: remoteVersion.appInternalId, packageId: remoteVersion.appId,
            version: remoteVersion.version, releaseNumber: remoteVersion.releaseNumber, channel: remoteVersion.channel,
            packageSha256: remoteVersion.packageSha256,
            manifestSha256: await sha256CanonicalManifest(readManifest()),
            developerKeyId: registeredKey.keyId,
          }, body.signature, {expectedPublicKeySpkiBase64: registeredKey.publicKeySpkiBase64});
          if (!verified.valid) {
            res.statusCode = 400;
            res.end(JSON.stringify({error: verified.reason}));
            return;
          }
          remoteVersion.developerSignature = body.signature;
          res.end(JSON.stringify({ok: true, version: viewVersion()}));
          return;
        }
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
    const generated = await runBinAsync(['release', 'keygen', '--out', keyFile, '--json'], commonEnv);
    registeredKey = JSON.parse(generated.stdout);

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

    // Never upload a package containing the private signing key.
    const extracted = await extractZipArchive(await fs.readFile(ogvV2));
    extracted.files.set('dev-key.json', await fs.readFile(keyFile));
    const leaked = await packProject(extracted.files);
    assert.equal(leaked.ok, false);
    const leakedPath = path.join(tmpDir, 'leaked.ogv');
    await fs.writeFile(leakedPath, await createZipArchive([...extracted.files].map(([name, data]) => ({ path: name, data }))));
    const beforeLeak = calls.length;
    const leakResult = await runBinAsync(['release', 'create', leakedPath, '--upload', '--channel=beta', '--key', keyFile], commonEnv);
    assert.equal(leakResult.status, 1);
    assert.match(leakResult.stderr, /PRIVATE_KEY_EMBEDDED/);
    assert.equal(calls.length, beforeLeak);

    // New signed create: attach with real sequence, channel, app ID and reordered manifest.
    remoteVersion.developerSignature = null;
    const signedCreate = await runBinAsync(['release', 'create', ogvV2, '--upload', '--app=ogv-snake', '--channel=beta',
      '--key', keyFile, '--json'], commonEnv);
    assert.equal(signedCreate.status, 0, signedCreate.stderr);
    const signedResult = JSON.parse(signedCreate.stdout);
    assert.equal(signedResult.signed, true);
    assert.equal(signedResult.version.developerSignature.keyId, registeredKey.keyId);
    assert.ok(!signedCreate.stdout.includes('privateKeyPkcs8Base64'));
    // Read-only verification checks exact local bytes and optionally pins the trusted fingerprint.
    const verifyArgs = ['release', 'verify', ogvV2, '--app', 'ogv-snake', '--version-id', 'ver_2', '--json'];
    const verified = await runBinAsync([...verifyArgs, '--fingerprint', registeredKey.fingerprint], commonEnv);
    assert.equal(verified.status, 0, verified.stderr);
    assert.equal(JSON.parse(verified.stdout).fingerprintMatched, true);
    assert.equal(JSON.parse(verified.stdout).manifestDigestMode, 'canonical');
    assert.ok(manifestOrders.size >= 3, 'multiple distinct serialized manifest orders must reach the API');
    assert.equal(JSON.parse(verified.stdout).keyRevocationChecked, false);
    const unpinned = await runBinAsync(verifyArgs, commonEnv);
    assert.equal(unpinned.status, 0, unpinned.stderr);
    assert.equal(JSON.parse(unpinned.stdout).fingerprintMatched, false);
    const wrongPin = await runBinAsync([...verifyArgs, '--fingerprint', 'a'.repeat(64)], commonEnv);
    assert.equal(wrongPin.status, 1);
    const savedSignature = remoteVersion.developerSignature;
    remoteVersion.developerSignature = {...savedSignature, signatureBase64: Buffer.alloc(64).toString('base64')};
    const tampered = await runBinAsync(verifyArgs, commonEnv);
    assert.equal(tampered.status, 1);
    remoteVersion.developerSignature = savedSignature;
    // Replay of the same signed upload does not overwrite or reattach the signature.
    const countAttach = () => calls.filter(c => c.body.includes('"attach_signature"')).length;
    const attachedBefore = countAttach();
    const retry = await runBinAsync(['release', 'create', ogvV2, '--upload', '--channel=beta', '--key', keyFile, '--json'], commonEnv);
    assert.equal(retry.status, 0, retry.stderr);
    assert.equal(countAttach(), attachedBefore);
    // An older, fully valid signature over the inspected LOCAL normalized manifest is accepted.
    const privateKey = JSON.parse(await fs.readFile(keyFile, 'utf8'));
    const legacyPayload = {
      appInternalId: remoteVersion.appInternalId, packageId: remoteVersion.appId,
      version: remoteVersion.version, releaseNumber: remoteVersion.releaseNumber, channel: remoteVersion.channel,
      packageSha256: fixture.sha256,
      manifestSha256: await sha256HexOfString(JSON.stringify(fixture.manifest)),
      developerKeyId: registeredKey.keyId
    };
    const legacyMeta = {keyId: registeredKey.keyId, publicKeySpkiBase64: registeredKey.publicKeySpkiBase64, signedByUid: 'fixture-owner'};
    assert.notEqual(legacyPayload.manifestSha256, await sha256CanonicalManifest(fixture.manifest));
    const legacySignature = await signReleaseArtifact(legacyPayload, privateKey.privateKeyPkcs8Base64, legacyMeta);
    remoteVersion.developerSignature = legacySignature;
    const legacyVerification = await runBinAsync([...verifyArgs, '--fingerprint', registeredKey.fingerprint], commonEnv);
    assert.equal(legacyVerification.status, 0, legacyVerification.stderr);
    assert.equal(JSON.parse(legacyVerification.stdout).manifestDigestMode, 'legacy-local');
    const legacyRetry = await runBinAsync(['release', 'create', ogvV2, '--upload', '--channel=beta', '--key', keyFile, '--json'], commonEnv);
    assert.equal(legacyRetry.status, 0, legacyRetry.stderr);
    assert.equal(JSON.parse(legacyRetry.stdout).version.developerSignature.signatureBase64, legacySignature.signatureBase64);
    assert.equal(countAttach(), attachedBefore);
    // Never accept a legacy digest simply because it matches a permutation from the database.
    const arbitraryRemoteDigest = await sha256HexOfString(JSON.stringify(reorderedManifest(fixture.manifest, 5)));
    assert.notEqual(arbitraryRemoteDigest, legacyPayload.manifestSha256);
    assert.notEqual(arbitraryRemoteDigest, await sha256CanonicalManifest(fixture.manifest));
    remoteVersion.developerSignature = await signReleaseArtifact({...legacyPayload, manifestSha256: arbitraryRemoteDigest}, privateKey.privateKeyPkcs8Base64, legacyMeta);
    const remoteOrderOnly = await runBinAsync(verifyArgs, commonEnv);
    assert.equal(remoteOrderOnly.status, 1);
    // Expected key and package hash are required just as in canonical verification.
    const other = await generateEd25519KeyPair();
    remoteVersion.developerSignature = await signReleaseArtifact(legacyPayload, other.privateKeyPkcs8Base64,
      {keyId: other.keyId, publicKeySpkiBase64: other.publicKeySpkiBase64, signedByUid: 'other'});
    const legacyWrongKey = await runBinAsync([...verifyArgs, '--fingerprint', registeredKey.fingerprint], commonEnv);
    assert.equal(legacyWrongKey.status, 1);
    const wrongKeyRetry = await runBinAsync(['release', 'sign', ogvV2, '--key', keyFile, '--upload', '--app', 'ogv-snake', '--version-id', 'ver_2'], commonEnv);
    assert.equal(wrongKeyRetry.status, 1);
    assert.equal(countAttach(), attachedBefore);
    remoteVersion.developerSignature = await signReleaseArtifact({...legacyPayload, packageSha256: '0'.repeat(64)}, privateKey.privateKeyPkcs8Base64, legacyMeta);
    const legacyWrongHash = await runBinAsync([...verifyArgs, '--fingerprint', registeredKey.fingerprint], commonEnv);
    assert.equal(legacyWrongHash.status, 1);
    remoteVersion.developerSignature = legacySignature;
    wrongManifest = true;
    const changedManifest = await runBinAsync(verifyArgs, commonEnv);
    assert.equal(changedManifest.status, 1);
    wrongManifest = false;
    // Wrong hash or caller-supplied channel mismatch must not send an attach request.
    remoteVersion.developerSignature = null;
    wrongHash = true;
    const mismatch = await runBinAsync(['release', 'sign', ogvV2, '--key', keyFile, '--upload', '--app', 'ogv-snake', '--version-id', 'ver_2'], commonEnv);
    assert.equal(mismatch.status, 1);
    assert.equal(countAttach(), attachedBefore);
    wrongHash = false;
    const badChannel = await runBinAsync(['release', 'sign', ogvV2, '--key', keyFile, '--upload', '--app', 'ogv-snake', '--version-id', 'ver_2', '--channel', 'stable'], commonEnv);
    assert.equal(badChannel.status, 1);
    assert.equal(countAttach(), attachedBefore);
    // An unregistered key leaves the draft and makes create exit nonzero (never submits).
    rejectSignature = true;
    const rejected = await runBinAsync(['release', 'create', ogvV2, '--upload', '--channel=beta', '--key', keyFile, '--json'], commonEnv);
    assert.equal(rejected.status, 1);
    assert.match(rejected.stderr, /ver_2/);
    assert.match(rejected.stderr, /KEY_NOT_REGISTERED/);
    assert.ok(!calls.some(c => c.url === '/api/ogv/developer/submissions' && c.method === 'POST'));
    rejectSignature = false;
    const envSigned = await runBinAsync(['release', 'create', ogvV2, '--upload', '--channel=beta', '--sign', '--json'],
      {...commonEnv, OGV_SIGNING_KEY: await fs.readFile(keyFile, 'utf8')});
    assert.equal(envSigned.status, 0, envSigned.stderr);
    assert.equal(JSON.parse(envSigned.stdout).signed, true);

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

    assert.equal(JSON.parse(calls.at(-1).body).channel, 'beta');
    // Without --channel the server must keep the channel covered by the signature.
    const keepChannel = await runBinAsync(
      ['release', 'submit', '--app', 'ogv-snake', '--version-id', 'ver_2', '--confirm-review-terms', '--json'],
      commonEnv
    );
    assert.equal(keepChannel.status, 0, keepChannel.stderr);
    assert.ok(!('channel' in JSON.parse(calls.at(-1).body)));

    // Status & history
    remoteVersion.status = 'changes_requested';
    const stRes = await runBinAsync(['release', 'status', '--app', 'ogv-snake', '--version-id', 'ver_2', '--json'], commonEnv);
    assert.equal(stRes.status, 0, stRes.stderr);
    const statusPayload = JSON.parse(stRes.stdout);
    assert.equal(statusPayload.version.status, 'changes_requested');
    assert.equal(statusPayload.reviewLookup, 'ok');
    assert.equal(statusPayload.reviewByVersion.ver_2.reviewerNote, 'Melhore a jogabilidade.\nSegunda linha.\u001b\u202e');
    assert.equal(statusPayload.reviewByVersion.ver_2.history[0].to, 'changes_requested');
    assert.ok(!stRes.stdout.includes('Privado'));
    assert.ok(!stRes.stdout.includes('private-uid'));
    const allStatus = await runBinAsync(['release', 'status', '--app', 'ogv-snake', '--json'], commonEnv);
    assert.equal(allStatus.status, 0, allStatus.stderr);
    assert.equal(JSON.parse(allStatus.stdout).reviewByVersion.ver_1, null);
    const ttyPreload = path.join(tmpDir, 'tty.cjs');
    await fs.writeFile(ttyPreload, 'Object.defineProperty(process.stdout, "isTTY", {value: true});');
    const humanStatus = await runBinAsync(['release', 'status', '--app', 'ogv-snake', '--version-id', 'ver_2'],
      {...commonEnv, NODE_OPTIONS: `--require="${ttyPreload.replaceAll("\\", "/")}"`});
    assert.equal(humanStatus.status, 0, humanStatus.stderr);
    assert.match(humanStatus.stdout, /Alterações solicitadas/);
    assert.match(humanStatus.stdout, /Melhore a jogabilidade/);
    assert.match(humanStatus.stdout, /Histórico/);
    assert.ok(!humanStatus.stdout.includes('\u001b'));
    assert.ok(!humanStatus.stdout.includes('\u202e'));
    assert.ok(!humanStatus.stdout.includes('Feedback antigo'));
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

    // Authenticated API calls reject external HTTP and refuse redirects.
    const insecure = await runBinAsync(['release', 'status', '--app', 'ogv-snake', '--server', 'http://example.invalid'], commonEnv);
    assert.equal(insecure.status, 1);
    assert.match(insecure.stderr, /HTTPS/);
    const redirected = await runBinAsync(['release', 'status', '--app', 'ogv-snake'], {...commonEnv, OGV_TOKEN: 'redirect-token'});
    assert.equal(redirected.status, 1);
    assert.ok(!calls.some(c => c.url === '/unexpected-redirect'));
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
