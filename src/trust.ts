/**
 * OGV Cryptographic Trust Infrastructure — Zero-dependency isomorphic Ed25519 signing,
 * verification, authority countersignatures, signed distribution metadata, and
 * anti-downgrade rollback validation (WebCrypto API, Node 20+/24+ and modern browsers).
 */

import { OGV_TRUST_POLICY_VERSION } from './constants.js';
import { compareSemver } from './semver.js';
import type {
  OgvAuthorityCountersignature,
  OgvDeveloperSignature,
  OgvManifestV1,
  OgvReleaseChannel,
  OgvSignedDistributionMetadata,
  OgvSignedDistributionMetadataPayload,
} from './types.js';

const PKCS8_ED25519_PREFIX = new Uint8Array([
  0x30, 0x2e, 0x02, 0x01, 0x00, 0x30, 0x05, 0x06,
  0x03, 0x2b, 0x65, 0x70, 0x04, 0x22, 0x04, 0x20,
]);

const SPKI_ED25519_PREFIX = new Uint8Array([
  0x30, 0x2a, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65,
  0x70, 0x03, 0x21, 0x00,
]);

const ED25519_ALGORITHM = { name: 'Ed25519' } as unknown as AlgorithmIdentifier;
const ED25519_KEY_ALGORITHM = { name: 'Ed25519' } as unknown as EcKeyImportParams;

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

function getSubtle(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('WebCrypto API (crypto.subtle) não disponível neste ambiente.');
  }
  return subtle;
}

export function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

export function bytesToBase64(bytes: Uint8Array): string {
  if (typeof globalThis.btoa === 'function') {
    let bin = '';
    for (let i = 0; i < bytes.byteLength; i += 1) {
      bin += String.fromCharCode(bytes[i]);
    }
    return globalThis.btoa(bin);
  }
  return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64');
}

export function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.trim();
  if (typeof globalThis.atob === 'function') {
    const bin = globalThis.atob(clean);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  }
  const buf = Buffer.from(clean, 'base64');
  return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength).slice();
}

