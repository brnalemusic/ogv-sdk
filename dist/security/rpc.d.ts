import { OGV_RPC_CHANNEL } from '../constants.js';
import type { OgvPermission } from '../types.js';
export declare const OGV_RPC_METHODS: readonly ["system.getInfo", "system.isOffline", "lifecycle.ready", "lifecycle.requestExit", "lifecycle.reportError", "input.getActiveMethod", "input.getGamepads", "input.rumble", "input.getBindings", "storage.get", "storage.set", "storage.remove", "storage.clear", "storage.keys", "storage.getQuota", "saves.saveSlot", "saves.loadSlot", "saves.listSlots", "saves.deleteSlot", "saves.getSchemaVersion", "saves.setSchemaVersion", "saves.createBackup", "saves.listBackups", "saves.restoreBackup", "display.getViewport", "display.requestFullscreen", "display.exitFullscreen", "display.getSafeArea", "display.isReducedMotion", "audio.getState", "keyboard.requestInput", "keyboard.dismiss", "notifications.show", "achievements.unlock", "achievements.list", "achievements.isUnlocked", "microphone.start", "microphone.stop", "permissions.list", "permissions.has", "permissions.request"];
export type OgvRpcMethod = (typeof OGV_RPC_METHODS)[number];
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
export declare class OgvRpcFirewall {
    private readonly sessionId;
    private readonly appId;
    private readonly nonce;
    private readonly grantedPermissions;
    private readonly maxCallsPerSec;
    private readonly maxNotificationsPer10s;
    private readonly maxPayloadBytes;
    private callTimestamps;
    private notificationTimestamps;
    constructor(options: {
        sessionId: string;
        appId: string;
        nonce: string;
        grantedPermissions: readonly OgvPermission[];
        maxCallsPerSec?: number;
        maxNotificationsPer10s?: number;
        maxPayloadBytes?: number;
    });
    grantPermission(permission: OgvPermission): void;
    hasPermission(permission: OgvPermission): boolean;
    listPermissions(): OgvPermission[];
    validate(raw: unknown, nowMs?: number): OgvRpcValidationOutcome;
}
