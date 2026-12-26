import { type OgvSigningKey } from '../signing-key.js';
export interface StoredCredential {
    token: string;
    tokenId: string;
    scopes: string[];
    expiresAt: string;
    clientName: string;
}
/** What can be shown about a key without its passphrase. */
export interface StoredKey {
    file: string;
    keyId: string;
    fingerprint: string;
    publicKeySpkiBase64: string;
    label: string;
    encrypted: boolean;
    createdAt?: string;
}
export declare const ogvHome: () => string;
export declare const keysDir: () => string;
/** Write to a private temporary file first, so an interruption never leaves half a file. */
export declare function writePrivateFile(file: string, content: string, options?: {
    exclusive?: boolean;
}): Promise<void>;
export declare function readCredential(server: string): Promise<StoredCredential | null>;
export declare function saveCredential(server: string, credential: StoredCredential | null): Promise<void>;
export declare function setPreferredKey(keyId: string, appId?: string): Promise<void>;
export declare function getPreferredKey(appId?: string): Promise<{
    keyId: string;
    scope: 'app' | 'default';
} | null>;
export declare function listLocalKeys(): Promise<{
    keys: StoredKey[];
    unreadable: string[];
}>;
/** Match by keyId, fingerprint (or its beginning) or label. */
export declare function findLocalKey(reference: string): Promise<StoredKey | null>;
export declare function saveLocalKey(key: OgvSigningKey, passphrase: string | null, options?: {
    replace?: boolean;
}): Promise<string>;
/** Open any supported key text, asking for the passphrase when it is encrypted. */
export declare function openKeyText(text: string, name: string): Promise<OgvSigningKey>;
export declare function openLocalKey(key: StoredKey): Promise<OgvSigningKey>;
export type SigningKeySource = {
    kind: 'file' | 'env' | 'store';
    key: OgvSigningKey;
    description: string;
};
/** --key, then OGV_SIGNING_KEY, then the key chosen for the app, the default and the only one available. */
export declare function resolveSigningKey(options: {
    reference?: string;
    appId?: string;
}): Promise<SigningKeySource>;
