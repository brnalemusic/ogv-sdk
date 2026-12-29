import { OGV_SAFE_MIME_TYPES } from '../constants.js';
import type { OgvManifestV1, OgvPermission } from '../types.js';

/**
 * Generates a strict Content-Security-Policy for untrusted OGV packages.
 * Explicitly blocks network exfiltration (connect-src 'none'), framing,
 * objects, base-uri hijacking, and form submissions.
 */
export function buildSandboxCsp(
  manifest?: { graphics?: OgvManifestV1['graphics'] } | null
): string {
  const allowWasm = manifest?.graphics?.wasm !== false;
  const scriptSrc = allowWasm
    ? "script-src 'unsafe-inline' 'wasm-unsafe-eval' blob: data:"
    : "script-src 'unsafe-inline' blob: data:";

  return [
    "default-src 'none'",
    scriptSrc,
    "style-src 'unsafe-inline' blob: data:",
    'img-src blob: data:',
    'media-src blob: data:',
    'font-src blob: data:',
    "connect-src 'none'",
    // Every HTML string passes through the default policy of the bootstrap, which refuses child documents.
    "require-trusted-types-for 'script'",
    "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');
}

/**
 * Returns the iframe sandbox attribute for untrusted OGV apps.
 * NEVER includes allow-same-origin, allow-top-navigation, allow-popups, or allow-forms.
 */
export function buildIframeSandboxAttribute(): string {
  return 'allow-scripts allow-pointer-lock';
}

/**
 * Generates the iframe Permissions Policy attribute based on granted app permissions.
 * Sensitive hardware/sensor/payment APIs are always explicitly denied.
 */
export function buildIframePermissionsPolicy(
  grantedPermissions: readonly OgvPermission[]
): string {
  const set = new Set<OgvPermission>(grantedPermissions);
  const fullscreen = set.has('fullscreen') ? '*' : '()';
  const gamepad = set.has('gamepad') ? '*' : '()';

  return [
    `fullscreen=${fullscreen}`,
    `gamepad=${gamepad}`,
    'camera=()',
    // Always closed, even with the 'microphone' permission: the console listens and sends only levels.
    'microphone=()',
    'geolocation=()',
    'usb=()',
    'payment=()',
    'display-capture=()',
    'clipboard-read=()',
    'autoplay=*',
  ].join('; ');
}

export function isSafeAssetMime(path: string): string {
  const lower = path.toLowerCase();
  const idx = lower.lastIndexOf('.');
  if (idx === -1) return 'application/octet-stream';
  return OGV_SAFE_MIME_TYPES[lower.slice(idx)] ?? 'application/octet-stream';
}

export function resolveOptionalSandboxOrigin(): string | null {
  if (typeof process === 'undefined') return null;
  const raw = process.env.NEXT_PUBLIC_OGV_SANDBOX_ORIGIN?.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    return url.origin;
  } catch {
    return null;
  }
}
