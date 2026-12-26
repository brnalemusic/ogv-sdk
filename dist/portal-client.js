/** Browser client of the OGV developer API: requests, key operations and resumable upload. */
import { decryptOgvPrivateKey, encryptOgvPrivateKey } from './key-vault.js';
import { buildKeyPossessionPayload } from './keys.js';
import { parseOgvSigningKey } from './signing-key.js';
import { sha256CanonicalManifest, sha256HexOfBytes, signCanonicalPayload, signReleaseArtifactV2 } from './trust.js';
const API = '/api/ogv/developer';
/** Matches the server limit announced by /capabilities. */
export const OGV_SINGLE_UPLOAD_BYTES = 4 * 1024 * 1024;
const PART_CONCURRENCY = 3;
const MAX_ATTEMPTS = 4;
/**
 * The server combines this with the account, file hash, channel and signature. Sending the same
 * release again, or retrying after a lost response, returns the existing draft instead of a copy.
 */
const IDEMPOTENCY_KEY = 'ogv-portal';
export class OgvPortalError extends Error {
    code;
    status;
    action;
    body;
    constructor(message, code, status = 0, action, body = {}) {
        super(message);
        this.code = code;
        this.status = status;
        this.action = action;
        this.body = body;
        this.name = 'OgvPortalError';
    }
}
/** Message plus what to do about it, ready for a notification. */
export function describePortalError(err) {
    if (err instanceof OgvPortalError && err.action)
        return `${err.message} ${err.action}`;
    return err instanceof Error ? err.message : 'Erro desconhecido.';
}
const aborted = () => new OgvPortalError('Envio cancelado.', 'ABORTED');
/** XMLHttpRequest is the only browser API that reports upload progress. */
const xhrTransport = ({ method, url, headers, body, onProgress, signal }) => new Promise((resolve, reject) => {
    if (signal?.aborted)
        return reject(aborted());
    const xhr = new XMLHttpRequest();
    const cancel = () => xhr.abort();
    const finish = (run) => {
        signal?.removeEventListener('abort', cancel);
        run();
    };
    xhr.open(method, url);
    for (const [name, value] of Object.entries(headers))
        xhr.setRequestHeader(name, value);
    if (onProgress)
        xhr.upload.onprogress = (ev) => onProgress(ev.loaded);
    xhr.onload = () => finish(() => resolve({ status: xhr.status, text: xhr.responseText }));
    xhr.onerror = () => finish(() => reject(new OgvPortalError('A conexão falhou.', 'NETWORK_ERROR')));
    xhr.onabort = () => finish(() => reject(aborted()));
    signal?.addEventListener('abort', cancel);
    xhr.send(body ?? null);
});
async function send(transport, getToken, req) {
    const res = await transport({
        ...req,
        headers: { ...req.headers, Authorization: `Bearer ${await getToken()}` },
    });
    let body = {};
    try {
        body = JSON.parse(res.text);
    }
    catch {
        // Gateways answer with HTML or plain text.
    }
    if (res.status < 200 || res.status >= 300) {
        throw new OgvPortalError(typeof body.error === 'string' ? body.error : `O servidor respondeu com HTTP ${res.status}.`, typeof body.code === 'string' ? body.code : 'HTTP_ERROR', res.status, typeof body.action === 'string' ? body.action : undefined, body);
    }
    return body;
}
export function portalRequest(getToken, path, options = {}) {
    return send(options.transport ?? xhrTransport, getToken, {
        method: options.method ?? 'GET',
        url: `${API}${path}`,
        headers: options.json === undefined ? {} : { 'Content-Type': 'application/json' },
        body: options.json === undefined ? undefined : JSON.stringify(options.json),
    });
}
/** Registers a key the user already has, or has just generated, by proving possession. */
export async function registerSigningKey(getToken, key, label, transport) {
    const publicKey = key.publicKeySpkiBase64;
    const { challenge } = await portalRequest(getToken, '/keys/challenge', {
        method: 'POST',
        json: { publicKey },
        transport,
    });
    const { signatureBase64: proof } = await signCanonicalPayload(buildKeyPossessionPayload(challenge), key.privateKeyPkcs8Base64);
    const res = await portalRequest(getToken, '/keys', {
        method: 'POST',
        json: { publicKey, label, challenge, proof },
        transport,
    });
    return res.key;
}
/** Encrypts on this device: neither the passphrase nor the private key is sent. */
export async function saveKeyToAccount(getToken, key, passphrase, transport) {
    const envelope = await encryptOgvPrivateKey(key.privateKeyPkcs8Base64, passphrase, key.fingerprint);
    await portalRequest(getToken, '/keys/vault', { method: 'PUT', json: { keyId: key.keyId, envelope }, transport });
}
export async function openKeyFromAccount(getToken, record, passphrase, transport) {
    const { envelope } = await portalRequest(getToken, `/keys/vault?keyId=${encodeURIComponent(record.keyId)}`, { transport });
    const key = await parseOgvSigningKey(await decryptOgvPrivateKey(envelope, passphrase, record.fingerprint));
    if (key.fingerprint !== record.fingerprint) {
        throw new OgvPortalError('A cópia da conta não corresponde a esta chave.', 'KEY_MISMATCH');
    }
    return { ...key, label: record.label };
}
export async function signPackage(key, release) {
    return signReleaseArtifactV2({
        packageId: release.packageId,
        version: release.version,
        packageSha256: release.packageSha256,
        manifestSha256: await sha256CanonicalManifest(release.manifest),
    }, key.privateKeyPkcs8Base64, { publicKeySpkiBase64: key.publicKeySpkiBase64 });
}
const TRANSIENT_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);
const isTransient = (err) => err instanceof OgvPortalError &&
    (err.code === 'NETWORK_ERROR' || TRANSIENT_STATUS.has(err.status) || err.code === 'WRITE_CONFLICT');
