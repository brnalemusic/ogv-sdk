import type { OgvManifestV1, OgvPermission } from '../types.js';
/**
 * Generates a strict Content-Security-Policy for untrusted OGV packages.
 * Explicitly blocks network exfiltration (connect-src 'none'), framing,
 * objects, base-uri hijacking, and form submissions.
 */
export declare function buildSandboxCsp(manifest?: {
    graphics?: OgvManifestV1['graphics'];
} | null): string;
/**
 * Returns the iframe sandbox attribute for untrusted OGV apps.
 * NEVER includes allow-same-origin, allow-top-navigation, allow-popups, or allow-forms.
 */
export declare function buildIframeSandboxAttribute(): string;
/**
 * Generates the iframe Permissions Policy attribute based on granted app permissions.
 * Sensitive hardware/sensor/payment APIs are always explicitly denied.
 */
export declare function buildIframePermissionsPolicy(grantedPermissions: readonly OgvPermission[]): string;
export declare function isSafeAssetMime(path: string): string;
export declare function resolveOptionalSandboxOrigin(): string | null;
