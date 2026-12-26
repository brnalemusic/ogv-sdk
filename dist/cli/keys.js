import fs from 'node:fs/promises';
import path from 'node:path';
import { explainOgvError } from '../error-catalog.js';
import { generateEd25519KeyPair, signCanonicalPayload, verifyCanonicalPayload } from '../trust.js';
import { openKeyFromAccount, portalRequest, registerSigningKey, saveKeyToAccount } from '../portal-client.js';
import { parseOgvSigningKey, serializeOgvSigningKey } from '../signing-key.js';
import { connect, resolveServer, resolveToken } from './api.js';
import { findLocalKey, getPreferredKey, keysDir, listLocalKeys, openKeyText, openLocalKey, resolveSigningKey, saveLocalKey, setPreferredKey, writePrivateFile, } from './local-store.js';
import { CliError, printFailure, printJson, safeText, stringFlag } from './output.js';
import { askHidden, askNewPassphrase, confirm, isInteractive } from './prompt.js';
export function printKeysUsage() {
    console.log(`Chaves de assinatura (Ed25519)

Neste computador:
  ogv keys new [--label <nome>] [--no-passphrase] [--register]   Cria uma chave
  ogv keys import <arquivo> [--label <nome>] [--no-passphrase]   Importa JSON do OGV, PEM, JWK ou OpenSSH
  ogv keys list                                                  Mostra as chaves daqui e as da conta
  ogv keys use <chave> [--app <id>]                              Define a chave padrão, geral ou de um jogo
  ogv keys verify [<chave>]                                      Diz se a chave pode assinar, e por que não
  ogv keys export <chave> --out <arquivo> [--public]             Exporta o arquivo, ou só a parte pública

Na sua conta (depois de "ogv login"):
  ogv keys register [<chave>] [--label <nome>]                   Registra a chave, com prova de posse
  ogv keys push [<chave>]                                        Guarda uma cópia cifrada na conta
  ogv keys pull <keyId>                                          Traz a cópia da conta para este computador
  ogv keys rotate [<chave>]                                      Cria outra chave e aposenta a atual
  ogv keys retire <chave> | reactivate <chave>                   Aposenta ou reativa
  ogv keys revoke <chave> --reason <motivo> [--yes]              Revoga: invalida releases assinadas com ela

<chave> pode ser o keyId, o nome, o início do fingerprint ou, quando fizer sentido, um arquivo.
Sem terminal, a senha vem de OGV_KEY_PASSPHRASE. As chaves ficam em ${keysDir()}`);
}
const request = (connection, pathName, options = {}) => portalRequest(connection.getToken, pathName, { ...options, transport: connection.transport });
export const listAccountKeys = async (connection) => (await request(connection, '/keys')).keys;
export const checkAccountKey = (connection, publicKey) => request(connection, '/keys/verify', { method: 'POST', json: { publicKey } });
async function choosePassphrase(flags) {
    if (flags['no-passphrase'])
        return null;
    const fromEnv = process.env.OGV_KEY_PASSPHRASE;
    if (fromEnv)
        return fromEnv;
    if (!isInteractive()) {
        throw new CliError('Não há terminal para pedir a senha da chave.', 'PASSPHRASE_REQUIRED', 'Defina OGV_KEY_PASSPHRASE ou use --no-passphrase.');
    }
    return askNewPassphrase({ allowEmpty: true });
}
async function createKey(label) {
    const pair = await generateEd25519KeyPair();
    return { ...(await parseOgvSigningKey(pair.privateKeyPkcs8Base64)), label };
}
async function requireLocalKey(reference) {
    if (!reference)
        throw new CliError('Informe a chave.', undefined, 'Veja as opções com "ogv keys list".');
    const key = await findLocalKey(reference);
    if (!key)
        throw new CliError(`A chave "${reference}" não está neste computador.`, 'SIGNING_KEY_NOT_FOUND');
    return key;
}
/** keyId of a key that may exist only in the account. */
async function accountKeyId(connection, reference) {
    if (!reference)
        throw new CliError('Informe a chave.', undefined, 'Veja as opções com "ogv keys list".');
    const wanted = reference.toLowerCase();
    const local = await findLocalKey(reference);
    const matches = (await listAccountKeys(connection)).filter((key) => key.fingerprint === local?.fingerprint ||
        key.keyId.toLowerCase() === wanted ||
        key.fingerprint === wanted ||
        (!local && key.label.toLowerCase() === wanted));
    if (matches.length > 1)
        throw new CliError(`Mais de uma chave da conta se chama "${reference}". Use o keyId.`, 'SIGNING_KEY_AMBIGUOUS');
    if (!matches[0])
        throw new CliError(`A chave "${reference}" não está registrada na sua conta.`, 'KEY_NOT_FOUND');
    return matches[0];
}
/** Key given by argument (file or stored key), or the one that would sign by default. */
const resolveArgument = (reference, flags) => resolveSigningKey({ reference: reference ?? stringFlag(flags, 'key'), appId: stringFlag(flags, 'app') });
async function makeFirstKeyDefault(keyId) {
    if (await getPreferredKey())
        return false;
    await setPreferredKey(keyId);
    return true;
}
const STATUS = { active: 'ativa', retired: 'aposentada', revoked: 'revogada' };
export async function runKeysCommand(positionals, flags) {
    const [subcommand, target] = positionals;
    if (!subcommand || subcommand === 'help' || flags.help) {
        printKeysUsage();
        return 0;
    }
    const asJson = Boolean(flags.json);
    const done = (summary, ...lines) => {
        if (asJson)
            printJson({ ok: true, ...summary });
        else
            for (const line of lines)
                console.log(line);
        return 0;
    };
    const tag = `[ogv keys ${subcommand}]`;
    try {
        switch (subcommand) {
            case 'new':
            case 'import': {
                let key;
                if (subcommand === 'import') {
                    if (!target)
                        throw new CliError('Informe o arquivo da chave.', undefined, 'Exemplo: ogv keys import ~/.ssh/id_ed25519');
                    key = await openKeyText(await fs.readFile(path.resolve(target), 'utf8'), path.basename(target));
                    const existing = (await listLocalKeys()).keys.find((stored) => stored.fingerprint === key.fingerprint);
                    if (existing)
                        throw new CliError(`Esta chave já está neste computador como "${existing.label}".`, undefined, `Arquivo: ${existing.file}`);
                }
                else {
                    key = await createKey('Chave principal');
                }
                key.label = stringFlag(flags, 'label') ?? key.label ?? (target ? path.parse(target).name : key.keyId);
                // Fail before saving when the account connection needed by --register is missing.
                const connection = flags.register ? await connect(flags) : null;
                const passphrase = await choosePassphrase(flags);
                const file = await saveLocalKey(key, passphrase);
                const isDefault = await makeFirstKeyDefault(key.keyId);
                if (connection)
                    await registerSigningKey(connection.getToken, key, key.label, connection.transport);
                return done({ keyId: key.keyId, fingerprint: key.fingerprint, publicKeySpkiBase64: key.publicKeySpkiBase64, file, encrypted: Boolean(passphrase), isDefault, registered: Boolean(connection) }, `${tag} "${key.label}" salva em ${file}${passphrase ? '' : ' (sem senha)'}`, `  keyId:       ${key.keyId}`, `  fingerprint: ${key.fingerprint}`, ...(isDefault ? ['  É a chave padrão deste computador.'] : []), connection ? '  Registrada na sua conta.' : '  Próximo passo: ogv keys register', '  Guarde uma cópia de segurança: com "ogv keys push" ou copiando o arquivo.');
            }
            case 'list': {
                const { keys, unreadable } = await listLocalKeys();
                const preferred = await getPreferredKey();
                let account = null;
                let accountError;
                try {
                    if (await resolveToken(flags, resolveServer(flags)))
                        account = await listAccountKeys(await connect(flags));
                }
                catch (err) {
                    accountError = safeText(err instanceof Error ? err.message : err);
                }
                const all = new Map(keys.map((key) => [key.fingerprint, { local: key, remote: undefined }]));
                for (const remote of account ?? [])
                    all.set(remote.fingerprint, { local: all.get(remote.fingerprint)?.local, remote });
                const rows = [...all.values()].map(({ local, remote }) => ({
                    keyId: (local ?? remote).keyId,
                    label: safeText(local?.label ?? remote?.label),
                    fingerprint: (local ?? remote).fingerprint,
                    local: Boolean(local),
                    encrypted: local?.encrypted ?? null,
                    isDefault: (local ?? remote).keyId === preferred?.keyId,
                    account: account ? (remote?.status ?? 'not_registered') : null,
                    accountCopy: account ? Boolean(remote?.vaultSavedAt) : null,
                }));
                if (asJson)
                    return done({ keys: rows, unreadable, accountError: accountError ?? null });
                if (!rows.length)
                    console.log(`${tag} Nenhuma chave. Crie uma com "ogv keys new".`);
                for (const row of rows) {
                    const where = row.local ? `neste computador${row.encrypted ? ', com senha' : ', sem senha'}` : 'só na conta';
                    const status = row.account === null ? '' : ` · conta: ${STATUS[row.account] ?? 'não registrada'}${row.accountCopy ? ', com cópia' : ''}`;
                    console.log(`${row.isDefault ? '*' : ' '} ${row.label}\n    ${row.keyId} · ${where}${status}`);
                }
                for (const file of unreadable)
                    console.error(`  Não é uma chave legível: ${file}`);
                if (accountError)
                    console.error(`  Não foi possível ler as chaves da conta: ${accountError}`);
                else if (!account)
                    console.error('  Para ver as chaves da conta, rode "ogv login".');
                return 0;
            }
            case 'use': {
                const key = await requireLocalKey(target);
                const appId = stringFlag(flags, 'app');
                await setPreferredKey(key.keyId, appId);
                return done({ keyId: key.keyId, app: appId ?? null }, `${tag} "${key.label}" é a chave padrão${appId ? ` de ${appId}` : ''}.`);
            }
            case 'verify': {
                const { key, description } = await resolveArgument(target, flags);
                // The derived public half must verify what the private half signs.
                const probe = { type: 'ogv.cli.keypair-check.v1' };
                const proof = await signCanonicalPayload(probe, key.privateKeyPkcs8Base64);
                const pair = await verifyCanonicalPayload(probe, proof.signatureBase64, key.publicKeySpkiBase64, proof.payloadSha256);
                if (!pair.valid)
                    throw new CliError('A chave privada não corresponde à chave pública.', 'KEY_MISMATCH');
                const auth = await resolveToken(flags, resolveServer(flags));
                const account = auth ? await checkAccountKey(await connect(flags), key.publicKeySpkiBase64) : null;
                if (account && !account.usable) {
                    throw new CliError(explainOgvError(account.code ?? '')?.cause ?? 'A conta não aceita esta chave.', account.code);
                }
                return done({ keyId: key.keyId, fingerprint: key.fingerprint, account }, `${tag} A chave é válida (${description}).`, `  fingerprint: ${key.fingerprint}`, account ? '  Está ativa na sua conta e pode assinar releases.' : '  A conta não foi consultada. Rode "ogv login" para conferir o registro.');
            }
            case 'export': {
                const stored = await requireLocalKey(target);
                const out = stringFlag(flags, 'out');
                if (flags.public) {
                    const content = { keyId: stored.keyId, label: stored.label, fingerprint: stored.fingerprint, publicKeySpkiBase64: stored.publicKeySpkiBase64 };
                    if (!out) {
                        printJson(content);
                        return 0;
                    }
                    await fs.writeFile(path.resolve(out), `${JSON.stringify(content, null, 2)}\n`, { flag: 'wx' });
                    return done({ file: path.resolve(out) }, `${tag} Chave pública salva em ${path.resolve(out)}`);
                }
                if (!out)
                    throw new CliError('Informe --out <arquivo>. A chave privada nunca é mostrada no terminal.');
                await writePrivateFile(path.resolve(out), serializeOgvSigningKey(await openLocalKey(stored)), { exclusive: true });
                return done({ file: path.resolve(out) }, `${tag} Chave privada, sem senha, salva em ${path.resolve(out)}`, '  Não deixe este arquivo na pasta do jogo nem em um repositório.');
            }
            case 'register': {
                const connection = await connect(flags);
                const { key } = await resolveArgument(target, flags);
                const record = await registerSigningKey(connection.getToken, key, stringFlag(flags, 'label') ?? key.label ?? key.keyId, connection.transport);
                return done({ key: record }, `${tag} ${record.keyId} registrada na sua conta (${STATUS[record.status] ?? record.status}).`);
            }
            case 'push': {
                const connection = await connect(flags);
                const { key } = await resolveArgument(target, flags);
                if (!(await listAccountKeys(connection)).some((record) => record.fingerprint === key.fingerprint)) {
                    throw new CliError('Registre a chave antes de guardar a cópia.', 'KEY_NOT_REGISTERED', 'Rode "ogv keys register".');
                }
                const passphrase = process.env.OGV_KEY_PASSPHRASE ||
                    (isInteractive() ? await askNewPassphrase({ allowEmpty: false }) : null);
                if (!passphrase)
                    throw new CliError('A cópia da conta sempre tem senha.', 'PASSPHRASE_REQUIRED');
                await saveKeyToAccount(connection.getToken, key, passphrase, connection.transport);
                return done({ keyId: key.keyId }, `${tag} Cópia cifrada de ${key.keyId} guardada na conta.`, '  O Vespera não conhece a senha. Se você a perder, a cópia não poderá ser aberta.');
            }
            case 'pull': {
                const connection = await connect(flags);
                const record = await accountKeyId(connection, target);
                const passphrase = process.env.OGV_KEY_PASSPHRASE || (isInteractive() ? await askHidden(`Senha da cópia de "${safeText(record.label)}": `) : null);
                if (!passphrase)
                    throw new CliError('A cópia da conta tem senha.', 'PASSPHRASE_REQUIRED');
                const key = await openKeyFromAccount(connection.getToken, record, passphrase, connection.transport);
                // The same passphrase keeps protecting the key on this computer.
                const file = await saveLocalKey(key, flags['no-passphrase'] ? null : passphrase);
                await makeFirstKeyDefault(key.keyId);
                return done({ keyId: key.keyId, file }, `${tag} "${safeText(record.label)}" salva em ${file}`);
            }
            case 'rotate': {
                const connection = await connect(flags);
                const { key: previous, kind } = await resolveArgument(target, flags);
                const record = (await listAccountKeys(connection)).find((key) => key.fingerprint === previous.fingerprint);
                const preferred = await getPreferredKey(stringFlag(flags, 'app'));
                const next = await createKey(stringFlag(flags, 'label') ?? previous.label ?? 'Chave principal');
                const passphrase = await choosePassphrase(flags);
                const file = await saveLocalKey(next, passphrase);
                await registerSigningKey(connection.getToken, next, next.label, connection.transport);
                if (kind === 'store' && (!preferred || preferred.keyId === previous.keyId)) {
                    await setPreferredKey(next.keyId, preferred?.scope === 'app' ? stringFlag(flags, 'app') : undefined);
                }
                // Only retire the previous key once the new one works.
                if (record?.status === 'active') {
                    await request(connection, '/keys', { method: 'PATCH', json: { keyId: record.keyId, status: 'retired' } });
                }
                return done({ previousKeyId: previous.keyId, keyId: next.keyId, fingerprint: next.fingerprint, file }, `${tag} Nova chave: ${next.keyId} (${file})`, record?.status === 'active'
                    ? `  ${previous.keyId} foi aposentada. As releases que ela assinou continuam válidas.`
                    : `  ${previous.keyId} não estava ativa na conta; nada mudou nela.`);
            }
            case 'retire':
            case 'reactivate': {
                const connection = await connect(flags);
                const { keyId } = await accountKeyId(connection, target);
                const status = subcommand === 'retire' ? 'retired' : 'active';
                const { key } = await request(connection, '/keys', { method: 'PATCH', json: { keyId, status } });
                return done({ key }, `${tag} ${key.keyId} está ${STATUS[key.status] ?? key.status}.`);
            }
            case 'revoke': {
                const connection = await connect(flags);
                const { keyId, label } = await accountKeyId(connection, target);
                const reason = stringFlag(flags, 'reason');
                if (!reason)
                    throw new CliError('Informe --reason <motivo>.', undefined, 'Se a chave não vazou, prefira "ogv keys retire".');
                if (!flags.yes) {
                    const question = `Revogar "${safeText(label)}" (${keyId})? Releases assinadas com ela deixam de valer, e isso não pode ser desfeito.`;
                    if (!isInteractive())
                        throw new CliError(question, undefined, 'Para confirmar sem terminal, use --yes.');
                    if (!(await confirm(question)))
                        throw new CliError('Nada foi revogado.', 'ABORTED');
                }
                await request(connection, `/keys?${new URLSearchParams({ keyId, reason })}`, { method: 'DELETE' });
                return done({ keyId }, `${tag} ${keyId} foi revogada.`, '  Crie outra com "ogv keys new --register" e assine as releases de novo.');
            }
            default:
                console.error(`Subcomando desconhecido em "ogv keys": ${subcommand}`);
                printKeysUsage();
                return 1;
        }
    }
    catch (err) {
        return printFailure(`keys ${subcommand}`, err, asJson);
    }
}
