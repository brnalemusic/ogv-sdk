/**
 * Private signing keys, handled only on the owner's device. Any supported file is
 * normalized to one PKCS#8 form and its public half is always derived, never trusted.
 */
import { parseOgvPublicKey } from './keys.js';
import { base64ToBytes, bytesToBase64 } from './trust.js';
const PKCS8_ED25519_PREFIX = [
    0x30, 0x2e, 0x02, 0x01, 0x00, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x04, 0x22, 0x04, 0x20,
];
const SEED_BYTES = 32;
const MAX_KEY_TEXT = 16_384;
function keyError(message, code = 'INVALID_PRIVATE_KEY') {
    return Object.assign(new Error(message), { code });
}
function decodeBase64(text) {
    const compact = text.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
    if (!compact || !/^[A-Za-z0-9+/]+$/.test(compact))
        throw keyError('A chave não está em Base64 válido.');
    try {
        return base64ToBytes(compact + '='.repeat((4 - (compact.length % 4)) % 4));
    }
    catch {
        throw keyError('A chave não está em Base64 válido.');
    }
}
function seedToPkcs8(seed) {
    if (seed.byteLength !== SEED_BYTES)
        throw keyError('A chave privada Ed25519 deve ter 32 bytes.');
    const out = new Uint8Array(PKCS8_ED25519_PREFIX.length + SEED_BYTES);
    out.set(PKCS8_ED25519_PREFIX, 0);
    out.set(seed, PKCS8_ED25519_PREFIX.length);
    return out;
}
/** Unencrypted `openssh-key-v1` container with a single ed25519 key. */
function openSshSeed(blob) {
    const text = new TextDecoder();
    const magic = 'openssh-key-v1\0';
    if (text.decode(blob.subarray(0, magic.length)) !== magic)
        throw keyError('Arquivo OpenSSH inválido.');
    const reader = (bytes, start) => {
        const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        let offset = start;
        const uint32 = () => {
            if (offset + 4 > bytes.byteLength)
                throw keyError('Arquivo OpenSSH truncado.');
            offset += 4;
            return view.getUint32(offset - 4);
        };
        const field = () => {
            const length = uint32();
            if (offset + length > bytes.byteLength)
                throw keyError('Arquivo OpenSSH truncado.');
            offset += length;
            return bytes.slice(offset - length, offset);
        };
        return { uint32, field };
    };
    const outer = reader(blob, magic.length);
    if (text.decode(outer.field()) !== 'none') {
        throw keyError('Esta chave OpenSSH tem senha. Remova a senha de uma cópia ou use outra chave.', 'ENCRYPTED_KEY');
    }
    outer.field(); // kdf name
    outer.field(); // kdf options
    if (outer.uint32() !== 1)
        throw keyError('O arquivo OpenSSH deve ter uma única chave.');
    outer.field(); // public key
    const inner = reader(outer.field(), 0);
    if (inner.uint32() !== inner.uint32())
        throw keyError('Arquivo OpenSSH corrompido.');
    if (text.decode(inner.field()) !== 'ssh-ed25519') {
        throw keyError('Algoritmo não suportado: use uma chave Ed25519.', 'UNSUPPORTED_ALGORITHM');
    }
    inner.field(); // public half
    return inner.field().slice(0, SEED_BYTES);
}
function extractPkcs8(text) {
    if (text.startsWith('{')) {
        let json;
        try {
            json = JSON.parse(text);
        }
        catch {
            throw keyError('O JSON da chave é inválido.');
        }
        if (typeof json.privateKeyPkcs8Base64 === 'string') {
            return {
                pkcs8: decodeBase64(json.privateKeyPkcs8Base64),
                declaredPublic: typeof json.publicKeySpkiBase64 === 'string' ? json.publicKeySpkiBase64 : undefined,
                label: typeof json.label === 'string' ? json.label : undefined,
            };
        }
        if (json.kty === 'OKP' && json.crv === 'Ed25519' && typeof json.d === 'string') {
            return {
                pkcs8: seedToPkcs8(decodeBase64(json.d)),
                declaredPublic: typeof json.x === 'string' ? JSON.stringify({ kty: 'OKP', crv: 'Ed25519', x: json.x }) : undefined,
            };
        }
        if (typeof json.kty === 'string' && 'd' in json) {
            throw keyError('Algoritmo não suportado: use uma chave Ed25519.', 'UNSUPPORTED_ALGORITHM');
        }
        throw keyError('Este arquivo não contém uma chave privada.', 'NO_PRIVATE_KEY');
    }
    const pem = /-----BEGIN ([A-Z ]*PRIVATE KEY)-----([\s\S]+?)-----END \1-----/.exec(text);
    if (pem) {
        if (pem[1] === 'PRIVATE KEY')
            return { pkcs8: decodeBase64(pem[2]) };
        if (pem[1] === 'OPENSSH PRIVATE KEY')
            return { pkcs8: seedToPkcs8(openSshSeed(decodeBase64(pem[2]))) };
        if (pem[1] === 'ENCRYPTED PRIVATE KEY') {
            throw keyError('Esta chave PEM tem senha. Remova a senha de uma cópia ou use outra chave.', 'ENCRYPTED_KEY');
        }
        throw keyError('Algoritmo não suportado: use uma chave Ed25519.', 'UNSUPPORTED_ALGORITHM');
    }
    if (text.includes('-----BEGIN') || /^ssh-/.test(text)) {
        throw keyError('Este arquivo não contém uma chave privada.', 'NO_PRIVATE_KEY');
    }
    const bytes = decodeBase64(text);
    // 32 bytes could be a seed or a public key. Guessing wrong would register a key nobody controls.
    if (bytes.byteLength === SEED_BYTES) {
        throw keyError('Não é possível saber se estes 32 bytes são a chave privada ou a pública. Use JSON, PEM ou JWK.');
    }
    return { pkcs8: bytes };
}
/** Accepts the OGV JSON file, PKCS#8 PEM/Base64, private JWK and OpenSSH without a passphrase. */
export async function parseOgvSigningKey(input) {
    const text = input.replace(/^\uFEFF/, '').trim();
    if (!text || text.length > MAX_KEY_TEXT)
        throw keyError('Informe um arquivo de chave privada Ed25519.');
    const { pkcs8, declaredPublic, label } = extractPkcs8(text);
    let jwk;
    try {
        const key = await globalThis.crypto.subtle.importKey('pkcs8', new Uint8Array(pkcs8), { name: 'Ed25519' }, true, ['sign']);
        jwk = await globalThis.crypto.subtle.exportKey('jwk', key);
    }
    catch {
        throw keyError('Não é uma chave privada Ed25519 válida.', 'UNSUPPORTED_ALGORITHM');
    }
    const identity = await parseOgvPublicKey(JSON.stringify({ kty: 'OKP', crv: 'Ed25519', x: jwk.x }));
    if (declaredPublic && (await parseOgvPublicKey(declaredPublic)).fingerprint !== identity.fingerprint) {
        throw keyError('A chave pública do arquivo não corresponde à privada. O arquivo foi alterado.', 'KEY_MISMATCH');
    }
    return { ...identity, privateKeyPkcs8Base64: bytesToBase64(seedToPkcs8(decodeBase64(jwk.d))), label };
}
/** File format read by `ogv release sign --key` and by the Portal. */
export function serializeOgvSigningKey(key, createdAt = new Date().toISOString()) {
    return `${JSON.stringify({
        keyId: key.keyId,
        label: key.label,
        algorithm: 'Ed25519',
        fingerprint: key.fingerprint,
        publicKeySpkiBase64: key.publicKeySpkiBase64,
        privateKeyPkcs8Base64: key.privateKeyPkcs8Base64,
        createdAt,
    }, null, 2)}\n`;
}