function base64UrlToBytes(b64url: string): Uint8Array {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return base64ToBytes(padded + '='.repeat(padLen));
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

/**
 * Deterministic canonical JSON serialization: recursively sorts object keys lexicographically
 * and omits undefined values (matching JSON.stringify semantics for arrays/primitives).
 */
export function canonicalizeJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => (item === undefined ? 'null' : canonicalizeJson(item))).join(',')}]`;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record)
    .filter((k) => record[k] !== undefined)
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const pairs = keys.map((k) => `${JSON.stringify(k)}:${canonicalizeJson(record[k])}`);
  return `{${pairs.join(',')}}`;
}

export async function sha256HexOfBytes(bytes: Uint8Array): Promise<string> {
  const digest = await getSubtle().digest('SHA-256', toArrayBuffer(bytes));
  return bytesToHex(new Uint8Array(digest));
}

export async function sha256HexOfString(text: string): Promise<string> {
  return sha256HexOfBytes(new TextEncoder().encode(text));
}

/**
 * Hash the normalized manifest independently of map iteration order.
 * All new developer and authority release signatures use this digest.
 */
export async function sha256CanonicalManifest(manifest: OgvManifestV1): Promise<string> {
  return sha256HexOfString(canonicalizeJson(manifest));
}

export async function computeKeyFingerprint(publicKeySpkiBase64: string): Promise<string> {
  const spkiBytes = base64ToBytes(publicKeySpkiBase64);
  return sha256HexOfBytes(spkiBytes);
}

export async function generateEd25519KeyPair(keyIdPrefix = 'ogvkey'): Promise<OgvGeneratedKeyPair> {
  const subtle = getSubtle();
  const keyPair = (await subtle.generateKey(ED25519_ALGORITHM, true, [
    'sign',
    'verify',
  ])) as CryptoKeyPair;

  const spki = new Uint8Array(await subtle.exportKey('spki', keyPair.publicKey));
  const pkcs8 = new Uint8Array(await subtle.exportKey('pkcs8', keyPair.privateKey));
  const publicKeySpkiBase64 = bytesToBase64(spki);
  const privateKeyPkcs8Base64 = bytesToBase64(pkcs8);
  const fingerprint = await sha256HexOfBytes(spki);

  return {
    keyId: `${keyIdPrefix}_${fingerprint.slice(0, 16)}`,
    fingerprint,
    publicKeySpkiBase64,
    privateKeyPkcs8Base64,
  };
}

export async function deriveEd25519KeyPairFromSeed(
  seed32: Uint8Array,
  keyIdPrefix = 'ogvauth'
): Promise<OgvGeneratedKeyPair> {
  if (seed32.byteLength !== 32) {
    throw new Error('Ed25519 seed deve possuir exatamente 32 bytes.');
  }
  const subtle = getSubtle();
  const pkcs8 = new Uint8Array(PKCS8_ED25519_PREFIX.byteLength + 32);
  pkcs8.set(PKCS8_ED25519_PREFIX, 0);
  pkcs8.set(seed32, PKCS8_ED25519_PREFIX.byteLength);

  const privateKey = await subtle.importKey(
    'pkcs8',
    toArrayBuffer(pkcs8),
    ED25519_KEY_ALGORITHM,
    true,
    ['sign']
  );
  const jwk = await subtle.exportKey('jwk', privateKey);
  if (!jwk.x) {
    throw new Error('Falha ao derivar chave pública Ed25519 a partir da seed.');
  }
  const rawPub = base64UrlToBytes(jwk.x);
  const spki = new Uint8Array(SPKI_ED25519_PREFIX.byteLength + rawPub.byteLength);
  spki.set(SPKI_ED25519_PREFIX, 0);
  spki.set(rawPub, SPKI_ED25519_PREFIX.byteLength);

  const publicKeySpkiBase64 = bytesToBase64(spki);
  const privateKeyPkcs8Base64 = bytesToBase64(pkcs8);
  const fingerprint = await sha256HexOfBytes(spki);

  return {
    keyId: `${keyIdPrefix}_${fingerprint.slice(0, 16)}`,
    fingerprint,
    publicKeySpkiBase64,
    privateKeyPkcs8Base64,
  };
}

export async function signCanonicalPayload(
  payload: unknown,
  privateKeyPkcs8Base64: string
): Promise<{ payloadSha256: string; signatureBase64: string }> {
  const subtle = getSubtle();
  const canonical = canonicalizeJson(payload);
  const payloadBytes = new TextEncoder().encode(canonical);
  const payloadSha256 = await sha256HexOfBytes(payloadBytes);

  const pkcs8Bytes = base64ToBytes(privateKeyPkcs8Base64);
  const privateKey = await subtle.importKey(
    'pkcs8',
    toArrayBuffer(pkcs8Bytes),
    ED25519_KEY_ALGORITHM,
    false,
    ['sign']
  );

  const sigBuf = await subtle.sign(ED25519_ALGORITHM, privateKey, toArrayBuffer(payloadBytes));
  return {
    payloadSha256,
    signatureBase64: bytesToBase64(new Uint8Array(sigBuf)),
  };
}

export async function verifyCanonicalPayload(
  payload: unknown,
  signatureBase64: string,
  publicKeySpkiBase64: string,
  expectedPayloadSha256?: string
): Promise<{ valid: boolean; payloadSha256: string; reason?: string }> {
  try {
    const subtle = getSubtle();
    const canonical = canonicalizeJson(payload);
    const payloadBytes = new TextEncoder().encode(canonical);
    const payloadSha256 = await sha256HexOfBytes(payloadBytes);

    if (
      expectedPayloadSha256 &&
      payloadSha256.toLowerCase() !== expectedPayloadSha256.toLowerCase()
    ) {
      return {
        valid: false,
        payloadSha256,
        reason: 'Digest SHA-256 do payload canônico diverge do hash declarado.',
      };
    }

    const spkiBytes = base64ToBytes(publicKeySpkiBase64);
    const sigBytes = base64ToBytes(signatureBase64);
    const publicKey = await subtle.importKey(
      'spki',
      toArrayBuffer(spkiBytes),
      ED25519_KEY_ALGORITHM,
      false,
      ['verify']
    );
    const valid = await subtle.verify(
      ED25519_ALGORITHM,
      publicKey,
      toArrayBuffer(sigBytes),
      toArrayBuffer(payloadBytes)
    );
    return valid
      ? { valid: true, payloadSha256 }
      : { valid: false, payloadSha256, reason: 'Assinatura Ed25519 inválida.' };
  } catch (err) {
    return {
      valid: false,
      payloadSha256: '',
      reason: `Erro ao verificar assinatura: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

export function buildReleaseSigningPayload(input: OgvReleaseSigningInput) {
  return {
    type: 'ogv.release.signature.v1' as const,
    appInternalId: input.appInternalId,
    packageId: input.packageId,
    version: input.version,
    releaseNumber: input.releaseNumber,
    channel: input.channel,
    packageSha256: input.packageSha256.toLowerCase(),
    manifestSha256: input.manifestSha256.toLowerCase(),
    developerKeyId: input.developerKeyId,
  };
}

