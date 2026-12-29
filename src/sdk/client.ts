import { OGV_RPC_CHANNEL, OGV_RUNTIME_VERSION, OGV_SDK_VERSION } from '../constants.js';
import type {
  OgvSdk,
  OgvSdkAchievement,
  OgvSdkBindings,
  OgvSdkGamepadAction,
  OgvSdkGamepadSnapshot,
  OgvSdkInputMethod,
  OgvSdkMicrophoneLevel,
  OgvSdkMicrophoneState,
  OgvSdkPermission,
  OgvSdkSafeArea,
  OgvSdkSaveBackupMeta,
  OgvSdkSaveMigrationOptions,
  OgvSdkSaveMigrationResult,
  OgvSdkSaveSlotMeta,
  OgvSdkSaveSlotRecord,
  OgvSdkSystemInfo,
  OgvSdkViewport,
} from './types.js';

export interface OgvSdkTransport {
  call<T = unknown>(method: string, params?: Record<string, unknown>): Promise<T>;
  onEvent(event: string, listener: (payload: unknown) => void): () => void;
  getAssetUrl?(assetPath: string): string | null;
  readAsset?(assetPath: string): Promise<Uint8Array | null>;
}

export interface OgvSdkClientConfig {
  runtimeVersion?: string;
  sdkVersion?: string;
  permissions?: readonly OgvSdkPermission[];
  initialInputMethod?: OgvSdkInputMethod;
  initialVolume?: number;
  initialMuted?: boolean;
  offline?: boolean;
  reducedMotion?: boolean;
}

