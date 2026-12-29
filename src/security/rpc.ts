import {
  MAX_NOTIFICATION_CALLS_PER_10S,
  MAX_RPC_CALLS_PER_SECOND,
  MAX_RPC_PAYLOAD_BYTES,
  OGV_RPC_CHANNEL,
} from '../constants.js';
import type { OgvPermission } from '../types.js';

export const OGV_RPC_METHODS = [
  'system.getInfo',
  'system.isOffline',
  'lifecycle.ready',
  'lifecycle.requestExit',
  'lifecycle.reportError',
  'input.getActiveMethod',
  'input.getGamepads',
  'input.rumble',
  'input.getBindings',
  'storage.get',
  'storage.set',
  'storage.remove',
  'storage.clear',
  'storage.keys',
  'storage.getQuota',
  'saves.saveSlot',
  'saves.loadSlot',
  'saves.listSlots',
  'saves.deleteSlot',
  'saves.getSchemaVersion',
  'saves.setSchemaVersion',
  'saves.createBackup',
  'saves.listBackups',
  'saves.restoreBackup',
  'display.getViewport',
  'display.requestFullscreen',
  'display.exitFullscreen',
  'display.getSafeArea',
  'display.isReducedMotion',
  'audio.getState',
  'keyboard.requestInput',
  'keyboard.dismiss',
  'notifications.show',
  'achievements.unlock',
  'achievements.list',
  'achievements.isUnlocked',
  'microphone.start',
  'microphone.stop',
  'permissions.list',
  'permissions.has',
  'permissions.request',
] as const;

export type OgvRpcMethod = (typeof OGV_RPC_METHODS)[number];

const RPC_METHOD_SET = new Set<string>(OGV_RPC_METHODS);

const METHOD_REQUIRED_PERMISSION: Partial<Record<OgvRpcMethod, OgvPermission>> = {
  'input.rumble': 'gamepad',
  'storage.get': 'storage',
  'storage.set': 'storage',
  'storage.remove': 'storage',
  'storage.clear': 'storage',
  'storage.keys': 'storage',
  'storage.getQuota': 'storage',
  'saves.saveSlot': 'storage',
  'saves.loadSlot': 'storage',
  'saves.listSlots': 'storage',
  'saves.deleteSlot': 'storage',
  'saves.getSchemaVersion': 'storage',
  'saves.setSchemaVersion': 'storage',
  'saves.createBackup': 'storage',
  'saves.listBackups': 'storage',
  'saves.restoreBackup': 'storage',
  'display.requestFullscreen': 'fullscreen',
  'display.exitFullscreen': 'fullscreen',
  'notifications.show': 'notifications',
  'microphone.start': 'microphone',
  'achievements.unlock': 'achievements',
  'achievements.list': 'achievements',
  'achievements.isUnlocked': 'achievements',
};

export interface OgvRpcRequestEnvelope {
  channel: typeof OGV_RPC_CHANNEL;
  sessionId: string;
  appId: string;
  nonce: string;
  id: string;
  method: OgvRpcMethod;
  params?: Record<string, unknown>;
}

export interface OgvRpcResponseEnvelope {
  channel: typeof OGV_RPC_CHANNEL;
  id: string;
  ok: boolean;
  result?: unknown;
  error?: {
    code: string;
    message: string;
  };
}

export interface OgvRpcValidationOutcome {
  ok: boolean;
  request?: OgvRpcRequestEnvelope;
  error?: {
    code: string;
    message: string;
  };
}

export class OgvRpcFirewall {
  private readonly sessionId: string;
  private readonly appId: string;
  private readonly nonce: string;
  private readonly grantedPermissions: Set<OgvPermission>;
  private readonly maxCallsPerSec: number;
  private readonly maxNotificationsPer10s: number;
  private readonly maxPayloadBytes: number;
  private callTimestamps: number[] = [];
  private notificationTimestamps: number[] = [];

  constructor(options: {
    sessionId: string;
    appId: string;
    nonce: string;
    grantedPermissions: readonly OgvPermission[];
    maxCallsPerSec?: number;
    maxNotificationsPer10s?: number;
    maxPayloadBytes?: number;
  }) {
    this.sessionId = options.sessionId;
    this.appId = options.appId;
    this.nonce = options.nonce;
    this.grantedPermissions = new Set(options.grantedPermissions);
    this.maxCallsPerSec = options.maxCallsPerSec ?? MAX_RPC_CALLS_PER_SECOND;
    this.maxNotificationsPer10s =
      options.maxNotificationsPer10s ?? MAX_NOTIFICATION_CALLS_PER_10S;
    this.maxPayloadBytes = options.maxPayloadBytes ?? MAX_RPC_PAYLOAD_BYTES;
  }

