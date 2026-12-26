import fs from 'node:fs/promises';
import path from 'node:path';
import { OGV_RELEASE_CHANNELS, OGV_REVIEW_ESTIMATED_BUSINESS_DAYS } from '../constants.js';
import { explainOgvError } from '../error-catalog.js';
import { packProject } from '../format/packager.js';
import { OgvPortalError, portalRequest, registerSigningKey, signPackage } from '../portal-client.js';
import { checkSignature } from '../signature-check.js';
import { inspectOgvPackage } from '../format/packager.js';
import { connect, fetchCapabilities, uploadRelease } from './api.js';
import { checkAccountKey } from './keys.js';
import { resolveSigningKey } from './local-store.js';
import { CliError, printFailure, printJson, safeText, stringFlag } from './output.js';
import { readProjectFiles } from './project-files.js';
import { confirm, isInteractive } from './prompt.js';
import { testProjectFiles } from './tester.js';
const EDITABLE = new Set(['draft', 'changes_requested']);
const LOCKED = new Set(['pending_review', 'in_review', 'approved', 'scheduled', 'published', 'suspended', 'archived', 'revoked']);
/**
 * Test, pack, sign, upload, confirm and submit. Every step can be repeated: running the
 * command again after an interruption finds the same draft and continues from it.
 */