export function buildReleaseSigningPayloadV2(input: OgvReleaseSigningInputV2, keyFingerprint: string) {
  return {
    type: 'ogv.release.signature.v2' as const,
    packageId: input.packageId,
    version: input.version,
    packageSha256: input.packageSha256.toLowerCase(),
    manifestSha256: input.manifestSha256.toLowerCase(),
    keyFingerprint: keyFingerprint.toLowerCase(),
  };
}

/** Channel, release number and app identity stay protected by the authority countersignature. */
export async function signReleaseArtifactV2(
  input: OgvReleaseSigningInputV2,
  privateKeyPkcs8Base64: string,
  meta: { publicKeySpkiBase64: string; signedByUid?: string }
): Promise<OgvDeveloperSignature> {
  const keyFingerprint = await computeKeyFingerprint(meta.publicKeySpkiBase64);
  const keyId = `ogvkey_${keyFingerprint.slice(0, 16)}`;
  const { payloadSha256, signatureBase64 } = await signCanonicalPayload(
    buildReleaseSigningPayloadV2(input, keyFingerprint),
    privateKeyPkcs8Base64
  );
  return {
    algorithm: 'Ed25519',
    payloadVersion: 2,
    keyId,
    keyFingerprint,
    publicKeySpkiBase64: meta.publicKeySpkiBase64,
    signedByUid: meta.signedByUid ?? keyId,
    signedAt: new Date().toISOString(),
    payloadSha256,
    signatureBase64,
  };
}

export async function signReleaseArtifact(
  input: OgvReleaseSigningInput,
  privateKeyPkcs8Base64: string,
  meta: { keyId: string; publicKeySpkiBase64: string; signedByUid: string }
): Promise<OgvDeveloperSignature> {
  const payload = buildReleaseSigningPayload({ ...input, developerKeyId: meta.keyId });
  const keyFingerprint = await computeKeyFingerprint(meta.publicKeySpkiBase64);
  const { payloadSha256, signatureBase64 } = await signCanonicalPayload(
    payload,
    privateKeyPkcs8Base64
  );

  return {
    algorithm: 'Ed25519',
    keyId: meta.keyId,
    keyFingerprint,
    publicKeySpkiBase64: meta.publicKeySpkiBase64,
    signedByUid: meta.signedByUid,
    signedAt: new Date().toISOString(),
    payloadSha256,
    signatureBase64,
  };
}

export async function verifyReleaseDeveloperSignature(
  input: OgvReleaseSigningInput,
  signature: OgvDeveloperSignature,
  options?: {
    revokedKeyIds?: readonly string[];
    expectedPublicKeySpkiBase64?: string;
  }
): Promise<{ valid: boolean; reason?: string; code?: string }> {
  if (signature.algorithm !== 'Ed25519') {
    return {
      valid: false,
      code: 'UNSUPPORTED_ALGORITHM',
      reason: `Algoritmo não suportado: "${String(signature.algorithm)}".`,
    };
  }

  if (options?.revokedKeyIds?.includes(signature.keyId)) {
    return {
      valid: false,
      code: 'KEY_REVOKED',
      reason: `A chave de assinatura "${signature.keyId}" foi revogada.`,
    };
  }

  let computedFingerprint: string;
  try {
    computedFingerprint = await computeKeyFingerprint(signature.publicKeySpkiBase64);
  } catch {
    return { valid: false, code: 'INVALID_PUBLIC_KEY', reason: 'A chave pública da assinatura é inválida.' };
  }

  if (
    options?.expectedPublicKeySpkiBase64 &&
    computedFingerprint !== (await computeKeyFingerprint(options.expectedPublicKeySpkiBase64))
  ) {
    return {
      valid: false,
      code: 'KEY_MISMATCH',
      reason: 'A chave pública apresentada não corresponde à chave autorizada do desenvolvedor.',
    };
  }

  if (computedFingerprint.toLowerCase() !== signature.keyFingerprint.toLowerCase()) {
    return {
      valid: false,
      code: 'KEY_FINGERPRINT_MISMATCH',
      reason: 'Fingerprint da chave pública diverge do declarado na assinatura.',
    };
  }

  const payload =
    signature.payloadVersion === 2
      ? buildReleaseSigningPayloadV2(input, computedFingerprint)
      : buildReleaseSigningPayload({ ...input, developerKeyId: signature.keyId });
  const verifyRes = await verifyCanonicalPayload(
    payload,
    signature.signatureBase64,
    signature.publicKeySpkiBase64,
    signature.payloadSha256
  );
  if (!verifyRes.valid) {
    return {
      valid: false,
      code: 'INVALID_SIGNATURE',
      reason: verifyRes.reason ?? 'Assinatura do desenvolvedor inválida.',
    };
  }
  return { valid: true };
}

