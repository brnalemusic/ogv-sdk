export interface OgvPublicKeyIdentity {
    keyId: string;
    fingerprint: string;
    publicKeySpkiBase64: string;
}
export declare function keyIdFromFingerprint(fingerprint: string): string;
/** Accepts SPKI Base64/Base64URL, PEM, OpenSSH, JWK, raw 32 bytes and the OGV public JSON. */
export declare function parseOgvPublicKey(input: string): Promise<OgvPublicKeyIdentity>;
/** Payload the owner signs to prove possession of the private key when registering it. */
export declare function buildKeyPossessionPayload(challenge: string): {
    type: "ogv.key.possession.v1";
    challenge: string;
};
