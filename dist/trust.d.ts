/**
 * OGV Cryptographic Trust Infrastructure — Zero-dependency isomorphic Ed25519 signing,
 * verification, authority countersignatures, signed distribution metadata, and
 * anti-downgrade rollback validation (WebCrypto API, Node 20+/24+ and modern browsers).
 */
import type { OgvAuthorityCountersignature, OgvDeveloperSignature, OgvManifestV1, OgvReleaseChannel, OgvSignedDistributionMetadata, OgvSignedDistributionMetadataPayload } from './types.js';
export interface OgvGeneratedKeyPair {
    keyId: string;
    fingerprint: string;
    publicKeySpkiBase64: string;
    privateKeyPkcs8Base64: string;
}
export interface OgvAuthorityKeyMaterial {
    keyId: string;
    publicKeySpkiBase64: string;
    privateKeyPkcs8Base64: string;
}
export interface OgvReleaseSigningInput {
    appInternalId: string;
    packageId: string;
    version: string;
    releaseNumber: number;
    channel: OgvReleaseChannel;
    packageSha256: string;
    manifestSha256: string;
    developerKeyId: string;
}
/** v2 can be signed offline: every field is known before the package is uploaded. */
export interface OgvReleaseSigningInputV2 {
    packageId: string;
    version: string;
    packageSha256: string;
    manifestSha256: string;
}
export interface OgvAuthorityCountersignInput {
    appInternalId: string;
    packageId: string;
    version: string;
    releaseNumber: number;
    channel: OgvReleaseChannel;
    packageSha256: string;
    manifestSha256: string;
    developerSignaturePayloadSha256: string | null;
    policyVersion: number;
}
export declare function bytesToHex(bytes: Uint8Array): string;
export declare function bytesToBase64(bytes: Uint8Array): string;
export declare function base64ToBytes(b64: string): Uint8Array;
/**
 * Deterministic canonical JSON serialization: recursively sorts object keys lexicographically
 * and omits undefined values (matching JSON.stringify semantics for arrays/primitives).
 */
export declare function canonicalizeJson(value: unknown): string;
export declare function sha256HexOfBytes(bytes: Uint8Array): Promise<string>;
export declare function sha256HexOfString(text: string): Promise<string>;
/**
 * Hash the normalized manifest independently of map iteration order.
 * All new developer and authority release signatures use this digest.
 */
export declare function sha256CanonicalManifest(manifest: OgvManifestV1): Promise<string>;
export declare function computeKeyFingerprint(publicKeySpkiBase64: string): Promise<string>;
export declare function generateEd25519KeyPair(keyIdPrefix?: string): Promise<OgvGeneratedKeyPair>;
export declare function deriveEd25519KeyPairFromSeed(seed32: Uint8Array, keyIdPrefix?: string): Promise<OgvGeneratedKeyPair>;
export declare function signCanonicalPayload(payload: unknown, privateKeyPkcs8Base64: string): Promise<{
    payloadSha256: string;
    signatureBase64: string;
}>;
export declare function verifyCanonicalPayload(payload: unknown, signatureBase64: string, publicKeySpkiBase64: string, expectedPayloadSha256?: string): Promise<{
    valid: boolean;
    payloadSha256: string;
    reason?: string;
}>;
export declare function buildReleaseSigningPayload(input: OgvReleaseSigningInput): {
    type: "ogv.release.signature.v1";
    appInternalId: string;
    packageId: string;
    version: string;
    releaseNumber: number;
    channel: OgvReleaseChannel;
    packageSha256: string;
    manifestSha256: string;
    developerKeyId: string;
};
export declare function buildReleaseSigningPayloadV2(input: OgvReleaseSigningInputV2, keyFingerprint: string): {
    type: "ogv.release.signature.v2";
    packageId: string;
    version: string;
    packageSha256: string;
    manifestSha256: string;
    keyFingerprint: string;
};
/** Channel, release number and app identity stay protected by the authority countersignature. */
export declare function signReleaseArtifactV2(input: OgvReleaseSigningInputV2, privateKeyPkcs8Base64: string, meta: {
    publicKeySpkiBase64: string;
    signedByUid?: string;
}): Promise<OgvDeveloperSignature>;
export declare function signReleaseArtifact(input: OgvReleaseSigningInput, privateKeyPkcs8Base64: string, meta: {
    keyId: string;
    publicKeySpkiBase64: string;
    signedByUid: string;
}): Promise<OgvDeveloperSignature>;
export declare function verifyReleaseDeveloperSignature(input: OgvReleaseSigningInput, signature: OgvDeveloperSignature, options?: {
    revokedKeyIds?: readonly string[];
    expectedPublicKeySpkiBase64?: string;
}): Promise<{
    valid: boolean;
    reason?: string;
    code?: string;
}>;
export declare function buildAuthorityCountersignPayload(input: OgvAuthorityCountersignInput): {
    type: "ogv.authority.countersign.v1";
    appInternalId: string;
    packageId: string;
    version: string;
    releaseNumber: number;
    channel: OgvReleaseChannel;
    packageSha256: string;
    manifestSha256: string;
    developerSignaturePayloadSha256: string | null;
    policyVersion: number;
};
export declare function countersignReleaseArtifact(input: Omit<OgvAuthorityCountersignInput, 'policyVersion'> & {
    policyVersion?: number;
}, authorityKey: OgvAuthorityKeyMaterial, adminUid: string): Promise<OgvAuthorityCountersignature>;
export declare function verifyAuthorityCountersignature(input: OgvAuthorityCountersignInput, countersig: OgvAuthorityCountersignature, expectedAuthorityPublicKeySpkiBase64: string): Promise<{
    valid: boolean;
    reason?: string;
    code?: string;
}>;
export declare function signDistributionMetadata(payload: OgvSignedDistributionMetadataPayload, authorityKey: OgvAuthorityKeyMaterial): Promise<OgvSignedDistributionMetadata>;
export declare function verifySignedDistributionMetadata(metadata: OgvSignedDistributionMetadata, options: {
    trustedAuthorityPublicKeys: readonly string[];
    lastSeenSequence?: number;
    nowIso?: string;
}): Promise<{
    valid: boolean;
    reason?: string;
    code?: string;
}>;
export declare function validateRollbackEligibility(params: {
    currentVersion: string;
    targetVersion: string;
    targetVersionId: string;
    targetSha256: string;
    channel: OgvReleaseChannel;
    metadata: OgvSignedDistributionMetadata;
    runtimeVersion: string;
    currentSaveSchemaVersion?: number;
}): {
    allowed: boolean;
    code?: string;
    reason?: string;
    saveCompatibilityWarning?: string;
};
