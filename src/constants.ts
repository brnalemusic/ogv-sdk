import { OGV_PACKAGE_VERSION, OGV_RUNTIME_COMPAT_VERSION } from './version.js';

export const OGV_VERSION = OGV_PACKAGE_VERSION;
export const OGV_RUNTIME_VERSION = OGV_RUNTIME_COMPAT_VERSION;
export const OGV_SDK_VERSION = OGV_PACKAGE_VERSION;
export const OGV_MANIFEST_SCHEMA_VERSION = 1 as const;
export const OGV_FORMAT_EXTENSION = '.ogv' as const;
export const OGV_RPC_CHANNEL = 'ogv-rpc-v1' as const;
export const OGV_RELEASE_STAGE = 'beta' as const;

export const OGV_BETA_NOTICE_PT =
  'OGV 0.2.0-beta — Beta em produção com Release Management completo. Funcionalidades, APIs do SDK e ferramentas estão operacionais e em evolução ativa antes da versão 1.0.' as const;

export const OGV_BETA_NOTICE_EN =
  'OGV 0.2.0-beta — Production beta with full Release Management. Features, SDK APIs, and tooling are live and actively evolving ahead of version 1.0.' as const;

export const OGV_REVIEW_ESTIMATED_BUSINESS_DAYS = 10 as const;

export const OGV_REVIEW_ESTIMATE_NOTICE_PT =
  'Seu jogo ou aplicativo será analisado pela equipe administrativa do Vespera. O prazo estimado de análise é de aproximadamente 10 dias úteis.' as const;

export const OGV_REVIEW_ESTIMATE_DISCLAIMER_PT =
  'Este prazo é uma estimativa, não uma garantia. Nenhuma submissão é aprovada automaticamente ao final desse período.' as const;

export const OGV_REVIEW_ESTIMATE_NOTICE_EN =
  'Your game or application will be reviewed by the Vespera administrative team. The estimated review time is approximately 10 business days.' as const;

export const OGV_REVIEW_ESTIMATE_DISCLAIMER_EN =
  'This timeframe is an estimate, not a guarantee. No submission is automatically approved when this period expires.' as const;

// Package & archive security limits
export const MAX_PACKAGE_COMPRESSED_BYTES = 200 * 1024 * 1024; // 200 MiB
export const MAX_PACKAGE_UNCOMPRESSED_BYTES = 600 * 1024 * 1024; // 600 MiB
export const MAX_SINGLE_FILE_BYTES = 100 * 1024 * 1024; // 100 MiB
export const MAX_ARCHIVE_ENTRIES = 2000;
export const MAX_COMPRESSION_RATIO = 100;
export const MAX_ARCHIVE_PATH_LENGTH = 256;

// Runtime & RPC security limits
export const MAX_RPC_PAYLOAD_BYTES = 1024 * 1024; // 1 MiB
export const MAX_RPC_CALLS_PER_SECOND = 120;
export const MAX_NOTIFICATION_CALLS_PER_10S = 3;
export const MAX_APP_STORAGE_BYTES = 4 * 1024 * 1024; // 4 MiB per app default quota
export const MAX_SAVE_SLOTS_PER_APP = 20;
export const MAX_BOOT_TIMEOUT_MS = 12_000;
export const MAX_SESSION_LOGS = 500;

export const OGV_DISALLOWED_EXTENSIONS = [
  '.exe',
  '.dll',
  '.so',
  '.dylib',
  '.bat',
  '.cmd',
  '.ps1',
  '.sh',
  '.msi',
  '.apk',
  '.ipa',
  '.dmg',
  '.pkg',
  '.deb',
  '.rpm',
  '.com',
  '.scr',
  '.vbs',
] as const;

export const OGV_VALID_INPUT_METHODS = ['keyboard', 'mouse', 'gamepad', 'touch'] as const;
export const OGV_VALID_ORIENTATIONS = ['any', 'landscape', 'portrait'] as const;
export const OGV_VALID_PERMISSIONS = [
  'storage',
  'audio',
  'gamepad',
  'keyboard',
  'notifications',
  'fullscreen',
  'achievements',
  'clipboard-write',
  'microphone',
] as const;

// Release Management & Trust constants
export const OGV_RELEASE_CHANNELS = ['stable', 'beta', 'alpha'] as const;
export const OGV_COLLABORATOR_ROLES = [
  'owner',
  'maintainer',
  'developer',
  'release_manager',
  'viewer',
] as const;
export const OGV_ROLLOUT_PERCENTAGES = [1, 5, 10, 25, 50, 100] as const;
export const OGV_TRUST_POLICY_VERSION = 1 as const;
export const OGV_MAX_SAVE_BACKUPS_PER_APP = 5 as const;
export const OGV_MAX_TRANSFER_EXPIRY_HOURS = 72 as const;
export const OGV_REAUTH_MAX_AGE_SECONDS = 900 as const;

export const OGV_SAFE_MIME_TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.webm': 'video/webm',
  '.mp4': 'video/mp4',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.glsl': 'text/plain; charset=utf-8',
  '.wgsl': 'text/plain; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};
