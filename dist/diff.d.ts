/**
 * OGV Differential Version Analyzer.
 * Compares a submitted package against the previously approved release.
 * Complements — never replaces — full static/behavioral security inspection of the new artifact.
 */
import type { OgvManifestV1, OgvSecurityAlert, OgvVersionDiffReport } from './types.js';
export interface OgvPackageSnapshot {
    version: string;
    versionId?: string | null;
    manifest: OgvManifestV1;
    files: Map<string, Uint8Array>;
    securityAlerts: OgvSecurityAlert[];
}
export interface OgvExtractedCodeSignals {
    dependencies: Set<string>;
    apis: Set<string>;
    communicationApis: Set<string>;
    storageKeys: Set<string>;
}
export declare function extractCodeSignals(files: Map<string, Uint8Array>): OgvExtractedCodeSignals;
export declare function comparePackageSnapshots(base: OgvPackageSnapshot | null, target: OgvPackageSnapshot): Promise<OgvVersionDiffReport>;
export declare function compareOgvPackages(baseBytes: Uint8Array | null, targetBytes: Uint8Array, meta?: {
    baseVersionId?: string | null;
}): Promise<OgvVersionDiffReport>;
