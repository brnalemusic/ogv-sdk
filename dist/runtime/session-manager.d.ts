import { OgvRpcFirewall, type OgvRpcResponseEnvelope } from '../security/rpc.js';
import type { OgvInputMethod, OgvManifestV1, OgvPermission, OgvRuntimeState, OgvSessionDescriptor, OgvSessionLogEntry } from '../types.js';
export interface OgvSessionHostStorage {
    get(appId: string, key: string): Promise<string | null>;
    set(appId: string, key: string, value: string): Promise<void>;
    remove(appId: string, key: string): Promise<void>;
    clear(appId: string): Promise<void>;
    keys(appId: string): Promise<string[]>;
    getUsageBytes(appId: string): Promise<number>;
}
export interface OgvSessionHostCallbacks {
    storage?: OgvSessionHostStorage;
    onStateChange?: (session: OgvSessionDescriptor) => void;
    onLog?: (sessionId: string, entry: OgvSessionLogEntry) => void;
    onRequestExit?: (sessionId: string) => void;
    onKeyboardRequest?: (sessionId: string, options: {
        initialValue?: string;
        placeholder?: string;
        maxLength?: number;
        multiline?: boolean;
    }) => Promise<{
        submitted: boolean;
        value: string;
    }>;
    onKeyboardDismiss?: (sessionId: string) => void;
    onNotification?: (sessionId: string, payload: {
        title: string;
        body?: string;
        level?: 'info' | 'success' | 'warning';
    }) => Promise<boolean>;
    onPermissionRequest?: (sessionId: string, appId: string, permission: OgvPermission) => Promise<boolean>;
    onRequestFullscreen?: () => Promise<boolean>;
    onExitFullscreen?: () => Promise<boolean>;
    getViewport?: () => {
        width: number;
        height: number;
        dpr: number;
        orientation: 'landscape' | 'portrait';
    };
    getSafeArea?: () => {
        top: number;
        right: number;
        bottom: number;
        left: number;
    };
    getGamepads?: () => Array<{
        index: number;
        id: string;
        buttons: number[];
        axes: number[];
    }>;
    rumble?: (index: number, durationMs: number, intensity: number) => Promise<boolean>;
    getActiveInputMethod?: () => OgvInputMethod;
    getAudioState?: () => {
        volume: number;
        muted: boolean;
    };
    isReducedMotion?: () => boolean;
    isOffline?: () => boolean;
}
export interface OgvRuntimeSessionRecord {
    descriptor: OgvSessionDescriptor;
    manifest: OgvManifestV1;
    nonce: string;
    firewall: OgvRpcFirewall;
    bootTimer: ReturnType<typeof setTimeout> | null;
    port: MessagePort | null;
}
export declare class OgvSessionManager {
    private sessions;
    private storage;
    private callbacks;
    private bootTimeoutMs;
    constructor(callbacks?: OgvSessionHostCallbacks, bootTimeoutMs?: number);
    createSession(manifest: OgvManifestV1, grantedPermissions: readonly OgvPermission[]): OgvRuntimeSessionRecord;
    attachPort(sessionId: string, port: MessagePort): void;
    getSession(sessionId: string): OgvSessionDescriptor | null;
    listSessions(): OgvSessionDescriptor[];
    transitionState(sessionId: string, next: OgvRuntimeState, errorMessage?: string): boolean;
    emitEvent(sessionId: string, eventName: string, payload?: unknown): void;
    pauseSession(sessionId: string): boolean;
    resumeSession(sessionId: string): boolean;
    terminateSession(sessionId: string): boolean;
    appendLog(sessionId: string, level: OgvSessionLogEntry['level'], source: OgvSessionLogEntry['source'], message: string, detail?: string): void;
    handleRawMessage(sessionId: string, raw: unknown): Promise<OgvRpcResponseEnvelope | null>;
    private dispatchRpc;
    private cloneDescriptor;
}
