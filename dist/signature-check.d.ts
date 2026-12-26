import type { OgvDeveloperSignature, OgvPackageInspection, OgvReleaseChannel } from './types.js';
export interface OgvSignatureCheck {
    label: string;
    ok: boolean;
    detail: string;
}
/** Values that v1 signatures include and only the server knows. */
export interface OgvReleaseContext {
    appInternalId: string;
    releaseNumber: number;
    channel: OgvReleaseChannel;
}
export declare function readSignatureFile(text: string): OgvDeveloperSignature;
export declare function checkSignature(signature: OgvDeveloperSignature, inspection: OgvPackageInspection | null, context?: OgvReleaseContext | null): Promise<OgvSignatureCheck[]>;
