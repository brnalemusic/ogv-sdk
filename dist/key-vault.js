/**
 * Optional account copy of a signing key, encrypted on the device. The server only
 * stores this envelope: losing the passphrase means the key cannot be recovered.
 */
import { base64ToBytes, bytesToBase64 } from './trust.js';
export const OGV_VAULT_KDF_ITERATIONS = 600_000;
export const OGV_VAULT_MAX_ITERATIONS = 5_000_000;
export const OGV_VAULT_MIN_PASSPHRASE = 12;
function toBuffer(bytes) {
    return new Uint8Array(bytes).buffer;
}
async function deriveKey(passphrase, salt, iterations, usage) {
    const subtle = globalThis.crypto.subtle;
    const material = await subtle.importKey('raw', new TextEncoder().encode(passphrase.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
    return subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: toBuffer(salt), iterations }, material, { name: 'AES-GCM', length: 256 }, false, [usage]);
}
/** The fingerprint is authenticated so an envelope cannot be swapped between keys. */
function additionalData(fingerprint) {
    return toBuffer(new TextEncoder().encode(`ogv.key-vault.v1:${fingerprint.toLowerCase()}`));
}
export async function encryptOgvPrivateKey(privateKeyPkcs8Base64, passphrase, fingerprint) {
    if (passphrase.length < OGV_VAULT_MIN_PASSPHRASE) {
        throw Object.assign(new Error(`Use uma senha com ao menos ${OGV_VAULT_MIN_PASSPHRASE} caracteres.`), {
            code: 'WEAK_PASSPHRASE',
        });
    }
    const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
    const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(passphrase, salt, OGV_VAULT_KDF_ITERATIONS, 'encrypt');
    const ciphertext = await globalThis.crypto.subtle.encrypt({ name: 'AES-GCM', iv: toBuffer(iv), additionalData: additionalData(fingerprint) }, key, toBuffer(base64ToBytes(privateKeyPkcs8Base64)));
    return {
        v: 1,
        kdf: 'PBKDF2-SHA256',
        iterations: OGV_VAULT_KDF_ITERATIONS,
        cipher: 'AES-256-GCM',
        saltBase64: bytesToBase64(salt),
        ivBase64: bytesToBase64(iv),
        ciphertextBase64: bytesToBase64(new Uint8Array(ciphertext)),
    };
}
export async function decryptOgvPrivateKey(envelope, passphrase, fingerprint) {
    if (envelope.iterations < OGV_VAULT_KDF_ITERATIONS || envelope.iterations > OGV_VAULT_MAX_ITERATIONS) {
        throw Object.assign(new Error('Parâmetros do cofre inválidos.'), { code: 'INVALID_VAULT_ENVELOPE' });
    }
    const key = await deriveKey(passphrase, base64ToBytes(envelope.saltBase64), envelope.iterations, 'decrypt');
    try {
        const plain = await globalThis.crypto.subtle.decrypt({
            name: 'AES-GCM',
            iv: toBuffer(base64ToBytes(envelope.ivBase64)),
            additionalData: additionalData(fingerprint),
        }, key, toBuffer(base64ToBytes(envelope.ciphertextBase64)));
        return bytesToBase64(new Uint8Array(plain));
    }
    catch {
        throw Object.assign(new Error('Senha incorreta ou cofre corrompido.'), { code: 'VAULT_DECRYPT_FAILED' });
    }
}