async function withRetry(run, options) {
    for (let attempt = 1;; attempt += 1) {
        if (options.signal?.aborted)
            throw aborted();
        try {
            return await run();
        }
        catch (err) {
            const retryable = isTransient(err) || (err instanceof OgvPortalError && err.code === options.alsoRetry);
            if (!retryable || attempt >= MAX_ATTEMPTS)
                throw err;
            await new Promise((resolve) => setTimeout(resolve, options.delayMs * 2 ** (attempt - 1)));
        }
    }
}
/** Sends small packages in one request and larger ones in parts, resuming what the server already has. */
export async function uploadOgvPackage(options) {
    const { getToken, bytes, fields, signal } = options;
    const transport = options.transport ?? xhrTransport;
    const total = bytes.byteLength;
    const report = (loaded, resumedParts) => options.onProgress?.({
        phase: loaded >= total ? 'finishing' : 'sending',
        percent: Math.min(100, Math.floor((loaded / Math.max(1, total)) * 100)),
        resumedParts,
    });
    if (total <= OGV_SINGLE_UPLOAD_BYTES) {
        const form = new FormData();
        for (const [name, value] of Object.entries(fields)) {
            if (value)
                form.append(name, typeof value === 'string' ? value : JSON.stringify(value));
        }
        form.append('idempotencyKey', IDEMPOTENCY_KEY);
        form.append('file', new File([new Uint8Array(bytes)], 'package.ogv'));
        report(0);
        return send(transport, getToken, {
            method: 'POST',
            url: `${API}/upload`,
            headers: {},
            body: form,
            onProgress: report,
            signal,
        });
    }
    const retry = { signal, delayMs: options.retryDelayMs ?? 800 };
    const json = (body) => withRetry(() => send(transport, getToken, {
        method: 'POST',
        url: `${API}/upload/parts`,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal,
    }), retry);
    const session = await json({
        action: 'start',
        sizeBytes: total,
        sha256: await sha256HexOfBytes(bytes),
    });
    const partBytes = (part) => new Uint8Array(bytes.subarray((part - 1) * session.partSizeBytes, part * session.partSizeBytes));
    const received = new Set(session.receivedParts);
    const loaded = new Map();
    for (const part of received)
        loaded.set(part, partBytes(part).byteLength);
    const update = () => report([...loaded.values()].reduce((sum, n) => sum + n, 0), received.size);
    update();
    const pending = Array.from({ length: session.partCount }, (_, i) => i + 1).filter((part) => !received.has(part));
    // The first failure must also stop the other workers.
    const stop = new AbortController();
    const forwardAbort = () => stop.abort();
    signal?.addEventListener('abort', forwardAbort);
    try {
        const worker = async () => {
            for (let part = pending.shift(); part !== undefined; part = pending.shift()) {
                const current = part;
                const chunk = partBytes(current);
                const sha256 = await sha256HexOfBytes(chunk);
                await withRetry(() => send(transport, getToken, {
                    method: 'PUT',
                    url: `${API}/upload/parts?part=${current}`,
                    headers: {
                        'Content-Type': 'application/octet-stream',
                        'x-ogv-upload-ticket': session.ticket,
                        'x-ogv-part-sha256': sha256,
                    },
                    body: chunk,
                    signal: stop.signal,
                    onProgress: (n) => {
                        loaded.set(current, Math.min(n, chunk.byteLength));
                        update();
                    },
                }), { ...retry, signal: stop.signal, alsoRetry: 'UPLOAD_PART_INVALID' });
                loaded.set(current, chunk.byteLength);
                update();
            }
        };
        await Promise.all(Array.from({ length: Math.min(PART_CONCURRENCY, pending.length) }, worker)).catch((err) => {
            stop.abort();
            throw err;
        });
    }
    finally {
        signal?.removeEventListener('abort', forwardAbort);
    }
    options.onProgress?.({ phase: 'finishing', percent: 100, resumedParts: received.size });
    return json({
        action: 'complete',
        ticket: session.ticket,
        idempotencyKey: IDEMPOTENCY_KEY,
        ...fields,
    });
}