export async function runPublish(positionals, flags) {
    const asJson = Boolean(flags.json);
    const dryRun = Boolean(flags['dry-run']);
    const step = (text) => console.error(`› ${text}`);
    try {
        const dir = path.resolve(positionals[0] ?? '.');
        const channelFlag = stringFlag(flags, 'channel') ?? 'stable';
        if (!OGV_RELEASE_CHANNELS.includes(channelFlag)) {
            throw new CliError(`Canal inválido. Use: ${OGV_RELEASE_CHANNELS.join(', ')}.`);
        }
        const channel = channelFlag;
        step('Testando o projeto');
        const files = await readProjectFiles(dir);
        const tested = await testProjectFiles(files);
        for (const check of tested.checks) {
            if (check.status !== 'pass')
                console.error(`  [${check.status === 'fail' ? 'FAIL' : 'WARN'}] ${check.name}: ${check.detail}`);
        }
        if (!tested.ok)
            throw new CliError('O projeto tem erros. Nada foi enviado.', undefined, 'Corrija os itens marcados com FAIL.');
        const packed = await packProject(files);
        if (!packed.ok || !packed.ogvBytes || !packed.manifest || !packed.sha256)
            throw new CliError('Não foi possível gerar o pacote.');
        const { manifest, ogvBytes: bytes, sha256 } = packed;
        const out = path.resolve(stringFlag(flags, 'out') ?? path.join(dir, `${manifest.id}-${manifest.version}.ogv`));
        await fs.mkdir(path.dirname(out), { recursive: true });
        await fs.writeFile(out, bytes);
        step(`Pacote ${manifest.id} ${manifest.version}: ${(bytes.byteLength / 1048576).toFixed(2)} MB em ${out}`);
        const connection = await connect(flags);
        const { capabilities } = await fetchCapabilities(connection.server);
        if (!capabilities?.signatureVersions?.includes(2)) {
            throw new CliError('Este servidor é antigo e não aceita "ogv publish".', undefined, 'Use "ogv release create --upload".');
        }
        const { key } = await resolveSigningKey({ reference: stringFlag(flags, 'key'), appId: manifest.id });
        let preflight = await checkAccountKey(connection, key.publicKeySpkiBase64);
        if (!preflight.usable && preflight.code === 'KEY_NOT_REGISTERED' && !dryRun) {
            const allowed = flags.register || (isInteractive() && (await confirm(`A chave ${key.keyId} ainda não está na sua conta. Registrar agora?`)));
            if (allowed) {
                await registerSigningKey(connection.getToken, key, key.label ?? key.keyId, connection.transport);
                preflight = await checkAccountKey(connection, key.publicKeySpkiBase64);
            }
        }
        if (!preflight.usable) {
            throw new CliError(explainOgvError(preflight.code ?? '')?.cause ?? 'A conta não aceita esta chave.', preflight.code);
        }
        const developerSignature = await signPackage(key, {
            packageId: manifest.id,
            version: manifest.version,
            packageSha256: sha256,
            manifest,
        });
        step(`Assinado com ${key.label ?? key.keyId}`);
        if (dryRun) {
            if (asJson)
                printJson({ ok: true, dryRun: true, id: manifest.id, version: manifest.version, channel, sha256, output: out, keyId: key.keyId });
            else
                console.log('[ogv publish] Tudo certo para publicar. Nada foi enviado (--dry-run).');
            return 0;
        }
        const releasePath = (versionId) => `/apps/${encodeURIComponent(manifest.id)}/releases/${encodeURIComponent(versionId)}`;
        const readRelease = async (versionId) => (await portalRequest(connection.getToken, releasePath(versionId), { transport: connection.transport })).version;
        const fields = {
            appId: manifest.id,
            channel,
            releaseNotes: stringFlag(flags, 'notes') ?? manifest.publish?.releaseNotes,
            developerSignature,
        };
        // The server would accept a second draft of the same version, so look before sending.
        const sameVersion = await portalRequest(connection.getToken, `/apps/${encodeURIComponent(manifest.id)}/releases`, { transport: connection.transport }).then(({ versions }) => versions.filter((item) => item.version === manifest.version), (err) => {
            if (err instanceof OgvPortalError && err.code === 'APP_NOT_FOUND')
                return []; // First release.
            throw err;
        });
        const identical = sameVersion.some((item) => item.packageSha256 === sha256 && (item.channel ?? 'stable') === channel);
        const draft = sameVersion.find((item) => EDITABLE.has(item.status));
        const locked = sameVersion.find((item) => LOCKED.has(item.status));
        if (!identical && !draft && locked) {
            throw new CliError(`A versão ${manifest.version} já foi enviada e não pode mais mudar.`, 'DUPLICATE_VERSION', 'Rode "ogv bump" e publique de novo.');
        }
        let version;
        if (identical || !draft) {
            step('Enviando');
            ({ version } = await uploadRelease(connection, bytes, fields, { quiet: asJson }));
        }
        else {
            const allowed = flags.replace || (isInteractive() && (await confirm(`Já existe um rascunho da versão ${manifest.version} com outro conteúdo. Substituir?`)));
            if (!allowed)
                throw new CliError(`Já existe um rascunho da versão ${manifest.version} com outro conteúdo.`, 'DUPLICATE_VERSION', 'Use --replace para substituí-lo ou "ogv bump" para criar outra versão.');
            step('Substituindo o rascunho');
            ({ version } = await uploadRelease(connection, bytes, { ...fields, replaceVersionId: draft.id }, { quiet: asJson }));
        }
        version = await readRelease(version.id);
        if (version.packageSha256 !== sha256)
            throw new CliError('O pacote guardado no servidor é diferente do enviado. Não submeta esta release.');
        if (!version.developerSignature && EDITABLE.has(version.status)) {
            await portalRequest(connection.getToken, releasePath(version.id), {
                method: 'POST',
                json: { action: 'attach_signature', signature: developerSignature },
                transport: connection.transport,
            });
            version = await readRelease(version.id);
        }
        const signature = version.developerSignature;
        const checks = signature
            ? await checkSignature(signature, await inspectOgvPackage(bytes), version.appInternalId && version.releaseNumber && version.channel
                ? { appInternalId: version.appInternalId, releaseNumber: version.releaseNumber, channel: version.channel }
                : null)
            : [];
        const failed = checks.find((check) => !check.ok);
        if (!signature || failed)
            throw new CliError(failed?.detail ?? 'O servidor não guardou a assinatura.', 'INVALID_SIGNATURE');
        if (version.channel && version.channel !== channel) {
            throw new CliError(`Esta versão já está no canal ${version.channel}, e não em ${channel}.`, undefined, `Use --channel ${version.channel} ou crie outra versão com "ogv bump".`);
        }
        step('Pacote e assinatura conferidos no servidor');
        let submitted = false;
        if (EDITABLE.has(version.status)) {
            const terms = `Enviar ${manifest.name} ${manifest.version} (${channel}) para revisão? O prazo estimado é de ${OGV_REVIEW_ESTIMATED_BUSINESS_DAYS} dias úteis, sem aprovação automática.`;
            const accepted = flags['confirm-review-terms']
                ? Boolean(flags.submit)
                : isInteractive() && !asJson && (await confirm(terms));
            if (flags.submit && !accepted) {
                throw new CliError('O rascunho foi enviado, mas não submetido à revisão.', 'TERMS_NOT_CONFIRMED', 'Use --submit --confirm-review-terms.');
            }
            if (accepted) {
                await portalRequest(connection.getToken, '/submissions', {
                    method: 'POST',
                    json: { appId: manifest.id, versionId: version.id, confirmedReviewTerms: true },
                    transport: connection.transport,
                });
                version = await readRelease(version.id);
                submitted = true;
            }
        }
        const next = `ogv release submit --app ${manifest.id} --version-id ${version.id} --confirm-review-terms`;
        if (asJson) {
            printJson({ ok: true, id: manifest.id, version: manifest.version, versionId: version.id, status: version.status, channel, sha256, output: out, keyId: signature.keyId, submitted });
        }
        else if (submitted) {
            console.log(`[ogv publish] ${manifest.name} ${manifest.version} foi enviado para revisão.`);
            console.log(`  Acompanhe com: ogv release status --app ${manifest.id}`);
        }
        else if (EDITABLE.has(version.status)) {
            console.log(`[ogv publish] Rascunho pronto: ${manifest.name} ${manifest.version} (${version.id}).`);
            console.log(`  Para enviar à revisão: ${next}`);
        }
        else {
            console.log(`[ogv publish] ${manifest.name} ${manifest.version} já está no servidor com o status "${safeText(version.status)}".`);
        }
        return 0;
    }
    catch (err) {
        return printFailure('publish', err, asJson);
    }
}