  grantPermission(permission: OgvPermission): void {
    this.grantedPermissions.add(permission);
  }

  hasPermission(permission: OgvPermission): boolean {
    return this.grantedPermissions.has(permission);
  }

  listPermissions(): OgvPermission[] {
    return Array.from(this.grantedPermissions);
  }

  validate(raw: unknown, nowMs = Date.now()): OgvRpcValidationOutcome {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return {
        ok: false,
        error: { code: 'RPC_INVALID_ENVELOPE', message: 'Envelope RPC inválido.' },
      };
    }

    const msg = raw as Record<string, unknown>;
    if (msg.channel !== OGV_RPC_CHANNEL) {
      return {
        ok: false,
        error: { code: 'RPC_INVALID_CHANNEL', message: 'Canal RPC desconhecido.' },
      };
    }
    if (msg.sessionId !== this.sessionId) {
      return {
        ok: false,
        error: { code: 'RPC_SESSION_MISMATCH', message: 'Sessão RPC inválida.' },
      };
    }
    if (msg.appId !== this.appId) {
      return {
        ok: false,
        error: { code: 'RPC_APP_MISMATCH', message: 'Identidade de app RPC inválida.' },
      };
    }
    if (msg.nonce !== this.nonce) {
      return {
        ok: false,
        error: { code: 'RPC_NONCE_INVALID', message: 'Token nonce RPC inválido.' },
      };
    }
    if (typeof msg.id !== 'string' || msg.id.length < 1 || msg.id.length > 128) {
      return {
        ok: false,
        error: { code: 'RPC_INVALID_ID', message: 'ID de requisição RPC inválido.' },
      };
    }
    if (typeof msg.method !== 'string' || !RPC_METHOD_SET.has(msg.method)) {
      return {
        ok: false,
        error: {
          code: 'RPC_UNKNOWN_METHOD',
          message: `Método RPC não autorizado: "${String(msg.method)}".`,
        },
      };
    }

    // Measure serialized payload size
    let serializedLen = 0;
    try {
      const serialized = JSON.stringify(msg.params ?? {});
      serializedLen = new TextEncoder().encode(serialized).byteLength;
    } catch {
      return {
        ok: false,
        error: { code: 'RPC_UNSERIALIZABLE', message: 'Parâmetros RPC não serializáveis.' },
      };
    }
    if (serializedLen > this.maxPayloadBytes) {
      return {
        ok: false,
        error: {
          code: 'RPC_PAYLOAD_TOO_LARGE',
          message: `Payload RPC excede ${this.maxPayloadBytes} bytes.`,
        },
      };
    }

    const method = msg.method as OgvRpcMethod;
    if (msg.params !== undefined && (typeof msg.params !== 'object' || msg.params === null || Array.isArray(msg.params))) {
      return {
        ok: false,
        error: { code: 'RPC_INVALID_PARAMS', message: 'Parâmetros RPC devem ser um objeto.' },
      };
    }

    // Permission check
    const requiredPerm = METHOD_REQUIRED_PERMISSION[method];
    if (requiredPerm && !this.grantedPermissions.has(requiredPerm)) {
      return {
        ok: false,
        error: {
          code: 'RPC_PERMISSION_DENIED',
          message: `Permissão obrigatória ausente: "${requiredPerm}" para "${method}".`,
        },
      };
    }

    // General rate limit (1s sliding window)
    this.callTimestamps = this.callTimestamps.filter((ts) => nowMs - ts < 1000);
    if (this.callTimestamps.length >= this.maxCallsPerSec) {
      return {
        ok: false,
        error: {
          code: 'RPC_RATE_LIMIT',
          message: 'Limite de chamadas RPC por segundo excedido.',
        },
      };
    }
    this.callTimestamps.push(nowMs);

    // Notification rate limit (10s sliding window)
    if (method === 'notifications.show') {
      this.notificationTimestamps = this.notificationTimestamps.filter(
        (ts) => nowMs - ts < 10_000
      );
      if (this.notificationTimestamps.length >= this.maxNotificationsPer10s) {
        return {
          ok: false,
          error: {
            code: 'RPC_NOTIFICATION_RATE_LIMIT',
            message: 'Limite de notificações excedido. Aguarde alguns segundos.',
          },
        };
      }
      this.notificationTimestamps.push(nowMs);
    }

    return {
      ok: true,
      request: {
        channel: OGV_RPC_CHANNEL,
        sessionId: this.sessionId,
        appId: this.appId,
        nonce: this.nonce,
        id: msg.id,
        method,
        params: (msg.params as Record<string, unknown> | undefined) ?? {},
      },
    };
  }
}
