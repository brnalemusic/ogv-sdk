/** Explains, step by step, whether a signature file matches a package. Runs offline. */
import { parseOgvPublicKey } from './keys.js';
import { sha256CanonicalManifest, sha256HexOfString, verifyReleaseDeveloperSignature } from './trust.js';
export function readSignatureFile(text) {
    let value;
    try {
        value = JSON.parse(text.replace(/^\uFEFF/, ''));
    }
    catch {
        throw new Error('O arquivo de assinatura não é um JSON válido.');
    }
    if (/privateKey/i.test(text)) {
        throw new Error('Este arquivo contém uma chave privada, não uma assinatura. Não o compartilhe.');
    }
    const fields = ['keyId', 'keyFingerprint', 'publicKeySpkiBase64', 'payloadSha256', 'signatureBase64'];
    const record = value;
    if (!record || typeof record !== 'object' || fields.some((name) => typeof record[name] !== 'string')) {
        throw new Error('Não é um arquivo .sig.json do OGV.');
    }
    return record;
}
export async function checkSignature(signature, inspection, context) {
    const checks = [];
    const add = (label, ok, detail) => checks.push({ label, ok, detail });
    try {
        const identity = await parseOgvPublicKey(signature.publicKeySpkiBase64);
        const same = identity.fingerprint === signature.keyFingerprint.toLowerCase();
        add('Chave da assinatura', same, same ? identity.fingerprint : 'O fingerprint do arquivo não corresponde à chave pública. O arquivo foi alterado.');
    }
    catch (err) {
        add('Chave da assinatura', false, err instanceof Error ? err.message : 'Chave pública inválida.');
    }
    if (!inspection)
        return checks;
    if (!inspection.manifest || !inspection.valid) {
        add('Pacote', false, inspection.errors[0]?.message ?? 'O pacote .ogv é inválido.');
        return checks;
    }
    const { manifest, sha256 } = inspection;
    add('Pacote', true, `${manifest.id} ${manifest.version} · SHA-256 ${sha256}`);
    if (signature.payloadVersion !== 2 && !context) {
        add('Assinatura do pacote', false, 'Assinatura v1 depende do canal e do número da release. Envie este pacote ao app antes de verificar ou assine de novo no Portal.');
        return checks;
    }
    const verify = (manifestSha256) => verifyReleaseDeveloperSignature({
        packageId: manifest.id,
        version: manifest.version,
        packageSha256: sha256,
        manifestSha256,
        appInternalId: context?.appInternalId ?? '',
        releaseNumber: context?.releaseNumber ?? 1,
        channel: context?.channel ?? 'stable',
        developerKeyId: signature.keyId,
    }, signature);
    let result = await verify(await sha256CanonicalManifest(manifest));
    if (!result.valid && signature.payloadVersion !== 2) {
        // Older CLIs hashed the manifest without canonical ordering.
        const legacy = await verify(await sha256HexOfString(JSON.stringify(manifest)));
        if (legacy.valid)
            result = legacy;
    }
    add('Assinatura do pacote', result.valid, result.valid
        ? 'A assinatura foi feita para este arquivo exato.'
        : `${result.reason ?? 'A assinatura não corresponde.'} Assine de novo este arquivo .ogv, sem reempacotar.`);
    return checks;
}
