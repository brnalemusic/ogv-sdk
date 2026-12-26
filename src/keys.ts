/**
 * OGV signing keys: a key is identified by the SHA-256 of its SPKI bytes.
 * `keyId` is only a readable alias derived from that fingerprint.
 */
import { base64ToBytes, bytesToBase64, computeKeyFingerprint } from './trust.js';

const SPKI_ED25519_PREFIX = [0x30, 0x2a, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x03, 0x21, 0x00];
const ED25519_PUBLIC_KEY_BYTES = 32;
const MAX_PUBLIC_KEY_TEXT = 4096;

export interface OgvPublicKeyIdentity {
  keyId: string;
  fingerprint: string;
  publicKeySpkiBase64: string;
}

function keyError(message: string, code = 'INVALID_PUBLIC_KEY'): Error {
  return Object.assign(new Error(message), { code });
}

export function keyIdFromFingerprint(fingerprint: string): string {
  return `ogvkey_${fingerprint.toLowerCase().slice(0, 16)}`;
}

function decodeBase64(text: string): Uint8Array {
  const compact = text.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
  if (!compact || !/^[A-Za-z0-9+/]+$/.test(compact)) {
    throw keyError('A chave pública não está em Base64 válido.');
  }
  try {
    return base64ToBytes(compact + '='.repeat((4 - (compact.length % 4)) % 4));
  } catch {
    throw keyError('A chave pública não está em Base64 válido.');
  }
}

function rawToSpki(raw: Uint8Array): Uint8Array {
  if (raw.byteLength !== ED25519_PUBLIC_KEY_BYTES) {
    throw keyError('A chave pública Ed25519 deve ter 32 bytes.');
  }
  const spki = new Uint8Array(SPKI_ED25519_PREFIX.length + raw.byteLength);
  spki.set(SPKI_ED25519_PREFIX, 0);
  spki.set(raw, SPKI_ED25519_PREFIX.length);
  return spki;
}

function openSshToRaw(blob: Uint8Array): Uint8Array {
  const view = new DataView(blob.buffer, blob.byteOffset, blob.byteLength);
  const fields: Uint8Array[] = [];
  for (let offset = 0; offset < blob.byteLength; ) {
    if (offset + 4 > blob.byteLength) throw keyError('Chave pública OpenSSH truncada.');
    const length = view.getUint32(offset);
    offset += 4;
    if (offset + length > blob.byteLength) throw keyError('Chave pública OpenSSH truncada.');
    fields.push(blob.slice(offset, offset + length));
    offset += length;
  }
  if (fields.length !== 2 || new TextDecoder().decode(fields[0]) !== 'ssh-ed25519') {
    throw keyError('Use uma chave OpenSSH do tipo ssh-ed25519.', 'UNSUPPORTED_ALGORITHM');
  }
  return fields[1];
}

function extractSpki(input: string): Uint8Array {
  if (/privateKeyPkcs8Base64|PRIVATE KEY-----/.test(input)) {
    throw keyError(
      'Este conteúdo inclui uma chave privada. Envie somente a chave pública.',
      'PRIVATE_KEY_NOT_ALLOWED'
    );
  }
  if (input.startsWith('{')) {
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(input) as Record<string, unknown>;
    } catch {
      throw keyError('O JSON da chave pública é inválido.');
    }
    if (typeof parsed.publicKeySpkiBase64 === 'string') return extractSpki(parsed.publicKeySpkiBase64.trim());
    if (parsed.kty !== undefined) {
      if ('d' in parsed) {
        throw keyError(
          'Este JWK inclui uma chave privada. Envie somente a chave pública.',
          'PRIVATE_KEY_NOT_ALLOWED'
        );
      }
      if (parsed.kty !== 'OKP' || parsed.crv !== 'Ed25519' || typeof parsed.x !== 'string') {
        throw keyError('Use um JWK OKP com a curva Ed25519.', 'UNSUPPORTED_ALGORITHM');
      }
      return rawToSpki(decodeBase64(parsed.x));
    }
    throw keyError('O JSON não contém uma chave pública reconhecida.');
  }
  const pem = /-----BEGIN PUBLIC KEY-----([\s\S]+?)-----END PUBLIC KEY-----/.exec(input);
  if (pem) return decodeBase64(pem[1]);
  if (/^(?:ssh|ecdsa|sk)-/.test(input)) {
    const [type, blob] = input.split(/\s+/);
    if (type !== 'ssh-ed25519' || !blob) {
      throw keyError('Use uma chave OpenSSH do tipo ssh-ed25519.', 'UNSUPPORTED_ALGORITHM');
    }
    return rawToSpki(openSshToRaw(decodeBase64(blob)));
  }
  const bytes = decodeBase64(input);
  return bytes.byteLength === ED25519_PUBLIC_KEY_BYTES ? rawToSpki(bytes) : bytes;
}

/** Accepts SPKI Base64/Base64URL, PEM, OpenSSH, JWK, raw 32 bytes and the OGV public JSON. */
export async function parseOgvPublicKey(input: string): Promise<OgvPublicKeyIdentity> {
  const text = input.replace(/^\uFEFF/, '').trim();
  if (!text || text.length > MAX_PUBLIC_KEY_TEXT) throw keyError('Informe uma chave pública Ed25519.');
  const spki = extractSpki(text);
  const isEd25519 =
    spki.byteLength === SPKI_ED25519_PREFIX.length + ED25519_PUBLIC_KEY_BYTES &&
    SPKI_ED25519_PREFIX.every((value, i) => spki[i] === value);
  if (!isEd25519) {
    throw keyError('Algoritmo não suportado: use uma chave Ed25519.', 'UNSUPPORTED_ALGORITHM');
  }
  try {
    const copy = new Uint8Array(spki);
    await globalThis.crypto.subtle.importKey('spki', copy.buffer, { name: 'Ed25519' }, false, ['verify']);
  } catch {
    throw keyError('A chave pública Ed25519 é inválida.');
  }
  const publicKeySpkiBase64 = bytesToBase64(spki);
  const fingerprint = await computeKeyFingerprint(publicKeySpkiBase64);
  return { keyId: keyIdFromFingerprint(fingerprint), fingerprint, publicKeySpkiBase64 };
}

/** Payload the owner signs to prove possession of the private key when registering it. */
export function buildKeyPossessionPayload(challenge: string) {
  return { type: 'ogv.key.possession.v1' as const, challenge };
}
