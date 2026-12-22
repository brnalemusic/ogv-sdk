import type { OgvInspectedFileEntry, OgvManifestV1, OgvPackageInspection, OgvPackageMediaReport, OgvPackageType, OgvSecurityAlert, OgvValidationIssue } from '../types.js';
import { checkRuntimeCompatibility } from './manifest.js';
import { type ZipSecurityLimits } from './zip.js';
export interface OgvBuildDiagnostic {
    file: string;
    code: string;
    severity: 'error' | 'warning' | 'info';
    message: string;
}
export interface ProjectValidationResult {
    valid: boolean;
    manifest: OgvManifestV1 | null;
    errors: OgvValidationIssue[];
    warnings: OgvValidationIssue[];
    securityAlerts: OgvSecurityAlert[];
    compatibility: ReturnType<typeof checkRuntimeCompatibility> | null;
    mediaReport: OgvPackageMediaReport | null;
}
export interface BuildProjectResult {
    ok: boolean;
    manifest: OgvManifestV1 | null;
    files: Map<string, Uint8Array>;
    diagnostics: OgvBuildDiagnostic[];
    errors: OgvValidationIssue[];
    warnings: OgvValidationIssue[];
    securityAlerts: OgvSecurityAlert[];
    uncompressedBytes: number;
}
export interface PackProjectResult {
    ok: boolean;
    ogvBytes: Uint8Array | null;
    sha256: string | null;
    manifest: OgvManifestV1 | null;
    compressedBytes: number;
    uncompressedBytes: number;
    fileCount: number;
    files: OgvInspectedFileEntry[];
    diagnostics: OgvBuildDiagnostic[];
    errors: OgvValidationIssue[];
    warnings: OgvValidationIssue[];
    securityAlerts: OgvSecurityAlert[];
}
export declare function getMimeTypeForPath(path: string): string;
export declare function validateProjectFiles(inputFiles: Map<string, Uint8Array>): ProjectValidationResult;
export declare function buildProject(inputFiles: Map<string, Uint8Array>): Promise<BuildProjectResult>;
export declare function packProject(inputFiles: Map<string, Uint8Array>): Promise<PackProjectResult>;
export declare function inspectOgvPackage(ogvBytes: Uint8Array, limits?: Partial<ZipSecurityLimits>): Promise<OgvPackageInspection>;
export declare function createProjectTemplate(options: {
    id: string;
    name: string;
    type: OgvPackageType;
    developerName: string;
    developerId?: string;
    description?: string;
}): Record<string, string | Uint8Array>;
