/**
 * Private signing keys, handled only on the owner's device. Any supported file is
 * normalized to one PKCS#8 form and its public half is always derived, never trusted.
 */
import { type OgvPublicKeyIdentity } from './keys.js';
export interface OgvSigningKey extends OgvPublicKeyIdentity {
    privateKeyPkcs8Base64: string;
    label?: string;
}
/** Accepts the OGV JSON file, PKCS#8 PEM/Base64, private JWK and OpenSSH without a passphrase. */
export declare function parseOgvSigningKey(input: string): Promise<OgvSigningKey>;
/** File format read by `ogv release sign --key` and by the Portal. */
export declare function serializeOgvSigningKey(key: OgvSigningKey, createdAt?: string): string;
