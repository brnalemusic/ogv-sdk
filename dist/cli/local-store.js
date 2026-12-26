/** Credentials and signing keys kept in ~/.ogv, always outside the game folder. */
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { decryptOgvPrivateKey, encryptOgvPrivateKey } from '../key-vault.js';
import { parseOgvPublicKey } from '../keys.js';
import { parseOgvSigningKey, serializeOgvSigningKey } from '../signing-key.js';
import { CliError } from './output.js';
import { askHidden, isInteractive } from './prompt.js';
const LOCAL_KEY_FORMAT = 'ogv.local-key.v1';
export const ogvHome = () => path.resolve(process.env.OGV_HOME?.trim() || path.join(os.homedir(), '.ogv'));
export const keysDir = () => path.join(ogvHome(), 'keys');
const credentialsFile = () => path.join(ogvHome(), 'credentials.json');
const configFile = () => path.join(ogvHome(), 'config.json');
async function readJson(file, fallback) {
    let text;
    try {
        text = await fs.readFile(file, 'utf8');
    }
    catch (err) {
        if (err.code === 'ENOENT')
            return fallback;
        throw err;
    }
    try {
        return JSON.parse(text);
    }
    catch {
        throw new CliError(`O arquivo ${file} está corrompido.`, undefined, 'Renomeie-o e repita o comando.');
    }
}
/** Write to a private temporary file first, so an interruption never leaves half a file. */
export async function writePrivateFile(file, content, options = {}) {
    await fs.mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
    if (options.exclusive) {
        await fs.writeFile(file, content, { mode: 0o600, flag: 'wx' });
        return;
    }
    const temp = `${file}.${process.pid}.tmp`;
    try {
        await fs.writeFile(temp, content, { mode: 0o600 });
        await fs.rename(temp, file);
    }
    catch (err) {
        await fs.rm(temp, { force: true });
        throw err;
    }
}
const saveJson = (file, value) => writePrivateFile(file, `${JSON.stringify(value, null, 2)}\n`);
export async function readCredential(server) {
    const { servers } = await readJson(credentialsFile(), {});
    const origin = new URL(server).origin;
    return servers && Object.hasOwn(servers, origin) ? servers[origin] : null;
}
export async function saveCredential(server, credential) {
    const { servers = {} } = await readJson(credentialsFile(), {});
    const origin = new URL(server).origin;
    if (credential)
        servers[origin] = credential;
    else
        delete servers[origin];
    await saveJson(credentialsFile(), { servers });
}
export async function setPreferredKey(keyId, appId) {
    const config = await readJson(configFile(), {});
    if (appId)
        config.apps = { ...config.apps, [appId]: keyId };
    else
        config.defaultKey = keyId;
    await saveJson(configFile(), config);
}
export async function getPreferredKey(appId) {
    const { apps, defaultKey } = await readJson(configFile(), {});
    if (appId && apps && Object.hasOwn(apps, appId))
        return { keyId: apps[appId], scope: 'app' };
    return defaultKey ? { keyId: defaultKey, scope: 'default' } : null;
}
function readEnvelope(text) {
    if (!text.includes(LOCAL_KEY_FORMAT))
        return null;
    try {
        const value = JSON.parse(text);
        return value.format === LOCAL_KEY_FORMAT && value.envelope && value.fingerprint
            ? { envelope: value.envelope, fingerprint: value.fingerprint, label: value.label }
            : null;
    }
    catch {
        return null;
    }
}
async function describeKeyFile(file) {
    const text = await fs.readFile(file, 'utf8');
    try {
        if (readEnvelope(text)) {
            const value = JSON.parse(text);
            const identity = await parseOgvPublicKey(value.publicKeySpkiBase64);
            return { ...identity, file, label: value.label ?? identity.keyId, encrypted: true, createdAt: value.createdAt };
        }
        const key = await parseOgvSigningKey(text);
        const createdAt = text.trimStart().startsWith('{') ? JSON.parse(text).createdAt : undefined;
        return {
            file,
            keyId: key.keyId,
            fingerprint: key.fingerprint,
            publicKeySpkiBase64: key.publicKeySpkiBase64,
            label: key.label ?? key.keyId,
            encrypted: false,
            createdAt,
        };
    }
    catch {
        return null;
    }
}
export async function listLocalKeys() {
    let names;
    try {
        names = (await fs.readdir(keysDir())).filter((name) => !name.endsWith('.tmp')).sort();
    }
    catch (err) {
        if (err.code === 'ENOENT')
            return { keys: [], unreadable: [] };
        throw err;
    }
    const keys = new Map();
    const unreadable = [];
    for (const name of names) {
        const file = path.join(keysDir(), name);
        if (!(await fs.stat(file)).isFile())
            continue;
        const key = await describeKeyFile(file);
        if (!key)
            unreadable.push(file);
        else if (!keys.has(key.fingerprint))
            keys.set(key.fingerprint, key);
    }
    return { keys: [...keys.values()], unreadable };
}
const isMissing = (err) => ['ENOENT', 'ENOTDIR'].includes(err.code ?? '');
/** Match by keyId, fingerprint (or its beginning) or label. */
export async function findLocalKey(reference) {
    const { keys } = await listLocalKeys();
    const wanted = reference.trim().toLowerCase();
    const exact = keys.filter((key) => key.keyId === wanted || key.fingerprint === wanted);
    const matches = exact.length
        ? exact
        : keys.filter((key) => key.label.toLowerCase() === wanted || (/^[a-f0-9]{8,}$/.test(wanted) && key.fingerprint.startsWith(wanted)));
    if (matches.length > 1) {
        throw new CliError(`Mais de uma chave corresponde a "${reference}": ${matches.map((key) => key.keyId).join(', ')}.`, 'SIGNING_KEY_AMBIGUOUS');
    }
    return matches[0] ?? null;
}
export async function saveLocalKey(key, passphrase, options = {}) {
    const file = path.join(keysDir(), `${key.keyId}.json`);
    const createdAt = new Date().toISOString();
    const content = passphrase
        ? `${JSON.stringify({
            format: LOCAL_KEY_FORMAT,
            keyId: key.keyId,
            label: key.label,
            algorithm: 'Ed25519',
            fingerprint: key.fingerprint,
            publicKeySpkiBase64: key.publicKeySpkiBase64,
            createdAt,
            envelope: await encryptOgvPrivateKey(key.privateKeyPkcs8Base64, passphrase, key.fingerprint),
        }, null, 2)}\n`
        : serializeOgvSigningKey(key, createdAt);
    try {
        await writePrivateFile(file, content, { exclusive: !options.replace });
    }
    catch (err) {
        if (err.code !== 'EEXIST')
            throw err;
        throw new CliError(`A chave ${key.keyId} já está neste computador.`, undefined, `Arquivo: ${file}`);
    }
    return file;
}
/** Open any supported key text, asking for the passphrase when it is encrypted. */
export async function openKeyText(text, name) {
    const encrypted = readEnvelope(text);
    if (!encrypted)
        return parseOgvSigningKey(text);
    let passphrase = process.env.OGV_KEY_PASSPHRASE;
    if (!passphrase) {
        if (!isInteractive())
            throw new CliError(`A chave ${name} tem senha.`, 'PASSPHRASE_REQUIRED');
        passphrase = await askHidden(`Senha da chave ${name}: `);
    }
    const key = await parseOgvSigningKey(await decryptOgvPrivateKey(encrypted.envelope, passphrase, encrypted.fingerprint));
    return { ...key, label: encrypted.label };
}
export async function openLocalKey(key) {
    return openKeyText(await fs.readFile(key.file, 'utf8'), key.label);
}
/** --key, then OGV_SIGNING_KEY, then the key chosen for the app, the default and the only one available. */
export async function resolveSigningKey(options) {
    const { reference, appId } = options;
    if (reference) {
        let text = null;
        try {
            text = await fs.readFile(path.resolve(reference), 'utf8');
        }
        catch (err) {
            if (!isMissing(err))
                throw err;
        }
        if (text !== null) {
            return { kind: 'file', key: await openKeyText(text, path.basename(reference)), description: reference };
        }
        const stored = await findLocalKey(reference);
        if (!stored)
            throw new CliError(`Chave não encontrada: "${reference}" não é um arquivo nem uma chave deste computador.`, 'SIGNING_KEY_NOT_FOUND');
        return { kind: 'store', key: await openLocalKey(stored), description: stored.label };
    }
    const fromEnv = process.env.OGV_SIGNING_KEY?.trim();
    if (fromEnv)
        return { kind: 'env', key: await openKeyText(fromEnv, 'OGV_SIGNING_KEY'), description: 'OGV_SIGNING_KEY' };
    const preferred = await getPreferredKey(appId);
    const { keys } = await listLocalKeys();
    if (preferred) {
        const stored = keys.find((key) => key.keyId === preferred.keyId);
        if (stored)
            return { kind: 'store', key: await openLocalKey(stored), description: stored.label };
        throw new CliError(`A chave escolhida (${preferred.keyId}) não está mais neste computador.`, 'SIGNING_KEY_NOT_FOUND');
    }
    if (keys.length === 1)
        return { kind: 'store', key: await openLocalKey(keys[0]), description: keys[0].label };
    if (keys.length > 1)
        throw new CliError(`Há ${keys.length} chaves neste computador e nenhuma foi escolhida.`, 'SIGNING_KEY_AMBIGUOUS');
    throw new CliError('Informe a chave privada via --key <arquivo>, OGV_SIGNING_KEY ou crie uma com "ogv keys new".', 'SIGNING_KEY_NOT_FOUND');
}
