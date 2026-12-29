export type OgvSdkInputMethod = 'keyboard' | 'mouse' | 'gamepad' | 'touch';
export type OgvSdkPermission = 'storage' | 'audio' | 'gamepad' | 'keyboard' | 'notifications' | 'fullscreen' | 'achievements' | 'clipboard-write' | 'microphone';
export type OgvSdkMicrophoneState = 'off' | 'requesting' | 'active' | 'denied' | 'unavailable';
/** From 0 to 1. `voice` from 0.5: near speech or whisper. `peak` from 0.72: a scream. The game never receives audio. */
export interface OgvSdkMicrophoneLevel {
    level: number;
    voice: number;
    peak: number;
}
export interface OgvSdkSystemInfo {
    runtimeVersion: string;
    sdkVersion: string;
    appId: string;
    appVersion: string;
    appType: 'game' | 'application';
    platform: 'web' | 'windows' | 'linux' | 'android';
    offline: boolean;
    reducedMotion: boolean;
}
export interface OgvSdkViewport {
    width: number;
    height: number;
    dpr: number;
    orientation: 'landscape' | 'portrait';
}
export interface OgvSdkSafeArea {
    top: number;
    right: number;
    bottom: number;
    left: number;
}
export interface OgvSdkGamepadSnapshot {
    index: number;
    id: string;
    buttons: number[];
    axes: number[];
}
export interface OgvSdkGamepadAction {
    action: 'confirm' | 'cancel' | 'menu' | 'up' | 'down' | 'left' | 'right' | 'shoulder_l' | 'shoulder_r';
    pressed: boolean;
    index: number;
}
export interface OgvSdkBindings {
    confirm: string[];
    cancel: string[];
    menu: string[];
    up: string[];
    down: string[];
    left: string[];
    right: string[];
}
export interface OgvSdkSaveSlotMeta {
    slot: string;
    savedAt: string;
    meta: Record<string, unknown> | null;
}
export interface OgvSdkSaveSlotRecord<T = unknown> {
    slot: string;
    data: T;
    meta: Record<string, unknown> | null;
    savedAt: string;
}
export interface OgvSdkSaveBackupMeta {
    backupId: string;
    label: string | null;
    schemaVersion: number;
    entryCount: number;
    createdAt: string;
}
export interface OgvSdkSaveMigrationStep {
    fromVersion: number;
    toVersion: number;
    name?: string;
    migrate: (ctx: {
        storage: OgvSdk['storage'];
        saves: OgvSdk['saves'];
    }) => Promise<void> | void;
}
export interface OgvSdkSaveMigrationOptions {
    targetVersion: number;
    steps: readonly OgvSdkSaveMigrationStep[];
    backupBeforeDestructive?: boolean;
    throwOnError?: boolean;
}
export interface OgvSdkSaveMigrationResult {
    migrated: boolean;
    fromVersion: number;
    toVersion: number;
    stepsRun: string[];
    backupId?: string;
    rolledBack?: boolean;
    error?: string;
}
export interface OgvSdkAchievement {
    id: string;
    title: string;
    description: string;
    unlockedAt: string;
}
export interface OgvSdkKeyboardOptions {
    initialValue?: string;
    placeholder?: string;
    maxLength?: number;
    multiline?: boolean;
}
export interface OgvSdkNotificationOptions {
    title: string;
    body?: string;
    level?: 'info' | 'success' | 'warning';
}
export interface OgvSdk {
    readonly version: string;
    system: {
        getInfo(): Promise<OgvSdkSystemInfo>;
        getVersion(): {
            runtime: string;
            sdk: string;
        };
        getAssetUrl(assetPath: string): string | null;
        readAsset(assetPath: string): Promise<Uint8Array | null>;
        isOffline(): boolean;
    };
    lifecycle: {
        ready(): Promise<{
            ok: boolean;
        }>;
        onPause(cb: () => void): () => void;
        onResume(cb: () => void): () => void;
        onBeforeExit(cb: () => void): () => void;
        onResize(cb: (viewport: OgvSdkViewport) => void): () => void;
        requestExit(): Promise<{
            ok: boolean;
        }>;
        reportError(message: string, detail?: string): Promise<{
            ok: boolean;
        }>;
    };
    input: {
        getActiveMethod(): OgvSdkInputMethod;
        onMethodChange(cb: (method: OgvSdkInputMethod) => void): () => void;
        getGamepads(): Promise<OgvSdkGamepadSnapshot[]>;
        onGamepadAction(cb: (action: OgvSdkGamepadAction) => void): () => void;
        rumble(durationMs: number, intensity?: number, index?: number): Promise<boolean>;
        getBindings(): Promise<OgvSdkBindings>;
    };
    storage: {
        get(key: string): Promise<string | null>;
        set(key: string, value: string): Promise<{
            ok: boolean;
        }>;
        remove(key: string): Promise<{
            ok: boolean;
        }>;
        clear(): Promise<{
            ok: boolean;
        }>;
        keys(): Promise<string[]>;
        getQuota(): Promise<{
            usageBytes: number;
            quotaBytes: number;
        }>;
    };
    saves: {
        saveSlot<T = unknown>(slot: string, data: T, meta?: Record<string, unknown> | null): Promise<{
            ok: boolean;
            slot: string;
        }>;
        loadSlot<T = unknown>(slot: string): Promise<OgvSdkSaveSlotRecord<T> | null>;
        listSlots(): Promise<OgvSdkSaveSlotMeta[]>;
        deleteSlot(slot: string): Promise<{
            ok: boolean;
        }>;
        getSchemaVersion(): Promise<number>;
        setSchemaVersion(version: number): Promise<{
            ok: boolean;
            schemaVersion: number;
        }>;
        createBackup(label?: string): Promise<OgvSdkSaveBackupMeta>;
        listBackups(): Promise<OgvSdkSaveBackupMeta[]>;
        restoreBackup(backupId: string): Promise<{
            ok: boolean;
            restoredEntries: number;
            schemaVersion: number;
        }>;
        migrate(options: OgvSdkSaveMigrationOptions): Promise<OgvSdkSaveMigrationResult>;
    };
    display: {
        getViewport(): Promise<OgvSdkViewport>;
        requestFullscreen(): Promise<boolean>;
        exitFullscreen(): Promise<boolean>;
        getSafeArea(): Promise<OgvSdkSafeArea>;
        isReducedMotion(): boolean;
    };
    audio: {
        getVolume(): number;
        isMuted(): boolean;
        onVolumeChange(cb: (state: {
            volume: number;
            muted: boolean;
        }) => void): () => void;
    };
    keyboard: {
        requestInput(options?: OgvSdkKeyboardOptions): Promise<{
            submitted: boolean;
            value: string;
        }>;
        dismiss(): Promise<{
            ok: boolean;
        }>;
    };
    notifications: {
        show(options: OgvSdkNotificationOptions): Promise<{
            ok: boolean;
        }>;
    };
    achievements: {
        unlock(id: string, title?: string, description?: string): Promise<{
            unlocked: boolean;
            newlyUnlocked: boolean;
            achievement: OgvSdkAchievement;
        }>;
        list(): Promise<OgvSdkAchievement[]>;
        isUnlocked(id: string): Promise<boolean>;
    };
    microphone: {
        start(options?: {
            sensitivity?: number;
        }): Promise<OgvSdkMicrophoneState>;
        stop(): Promise<{
            ok: boolean;
        }>;
        getState(): OgvSdkMicrophoneState;
        onLevel(cb: (level: OgvSdkMicrophoneLevel) => void): () => void;
        onStateChange(cb: (state: OgvSdkMicrophoneState) => void): () => void;
    };
    permissions: {
        list(): OgvSdkPermission[];
        has(permission: OgvSdkPermission): boolean;
        request(permission: OgvSdkPermission): Promise<boolean>;
    };
}
