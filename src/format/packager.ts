import {
  OGV_DISALLOWED_EXTENSIONS,
  OGV_MANIFEST_SCHEMA_VERSION,
  OGV_RUNTIME_VERSION,
  OGV_SAFE_MIME_TYPES,
  OGV_SDK_VERSION,
} from '../constants.js';
import type {
  OgvInspectedFileEntry,
  OgvManifestV1,
  OgvPackageInspection,
  OgvPackageMediaReport,
  OgvPackageType,
  OgvSecurityAlert,
  OgvValidationIssue,
} from '../types.js';
import { checkRuntimeCompatibility, validateOgvManifest } from './manifest.js';
import { createProceduralOgvPng, validateOgvMediaPng, type OgvMediaSlot } from './media.js';
import { scanFileSecrets } from './secrets.js';
import {
  computeSha256Hex,
  crc32,
  createZipArchive,
  extractZipArchive,
  normalizeArchivePath,
  type ZipSecurityLimits,
} from './zip.js';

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

export function getMimeTypeForPath(path: string): string {
  const lower = path.toLowerCase();
  const dotIdx = lower.lastIndexOf('.');
  if (dotIdx === -1) return 'application/octet-stream';
  const ext = lower.slice(dotIdx);
  return OGV_SAFE_MIME_TYPES[ext] ?? 'application/octet-stream';
}

