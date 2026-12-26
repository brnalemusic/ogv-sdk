import type { OgvSecurityAlert } from '../types.js';
export declare const OGV_EMBEDDED_SECRET_CODES: readonly ["PRIVATE_KEY_EMBEDDED", "CI_TOKEN_EMBEDDED"];
/** Detect signing keys and CI tokens. Alerts never include the secret itself. */
export declare function scanFileSecrets(path: string, bytes: Uint8Array): OgvSecurityAlert[];
