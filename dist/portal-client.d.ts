import { type OgvSigningKey } from './signing-key.js';
import type { OgvDeveloperKeyRecord, OgvDeveloperSignature, OgvManifestV1, OgvReleaseChannel, OgvVersionRecord } from './types.js';
/** Matches the server limit announced by /capabilities. */
export declare const OGV_SINGLE_UPLOAD_BYTES: number;
export type GetIdToken = () => Promise<string>;
export declare class OgvPortalError extends Error {
    readonly code: string;
    readonly status: number;
    readonly action?: string | undefined;
    readonly body: Record<string, unknown>;
    constructor(message: string, code: string, status?: number, action?: string | undefined, body?: Record<string, unknown>);
}
/** Message plus what to do about it, ready for a notification. */
export declare function describePortalError(err: unknown): string;
export interface PortalRequest {
    method: string;
    url: string;
    headers: Record<string, string>;
    body?: XMLHttpRequestBodyInit;
    onProgress?: (loaded: number) => void;
    signal?: AbortSignal;
}
export type PortalTransport = (req: PortalRequest) => Promise<{
    status: number;
    text: string;
}>;
export declare function portalRequest<T>(getToken: GetIdToken, path: string, options?: {
    method?: string;
    json?: unknown;
    transport?: PortalTransport;
}): Promise<T>;
/** Registers a key the user already has, or has just generated, by proving possession. */
export declare function registerSigningKey(getToken: GetIdToken, key: OgvSigningKey, label: string, transport?: PortalTransport): Promise<OgvDeveloperKeyRecord>;
/** Encrypts on this device: neither the passphrase nor the private key is sent. */
export declare function saveKeyToAccount(getToken: GetIdToken, key: OgvSigningKey, passphrase: string, transport?: PortalTransport): Promise<void>;
export declare function openKeyFromAccount(getToken: GetIdToken, record: Pick<OgvDeveloperKeyRecord, 'keyId' | 'fingerprint' | 'label'>, passphrase: string, transport?: PortalTransport): Promise<OgvSigningKey>;
export declare function signPackage(key: OgvSigningKey, release: {
    packageId: string;
    version: string;
    packageSha256: string;
    manifest: OgvManifestV1;
}): Promise<OgvDeveloperSignature>;
export interface PortalUploadFields {
    appId: string;
    channel?: OgvReleaseChannel;
    releaseNotes?: string;
    replaceVersionId?: string;
    developerSignature?: OgvDeveloperSignature | null;
}
export interface PortalUploadProgress {
    phase: 'sending' | 'finishing';
    percent: number;
    /** Parts already on the server from a previous attempt. */
    resumedParts?: number;
}
/** Sends small packages in one request and larger ones in parts, resuming what the server already has. */
export declare function uploadOgvPackage(options: {
    getToken: GetIdToken;
    bytes: Uint8Array;
    fields: PortalUploadFields;
    onProgress?: (progress: PortalUploadProgress) => void;
    signal?: AbortSignal;
    transport?: PortalTransport;
    retryDelayMs?: number;
}): Promise<{
    version: OgvVersionRecord;
    idempotentReplay?: boolean;
}>;