export function buildAuthorityCountersignPayload(input: OgvAuthorityCountersignInput) {
  return {
    type: 'ogv.authority.countersign.v1' as const,
    appInternalId: input.appInternalId,
    packageId: input.packageId,
    version: input.version,
    releaseNumber: input.releaseNumber,
    channel: input.channel,
    packageSha256: input.packageSha256.toLowerCase(),
    manifestSha256: input.manifestSha256.toLowerCase(),
    developerSignaturePayloadSha256: input.developerSignaturePayloadSha256
      ? input.developerSignaturePayloadSha256.toLowerCase()
      : null,
    policyVersion: input.policyVersion,
  };
}

export async function countersignReleaseArtifact(
  input: Omit<OgvAuthorityCountersignInput, 'policyVersion'> & { policyVersion?: number },
  authorityKey: OgvAuthorityKeyMaterial,
  adminUid: string
): Promise<OgvAuthorityCountersignature> {
  const policyVersion = input.policyVersion ?? OGV_TRUST_POLICY_VERSION;
  const payload = buildAuthorityCountersignPayload({ ...input, policyVersion });
  const authorityFingerprint = await computeKeyFingerprint(authorityKey.publicKeySpkiBase64);
  const { payloadSha256, signatureBase64 } = await signCanonicalPayload(
    payload,
    authorityKey.privateKeyPkcs8Base64
  );

  return {
    algorithm: 'Ed25519',
    authorityKeyId: authorityKey.keyId,
    authorityFingerprint,
    policyVersion,
    countersignedAt: new Date().toISOString(),
    countersignedByUid: adminUid,
    payloadSha256,
    signatureBase64,
  };
}

export async function verifyAuthorityCountersignature(
  input: OgvAuthorityCountersignInput,
  countersig: OgvAuthorityCountersignature,
  expectedAuthorityPublicKeySpkiBase64: string
): Promise<{ valid: boolean; reason?: string; code?: string }> {
  if (countersig.algorithm !== 'Ed25519') {
    return {
      valid: false,
      code: 'UNSUPPORTED_ALGORITHM',
      reason: 'Algoritmo de contrassinatura não suportado.',
    };
  }
  const expectedFp = await computeKeyFingerprint(expectedAuthorityPublicKeySpkiBase64);
  if (expectedFp.toLowerCase() !== countersig.authorityFingerprint.toLowerCase()) {
    return {
      valid: false,
      code: 'UNTRUSTED_AUTHORITY',
      reason: 'Contrassinatura não pertence à OGV Trust Authority confiável.',
    };
  }
  const payload = buildAuthorityCountersignPayload(input);
  const verifyRes = await verifyCanonicalPayload(
    payload,
    countersig.signatureBase64,
    expectedAuthorityPublicKeySpkiBase64,
    countersig.payloadSha256
  );
  if (!verifyRes.valid) {
    return {
      valid: false,
      code: 'INVALID_COUNTERSIGNATURE',
      reason: verifyRes.reason ?? 'Contrassinatura da OGV Trust Authority inválida.',
    };
  }
  return { valid: true };
}

export async function signDistributionMetadata(
  payload: OgvSignedDistributionMetadataPayload,
  authorityKey: OgvAuthorityKeyMaterial
): Promise<OgvSignedDistributionMetadata> {
  const { payloadSha256, signatureBase64 } = await signCanonicalPayload(
    payload,
    authorityKey.privateKeyPkcs8Base64
  );
  return {
    payload,
    authorityKeyId: authorityKey.keyId,
    authorityPublicKeySpkiBase64: authorityKey.publicKeySpkiBase64,
    payloadSha256,
    signatureBase64,
  };
}

