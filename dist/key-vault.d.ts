export declare const OGV_VAULT_KDF_ITERATIONS = 600000;
export declare const OGV_VAULT_MAX_ITERATIONS = 5000000;
export declare const OGV_VAULT_MIN_PASSPHRASE = 12;
export interface OgvKeyVaultEnvelope {
    v: 1;
    kdf: 'PBKDF2-SHA256';
    iterations: number;
    cipher: 'AES-256-GCM';
    saltBase64: string;
    ivBase64: string;
    ciphertextBase64: string;
}
export declare function encryptOgvPrivateKey(privateKeyPkcs8Base64: string, passphrase: string, fingerprint: string): Promise<OgvKeyVaultEnvelope>;
export declare function decryptOgvPrivateKey(envelope: OgvKeyVaultEnvelope, passphrase: string, fingerprint: string): Promise<string>;