function isDisallowedFile(path: string): boolean {
  const lower = path.toLowerCase();
  return OGV_DISALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

function decodeTextSafe(bytes: Uint8Array): string {
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

function scanFileSecurity(path: string, bytes: Uint8Array): OgvSecurityAlert[] {
  const alerts: OgvSecurityAlert[] = [];
  const lower = path.toLowerCase();

  if (isDisallowedFile(lower)) {
    alerts.push({
      severity: 'critical',
      code: 'DISALLOWED_BINARY_EXTENSION',
      path,
      message: `Arquivo executável ou nativo não permitido no pacote web: "${path}".`,
    });
    return alerts;
  }

  if (
    lower.endsWith('.js') ||
    lower.endsWith('.mjs') ||
    lower.endsWith('.html') ||
    lower.endsWith('.htm')
  ) {
    const content = decodeTextSafe(bytes);

    if (/\bwindow\s*\.\s*(top|parent)\s*\.\s*(location|localStorage|sessionStorage|document|cookie)/i.test(content)) {
      alerts.push({
        severity: 'warning',
        code: 'PARENT_WINDOW_ACCESS_ATTEMPT',
        path,
        message: 'Código tenta acessar window.top/parent privilegiado (bloqueado pelo sandbox).',
      });
    }
    if (/\bdocument\s*\.\s*cookie\b/i.test(content)) {
      alerts.push({
        severity: 'warning',
        code: 'COOKIE_ACCESS_ATTEMPT',
        path,
        message: 'Referência a document.cookie detectada (sem efeito em origem opaca).',
      });
    }
    if (/<script[^>]+src=["']https?:\/\//i.test(content)) {
      alerts.push({
        severity: 'warning',
        code: 'EXTERNAL_SCRIPT_SRC',
        path,
        message: 'Script externo HTTP(S) detectado (será bloqueado pela CSP do Runtime).',
      });
    }
    if (/\beval\s*\(|new\s+Function\s*\(/i.test(content)) {
      alerts.push({
        severity: 'warning',
        code: 'DYNAMIC_CODE_EVAL',
        path,
        message: 'Uso de eval()/new Function() detectado; prefira código estático.',
      });
    }
    if (/\bfetch\s*\(\s*["']https?:\/\//i.test(content)) {
      alerts.push({
        severity: 'info',
        code: 'EXTERNAL_FETCH_REFERENCE',
        path,
        message: 'Chamada fetch externa detectada (bloqueada por connect-src \'none\' no sandbox).',
      });
    }
  }

  return alerts;
}

function checkRelativeHtmlReferences(
  entryPath: string,
  entryHtml: string,
  fileMap: Map<string, Uint8Array>
): OgvBuildDiagnostic[] {
  const diagnostics: OgvBuildDiagnostic[] = [];
  const baseDir = entryPath.includes('/')
    ? entryPath.slice(0, entryPath.lastIndexOf('/') + 1)
    : '';

  const refPattern = /<(?:script|link|img|source)\b[^>]*(?:src|href)=["']([^"']+)["']/gi;
  let match: RegExpExecArray | null;
  while ((match = refPattern.exec(entryHtml)) !== null) {
    const rawRef = match[1].trim();
    if (
      !rawRef ||
      rawRef.startsWith('#') ||
      rawRef.startsWith('data:') ||
      rawRef.startsWith('blob:') ||
      rawRef.startsWith('http://') ||
      rawRef.startsWith('https://') ||
      rawRef.startsWith('//')
    ) {
      continue;
    }

    const cleanRef = rawRef.split(/[?#]/)[0];
    const joined = cleanRef.startsWith('./')
      ? `${baseDir}${cleanRef.slice(2)}`
      : `${baseDir}${cleanRef}`;
    const norm = normalizeArchivePath(joined);
    if (!norm.ok) {
      diagnostics.push({
        file: entryPath,
        code: 'BROKEN_RELATIVE_REF',
        severity: 'warning',
        message: `Referência relativa inválida: "${rawRef}" (${norm.error})`,
      });
      continue;
    }
    if (!fileMap.has(norm.path)) {
      diagnostics.push({
        file: entryPath,
        code: 'MISSING_REFERENCED_ASSET',
        severity: 'error',
        message: `Recurso referenciado em ${entryPath} não encontrado no pacote: "${norm.path}".`,
      });
    }
  }

  return diagnostics;
}

export function validateProjectFiles(
  inputFiles: Map<string, Uint8Array>
): ProjectValidationResult {
  const errors: OgvValidationIssue[] = [];
  const warnings: OgvValidationIssue[] = [];
  const securityAlerts: OgvSecurityAlert[] = [];

  const normalizedFiles = new Map<string, Uint8Array>();
  for (const [rawPath, bytes] of inputFiles) {
    const norm = normalizeArchivePath(rawPath);
    if (!norm.ok) {
      errors.push({
        code: 'INVALID_FILE_PATH',
        path: rawPath,
        message: `Caminho inválido no projeto: ${norm.error}`,
      });
      continue;
    }
    normalizedFiles.set(norm.path, bytes);
    const alerts = [...scanFileSecurity(norm.path, bytes), ...scanFileSecrets(norm.path, bytes)];
    for (const alert of alerts) {
      securityAlerts.push(alert);
      if (alert.severity === 'critical') {
        errors.push({
          code: alert.code,
          path: alert.path,
          message: alert.message,
        });
      }
    }
  }

  const manifestBytes = normalizedFiles.get('manifest.json');
  if (!manifestBytes) {
    errors.push({
      code: 'MANIFEST_MISSING',
      path: 'manifest.json',
      message: 'Arquivo obrigatório manifest.json não encontrado na raiz do pacote.',
    });
    return {
      valid: false,
      manifest: null,
      errors,
      warnings,
      securityAlerts,
      compatibility: null,
      mediaReport: null,
    };
  }

  let manifestJson: unknown;
  try {
    manifestJson = JSON.parse(decodeTextSafe(manifestBytes));
  } catch (err) {
    errors.push({
      code: 'MANIFEST_INVALID_JSON',
      path: 'manifest.json',
      message: `manifest.json não é um JSON válido: ${err instanceof Error ? err.message : String(err)}`,
    });
    return {
      valid: false,
      manifest: null,
      errors,
      warnings,
      securityAlerts,
      compatibility: null,
      mediaReport: null,
    };
  }

  const manifestRes = validateOgvManifest(manifestJson);
  errors.push(...manifestRes.errors);
  warnings.push(...manifestRes.warnings);

  if (!manifestRes.valid || !manifestRes.manifest) {
    return {
      valid: false,
      manifest: null,
      errors,
      warnings,
      securityAlerts,
      compatibility: null,
      mediaReport: null,
    };
  }

  const manifest = manifestRes.manifest;
  const requiredFiles: Array<{ path: string; field: string; mediaSlot?: OgvMediaSlot }> = [
    { path: manifest.entry, field: 'entry' },
    { path: manifest.icons.default, field: 'icons.default', mediaSlot: 'icon' },
    { path: manifest.covers.landscape, field: 'covers.landscape', mediaSlot: 'cover' },
    { path: manifest.covers.banner, field: 'covers.banner', mediaSlot: 'banner' },
  ];
  if (manifest.icons.maskable) {
    requiredFiles.push({
      path: manifest.icons.maskable,
      field: 'icons.maskable',
      mediaSlot: 'maskableIcon',
    });
  }
  if (manifest.covers.portrait) {
    requiredFiles.push({
      path: manifest.covers.portrait,
      field: 'covers.portrait',
      mediaSlot: 'portraitCover',
    });
  }
  if (manifest.screenshots) {
    manifest.screenshots.forEach((p, idx) => {
      requiredFiles.push({ path: p, field: `screenshots[${idx}]`, mediaSlot: 'screenshot' });
    });
  }

  const mediaReport: OgvPackageMediaReport = {};
  for (const req of requiredFiles) {
    const fileBytes = normalizedFiles.get(req.path);
    if (!fileBytes) {
      errors.push({
        code: 'REQUIRED_FILE_MISSING',
        field: req.field,
        path: req.path,
        message: `Arquivo obrigatório referenciado em "${req.field}" não existe no pacote: "${req.path}".`,
      });
      continue;
    }
    if (req.mediaSlot) {
      const check = validateOgvMediaPng(fileBytes, req.mediaSlot, req.path, req.field);
      errors.push(...check.errors);
      if (check.ok && check.width && check.height) {
        if (req.mediaSlot === 'icon') {
          mediaReport.icon = { path: req.path, width: check.width, height: check.height };
        } else if (req.mediaSlot === 'cover') {
          mediaReport.cover = { path: req.path, width: check.width, height: check.height };
        } else if (req.mediaSlot === 'banner') {
          mediaReport.banner = { path: req.path, width: check.width, height: check.height };
        }
      }
    }
  }

  const compatibility = checkRuntimeCompatibility(manifest, OGV_RUNTIME_VERSION);
  if (!compatibility.compatible) {
    warnings.push({
      code: 'RUNTIME_VERSION_INCOMPATIBLE',
      field: 'minRuntimeVersion',
      message: compatibility.reason ?? 'Versão de runtime incompatível.',
    });
  }

  return {
    valid: errors.length === 0,
    manifest,
    errors,
    warnings,
    securityAlerts,
    compatibility,
    mediaReport,
  };
}

export async function buildProject(
  inputFiles: Map<string, Uint8Array>
): Promise<BuildProjectResult> {
  const diagnostics: OgvBuildDiagnostic[] = [];
  const normalizedFiles = new Map<string, Uint8Array>();

  for (const [rawPath, bytes] of inputFiles) {
    const norm = normalizeArchivePath(rawPath);
    if (!norm.ok) {
      diagnostics.push({
        file: rawPath,
        code: 'INVALID_FILE_PATH',
        severity: 'error',
        message: norm.error,
      });
      continue;
    }
    normalizedFiles.set(norm.path, bytes);
  }

  const validation = validateProjectFiles(normalizedFiles);
  for (const e of validation.errors) {
    diagnostics.push({
      file: e.path ?? 'manifest.json',
      code: e.code,
      severity: 'error',
      message: e.message,
    });
  }
  for (const w of validation.warnings) {
    diagnostics.push({
      file: w.path ?? 'manifest.json',
      code: w.code,
      severity: 'warning',
      message: w.message,
    });
  }

  const extraErrors: OgvValidationIssue[] = [];
  if (validation.manifest) {
    const entryBytes = normalizedFiles.get(validation.manifest.entry);
    if (entryBytes) {
      const refDiagnostics = checkRelativeHtmlReferences(
        validation.manifest.entry,
        decodeTextSafe(entryBytes),
        normalizedFiles
      );
      diagnostics.push(...refDiagnostics);
      for (const d of refDiagnostics) {
        if (d.severity === 'error') {
          extraErrors.push({
            code: d.code,
            path: d.file,
            message: d.message,
          });
        }
      }
    }
  }

  let uncompressedBytes = 0;
  for (const bytes of normalizedFiles.values()) {
    uncompressedBytes += bytes.byteLength;
  }

  const allErrors = [...validation.errors, ...extraErrors];
  return {
    ok: allErrors.length === 0 && validation.manifest !== null,
    manifest: validation.manifest,
    files: normalizedFiles,
    diagnostics,
    errors: allErrors,
    warnings: validation.warnings,
    securityAlerts: validation.securityAlerts,
    uncompressedBytes,
  };
}

export async function packProject(
  inputFiles: Map<string, Uint8Array>
): Promise<PackProjectResult> {
  const build = await buildProject(inputFiles);
  if (!build.ok || !build.manifest) {
    return {
      ok: false,
      ogvBytes: null,
      sha256: null,
      manifest: build.manifest,
      compressedBytes: 0,
      uncompressedBytes: build.uncompressedBytes,
      fileCount: build.files.size,
      files: [],
      diagnostics: build.diagnostics,
      errors: build.errors,
      warnings: build.warnings,
      securityAlerts: build.securityAlerts,
    };
  }

  const entries = Array.from(build.files.entries()).map(([path, data]) => ({
    path,
    data,
    compress: !/\.(png|jpg|jpeg|webp|gif|mp3|ogg|m4a|webm|mp4|woff2)$/i.test(path),
  }));

  const ogvBytes = await createZipArchive(entries);
  const sha256 = await computeSha256Hex(ogvBytes);

  const inspectedFiles: OgvInspectedFileEntry[] = Array.from(build.files.entries())
    .sort(([a], [b]) => a.localeCompare(b, 'en'))
    .map(([path, data]) => ({
      path,
      compressedBytes: data.byteLength,
      uncompressedBytes: data.byteLength,
      crc32: crc32(data),
      method: 0,
      mimeType: getMimeTypeForPath(path),
    }));

  return {
    ok: true,
    ogvBytes,
    sha256,
    manifest: build.manifest,
    compressedBytes: ogvBytes.byteLength,
    uncompressedBytes: build.uncompressedBytes,
    fileCount: build.files.size,
    files: inspectedFiles,
    diagnostics: build.diagnostics,
    errors: build.errors,
    warnings: build.warnings,
    securityAlerts: build.securityAlerts,
  };
}

export async function inspectOgvPackage(
  ogvBytes: Uint8Array,
  limits?: Partial<ZipSecurityLimits>
): Promise<OgvPackageInspection> {
  const sha256 = await computeSha256Hex(ogvBytes);
  const extracted = await extractZipArchive(ogvBytes, limits);

  if (!extracted.ok) {
    return {
      valid: false,
      manifest: null,
      sha256,
      compressedBytes: ogvBytes.byteLength,
      uncompressedBytes: extracted.uncompressedBytes,
      fileCount: 0,
      files: [],
      errors: [
        {
          code: extracted.errorCode ?? 'ZIP_INVALID',
          message: extracted.error ?? 'Pacote .ogv inválido ou malformado.',
        },
      ],
      warnings: [],
      securityAlerts: [
        {
          severity: 'critical',
          code: extracted.errorCode ?? 'ZIP_INVALID',
          message: extracted.error ?? 'Falha na extração segura do arquivo .ogv.',
        },
      ],
      compatibility: null,
    };
  }

  const validation = validateProjectFiles(extracted.files);
  const files: OgvInspectedFileEntry[] = extracted.entries.map((entry) => ({
    ...entry,
    mimeType: getMimeTypeForPath(entry.path),
  }));

  return {
    valid: validation.valid,
    manifest: validation.manifest,
    sha256,
    compressedBytes: extracted.compressedBytes,
    uncompressedBytes: extracted.uncompressedBytes,
    fileCount: files.length,
    files,
    errors: validation.errors,
    warnings: validation.warnings,
    securityAlerts: validation.securityAlerts,
    compatibility: validation.compatibility,
    mediaReport: validation.mediaReport,
  };
}

export function createProjectTemplate(options: {
  id: string;
  name: string;
  type: OgvPackageType;
  developerName: string;
  developerId?: string;
  description?: string;
}): Record<string, string | Uint8Array> {
  const encoder = new TextEncoder();
  const safeId = options.id.toLowerCase().replace(/[^a-z0-9._-]/g, '-').slice(0, 64);
  const devId =
    options.developerId ??
    options.developerName.toLowerCase().replace(/[^a-z0-9_-]/g, '-').slice(0, 32);
  const description =
    options.description ??
    `Projeto ${options.type === 'game' ? 'jogo' : 'aplicativo'} criado para o ecossistema OGV (Open Gaming Vespera).`;

  const manifest: OgvManifestV1 = {
    schemaVersion: OGV_MANIFEST_SCHEMA_VERSION,
    id: safeId,
    name: options.name,
    description,
    version: '0.1.0',
    developer: {
      id: devId || 'ogv-dev',
      name: options.developerName || 'OGV Developer',
    },
    type: options.type,
    entry: 'index.html',
    minRuntimeVersion: OGV_RUNTIME_VERSION,
    sdkVersion: OGV_SDK_VERSION,
    inputMethods: ['keyboard', 'mouse', 'gamepad', 'touch'],
    orientations: ['any', 'landscape', 'portrait'],
    permissions: ['storage'],
    icons: { default: 'assets/icon.png' },
    covers: {
      landscape: 'assets/cover.png',
      banner: 'assets/banner.png',
    },
    offlineCompatible: true,
    graphics: { canvas2d: true, minFpsTarget: 60 },
    categories: [options.type === 'game' ? 'arcade' : 'utility'],
    publish: {
      license: 'MIT',
      pricingTier: 'free',
      ageRating: 'L',
      releaseNotes: 'Versão inicial criada com o OGV CLI.',
    },
  };

  const iconPng = createProceduralOgvPng({ kind: 'icon', seed: safeId });
  const coverPng = createProceduralOgvPng({ kind: 'cover', seed: safeId });
  const bannerPng = createProceduralOgvPng({ kind: 'banner', seed: safeId });

  const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <title>${options.name.replace(/[<>&"]/g, '')}</title>
  <link rel="stylesheet" href="./styles.css" />
</head>
<body>
  <main class="shell">
    <p class="eyebrow">OGV · ${options.type.toUpperCase()}</p>
    <h1>${options.name.replace(/[<>&"]/g, '')}</h1>
    <p id="status">Inicializando SDK…</p>
    <div class="controls">
      <button id="actionBtn" type="button">Aumentar contador</button>
    </div>
    <p class="meta">Contador salvo: <strong id="counter">0</strong> · Entrada: <span id="inputMethod">—</span></p>
  </main>
  <script src="./main.js"></script>
</body>
</html>
`;

  const css = `* { box-sizing: border-box; margin: 0; padding: 0; }
html, body {
  width: 100%;
  height: 100%;
  background: #09090b;
  color: #f4f4f6;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}
.shell {
  min-height: 100%;
  display: grid;
  place-content: center;
  gap: 16px;
  padding: 24px;
  text-align: center;
}
.eyebrow {
  font-size: 11px;
  letter-spacing: 0.24em;
  color: #7dd3fc;
}
h1 {
  font-size: clamp(28px, 5vw, 52px);
  font-weight: 500;
  letter-spacing: -0.02em;
}
#status { color: #a1a1aa; font-size: 13px; }
button {
  background: #f4f4f6;
  color: #09090b;
  border: 0;
  border-radius: 999px;
  padding: 12px 24px;
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}
button:hover { background: #dbeafe; }
.meta { color: #a1a1aa; font-size: 12px; }
.meta strong { color: #f4f4f6; }
`;

  const js = `(async function () {
  const statusEl = document.getElementById('status');
  const counterEl = document.getElementById('counter');
  const inputEl = document.getElementById('inputMethod');
  const actionBtn = document.getElementById('actionBtn');

  let count = 0;
  const ogv = window.OGV;

  if (ogv) {
    try {
      const saved = await ogv.storage.get('counter');
      if (saved) count = Number.parseInt(saved, 10) || 0;
      inputEl.textContent = ogv.input.getActiveMethod();
      ogv.input.onMethodChange((method) => {
        inputEl.textContent = method;
      });
      statusEl.textContent = 'Pronto no OGV Runtime.';
      ogv.lifecycle.ready();
    } catch (err) {
      statusEl.textContent = 'Erro ao iniciar SDK: ' + String(err);
    }
  } else {
    statusEl.textContent = 'Executando fora do OGV Runtime (modo standalone).';
    inputEl.textContent = 'browser';
  }

  counterEl.textContent = String(count);

  actionBtn.addEventListener('click', async () => {
    count += 1;
    counterEl.textContent = String(count);
    if (ogv) {
      await ogv.storage.set('counter', String(count)).catch(() => {});
    }
  });
})();
`;

  const readme = `# ${options.name}

Projeto OGV criado via \`ogv init\`.

## Comandos
- \`ogv validate .\`
- \`ogv test .\`
- \`ogv pack . --out dist/${safeId}.ogv\`
- \`ogv inspect dist/${safeId}.ogv\`

Guarde chaves de assinatura fora desta pasta. Use \`.ogvignore\` para excluir arquivos do pacote.
`;

  return {
    'manifest.json': JSON.stringify(manifest, null, 2),
    'index.html': html,
    'styles.css': css,
    'main.js': js,
    'assets/icon.png': iconPng,
    'assets/cover.png': coverPng,
    'assets/banner.png': bannerPng,
    'README.md': readme,
    '.keep': encoder.encode(''),
  };
}
