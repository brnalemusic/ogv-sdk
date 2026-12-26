import fs from 'node:fs/promises';
import path from 'node:path';
import { explainOgvError } from '../error-catalog.js';
import { OgvPortalError } from '../portal-client.js';
import { OGV_CLI_VERSION } from '../version.js';
import { connect, fetchCapabilities, resolveServer, resolveToken } from './api.js';
import { checkAccountKey } from './keys.js';
import { findLocalKey, getPreferredKey, listLocalKeys, ogvHome, readCredential } from './local-store.js';
import { describeFailure, printJson } from './output.js';
import { readProjectFiles } from './project-files.js';
import { testProjectFiles } from './tester.js';
import { checkForUpdates } from './updater.js';
const MAX_CLOCK_SKEW_MS = 60_000;
/** Checks what usually breaks a build, a signature or an upload, and says how to fix each item. */
export async function runDoctor(positionals, flags) {
    const findings = [];
    const add = (name, status, detail, action) => findings.push({ name, status, detail, ...(action ? { action } : {}) });
    const addFailure = (name, err, status = 'fail') => {
        const { message, action } = describeFailure(err);
        add(name, status, message, action);
    };
    const major = Number(process.versions.node.split('.')[0]);
    add('Node.js', major >= 20 ? 'ok' : 'fail', process.versions.node, major >= 20 ? undefined : 'Instale o Node.js 20 ou mais novo.');
    const server = resolveServer(flags);
    const [update, remote] = await Promise.allSettled([
        checkForUpdates({ currentVersion: OGV_CLI_VERSION, timeoutMs: 4000 }),
        fetchCapabilities(server),
    ]);
    if (update.status === 'fulfilled' && update.value.hasUpdate) {
        add('CLI', 'warn', `${OGV_CLI_VERSION}; a versão ${update.value.latestVersion} está disponível`, 'Rode "ogv update".');
    }
    else {
        add('CLI', 'ok', OGV_CLI_VERSION);
    }
    let online = false;
    let modern = false;
    if (remote.status === 'rejected')
        addFailure('Servidor', remote.reason);
    else {
        online = true;
        modern = Boolean(remote.value.capabilities?.signatureVersions?.includes(2));
        add('Servidor', modern ? 'ok' : 'warn', modern ? server : `${server} responde, mas é antigo`, modern ? undefined : 'Confira o endereço em --server ou OGV_API_URL.');
        if (remote.value.serverDate !== null) {
            const skew = Date.now() - remote.value.serverDate;
            const off = Math.abs(skew) > MAX_CLOCK_SKEW_MS;
            add('Relógio', off ? 'warn' : 'ok', off ? `${Math.round(Math.abs(skew) / 1000)} s ${skew > 0 ? 'adiantado' : 'atrasado'}` : 'certo', off ? 'Ative a hora automática do sistema.' : undefined);
        }
    }
    let connected = false;
    try {
        const auth = await resolveToken(flags, server);
        if (!auth)
            add('Conta', 'warn', 'não conectada', 'Rode "ogv login". Só é preciso para publicar.');
        else {
            connected = online && modern;
            const stored = auth.source === 'login' ? await readCredential(server) : null;
            const days = stored ? Math.floor((Date.parse(stored.expiresAt) - Date.now()) / 86_400_000) : null;
            const name = { flag: 'token de --token', env: 'token de OGV_TOKEN', login: 'login deste computador' }[auth.source];
            if (days !== null && days < 3)
                add('Conta', 'warn', `${name}, vence em ${days} dia(s)`, 'Rode "ogv login" para renovar.');
            else
                add('Conta', 'ok', days === null ? name : `${name}, vale por ${days} dias`);
        }
    }
    catch (err) {
        addFailure('Conta', err);
    }
    let appId;
    const dir = path.resolve(positionals[0] ?? '.');
    const hasManifest = await fs.access(path.join(dir, 'manifest.json')).then(() => true, () => false);
    if (!hasManifest)
        add('Projeto', positionals[0] ? 'fail' : 'warn', `não há manifest.json em ${dir}`, 'Rode na pasta do jogo ou informe o caminho.');
    else {
        try {
            const result = await testProjectFiles(await readProjectFiles(dir));
            appId = result.appId ?? undefined;
            const failures = result.checks.filter((check) => check.status === 'fail');
            if (failures.length)
                for (const check of failures)
                    add('Projeto', 'fail', `${check.name}: ${check.detail}`, 'Rode "ogv test" para ver tudo.');
            else
                add('Projeto', 'ok', `${result.appId} ${result.version}`);
        }
        catch (err) {
            addFailure('Projeto', err);
        }
    }
    try {
        const { keys, unreadable } = await listLocalKeys();
        for (const file of unreadable)
            add('Chave', 'warn', `arquivo ilegível: ${file}`, `Remova-o de ${ogvHome()} se não for uma chave.`);
        const preferred = await getPreferredKey(appId);
        // Never asks for a passphrase: the public half is enough here.
        const key = preferred ? await findLocalKey(preferred.keyId) : keys.length === 1 ? keys[0] : null;
        if (process.env.OGV_SIGNING_KEY?.trim())
            add('Chave', 'ok', 'OGV_SIGNING_KEY');
        else if (preferred && !key)
            add('Chave', 'fail', `${preferred.keyId} foi escolhida, mas não está aqui`, 'Escolha outra com "ogv keys use".');
        else if (!key) {
            add('Chave', 'warn', keys.length ? `${keys.length} chaves e nenhuma escolhida` : 'nenhuma neste computador', keys.length ? 'Escolha uma com "ogv keys use".' : 'Crie uma com "ogv keys new".');
        }
        else if (!connected)
            add('Chave', 'ok', `${key.label} (registro na conta não consultado)`);
        else {
            const account = await checkAccountKey(await connect(flags), key.publicKeySpkiBase64);
            const help = explainOgvError(account.code ?? '');
            if (account.usable)
                add('Chave', 'ok', `${key.label}, ativa na conta${key.encrypted ? '' : ', sem senha neste computador'}`);
            else
                add('Chave', 'fail', help?.cause ?? 'a conta não aceita esta chave', account.code === 'KEY_NOT_REGISTERED' ? 'Rode "ogv keys register".' : help?.action);
        }
    }
    catch (err) {
        const credential = err instanceof OgvPortalError && err.status === 401;
        addFailure(credential ? 'Conta' : 'Chave', err);
    }
    const ok = findings.every((finding) => finding.status !== 'fail');
    if (flags.json)
        printJson({ ok, findings });
    else {
        const mark = { ok: 'OK   ', warn: 'AVISO', fail: 'ERRO ' };
        for (const { name, status, detail, action } of findings) {
            console.log(`${mark[status]}  ${name}: ${detail}`);
            if (action)
                console.log(`       ${action}`);
        }
        console.log(ok ? '\n[ogv doctor] Nenhum erro encontrado.' : '\n[ogv doctor] Corrija os itens marcados com ERRO.');
    }
    return ok ? 0 : 1;
}