export async function verifySignedDistributionMetadata(
  metadata: OgvSignedDistributionMetadata,
  options: {
    trustedAuthorityPublicKeys: readonly string[];
    lastSeenSequence?: number;
    nowIso?: string;
  }
): Promise<{ valid: boolean; reason?: string; code?: string }> {
  const trusted = options.trustedAuthorityPublicKeys.map((k) => k.trim());
  if (!trusted.includes(metadata.authorityPublicKeySpkiBase64.trim())) {
    return {
      valid: false,
      code: 'UNTRUSTED_AUTHORITY',
      reason: 'Chave pública dos metadados não pertence às autoridades confiáveis do OGV.',
    };
  }

  const verifyRes = await verifyCanonicalPayload(
    metadata.payload,
    metadata.signatureBase64,
    metadata.authorityPublicKeySpkiBase64,
    metadata.payloadSha256
  );
  if (!verifyRes.valid) {
    return {
      valid: false,
      code: 'INVALID_METADATA_SIGNATURE',
      reason: verifyRes.reason ?? 'Assinatura dos metadados de distribuição inválida.',
    };
  }

  if (
    options.lastSeenSequence !== undefined &&
    metadata.payload.metadataSequence < options.lastSeenSequence
  ) {
    return {
      valid: false,
      code: 'METADATA_REPLAY_OR_DOWNGRADE',
      reason: `Metadados desatualizados (sequência ${metadata.payload.metadataSequence} < ${options.lastSeenSequence}). Possível tentativa de replay/downgrade.`,
    };
  }

  const nowMs = Date.parse(options.nowIso ?? new Date().toISOString());
  const expiresMs = Date.parse(metadata.payload.expiresAt);
  if (!Number.isFinite(expiresMs) || nowMs > expiresMs) {
    return {
      valid: false,
      code: 'METADATA_EXPIRED',
      reason: 'Metadados assinados de distribuição expiraram.',
    };
  }

  return { valid: true };
}

export function validateRollbackEligibility(params: {
  currentVersion: string;
  targetVersion: string;
  targetVersionId: string;
  targetSha256: string;
  channel: OgvReleaseChannel;
  metadata: OgvSignedDistributionMetadata;
  runtimeVersion: string;
  currentSaveSchemaVersion?: number;
}): { allowed: boolean; code?: string; reason?: string; saveCompatibilityWarning?: string } {
  const release = params.metadata.payload.releases[params.targetVersionId];
  if (!release) {
    return {
      allowed: false,
      code: 'ROLLBACK_TARGET_NOT_FOUND',
      reason: 'Versão alvo do rollback não está presente nos metadados assinados.',
    };
  }

  if (release.packageSha256.toLowerCase() !== params.targetSha256.toLowerCase()) {
    return {
      allowed: false,
      code: 'ROLLBACK_HASH_MISMATCH',
      reason: 'Hash do artefato alvo diverge dos metadados oficiais assinados.',
    };
  }

  if (compareSemver(params.runtimeVersion, release.minRuntimeVersion) < 0) {
    return {
      allowed: false,
      code: 'ROLLBACK_RUNTIME_INCOMPATIBLE',
      reason: `A versão ${release.version} exige OGV Runtime >= ${release.minRuntimeVersion} (atual: ${params.runtimeVersion}).`,
    };
  }

  const authorized = params.metadata.payload.authorizedRollbacks[params.channel];
  if (
    !authorized ||
    authorized.targetVersionId !== params.targetVersionId ||
    authorized.targetSha256.toLowerCase() !== params.targetSha256.toLowerCase()
  ) {
    return {
      allowed: false,
      code: 'ROLLBACK_NOT_AUTHORIZED',
      reason: 'Downgrade/rollback não está explicitamente autorizado pela OGV Trust Authority.',
    };
  }

  const revokedEntry = params.metadata.payload.revokedReleases.find(
    (r) =>
      r.versionId === params.targetVersionId ||
      r.packageSha256.toLowerCase() === params.targetSha256.toLowerCase()
  );
  if (revokedEntry && !authorized.allowVulnerableOverride) {
    return {
      allowed: false,
      code: 'ROLLBACK_TARGET_REVOKED',
      reason: `A versão ${release.version} foi revogada (${revokedEntry.reason}) e não pode ser restaurada sem override explícito de segurança.`,
    };
  }

  const currentSchema = params.currentSaveSchemaVersion ?? 1;
  if (currentSchema > release.storageSchemaVersion) {
    return {
      allowed: false,
      code: 'SAVE_SCHEMA_INCOMPATIBLE',
      reason: `Os dados locais usam schema v${currentSchema}, incompatível com a versão ${release.version} (schema v${release.storageSchemaVersion}).`,
    };
  }

  const warning =
    currentSchema < release.storageSchemaVersion
      ? `O schema de saves será atualizado de v${currentSchema} para v${release.storageSchemaVersion}.`
      : undefined;

  return {
    allowed: true,
    ...(warning ? { saveCompatibilityWarning: warning } : {}),
  };
}
