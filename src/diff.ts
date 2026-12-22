/**
 * OGV Differential Version Analyzer.
 * Compares a submitted package against the previously approved release.
 * Complements — never replaces — full static/behavioral security inspection of the new artifact.
 */

import { extractZipArchive, inspectOgvPackage } from './format/index.js';
import { sha256HexOfBytes } from './trust.js';
import type {
  OgvManifestV1,
  OgvPermission,
  OgvSecurityAlert,
  OgvVersionDiffReport,
} from './types.js';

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

const TEXT_CODE_EXT_RE = /\.(js|mjs|cjs|html|htm|css|json)$/i;
const SCRIPT_CODE_EXT_RE = /\.(js|mjs|cjs|html|htm)$/i;

const OGV_API_RE =
  /\bOGV\s*\.\s*(system|lifecycle|input|storage|saves|display|audio|keyboard|notifications|achievements|permissions)\s*\.\s*([a-zA-Z0-9_]+)/g;
const WEB_API_PATTERNS: ReadonlyArray<{ label: string; re: RegExp }> = [
  { label: 'WebGL', re: /\b(?:webgl2?|getContext\s*\(\s*['"]webgl)/i },
  { label: 'WebGPU', re: /\bnavigator\s*\.\s*gpu\b/i },
  { label: 'AudioContext', re: /\b(?:AudioContext|webkitAudioContext)\b/ },
  { label: 'WebAssembly', re: /\bWebAssembly\b/ },
  { label: 'Worker', re: /\bnew\s+Worker\s*\(/ },
  { label: 'SharedArrayBuffer', re: /\bSharedArrayBuffer\b/ },
  { label: 'Canvas2D', re: /getContext\s*\(\s*['"]2d['"]\s*\)/i },
];

const COMM_PATTERNS: ReadonlyArray<{ label: string; re: RegExp }> = [
  { label: 'fetch', re: /\bfetch\s*\(/ },
  { label: 'XMLHttpRequest', re: /\bXMLHttpRequest\b/ },
  { label: 'WebSocket', re: /\bWebSocket\b/ },
  { label: 'EventSource', re: /\bEventSource\b/ },
  { label: 'postMessage', re: /\bpostMessage\s*\(/ },
  { label: 'BroadcastChannel', re: /\bBroadcastChannel\b/ },
  { label: 'sendBeacon', re: /\bsendBeacon\s*\(/ },
];

const EXTERNAL_SCRIPT_RE = /<script\b[^>]*src=["'](https?:\/\/[^"']+)["']/gi;
const EXTERNAL_LINK_RE = /<link\b[^>]*href=["'](https?:\/\/[^"']+)["']/gi;
const IMPORT_SPEC_RE = /\bimport\s+(?:[^'"]+from\s+)?["']([^"']+)["']/g;
const STORAGE_KEY_RE = /\bstorage\s*\.\s*(?:get|set|remove)\s*\(\s*["']([^"']+)["']/g;
const SAVE_SLOT_RE = /\bsaves\s*\.\s*(?:saveSlot|loadSlot|deleteSlot)\s*\(\s*["']([^"']+)["']/g;

function decodeSafe(bytes: Uint8Array): string {
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

export function extractCodeSignals(files: Map<string, Uint8Array>): OgvExtractedCodeSignals {
  const dependencies = new Set<string>();
  const apis = new Set<string>();
  const communicationApis = new Set<string>();
  const storageKeys = new Set<string>();

  for (const [filePath, bytes] of files) {
    if (!TEXT_CODE_EXT_RE.test(filePath)) continue;
    const isScript = SCRIPT_CODE_EXT_RE.test(filePath);
    const content = decodeSafe(bytes);

    if (!isScript) continue;

    let m: RegExpExecArray | null;

    OGV_API_RE.lastIndex = 0;
    while ((m = OGV_API_RE.exec(content)) !== null) {
      apis.add(`OGV.${m[1]}.${m[2]}`);
    }

    for (const pat of WEB_API_PATTERNS) {
      if (pat.re.test(content)) apis.add(pat.label);
    }

    for (const pat of COMM_PATTERNS) {
      if (pat.re.test(content)) communicationApis.add(pat.label);
    }

    EXTERNAL_SCRIPT_RE.lastIndex = 0;
    while ((m = EXTERNAL_SCRIPT_RE.exec(content)) !== null) {
      dependencies.add(`script:${m[1]}`);
    }

    EXTERNAL_LINK_RE.lastIndex = 0;
    while ((m = EXTERNAL_LINK_RE.exec(content)) !== null) {
      dependencies.add(`link:${m[1]}`);
    }

    IMPORT_SPEC_RE.lastIndex = 0;
    while ((m = IMPORT_SPEC_RE.exec(content)) !== null) {
      const spec = m[1].trim();
      if (!spec.startsWith('./') && !spec.startsWith('../') && !spec.startsWith('/')) {
        dependencies.add(`import:${spec}`);
      }
    }

    STORAGE_KEY_RE.lastIndex = 0;
    while ((m = STORAGE_KEY_RE.exec(content)) !== null) {
      storageKeys.add(`kv:${m[1]}`);
    }

    SAVE_SLOT_RE.lastIndex = 0;
    while ((m = SAVE_SLOT_RE.exec(content)) !== null) {
      storageKeys.add(`slot:${m[1]}`);
    }
  }

  return { dependencies, apis, communicationApis, storageKeys };
}

function diffSet(before: Set<string>, after: Set<string>): { added: string[]; removed: string[] } {
  const added: string[] = [];
  const removed: string[] = [];
  for (const item of after) {
    if (!before.has(item)) added.push(item);
  }
  for (const item of before) {
    if (!after.has(item)) removed.push(item);
  }
  return {
    added: added.sort((a, b) => a.localeCompare(b, 'en')),
    removed: removed.sort((a, b) => a.localeCompare(b, 'en')),
  };
}

function alertKey(alert: OgvSecurityAlert): string {
  return `${alert.severity}|${alert.code}|${alert.path ?? ''}`;
}

function valuesEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

const SENSITIVE_MANIFEST_FIELDS = new Set([
  'entry',
  'permissions',
  'minRuntimeVersion',
  'sdkVersion',
  'storageSchemaVersion',
  'minCompatibleSaveVersion',
  'offlineCompatible',
]);

const COMPARED_MANIFEST_FIELDS: ReadonlyArray<keyof OgvManifestV1> = [
  'name',
  'description',
  'entry',
  'minRuntimeVersion',
  'sdkVersion',
  'offlineCompatible',
  'inputMethods',
  'orientations',
  'permissions',
  'storageSchemaVersion',
  'minCompatibleSaveVersion',
  'graphics',
  'icons',
  'covers',
];

export async function comparePackageSnapshots(
  base: OgvPackageSnapshot | null,
  target: OgvPackageSnapshot
): Promise<OgvVersionDiffReport> {
  const baseFiles = base?.files ?? new Map<string, Uint8Array>();
  const targetFiles = target.files;

  const baseHashes = new Map<string, { sha256: string; bytes: number }>();
  for (const [p, bytes] of baseFiles) {
    baseHashes.set(p, { sha256: await sha256HexOfBytes(bytes), bytes: bytes.byteLength });
  }

  const targetHashes = new Map<string, { sha256: string; bytes: number }>();
  for (const [p, bytes] of targetFiles) {
    targetHashes.set(p, { sha256: await sha256HexOfBytes(bytes), bytes: bytes.byteLength });
  }

  const filesAdded: OgvVersionDiffReport['filesAdded'] = [];
  const filesRemoved: OgvVersionDiffReport['filesRemoved'] = [];
  const filesModified: OgvVersionDiffReport['filesModified'] = [];
  let unchangedFileCount = 0;

  for (const [p, tInfo] of targetHashes) {
    const bInfo = baseHashes.get(p);
    if (!bInfo) {
      filesAdded.push({ path: p, sha256: tInfo.sha256, bytes: tInfo.bytes });
    } else if (bInfo.sha256 !== tInfo.sha256) {
      filesModified.push({
        path: p,
        oldSha256: bInfo.sha256,
        newSha256: tInfo.sha256,
        oldBytes: bInfo.bytes,
        newBytes: tInfo.bytes,
        byteDelta: tInfo.bytes - bInfo.bytes,
      });
    } else {
      unchangedFileCount += 1;
    }
  }

  for (const [p, bInfo] of baseHashes) {
    if (!targetHashes.has(p)) {
      filesRemoved.push({ path: p, sha256: bInfo.sha256, bytes: bInfo.bytes });
    }
  }

  filesAdded.sort((a, b) => a.path.localeCompare(b.path, 'en'));
  filesRemoved.sort((a, b) => a.path.localeCompare(b.path, 'en'));
  filesModified.sort((a, b) => a.path.localeCompare(b.path, 'en'));

  // Manifest changes
  const manifestChanges: OgvVersionDiffReport['manifestChanges'] = [];
  if (base) {
    for (const field of COMPARED_MANIFEST_FIELDS) {
      const beforeVal = base.manifest[field];
      const afterVal = target.manifest[field];
      if (!valuesEqual(beforeVal, afterVal)) {
        manifestChanges.push({
          field,
          before: beforeVal ?? null,
          after: afterVal ?? null,
          sensitive: SENSITIVE_MANIFEST_FIELDS.has(field),
        });
      }
    }
  }

  const entryChanged = base !== null && base.manifest.entry !== target.manifest.entry;

  // Permissions delta
  const basePerms = new Set<OgvPermission>(base?.manifest.permissions ?? []);
  const targetPerms = new Set<OgvPermission>(target.manifest.permissions);
  const permsAdded = [...targetPerms].filter((p) => !basePerms.has(p)).sort();
  const permsRemoved = [...basePerms].filter((p) => !targetPerms.has(p)).sort();
  const permsUnchanged = [...targetPerms].filter((p) => basePerms.has(p)).sort();

  // Code signals delta
  const baseSignals = base
    ? extractCodeSignals(base.files)
    : {
        dependencies: new Set<string>(),
        apis: new Set<string>(),
        communicationApis: new Set<string>(),
        storageKeys: new Set<string>(),
      };
  const targetSignals = extractCodeSignals(target.files);

  const dependenciesDelta = diffSet(baseSignals.dependencies, targetSignals.dependencies);
  const apisDelta = diffSet(baseSignals.apis, targetSignals.apis);
  const communicationDelta = diffSet(baseSignals.communicationApis, targetSignals.communicationApis);
  const storageKeysDelta = diffSet(baseSignals.storageKeys, targetSignals.storageKeys);

  const schemaVersionBefore = base?.manifest.storageSchemaVersion ?? 1;
  const schemaVersionAfter = target.manifest.storageSchemaVersion ?? 1;
  const minCompatibleBefore = base?.manifest.minCompatibleSaveVersion ?? 1;
  const minCompatibleAfter = target.manifest.minCompatibleSaveVersion ?? 1;

  const runtimeCompatibilityDelta = {
    minRuntimeBefore: base?.manifest.minRuntimeVersion ?? null,
    minRuntimeAfter: target.manifest.minRuntimeVersion,
    sdkBefore: base?.manifest.sdkVersion ?? null,
    sdkAfter: target.manifest.sdkVersion,
    changed:
      base !== null &&
      (base.manifest.minRuntimeVersion !== target.manifest.minRuntimeVersion ||
        base.manifest.sdkVersion !== target.manifest.sdkVersion),
  };

  // Security alerts delta
  const baseAlertMap = new Map<string, OgvSecurityAlert>();
  for (const a of base?.securityAlerts ?? []) {
    baseAlertMap.set(alertKey(a), a);
  }
  const targetAlertMap = new Map<string, OgvSecurityAlert>();
  for (const a of target.securityAlerts) {
    targetAlertMap.set(alertKey(a), a);
  }

  const introduced: OgvSecurityAlert[] = [];
  const persistent: OgvSecurityAlert[] = [];
  const resolved: OgvSecurityAlert[] = [];

  for (const [k, a] of targetAlertMap) {
    if (baseAlertMap.has(k)) persistent.push(a);
    else introduced.push(a);
  }
  for (const [k, a] of baseAlertMap) {
    if (!targetAlertMap.has(k)) resolved.push(a);
  }

  // Sensitive flags & risk scoring
  const sensitiveFlags: string[] = [];
  if (entryChanged) sensitiveFlags.push('ENTRY_CHANGED');
  if (permsAdded.length > 0) sensitiveFlags.push('PERMISSIONS_EXPANDED');
  if (introduced.some((a) => a.severity === 'critical')) {
    sensitiveFlags.push('NEW_CRITICAL_SECURITY_ALERT');
  }
  if (introduced.some((a) => a.severity === 'warning')) {
    sensitiveFlags.push('NEW_WARNING_SECURITY_ALERT');
  }
  if (communicationDelta.added.length > 0) sensitiveFlags.push('COMMUNICATION_API_ADDED');
  if (runtimeCompatibilityDelta.changed) sensitiveFlags.push('RUNTIME_COMPATIBILITY_CHANGED');
  if (schemaVersionBefore !== schemaVersionAfter) sensitiveFlags.push('STORAGE_SCHEMA_CHANGED');
  if (minCompatibleAfter > minCompatibleBefore) sensitiveFlags.push('MIN_SAVE_VERSION_RAISED');
  if (dependenciesDelta.added.length > 0) sensitiveFlags.push('EXTERNAL_DEPENDENCY_ADDED');

  let riskLevel: OgvVersionDiffReport['riskLevel'] = 'low';
  if (
    sensitiveFlags.includes('NEW_CRITICAL_SECURITY_ALERT') ||
    (entryChanged && sensitiveFlags.includes('NEW_WARNING_SECURITY_ALERT'))
  ) {
    riskLevel = 'critical';
  } else if (
    sensitiveFlags.includes('PERMISSIONS_EXPANDED') ||
    sensitiveFlags.includes('COMMUNICATION_API_ADDED') ||
    entryChanged
  ) {
    riskLevel = 'high';
  } else if (
    sensitiveFlags.includes('NEW_WARNING_SECURITY_ALERT') ||
    sensitiveFlags.includes('RUNTIME_COMPATIBILITY_CHANGED') ||
    sensitiveFlags.includes('STORAGE_SCHEMA_CHANGED') ||
    sensitiveFlags.includes('MIN_SAVE_VERSION_RAISED') ||
    sensitiveFlags.includes('EXTERNAL_DEPENDENCY_ADDED')
  ) {
    riskLevel = 'medium';
  }

  return {
    baseVersionId: base?.versionId ?? null,
    baseVersion: base?.version ?? null,
    targetVersion: target.version,
    generatedAt: new Date().toISOString(),
    filesAdded,
    filesRemoved,
    filesModified,
    unchangedFileCount,
    manifestChanges,
    entryChanged,
    permissionsDelta: {
      added: permsAdded,
      removed: permsRemoved,
      unchanged: permsUnchanged,
    },
    dependenciesDelta,
    apisDelta,
    storageChanges: {
      schemaVersionBefore,
      schemaVersionAfter,
      minCompatibleBefore,
      minCompatibleAfter,
      storageKeysAdded: storageKeysDelta.added,
      storageKeysRemoved: storageKeysDelta.removed,
    },
    runtimeCompatibilityDelta,
    communicationDelta,
    securityAlertsDelta: {
      introduced,
      resolved,
      persistent,
    },
    sensitiveFlags,
    riskLevel,
  };
}

export async function compareOgvPackages(
  baseBytes: Uint8Array | null,
  targetBytes: Uint8Array,
  meta?: { baseVersionId?: string | null }
): Promise<OgvVersionDiffReport> {
  const targetInspection = await inspectOgvPackage(targetBytes);
  if (!targetInspection.manifest) {
    throw new Error('Pacote alvo não contém um manifest.json válido para análise diferencial.');
  }
  const targetExtracted = await extractZipArchive(targetBytes);
  if (!targetExtracted.ok) {
    throw new Error(targetExtracted.error ?? 'Falha ao extrair pacote alvo para diff.');
  }

  let baseSnapshot: OgvPackageSnapshot | null = null;
  if (baseBytes) {
    const baseInspection = await inspectOgvPackage(baseBytes);
    const baseExtracted = await extractZipArchive(baseBytes);
    if (baseInspection.manifest && baseExtracted.ok) {
      baseSnapshot = {
        version: baseInspection.manifest.version,
        versionId: meta?.baseVersionId ?? null,
        manifest: baseInspection.manifest,
        files: baseExtracted.files,
        securityAlerts: baseInspection.securityAlerts,
      };
    }
  }

  return comparePackageSnapshots(baseSnapshot, {
    version: targetInspection.manifest.version,
    manifest: targetInspection.manifest,
    files: targetExtracted.files,
    securityAlerts: targetInspection.securityAlerts,
  });
}