export function createOgvSdkClient(
  transport: OgvSdkTransport,
  config: OgvSdkClientConfig = {}
): OgvSdk {
  const runtimeVersion = config.runtimeVersion ?? OGV_RUNTIME_VERSION;
  const sdkVersion = config.sdkVersion ?? OGV_SDK_VERSION;
  const grantedPerms = new Set<OgvSdkPermission>(config.permissions ?? []);

  let activeMethod: OgvSdkInputMethod = config.initialInputMethod ?? 'mouse';
  let volume = config.initialVolume ?? 1;
  let muted = config.initialMuted ?? false;
  let offline = config.offline ?? false;
  const reducedMotion = config.reducedMotion ?? false;
  let microphoneState: OgvSdkMicrophoneState = 'off';

  transport.onEvent('inputMethod', (payload) => {
    const method = (payload as { method?: OgvSdkInputMethod } | null)?.method;
    if (method) activeMethod = method;
  });
  transport.onEvent('volumeChange', (payload) => {
    const state = payload as { volume?: number; muted?: boolean } | null;
    if (typeof state?.volume === 'number') volume = state.volume;
    if (typeof state?.muted === 'boolean') muted = state.muted;
  });
  transport.onEvent('microphoneState', (payload) => {
    microphoneState = (payload as { state?: OgvSdkMicrophoneState } | null)?.state ?? microphoneState;
  });
  transport.onEvent('offlineChange', (payload) => {
    offline = Boolean((payload as { offline?: boolean } | null)?.offline);
  });
  transport.onEvent('permissionGranted', (payload) => {
    const perm = (payload as { permission?: OgvSdkPermission } | null)?.permission;
    if (perm) grantedPerms.add(perm);
  });

  const storageApi: OgvSdk['storage'] = {
    get: (key) => transport.call<string | null>('storage.get', { key }),
    set: (key, value) => transport.call<{ ok: boolean }>('storage.set', { key, value }),
    remove: (key) => transport.call<{ ok: boolean }>('storage.remove', { key }),
    clear: () => transport.call<{ ok: boolean }>('storage.clear'),
    keys: () => transport.call<string[]>('storage.keys'),
    getQuota: () =>
      transport.call<{ usageBytes: number; quotaBytes: number }>('storage.getQuota'),
  };

  const savesApi: OgvSdk['saves'] = {
    saveSlot: (slot, data, meta = null) =>
      transport.call<{ ok: boolean; slot: string }>('saves.saveSlot', {
        slot,
        data,
        meta,
      }),
    loadSlot: <T = unknown>(slot: string) =>
      transport.call<OgvSdkSaveSlotRecord<T> | null>('saves.loadSlot', { slot }),
    listSlots: () => transport.call<OgvSdkSaveSlotMeta[]>('saves.listSlots'),
    deleteSlot: (slot) => transport.call<{ ok: boolean }>('saves.deleteSlot', { slot }),
    getSchemaVersion: () => transport.call<number>('saves.getSchemaVersion'),
    setSchemaVersion: (version) =>
      transport.call<{ ok: boolean; schemaVersion: number }>('saves.setSchemaVersion', {
        version,
      }),
    createBackup: (label) =>
      transport.call<OgvSdkSaveBackupMeta>('saves.createBackup', label ? { label } : {}),
    listBackups: () => transport.call<OgvSdkSaveBackupMeta[]>('saves.listBackups'),
    restoreBackup: (backupId) =>
      transport.call<{ ok: boolean; restoredEntries: number; schemaVersion: number }>(
        'saves.restoreBackup',
        { backupId }
      ),
    migrate: async (options: OgvSdkSaveMigrationOptions): Promise<OgvSdkSaveMigrationResult> => {
      const fromVersion = await savesApi.getSchemaVersion();
      if (fromVersion >= options.targetVersion) {
        return {
          migrated: false,
          fromVersion,
          toVersion: fromVersion,
          stepsRun: [],
        };
      }

      const sortedSteps = [...options.steps]
        .filter((s) => s.fromVersion >= fromVersion && s.toVersion <= options.targetVersion && s.toVersion > s.fromVersion)
        .sort((a, b) => a.fromVersion - b.fromVersion);

      let backupId: string | undefined;
      if (options.backupBeforeDestructive !== false) {
        const bak = await savesApi.createBackup(`pre-migrate-v${fromVersion}-to-v${options.targetVersion}`);
        backupId = bak.backupId;
      }

      const stepsRun: string[] = [];
      let current = fromVersion;
      try {
        while (current < options.targetVersion) {
          const step = sortedSteps.find((s) => s.fromVersion === current);
          if (!step) {
            throw new Error(`Etapa de migração ausente para schema v${current} -> v${options.targetVersion}.`);
          }
          await step.migrate({ storage: storageApi, saves: savesApi });
          stepsRun.push(step.name ?? `v${step.fromVersion}->v${step.toVersion}`);
          current = step.toVersion;
        }
        await savesApi.setSchemaVersion(options.targetVersion);
        return {
          migrated: true,
          fromVersion,
          toVersion: options.targetVersion,
          stepsRun,
          ...(backupId ? { backupId } : {}),
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        let rolledBack = false;
        if (backupId) {
          try {
            await savesApi.restoreBackup(backupId);
            rolledBack = true;
          } catch {
            rolledBack = false;
          }
        }
        if (options.throwOnError) {
          throw err;
        }
        return {
          migrated: false,
          fromVersion,
          toVersion: fromVersion,
          stepsRun,
          ...(backupId ? { backupId } : {}),
          rolledBack,
          error: message,
        };
      }
    },
  };

  return {
    version: sdkVersion,
    system: {
      getInfo: () => transport.call<OgvSdkSystemInfo>('system.getInfo'),
      getVersion: () => ({ runtime: runtimeVersion, sdk: sdkVersion }),
      getAssetUrl: (assetPath) => transport.getAssetUrl?.(assetPath) ?? null,
      readAsset: (assetPath) =>
        transport.readAsset ? transport.readAsset(assetPath) : Promise.resolve(null),
      isOffline: () => offline,
    },
    lifecycle: {
      ready: () => transport.call<{ ok: boolean }>('lifecycle.ready'),
      onPause: (cb) => transport.onEvent('pause', () => cb()),
      onResume: (cb) => transport.onEvent('resume', () => cb()),
      onBeforeExit: (cb) => transport.onEvent('beforeExit', () => cb()),
      onResize: (cb) => transport.onEvent('resize', (p) => cb(p as OgvSdkViewport)),
      requestExit: () => transport.call<{ ok: boolean }>('lifecycle.requestExit'),
      reportError: (message, detail) =>
        transport.call<{ ok: boolean }>('lifecycle.reportError', {
          message,
          ...(detail ? { detail } : {}),
        }),
    },
    input: {
      getActiveMethod: () => activeMethod,
      onMethodChange: (cb) =>
        transport.onEvent('inputMethod', (p) => {
          const method = (p as { method?: OgvSdkInputMethod } | null)?.method;
          if (method) cb(method);
        }),
      getGamepads: () => transport.call<OgvSdkGamepadSnapshot[]>('input.getGamepads'),
      onGamepadAction: (cb) =>
        transport.onEvent('gamepadAction', (p) => cb(p as OgvSdkGamepadAction)),
      rumble: (durationMs, intensity = 0.6, index = 0) =>
        transport.call<boolean>('input.rumble', { durationMs, intensity, index }),
      getBindings: () => transport.call<OgvSdkBindings>('input.getBindings'),
    },
    storage: storageApi,
    saves: savesApi,
    display: {
      getViewport: () => transport.call<OgvSdkViewport>('display.getViewport'),
      requestFullscreen: () => transport.call<boolean>('display.requestFullscreen'),
      exitFullscreen: () => transport.call<boolean>('display.exitFullscreen'),
      getSafeArea: () => transport.call<OgvSdkSafeArea>('display.getSafeArea'),
      isReducedMotion: () => reducedMotion,
    },
    audio: {
      getVolume: () => volume,
      isMuted: () => muted,
      onVolumeChange: (cb) =>
        transport.onEvent('volumeChange', (p) => {
          cb(p as { volume: number; muted: boolean });
        }),
    },
    keyboard: {
      requestInput: (options) =>
        transport.call<{ submitted: boolean; value: string }>(
          'keyboard.requestInput',
          (options ?? {}) as Record<string, unknown>
        ),
      dismiss: () => transport.call<{ ok: boolean }>('keyboard.dismiss'),
    },
    notifications: {
      show: (options) =>
        transport.call<{ ok: boolean }>(
          'notifications.show',
          options as unknown as Record<string, unknown>
        ),
    },
    achievements: {
      unlock: (id, title, description) =>
        transport.call<{
          unlocked: boolean;
          newlyUnlocked: boolean;
          achievement: OgvSdkAchievement;
        }>('achievements.unlock', { id, title, description }),
      list: () => transport.call<OgvSdkAchievement[]>('achievements.list'),
      isUnlocked: (id) => transport.call<boolean>('achievements.isUnlocked', { id }),
    },
    microphone: {
      start: (options) =>
        transport.call<OgvSdkMicrophoneState>('microphone.start', { sensitivity: options?.sensitivity }),
      stop: () => transport.call<{ ok: boolean }>('microphone.stop'),
      getState: () => microphoneState,
      onLevel: (cb) => transport.onEvent('microphoneLevel', (p) => cb(p as OgvSdkMicrophoneLevel)),
      onStateChange: (cb) =>
        transport.onEvent('microphoneState', (p) => cb((p as { state: OgvSdkMicrophoneState }).state)),
    },
    permissions: {
      list: () => Array.from(grantedPerms),
      has: (perm) => grantedPerms.has(perm),
      request: async (perm) => {
        const granted = await transport.call<boolean>('permissions.request', {
          permission: perm,
        });
        if (granted) grantedPerms.add(perm);
        return granted;
      },
    },
  };
}

export function createMessagePortTransport(options: {
  port: MessagePort;
  sessionId: string;
  appId: string;
  nonce: string;
  channel?: string;
}): OgvSdkTransport {
  const channel = options.channel ?? OGV_RPC_CHANNEL;
  const pending = new Map<
    string,
    { resolve: (v: unknown) => void; reject: (err: Error) => void }
  >();
  const eventListeners = new Map<string, Set<(payload: unknown) => void>>();
  let seq = 0;

  options.port.onmessage = (event) => {
    const data = event.data as {
      channel?: string;
      type?: string;
      event?: string;
      payload?: unknown;
      id?: string;
      ok?: boolean;
      result?: unknown;
      error?: { code?: string; message?: string };
    } | null;
    if (!data || data.channel !== channel) return;
    if (data.type === 'event' && data.event) {
      const set = eventListeners.get(data.event);
      if (set) {
        for (const fn of set) fn(data.payload);
      }
      return;
    }
    if (data.id && pending.has(data.id)) {
      const entry = pending.get(data.id)!;
      pending.delete(data.id);
      if (data.ok) entry.resolve(data.result);
      else entry.reject(new Error(data.error?.message ?? 'OGV RPC error'));
    }
  };

  return {
    call<T = unknown>(method: string, params?: Record<string, unknown>): Promise<T> {
      seq += 1;
      const id = `${options.sessionId}:${seq}`;
      return new Promise<T>((resolve, reject) => {
        pending.set(id, {
          resolve: (v) => resolve(v as T),
          reject,
        });
        options.port.postMessage({
          channel,
          sessionId: options.sessionId,
          appId: options.appId,
          nonce: options.nonce,
          id,
          method,
          params: params ?? {},
        });
      });
    },
    onEvent(event: string, listener: (payload: unknown) => void) {
      let set = eventListeners.get(event);
      if (!set) {
        set = new Set();
        eventListeners.set(event, set);
      }
      set.add(listener);
      return () => {
        set?.delete(listener);
      };
    },
  };
}

export function getOgvSdk(): OgvSdk {
  if (typeof window !== 'undefined') {
    const w = window as unknown as { OGV?: OgvSdk };
    if (w.OGV) return w.OGV;
  }
  throw new Error(
    'window.OGV não está disponível. Este código precisa ser executado dentro do OGV Runtime.'
  );
}
