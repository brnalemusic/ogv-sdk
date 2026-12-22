import type { OgvCompatibilityReport, OgvManifestV1, OgvValidationIssue } from '../types.js';
export interface ManifestValidationResult {
    valid: boolean;
    manifest?: OgvManifestV1;
    errors: OgvValidationIssue[];
    warnings: OgvValidationIssue[];
}
export declare function isValidSemver(value: unknown): value is string;
export declare function compareSemver(a: string, b: string): number;
export declare function checkRuntimeCompatibility(manifest: Pick<OgvManifestV1, 'minRuntimeVersion' | 'sdkVersion'>, runtimeVersion?: string): OgvCompatibilityReport;
export declare function validateOgvManifest(input: unknown): ManifestValidationResult;
