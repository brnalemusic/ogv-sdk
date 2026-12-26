import type { OgvSecurityAlert } from '../types.js';

export const OGV_EMBEDDED_SECRET_CODES = ['PRIVATE_KEY_EMBEDDED', 'CI_TOKEN_EMBEDDED'] as const;

const PRIVATE_KEY_PATTERNS: readonly RegExp[] = [
  // PEM with an actual body: libraries that only mention the PEM header are not secrets.
  /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----(?:\\r|\\n|\s)+(?:[A-Za-z-]+: [^\r\n\\]*(?:\\r|\\n|\s)+)*[A-Za-z0-9+/]{16}/,
  // OGV key files, including JSON escaped inside another string.
  /privateKeyPkcs8Base64\\?["']?\s*:\s*\\?["'][A-Za-z0-9+/_-]{40}/,
  // Bare Ed25519 PKCS#8 in Base64: fixed 16-byte prefix followed by the 32-byte seed.
  /MC4CAQAwBQYDK2VwBCIEI[A-Za-z0-9+/_-]{43}/,
];
const CI_TOKEN_PATTERN = /ogv_(?:ci|cli)_[a-f0-9]{48}/;

const PKCS8_ED25519_PREFIX = [
  0x30, 0x2e, 0x02, 0x01, 0x00, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x04, 0x22, 0x04, 0x20,
] as const;

function hasRawEd25519PrivateKey(bytes: Uint8Array): boolean {
  const last = bytes.byteLength - PKCS8_ED25519_PREFIX.length - 32;
  let at = bytes.indexOf(PKCS8_ED25519_PREFIX[0]);
  while (at !== -1 && at <= last) {
    if (PKCS8_ED25519_PREFIX.every((value, i) => bytes[at + i] === value)) return true;
    at = bytes.indexOf(PKCS8_ED25519_PREFIX[0], at + 1);
  }
  return false;
}

function decodeForScan(bytes: Uint8Array): string {
  // Windows PowerShell 5 redirection writes UTF-16 with a BOM.
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  return new TextDecoder('latin1').decode(bytes);
}

/** Detect signing keys and CI tokens. Alerts never include the secret itself. */
export function scanFileSecrets(path: string, bytes: Uint8Array): OgvSecurityAlert[] {
  const alerts: OgvSecurityAlert[] = [];
  const text = decodeForScan(bytes);
  if (PRIVATE_KEY_PATTERNS.some((pattern) => pattern.test(text)) || hasRawEd25519PrivateKey(bytes)) {
    alerts.push({
      severity: 'critical',
      code: 'PRIVATE_KEY_EMBEDDED',
      path,
      message: `"${path}" contém uma chave privada. Mova o arquivo para fora do projeto e gere o pacote de novo. Se um pacote com esta chave já foi compartilhado, revogue a chave.`,
    });
  }
  if (CI_TOKEN_PATTERN.test(text)) {
    alerts.push({
      severity: 'critical',
      code: 'CI_TOKEN_EMBEDDED',
      path,
      message: `"${path}" contém um token de acesso do OGV. Remova o token e gere o pacote de novo. Se um pacote com este token já foi compartilhado, revogue o token.`,
    });
  }
  return alerts;
}
