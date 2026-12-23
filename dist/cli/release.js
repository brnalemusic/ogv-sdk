import fs from 'node:fs/promises';
import path from 'node:path';
import { OGV_RELEASE_CHANNELS, OGV_REVIEW_ESTIMATED_BUSINESS_DAYS, OGV_ROLLOUT_PERCENTAGES, OGV_RUNTIME_VERSION, } from '../constants.js';
import { compareOgvPackages } from '../diff.js';
import { checkRuntimeCompatibility } from '../format/manifest.js';
import { inspectOgvPackage, packProject } from '../format/packager.js';
import { extractZipArchive } from '../format/zip.js';
import { isValidRolloutPercentage } from '../rollout.js';
import { assertVersionStrictlyGreater, isValidSemver } from '../semver.js';
import { canonicalizeJson, generateEd25519KeyPair, sha256HexOfString, sha256CanonicalManifest, signCanonicalPayload, signReleaseArtifact, verifyCanonicalPayload, verifyReleaseDeveloperSignature, } from '../trust.js';
const DEFAULT_SERVER_URL = 'https://chatvespera.vercel.app';
const REQUEST_TIMEOUT_MS = 30_000;
function getStringFlag(flags, key) {
    const val = flags[key];
    return typeof val === 'string' && val.trim() ? val.trim() : undefined;
}
function resolveServer(flags) {
    const raw = getStringFlag(flags, 'server') ?? process.env.OGV_API_URL ?? DEFAULT_SERVER_URL;
    return raw.replace(/\/+$/, '');
}
function resolveToken(flags) {
    return getStringFlag(flags, 'token') ?? process.env.OGV_TOKEN?.trim() ?? '';
}
function parseChannel(raw, fallback = 'stable') {
    if (!raw)
        return fallback;
    const normalized = raw.toLowerCase();
    if (OGV_RELEASE_CHANNELS.includes(normalized)) {
        return normalized;
    }
    return null;
}
function outputJson(payload) {
    console.log(JSON.stringify(payload, null, 2));
}
async function readDirRecursive(rootDir, currentDir = rootDir, map = new Map()) {
    const entries = await fs.readdir(currentDir, { withFileTypes: true });
    for (const entry of entries) {
        if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === '.ogv-build') {
            continue;
        }
        const full = path.join(currentDir, entry.name);
        if (entry.isDirectory()) {
            await readDirRecursive(rootDir, full, map);
        }
        else if (entry.isFile()) {
            if (entry.name.endsWith('.ogv'))
                continue;
            const rel = path.relative(rootDir, full).split(path.sep).join('/');
            const buf = await fs.readFile(full);
            map.set(rel, new Uint8Array(buf));
        }
    }
    return map;
}
async function loadPackageBytes(targetPath, outPathOverride) {
    const resolved = path.resolve(targetPath);
    let stat;
    try {
        stat = await fs.stat(resolved);
    }
    catch {
        return { ok: false, error: `Caminho não encontrado: ${resolved}` };
    }
    if (stat.isDirectory()) {
        const files = await readDirRecursive(resolved);
        const packed = await packProject(files);
        if (!packed.ok || !packed.ogvBytes || !packed.manifest) {
            const diag = packed.diagnostics.map((d) => `${d.file} (${d.code}): ${d.message}`).join('; ');
            return { ok: false, error: diag || 'Falha ao empacotar o diretório em .ogv.' };
        }
        const defaultOut = path.join(resolved, `${packed.manifest.id}-${packed.manifest.version}.ogv`);
        const outFile = path.resolve(outPathOverride ?? defaultOut);
        await fs.mkdir(path.dirname(outFile), { recursive: true });
        await fs.writeFile(outFile, packed.ogvBytes);
        return { ok: true, bytes: packed.ogvBytes, ogvPath: outFile };
    }
    const raw = await fs.readFile(resolved);
    return { ok: true, bytes: new Uint8Array(raw), ogvPath: resolved };
}
async function apiFetchJson(url, options) {
    const headers = {};
    if (options.token) {
        headers.Authorization = `Bearer ${options.token}`;
    }
    if (options.idempotencyKey) {
        headers['Idempotency-Key'] = options.idempotencyKey;
    }
    if (options.contentType) {
        headers['Content-Type'] = options.contentType;
    }
    try {
        const endpoint = new URL(url);
        const loopback = ['127.0.0.1', 'localhost', '[::1]'].includes(endpoint.hostname);
        if (endpoint.username || endpoint.password || (endpoint.protocol !== 'https:' && !(endpoint.protocol === 'http:' && loopback))) {
            return { ok: false, status: 0, data: null, error: 'Use HTTPS para a API OGV; HTTP permitido apenas para testes locais.' };
        }
        const res = await fetch(endpoint, {
            redirect: 'error',
            method: options.method,
            headers,
            body: options.body,
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
        const text = await res.text();
        let parsed = null;
        try {
            parsed = text ? JSON.parse(text) : null;
        }
        catch {
            parsed = null;
        }
        if (!res.ok) {
            const errObj = parsed;
            const cleanError = (value) => {
                const clean = String(value ?? '').replace(/[\p{Cc}\p{Cf}]/gu, ' ');
                return options.token ? clean.split(options.token).join('[TOKEN REDIGIDO]') : clean;
            };
            const detail = cleanError(errObj?.error ?? (text.slice(0, 240) || `HTTP ${res.status}`));
            return {
                ok: false,
                status: res.status,
                data: parsed,
                error: errObj?.code ? `${detail} (${cleanError(errObj.code)})` : detail,
            };
        }
        return { ok: true, status: res.status, data: parsed };
    }
    catch (err) {
        return {
            ok: false,
            status: 0,
            data: null,
            error: err instanceof Error ? err.message : String(err),
        };
    }
}
async function loadSigningKey(flags) {
    const keyPath = getStringFlag(flags, 'key');
    let rawJson;
    if (keyPath) {
        rawJson = await fs.readFile(path.resolve(keyPath), 'utf8');
    }
    else if (process.env.OGV_SIGNING_KEY?.trim()) {
        rawJson = process.env.OGV_SIGNING_KEY.trim();
    }
    else {
        throw new Error('Informe a chave privada via --key <arquivo.json> ou variável de ambiente OGV_SIGNING_KEY.');
    }
    let parsed;
    try {
        parsed = JSON.parse(rawJson);
    }
    catch {
        throw new Error('Arquivo/segredo de assinatura não contém JSON válido.');
    }
    if (!parsed || typeof parsed.keyId !== 'string' || !parsed.keyId ||
        typeof parsed.publicKeySpkiBase64 !== 'string' || !parsed.publicKeySpkiBase64 ||
        typeof parsed.privateKeyPkcs8Base64 !== 'string' || !parsed.privateKeyPkcs8Base64) {
        throw new Error('Arquivo de chave inválido: campos obrigatórios keyId, publicKeySpkiBase64, privateKeyPkcs8Base64.');
    }
    return parsed;
}
/** Read authoritative persisted metadata before signing, never guess IDs or sequence numbers. */
async function readReleaseForVerification(options) {
    const { server, token, appId, versionId, manifest, packageSha256 } = options;
    const url = `${server}/api/ogv/developer/apps/${encodeURIComponent(appId)}/releases/${encodeURIComponent(versionId)}`;
    const status = await apiFetchJson(url, { method: 'GET', token });
    const version = status.data?.version;
    if (!status.ok || !version) {
        throw new Error(`Não foi possível obter metadados da release (HTTP ${status.status}): ${status.error ?? 'resposta inválida'}`);
    }
    if (version.id !== versionId || version.appId !== appId || appId !== manifest.id ||
        version.version !== manifest.version || version.packageSha256 !== packageSha256 ||
        !version.manifest || canonicalizeJson(version.manifest) !== canonicalizeJson(manifest) ||
        typeof version.appInternalId !== 'string' || !version.appInternalId ||
        typeof version.releaseNumber !== 'number' || !Number.isSafeInteger(version.releaseNumber) || version.releaseNumber < 1 ||
        !version.channel || !OGV_RELEASE_CHANNELS.includes(version.channel)) {
        throw new Error('Os metadados ou o SHA-256 da release remota não correspondem ao pacote local.');
    }
    if ((options.expectedChannel !== undefined && options.expectedChannel !== version.channel) ||
        (options.expectedInternalId !== undefined && options.expectedInternalId !== version.appInternalId) ||
        (options.expectedReleaseNumber !== undefined && options.expectedReleaseNumber !== String(version.releaseNumber))) {
        throw new Error('Os parâmetros de assinatura não correspondem aos metadados da release remota.');
    }
    // Firestore may reorder nested object keys on every read. The normalized local
    // manifest was checked for semantic equality above; sign its canonical digest.
    const payload = {
        appInternalId: version.appInternalId,
        packageId: manifest.id,
        version: manifest.version,
        releaseNumber: version.releaseNumber,
        channel: version.channel,
        packageSha256,
        manifestSha256: await sha256CanonicalManifest(manifest),
    };
    return { url, version, payload };
}
/**
 * Check an already stored signature. Only the deterministic normalized manifest
 * inspected from the exact local package is eligible for legacy JSON.stringify
 * verification; never hash the current Firestore map representation as a fallback.
 */
async function verifyStoredManifestSignature(payload, localManifest, signature, expectedPublicKeySpkiBase64) {
    const options = { expectedPublicKeySpkiBase64 };
    const canonical = await verifyReleaseDeveloperSignature(payload, signature, options);
    if (canonical.valid)
        return { ...canonical, manifestDigestMode: 'canonical' };
    if (canonical.code !== 'INVALID_SIGNATURE')
        return canonical;
    const legacyDigest = await sha256HexOfString(JSON.stringify(localManifest));
    if (legacyDigest === payload.manifestSha256)
        return canonical;
    const legacy = await verifyReleaseDeveloperSignature({ ...payload, manifestSha256: legacyDigest }, signature, options);
    return legacy.valid
        ? { ...legacy, manifestDigestMode: 'legacy-local' }
        : canonical;
}
async function signAndAttachRelease(options) {
    const { key, token, versionId, packageSha256 } = options;
    const result = await readReleaseForVerification(options);
    const { url, version } = result;
    const payload = { ...result.payload, developerKeyId: key.keyId };
    if (version.revoked || version.status === 'revoked')
        throw new Error('A release está revogada.');
    if (version.developerSignature) {
        const existing = version.developerSignature;
        if (existing.keyId === key.keyId) {
            const check = await verifyStoredManifestSignature(payload, options.manifest, existing, key.publicKeySpkiBase64);
            if (check.valid)
                return { signature: existing, remote: version };
        }
        throw new Error('A release já contém outra assinatura ou uma assinatura inválida; não será sobrescrita automaticamente.');
    }
    if (!['draft', 'changes_requested', 'pending_review', 'in_review'].includes(version.status)) {
        throw new Error('A release não está em estado apropriado para anexar uma assinatura; crie uma nova release.');
    }
    const signature = await signReleaseArtifact(payload, key.privateKeyPkcs8Base64, {
        keyId: key.keyId,
        publicKeySpkiBase64: key.publicKeySpkiBase64,
        signedByUid: options.signedByUid ?? key.keyId,
    });
    const localCheck = await verifyReleaseDeveloperSignature(payload, signature, {
        expectedPublicKeySpkiBase64: key.publicKeySpkiBase64,
    });
    if (!localCheck.valid)
        throw new Error('A chave privada não corresponde à chave pública informada.');
    const attach = await apiFetchJson(url, {
        method: 'POST', token, contentType: 'application/json',
        body: JSON.stringify({ action: 'attach_signature', signature }),
    });
    const remote = attach.data?.version;
    if (!attach.ok || !remote || remote.id !== versionId || remote.packageSha256 !== packageSha256 ||
        remote.developerSignature?.signatureBase64 !== signature.signatureBase64 ||
        remote.developerSignature?.payloadSha256 !== signature.payloadSha256) {
        throw new Error(`Assinatura não confirmada (HTTP ${attach.status}): ${attach.error ?? 'resposta inválida'}`);
    }
    const confirmed = await readReleaseForVerification(options);
    const confirmedSignature = confirmed.version.developerSignature;
    const confirmedCheck = confirmedSignature && await verifyReleaseDeveloperSignature({ ...confirmed.payload, developerKeyId: key.keyId }, confirmedSignature, { expectedPublicKeySpkiBase64: key.publicKeySpkiBase64 });
    if (!confirmedCheck?.valid || confirmedSignature?.keyId !== key.keyId ||
        confirmedSignature?.signatureBase64 !== signature.signatureBase64) {
        throw new Error('A assinatura persistida não corresponde à assinatura enviada.');
    }
    return { signature, remote: confirmed.version };
}
export function printReleaseUsage() {
    console.log(`OGV Release Management CLI

Uso:
  ogv release keygen [--out <chave.json>] [--public-out <publica.json>] [--prefix ogvkey]
  ogv release create <dir-ou-ogv> [--app <appId>] [--channel stable|beta|alpha] [--notes <texto>] [--signature <sig.json> | --key <chave.json> | --sign] [--out <arquivo.ogv>] [--upload] [--local] [--server <url>] [--token <tok>] [--idempotency-key <key>] [--json]
  ogv release validate <dir-ou-ogv> [--base <anterior.ogv>] [--runtime <ver>] [--json]
  ogv release sign <arquivo.ogv> [--key <chave.json>] [--app-internal-id <id>] [--release-number <n>] [--channel stable|beta|alpha] [--uid <uid>] [--out <arquivo.sig.json>] [--upload --app <appId> --version-id <versionId>] [--server <url>] [--token <tok>] [--json]
  ogv release verify <arquivo.ogv> --app <appId> --version-id <versionId> [--fingerprint <sha256>] [--server <url>] [--token <tok>] [--json]
  ogv release submit --app <appId> --version-id <versionId> [--channel stable|beta|alpha] [--rollout <pct>] [--confirm-review-terms] [--critical-justification <texto>] [--idempotency-key <key>] [--server <url>] [--token <tok>] [--json]
  ogv release status --app <appId> [--version-id <versionId>] [--server <url>] [--token <tok>] [--json]
  ogv release history --app <appId> [--limit <n>] [--server <url>] [--token <tok>] [--json]
  ogv release cancel --app <appId> --version-id <versionId> [--reason <texto>] [--server <url>] [--token <tok>] [--json]
  ogv release promote --app <appId> --version-id <versionId> --to <stable|beta|alpha> [--reason <texto>] [--server <url>] [--token <tok>] [--json]
  ogv release rollout --app <appId> --channel <stable|beta|alpha> --action <start|increase|pause|resume|halt> [--percentage <1|5|10|25|50|100>] [--reason <texto>] [--server <url>] [--token <tok>] [--json]

Variáveis de ambiente:
  OGV_API_URL       URL base da API do Vespera (padrão: ${DEFAULT_SERVER_URL})
  OGV_TOKEN         Token CI/CD com escopo restrito (release:create, release:submit, etc.)
  OGV_SIGNING_KEY   Conteúdo JSON da chave Ed25519 (alternativa a --key)

Nota: tokens de automação não podem ignorar revisão administrativa, contrassinatura oficial ou políticas de segurança.`);
}
export async function runReleaseCommand(positionals, flags) {
    const [subcommand, target] = positionals;
    const asJson = Boolean(flags.json);
    const server = resolveServer(flags);
    const token = resolveToken(flags);
    if (!subcommand || subcommand === 'help' || Boolean(flags.help)) {
        printReleaseUsage();
        return 0;
    }
    // 1. keygen
    if (subcommand === 'keygen') {
        const prefix = getStringFlag(flags, 'prefix') ?? 'ogvkey';
        const pair = await generateEd25519KeyPair(prefix);
        const outFile = path.resolve(getStringFlag(flags, 'out') ?? `${pair.keyId}.json`);
        await fs.mkdir(path.dirname(outFile), { recursive: true });
        await fs.writeFile(outFile, `${JSON.stringify(pair, null, 2)}\n`, { encoding: 'utf8', mode: 0o600, flag: 'wx' });
        const publicPath = getStringFlag(flags, 'public-out');
        if (publicPath) {
            await fs.mkdir(path.dirname(path.resolve(publicPath)), { recursive: true });
            await fs.writeFile(path.resolve(publicPath), `${JSON.stringify({
                keyId: pair.keyId, fingerprint: pair.fingerprint, publicKeySpkiBase64: pair.publicKeySpkiBase64,
            }, null, 2)}\n`, { encoding: 'utf8', flag: 'wx' });
        }
        const summary = {
            ok: true,
            keyFile: outFile,
            keyId: pair.keyId,
            fingerprint: pair.fingerprint,
            publicKeySpkiBase64: pair.publicKeySpkiBase64,
        };
        if (asJson) {
            outputJson(summary);
        }
        else {
            console.log(`[ogv release keygen] Chave Ed25519 salva em ${outFile}`);
            console.log(`  keyId:       ${pair.keyId}`);
            console.log(`  fingerprint: ${pair.fingerprint}`);
            console.log(`  publicKey:   ${pair.publicKeySpkiBase64}`);
            console.log('  (A chave privada foi gravada apenas no arquivo acima; nunca faça commit dela.)');
        }
        return 0;
    }
    // 2. validate
    if (subcommand === 'validate') {
        if (!target) {
            console.error('Erro: informe o diretório do projeto ou caminho do arquivo .ogv.');
            return 1;
        }
        const loaded = await loadPackageBytes(target);
        if (!loaded.ok || !loaded.bytes) {
            console.error(`[ogv release validate] ${loaded.error}`);
            return 1;
        }
        const runtimeVersion = getStringFlag(flags, 'runtime') ?? OGV_RUNTIME_VERSION;
        const inspection = await inspectOgvPackage(loaded.bytes);
        const errors = [];
        for (const err of inspection.errors) {
            errors.push(`${err.code}: ${err.message}`);
        }
        if (!inspection.manifest) {
            errors.push('Manifesto ausente ou inválido.');
        }
        else {
            if (!isValidSemver(inspection.manifest.version)) {
                errors.push(`Versão SemVer 2.0.0 inválida: "${inspection.manifest.version}".`);
            }
            const compat = checkRuntimeCompatibility(inspection.manifest, runtimeVersion);
            if (!compat.compatible) {
                errors.push(compat.reason ?? 'Incompatível com o OGV Runtime informado.');
            }
        }
        const criticalAlerts = inspection.securityAlerts.filter((a) => a.severity === 'critical');
        for (const a of criticalAlerts) {
            errors.push(`SEGURANÇA CRÍTICA (${a.code}): ${a.message}`);
        }
        let diffReport = null;
        const basePath = getStringFlag(flags, 'base');
        if (basePath && inspection.manifest) {
            const baseLoaded = await loadPackageBytes(basePath);
            if (!baseLoaded.ok || !baseLoaded.bytes) {
                errors.push(`Pacote base inválido: ${baseLoaded.error}`);
            }
            else {
                const baseInspection = await inspectOgvPackage(baseLoaded.bytes);
                if (baseInspection.manifest) {
                    try {
                        assertVersionStrictlyGreater(inspection.manifest.version, baseInspection.manifest.version);
                    }
                    catch (err) {
                        errors.push(err instanceof Error ? err.message : String(err));
                    }
                }
                try {
                    diffReport = await compareOgvPackages(baseLoaded.bytes, loaded.bytes);
                }
                catch (err) {
                    errors.push(`Falha ao calcular diff: ${err instanceof Error ? err.message : String(err)}`);
                }
            }
        }
        const ok = inspection.valid && errors.length === 0;
        if (asJson) {
            outputJson({
                ok,
                ogvPath: loaded.ogvPath,
                id: inspection.manifest?.id ?? null,
                version: inspection.manifest?.version ?? null,
                sha256: inspection.sha256,
                runtimeVersion,
                warnings: inspection.warnings,
                securityAlerts: inspection.securityAlerts,
                errors,
                ...(diffReport ? { diffReport } : {}),
            });
        }
        else if (ok) {
            console.log(`[ogv release validate] OK — ${inspection.manifest?.id}@${inspection.manifest?.version} (sha256: ${inspection.sha256.slice(0, 12)}...)`);
            if (diffReport) {
                console.log(`  diff vs ${diffReport.baseVersion ?? 'inicial'}: +${diffReport.filesAdded.length} / -${diffReport.filesRemoved.length} / ~${diffReport.filesModified.length} arq., risco=${diffReport.riskLevel}`);
                if (diffReport.sensitiveFlags.length > 0) {
                    console.log(`  flags sensíveis: ${diffReport.sensitiveFlags.join(', ')}`);
                }
            }
        }
        else {
            for (const e of errors)
                console.error(`[ERRO] ${e}`);
        }
        return ok ? 0 : 1;
    }
    // 3. create
    if (subcommand === 'create') {
        if (!target) {
            console.error('Erro: informe o diretório do projeto ou caminho do arquivo .ogv.');
            return 1;
        }
        const channel = parseChannel(getStringFlag(flags, 'channel'), 'stable');
        if (!channel) {
            console.error(`Erro: canal inválido. Use: ${OGV_RELEASE_CHANNELS.join(', ')}.`);
            return 1;
        }
        const loaded = await loadPackageBytes(target, getStringFlag(flags, 'out'));
        if (!loaded.ok || !loaded.bytes || !loaded.ogvPath) {
            console.error(`[ogv release create] ${loaded.error}`);
            return 1;
        }
        const inspection = await inspectOgvPackage(loaded.bytes);
        if (!inspection.valid || !inspection.manifest) {
            console.error('[ogv release create] Pacote inválido:');
            for (const e of inspection.errors)
                console.error(`  - ${e.code}: ${e.message}`);
            return 1;
        }
        const criticalAlerts = inspection.securityAlerts.filter((a) => a.severity === 'critical');
        if (criticalAlerts.length > 0) {
            console.error('[ogv release create] Pacote contém alertas críticos de segurança:');
            for (const a of criticalAlerts)
                console.error(`  - ${a.code}: ${a.message}`);
            return 1;
        }
        const appId = getStringFlag(flags, 'app') ?? inspection.manifest.id;
        const notes = getStringFlag(flags, 'notes') ?? inspection.manifest.publish?.releaseNotes ?? '';
        const manifestSha256 = await sha256CanonicalManifest(inspection.manifest);
        let signatureJson;
        const sigPath = getStringFlag(flags, 'signature');
        if (sigPath) {
            signatureJson = await fs.readFile(path.resolve(sigPath), 'utf8');
            JSON.parse(signatureJson); // Validate JSON before upload
        }
        const shouldUpload = Boolean(flags.upload) || (Boolean(token) && !Boolean(flags.local));
        const wantsSigning = Boolean(flags.sign) || Boolean(flags.key);
        if (wantsSigning && (!shouldUpload || signatureJson)) {
            console.error('Erro: --key/--sign requer upload e não pode ser combinado com --signature.');
            return 1;
        }
        let signingKey;
        if (wantsSigning) {
            try {
                signingKey = await loadSigningKey(flags);
                // Fail locally before uploading if the keypair is malformed or a credential is embedded in the package.
                const probe = { type: 'ogv.cli.keypair-check.v1' };
                const proof = await signCanonicalPayload(probe, signingKey.privateKeyPkcs8Base64);
                const check = await verifyCanonicalPayload(probe, proof.signatureBase64, signingKey.publicKeySpkiBase64, proof.payloadSha256);
                if (!check.valid)
                    throw new Error('A chave privada não corresponde à chave pública informada.');
                const archive = await extractZipArchive(loaded.bytes);
                if (!archive.ok)
                    throw new Error('Não foi possível verificar as credenciais no pacote.');
                const rawKey = Buffer.from(signingKey.privateKeyPkcs8Base64, 'base64');
                for (const bytes of archive.files.values()) {
                    const contents = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
                    if (contents.includes(signingKey.privateKeyPkcs8Base64) || contents.includes(rawKey) ||
                        (token && contents.includes(token))) {
                        throw new Error('O pacote contém a chave privada ou token usado neste upload. Remova a credencial e reempacote.');
                    }
                }
            }
            catch (err) {
                console.error(`[ogv release create] ${err instanceof Error ? err.message : String(err)}`);
                return 1;
            }
        }
        if (shouldUpload) {
            if (!token) {
                console.error('Erro: informe o token via --token ou variável OGV_TOKEN para fazer upload.');
                return 1;
            }
            const idempotencyKey = getStringFlag(flags, 'idempotency-key') ?? `ogv-cli-create-${inspection.sha256.slice(0, 24)}`;
            const form = new FormData();
            const copy = new Uint8Array(loaded.bytes.byteLength);
            copy.set(loaded.bytes);
            form.append('file', new Blob([copy], { type: 'application/octet-stream' }), path.basename(loaded.ogvPath));
            form.append('appId', appId);
            form.append('channel', channel);
            if (notes)
                form.append('releaseNotes', notes);
            if (signatureJson)
                form.append('developerSignature', signatureJson);
            const res = await apiFetchJson(`${server}/api/ogv/developer/upload`, {
                method: 'POST',
                token,
                idempotencyKey,
                body: form,
            });
            if (!res.ok) {
                console.error(`[ogv release create] Upload falhou (HTTP ${res.status}): ${res.error}`);
                return 1;
            }
            if (signingKey) {
                const uploaded = res.data;
                const versionId = uploaded?.version?.id;
                if (!versionId) {
                    console.error('[ogv release create] Upload não retornou versionId; não foi possível assinar.');
                    return 1;
                }
                try {
                    const { remote } = await signAndAttachRelease({
                        server, token, appId, versionId, key: signingKey, manifest: inspection.manifest,
                        packageSha256: inspection.sha256, expectedChannel: channel,
                        signedByUid: uploaded?.app?.ownerUid,
                    });
                    if (asJson)
                        outputJson({ ...res.data, version: remote, signed: true });
                    else
                        console.log(`[ogv release create] Upload assinado e confirmado: ${appId}@${remote.version} (versionId: ${versionId}, canal: ${channel}).`);
                    return 0;
                }
                catch (err) {
                    console.error(`[ogv release create] Rascunho criado (versionId: ${versionId}), mas a assinatura não foi confirmada: ${err instanceof Error ? err.message : String(err)}`);
                    console.error('Corrija a chave/credencial e repita o comando com a mesma chave de idempotência, ou use release sign --upload para este versionId. Não submeta antes de confirmar a assinatura.');
                    return 1;
                }
            }
            if (asJson) {
                outputJson(res.data);
            }
            else {
                const ver = res.data?.version;
                console.log(`[ogv release create] Upload enviado para quarentena: ${appId}@${ver?.version ?? inspection.manifest.version} (versionId: ${ver?.id ?? '-'}, canal: ${channel})`);
            }
            return 0;
        }
        const releaseMetaPath = `${loaded.ogvPath}.release.json`;
        const meta = {
            appId,
            version: inspection.manifest.version,
            sha256: inspection.sha256,
            manifestSha256,
            channel,
            compressedBytes: inspection.compressedBytes,
            fileCount: inspection.fileCount,
            ogvPath: loaded.ogvPath,
            releaseNotes: notes || undefined,
            createdAt: new Date().toISOString(),
        };
        await fs.writeFile(releaseMetaPath, `${JSON.stringify(meta, null, 2)}\n`, 'utf8');
        if (asJson) {
            outputJson({ ok: true, mode: 'local', metaPath: releaseMetaPath, ...meta });
        }
        else {
            console.log(`[ogv release create] Release local preparada: ${loaded.ogvPath}`);
            console.log(`  Metadados: ${releaseMetaPath}`);
            console.log(`  Próximos passos:`);
            console.log(`    ogv release create "${loaded.ogvPath}" --upload --app ${appId} --channel ${channel} --key <chave.json>`);
        }
        return 0;
    }
    // 4. sign
    if (subcommand === 'sign') {
        if (!target) {
            console.error('Erro: informe o caminho do arquivo .ogv a ser assinado.');
            return 1;
        }
        const resolvedOgv = path.resolve(target);
        const bytes = new Uint8Array(await fs.readFile(resolvedOgv));
        const inspection = await inspectOgvPackage(bytes);
        if (!inspection.valid || !inspection.manifest) {
            console.error('[ogv release sign] Pacote .ogv inválido.');
            return 1;
        }
        const channel = parseChannel(getStringFlag(flags, 'channel'), 'stable');
        if (!channel) {
            console.error(`Erro: canal inválido. Use: ${OGV_RELEASE_CHANNELS.join(', ')}.`);
            return 1;
        }
        let key;
        try {
            key = await loadSigningKey(flags);
        }
        catch (err) {
            console.error(`[ogv release sign] ${err instanceof Error ? err.message : String(err)}`);
            return 1;
        }
        if (flags.upload) {
            const appId = getStringFlag(flags, 'app');
            const versionId = getStringFlag(flags, 'version-id');
            if (!appId || !versionId || !token) {
                console.error('Erro: --upload requer --app <appId>, --version-id <versionId> e --token/OGV_TOKEN.');
                return 1;
            }
            try {
                const { signature, remote } = await signAndAttachRelease({
                    server, token, appId, versionId, key, manifest: inspection.manifest,
                    packageSha256: inspection.sha256,
                    expectedChannel: getStringFlag(flags, 'channel') ? channel : undefined,
                    expectedInternalId: getStringFlag(flags, 'app-internal-id'),
                    expectedReleaseNumber: getStringFlag(flags, 'release-number'),
                    signedByUid: getStringFlag(flags, 'uid'),
                });
                const outPath = path.resolve(getStringFlag(flags, 'out') ?? `${resolvedOgv}.sig.json`);
                await fs.mkdir(path.dirname(outPath), { recursive: true });
                await fs.writeFile(outPath, `${JSON.stringify(signature, null, 2)}\n`, 'utf8');
                if (asJson)
                    outputJson({ ok: true, sigFile: outPath, signature, remote: { version: remote } });
                else
                    console.log(`[ogv release sign] Assinatura confirmada em ${appId}/${versionId} (${outPath})`);
                return 0;
            }
            catch (err) {
                console.error(`[ogv release sign] ${err instanceof Error ? err.message : String(err)}`);
                return 1;
            }
        }
        const appInternalId = getStringFlag(flags, 'app-internal-id') ?? inspection.manifest.id;
        const releaseNumber = Number.parseInt(getStringFlag(flags, 'release-number') ?? '1', 10);
        const signedByUid = getStringFlag(flags, 'uid') ?? key.keyId;
        const manifestSha256 = await sha256CanonicalManifest(inspection.manifest);
        const signature = await signReleaseArtifact({
            appInternalId,
            packageId: inspection.manifest.id,
            version: inspection.manifest.version,
            releaseNumber: Number.isFinite(releaseNumber) && releaseNumber >= 1 ? releaseNumber : 1,
            channel,
            packageSha256: inspection.sha256,
            manifestSha256,
            developerKeyId: key.keyId,
        }, key.privateKeyPkcs8Base64, {
            keyId: key.keyId,
            publicKeySpkiBase64: key.publicKeySpkiBase64,
            signedByUid,
        });
        const outPath = path.resolve(getStringFlag(flags, 'out') ?? `${resolvedOgv}.sig.json`);
        await fs.mkdir(path.dirname(outPath), { recursive: true });
        await fs.writeFile(outPath, `${JSON.stringify(signature, null, 2)}\n`, 'utf8');
        if (asJson) {
            outputJson({ ok: true, sigFile: outPath, signature });
        }
        else {
            console.log(`[ogv release sign] Assinatura Ed25519 salva em ${outPath}`);
            console.log(`  keyId:         ${signature.keyId}`);
            console.log(`  payloadSha256: ${signature.payloadSha256}`);
        }
        return 0;
    }
    // Remote verification is read-only and never requires the private key.
    if (subcommand === 'verify') {
        const appId = getStringFlag(flags, 'app');
        const versionId = getStringFlag(flags, 'version-id');
        const fingerprint = getStringFlag(flags, 'fingerprint')?.toLowerCase();
        if (!target || !appId || !versionId || !token || (flags.fingerprint && !/^[a-f0-9]{64}$/.test(fingerprint ?? ''))) {
            console.error('Erro: informe pacote .ogv, --app, --version-id, OGV_TOKEN e, opcionalmente, fingerprint SHA-256 de 64 dígitos.');
            return 1;
        }
        try {
            const inspection = await inspectOgvPackage(new Uint8Array(await fs.readFile(path.resolve(target))));
            if (!inspection.valid || !inspection.manifest)
                throw new Error('Pacote .ogv inválido.');
            const { version, payload } = await readReleaseForVerification({
                server, token, appId, versionId, manifest: inspection.manifest, packageSha256: inspection.sha256,
            });
            if (version.revoked || version.status === 'revoked')
                throw new Error('A release está revogada.');
            const signature = version.developerSignature;
            if (!signature)
                throw new Error('A release não possui assinatura do desenvolvedor.');
            const verified = await verifyStoredManifestSignature({ ...payload, developerKeyId: signature.keyId }, inspection.manifest, signature);
            if (!verified.valid || (fingerprint && fingerprint !== signature.keyFingerprint.toLowerCase())) {
                throw new Error(verified.reason ?? 'Fingerprint não corresponde à chave pública esperada.');
            }
            const summary = { ok: true, appId, versionId, packageSha256: inspection.sha256,
                fingerprint: signature.keyFingerprint, fingerprintMatched: Boolean(fingerprint),
                keyRevocationChecked: false, status: version.status,
                manifestDigestMode: 'manifestDigestMode' in verified ? verified.manifestDigestMode : undefined };
            if (asJson)
                outputJson(summary);
            else {
                console.log(`[ogv release verify] Assinatura Ed25519 válida para ${appId}/${versionId} e hash do pacote.`);
                console.log(`  Fingerprint: ${signature.keyFingerprint}`);
                if ('manifestDigestMode' in verified && verified.manifestDigestMode === 'legacy-local') {
                    console.log('  Digest de manifesto legado confirmado a partir do pacote local exato.');
                }
                if (!fingerprint)
                    console.log('  Sem fingerprint esperado; identidade da chave não foi confirmada independentemente.');
                console.log('  A revogação da chave não foi consultada; revisão administrativa e contrassinatura continuam obrigatórias.');
            }
            return 0;
        }
        catch (err) {
            console.error(`[ogv release verify] ${err instanceof Error ? err.message : String(err)}`);
            return 1;
        }
    }
    // Remote commands require token
    if (!token) {
        console.error('Erro: autenticação obrigatória. Informe --token <tok> ou defina OGV_TOKEN.');
        return 1;
    }
    // 5. submit
    if (subcommand === 'submit') {
        const appId = getStringFlag(flags, 'app');
        const versionId = getStringFlag(flags, 'version-id');
        if (!appId || !versionId) {
            console.error('Erro: --app <appId> e --version-id <versionId> são obrigatórios.');
            return 1;
        }
        if (!flags['confirm-review-terms']) {
            console.error(`Erro: adicione --confirm-review-terms para confirmar ciência da revisão administrativa (~${OGV_REVIEW_ESTIMATED_BUSINESS_DAYS} dias úteis estimados; sem aprovação automática).`);
            return 1;
        }
        const channel = parseChannel(getStringFlag(flags, 'channel'), 'stable');
        if (!channel) {
            console.error(`Erro: canal inválido. Use: ${OGV_RELEASE_CHANNELS.join(', ')}.`);
            return 1;
        }
        const rolloutRaw = getStringFlag(flags, 'rollout');
        let initialRolloutPercentage;
        if (rolloutRaw) {
            const pct = Number.parseInt(rolloutRaw, 10);
            if (!isValidRolloutPercentage(pct)) {
                console.error(`Erro: --rollout inválido. Use: ${OGV_ROLLOUT_PERCENTAGES.join(', ')}.`);
                return 1;
            }
            initialRolloutPercentage = pct;
        }
        const criticalJustification = getStringFlag(flags, 'critical-justification');
        const idempotencyKey = getStringFlag(flags, 'idempotency-key') ?? `ogv-cli-submit-${appId}-${versionId}`;
        const res = await apiFetchJson(`${server}/api/ogv/developer/submissions`, {
            method: 'POST',
            token,
            idempotencyKey,
            contentType: 'application/json',
            body: JSON.stringify({
                appId,
                versionId,
                channel,
                confirmedReviewTerms: true,
                ...(initialRolloutPercentage ? { initialRolloutPercentage } : {}),
                ...(criticalJustification ? { requestCriticalSecurity: { justification: criticalJustification } } : {}),
            }),
        });
        if (!res.ok) {
            console.error(`[ogv release submit] Falha (HTTP ${res.status}): ${res.error}`);
            return 1;
        }
        if (asJson) {
            outputJson(res.data);
        }
        else {
            const sub = res.data?.submission;
            console.log(`[ogv release submit] Submissão enviada: ${sub?.id ?? '-'} (${appId}@${sub?.version ?? versionId}, status: ${sub?.status ?? 'pending_review'})`);
            console.log(`  Prazo estimado de revisão: ~${OGV_REVIEW_ESTIMATED_BUSINESS_DAYS} dias úteis (estimativa, sem aprovação automática).`);
        }
        return 0;
    }
    // 6. status
    if (subcommand === 'status') {
        const appId = getStringFlag(flags, 'app');
        if (!appId) {
            console.error('Erro: --app <appId> é obrigatório.');
            return 1;
        }
        const versionId = getStringFlag(flags, 'version-id');
        const url = versionId
            ? `${server}/api/ogv/developer/apps/${encodeURIComponent(appId)}/releases/${encodeURIComponent(versionId)}`
            : `${server}/api/ogv/developer/apps/${encodeURIComponent(appId)}/releases`;
        const res = await apiFetchJson(url, {
            method: 'GET', token,
        });
        if (!res.ok) {
            console.error(`[ogv release status] Falha (HTTP ${res.status}): ${res.error}`);
            return 1;
        }
        const versions = res.data?.version ? [res.data.version] : (res.data?.versions ?? []);
        const reviewRes = await apiFetchJson(`${server}/api/ogv/developer/submissions`, { method: 'GET', token });
        const reviewAvailable = reviewRes.ok && Array.isArray(reviewRes.data?.submissions);
        const reviewByVersion = Object.fromEntries(versions.map((version) => {
            const submission = reviewAvailable
                ? reviewRes.data.submissions
                    .filter((sub) => sub.appId === appId && sub.versionId === version.id)
                    .sort((a, b) => (Date.parse(b.updatedAt ?? '') || 0) - (Date.parse(a.updatedAt ?? '') || 0) ||
                    b.id.localeCompare(a.id))[0]
                : undefined;
            return [version.id, submission ? {
                    id: submission.id,
                    status: submission.status,
                    reviewerNote: submission.reviewerNote ?? null,
                    updatedAt: submission.updatedAt ?? null,
                    history: (submission.history ?? []).map(({ at, from, to, note }) => ({ at, from, to, note })),
                } : null];
        }));
        const reviewLookup = reviewAvailable ? 'ok' : 'unavailable';
        const reviewWarning = 'Não foi possível consultar o feedback da revisão; o status da release continua válido.';
        if (asJson || !process.stdout.isTTY) {
            outputJson({ ...res.data, reviewLookup, reviewByVersion });
            if (!reviewAvailable)
                console.error(`[ogv release status] ${reviewWarning}`);
        }
        else {
            // Reviewer text is untrusted terminal content: preserve paragraphs, remove control characters.
            const safe = (value) => String(value ?? '').replace(/[\p{Cc}\p{Cf}]/gu, (char) => char === '\n' || char === '\t' ? char : '');
            const labels = {
                draft: 'Rascunho', pending_review: 'Aguardando revisão', in_review: 'Em revisão',
                changes_requested: 'Alterações solicitadas', approved: 'Aprovada', rejected: 'Rejeitada',
                published: 'Publicada', scheduled: 'Agendada', suspended: 'Suspensa', archived: 'Arquivada',
                revoked: 'Revogada', cancelled: 'Cancelada',
            };
            const label = (status) => Object.hasOwn(labels, status) ? labels[status] : safe(status);
            console.log(`[ogv release status] ${safe(appId)}`);
            if (!versions.length)
                console.log('  Nenhuma release encontrada.');
            for (const version of versions) {
                console.log(`\n${safe(version.version)} · ${safe(version.channel ?? '—')} · ${label(version.status)} (${safe(version.status)})`);
                console.log(`  versionId: ${safe(version.id)}`);
                const review = reviewByVersion[version.id];
                if (review) {
                    console.log(`  Revisão: ${label(review.status)} (${safe(review.status)}) · ${safe(review.updatedAt ?? '—')}`);
                    if (review.reviewerNote)
                        console.log(`  Feedback:\n${safe(review.reviewerNote)}`);
                    if (review.history.length) {
                        console.log('  Histórico:');
                        for (const event of review.history) {
                            console.log(`    ${safe(event.at)} · ${label(event.from ?? '')} → ${label(event.to ?? '')}`);
                        }
                    }
                }
                else if (reviewAvailable)
                    console.log('  Nenhuma submissão encontrada para esta release.');
            }
            if (!reviewAvailable)
                console.error(`[ogv release status] ${reviewWarning}`);
        }
        return 0;
    }
    // 7. history
    if (subcommand === 'history') {
        const appId = getStringFlag(flags, 'app');
        if (!appId) {
            console.error('Erro: --app <appId> é obrigatório.');
            return 1;
        }
        const limitRaw = getStringFlag(flags, 'limit');
        const limit = limitRaw ? Number.parseInt(limitRaw, 10) : 50;
        const res = await apiFetchJson(`${server}/api/ogv/developer/apps/${encodeURIComponent(appId)}/releases`, {
            method: 'GET',
            token,
        });
        if (!res.ok) {
            console.error(`[ogv release history] Falha (HTTP ${res.status}): ${res.error}`);
            return 1;
        }
        const list = (res.data?.versions ?? []).slice(0, Number.isFinite(limit) && limit > 0 ? limit : 50);
        if (asJson) {
            outputJson({ appId, count: list.length, versions: list });
        }
        else if (list.length === 0) {
            console.log(`[ogv release history] Nenhuma release encontrada para "${appId}".`);
        }
        else {
            console.log(`[ogv release history] ${appId} (${list.length} release(s)):`);
            for (const v of list) {
                console.log(`  #${v.releaseNumber ?? '-'}  v${v.version}  [${v.channel ?? 'stable'}]  ${v.status}  ${v.id}  sha256:${(v.packageSha256 ?? '').slice(0, 12)}`);
            }
        }
        return 0;
    }
    // 8. cancel
    if (subcommand === 'cancel') {
        const appId = getStringFlag(flags, 'app');
        const versionId = getStringFlag(flags, 'version-id');
        if (!appId || !versionId) {
            console.error('Erro: --app <appId> e --version-id <versionId> são obrigatórios.');
            return 1;
        }
        const reason = getStringFlag(flags, 'reason') ?? 'Cancelado via OGV CLI.';
        const res = await apiFetchJson(`${server}/api/ogv/developer/apps/${encodeURIComponent(appId)}/releases/${encodeURIComponent(versionId)}`, {
            method: 'POST',
            token,
            contentType: 'application/json',
            body: JSON.stringify({ action: 'cancel', reason }),
        });
        if (!res.ok) {
            console.error(`[ogv release cancel] Falha (HTTP ${res.status}): ${res.error}`);
            return 1;
        }
        if (asJson)
            outputJson(res.data);
        else
            console.log(`[ogv release cancel] Release ${appId}/${versionId} cancelada.`);
        return 0;
    }
    // 9. promote
    if (subcommand === 'promote') {
        const appId = getStringFlag(flags, 'app');
        const versionId = getStringFlag(flags, 'version-id');
        const targetChannel = parseChannel(getStringFlag(flags, 'to'));
        if (!appId || !versionId || !getStringFlag(flags, 'to') || !targetChannel) {
            console.error(`Erro: --app <appId>, --version-id <versionId> e --to <${OGV_RELEASE_CHANNELS.join('|')}> são obrigatórios.`);
            return 1;
        }
        const reason = getStringFlag(flags, 'reason') ?? `Promoção para ${targetChannel} via OGV CLI.`;
        const res = await apiFetchJson(`${server}/api/ogv/developer/apps/${encodeURIComponent(appId)}/releases/${encodeURIComponent(versionId)}`, {
            method: 'POST',
            token,
            contentType: 'application/json',
            body: JSON.stringify({ action: 'promote', targetChannel, reason }),
        });
        if (!res.ok) {
            console.error(`[ogv release promote] Falha (HTTP ${res.status}): ${res.error}`);
            return 1;
        }
        if (asJson)
            outputJson(res.data);
        else
            console.log(`[ogv release promote] Release ${appId}/${versionId} promovida para "${targetChannel}".`);
        return 0;
    }
    // 10. rollout
    if (subcommand === 'rollout') {
        const appId = getStringFlag(flags, 'app');
        const channel = parseChannel(getStringFlag(flags, 'channel'));
        const action = getStringFlag(flags, 'action');
        const validActions = new Set(['start', 'increase', 'pause', 'resume', 'halt']);
        if (!appId || !channel || !action || !validActions.has(action)) {
            console.error('Erro: --app <appId>, --channel <stable|beta|alpha> e --action <start|increase|pause|resume|halt> são obrigatórios.');
            return 1;
        }
        let percentage;
        if (action === 'start' || action === 'increase') {
            const pctRaw = getStringFlag(flags, 'percentage');
            const parsedPct = pctRaw ? Number.parseInt(pctRaw, 10) : NaN;
            if (!isValidRolloutPercentage(parsedPct)) {
                console.error(`Erro: --percentage inválido. Use: ${OGV_ROLLOUT_PERCENTAGES.join(', ')}.`);
                return 1;
            }
            percentage = parsedPct;
        }
        const reason = getStringFlag(flags, 'reason');
        if (action === 'halt' && (!reason || reason.length < 3)) {
            console.error('Erro: --reason (mín. 3 caracteres) é obrigatório para --action halt.');
            return 1;
        }
        const res = await apiFetchJson(`${server}/api/ogv/developer/apps/${encodeURIComponent(appId)}/rollout`, {
            method: 'POST',
            token,
            contentType: 'application/json',
            body: JSON.stringify({
                channel,
                type: action,
                ...(percentage !== undefined ? { percentage } : {}),
                ...(reason ? { reason } : {}),
            }),
        });
        if (!res.ok) {
            console.error(`[ogv release rollout] Falha (HTTP ${res.status}): ${res.error}`);
            return 1;
        }
        if (asJson)
            outputJson(res.data);
        else {
            console.log(`[ogv release rollout] ${appId} [${channel}] ação="${action}"${percentage !== undefined ? ` (${percentage}%)` : ''} aplicada.`);
        }
        return 0;
    }
    console.error(`Subcomando desconhecido em "ogv release": ${subcommand}`);
    printReleaseUsage();
    return 1;
}
