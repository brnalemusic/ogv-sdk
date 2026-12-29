/** Runs the real OGV Runtime session in Node, without a browser, to test how a game uses the SDK. */
import { createOgvSdkClient } from '../sdk/client.js';
import type { OgvSdk, OgvSdkGamepadAction, OgvSdkInputMethod, OgvSdkNotificationOptions } from '../sdk/types.js';
import { OGV_RPC_CHANNEL, OGV_RUNTIME_VERSION, OGV_SDK_VERSION } from '../constants.js';
import { OgvSessionManager, type OgvSessionHostStorage } from '../runtime/session-manager.js';
import type { OgvManifestV1, OgvPermission, OgvRuntimeState, OgvSessionLogEntry } from '../types.js';

export interface OgvTestRuntimeOptions {
  manifest?: Partial<OgvManifestV1>;
  /** Permissions already granted. By default, all the ones in the manifest. */
  granted?: readonly OgvPermission[];
  /** Files of the package, by path. */
  files?: Record<string, string | Uint8Array>;
  viewport?: { width: number; height: number };
  /** Answer of the player when the game asks for a permission. */
  onPermissionRequest?: (permission: OgvPermission) => boolean;
  /** false simulates a computer without a microphone. */
  microphone?: boolean;
  /** Text typed in the virtual keyboard, or null to cancel. */
  onKeyboardRequest?: (options: { initialValue?: string; placeholder?: string }) => string | null;
  /** Share it between two runtimes to test closing and opening the game again. */
  storage?: OgvSessionHostStorage;
}

export interface OgvTestRuntime {
  ogv: OgvSdk;
  readonly state: OgvRuntimeState;
  readonly logs: OgvSessionLogEntry[];
  readonly errors: OgvSessionLogEntry[];
  readonly notifications: OgvSdkNotificationOptions[];
  readonly exitRequested: boolean;
  pause(): void;
  resume(): void;
  close(): void;
  setVolume(volume: number, muted?: boolean): void;
  setInputMethod(method: OgvSdkInputMethod): void;
  /** Press and release, or only one of them. */
  gamepad(action: OgvSdkGamepadAction['action'], pressed?: boolean): void;
  resize(width: number, height: number): void;
  /** Delivers one reading of the microphone, if the game started it. */
  hear(level: { level: number; voice: number; peak: number }): void;
  /** The player turns the microphone off in the console. */
  revokeMicrophone(): void;
}

export function createTestStorage(): OgvSessionHostStorage {
  const data = new Map<string, string>();
  const encoder = new TextEncoder();
  return {
    get: async (_app, key) => data.get(key) ?? null,
    set: async (_app, key, value) => void data.set(key, value),
    remove: async (_app, key) => void data.delete(key),
    clear: async () => data.clear(),
    keys: async () => [...data.keys()].sort(),
    getUsageBytes: async () =>
      [...data].reduce((sum, [key, value]) => sum + encoder.encode(key).byteLength + encoder.encode(value).byteLength, 0),
  };
}

export function createTestRuntime(options: OgvTestRuntimeOptions = {}): OgvTestRuntime {
  const manifest = {
    schemaVersion: 1,
    id: 'test-game',
    name: 'Test Game',
    version: '1.0.0',
    type: 'game',
    entry: 'index.html',
    permissions: ['storage'],
    ...options.manifest,
  } as OgvManifestV1;
  const granted = options.granted ?? manifest.permissions;
  const notifications: OgvSdkNotificationOptions[] = [];
  let exitRequested = false;
  let size = options.viewport ?? { width: 1280, height: 720 };
  const viewport = () => ({ ...size, dpr: 1, orientation: size.width >= size.height ? ('landscape' as const) : ('portrait' as const) });
  const listeners = new Map<string, Set<(payload: unknown) => void>>();
  const files = new Map(
    Object.entries(options.files ?? {}).map(([name, content]) => [name, typeof content === 'string' ? new TextEncoder().encode(content) : content])
  );
  const normalize = (path: string) => path.trim().replace(/^(?:\.\/)+/, '').replace(/^\//, '').split(/[?#]/)[0];

  let listen: ((level: { level: number; voice: number; peak: number }) => void) | null = null;

  const manager = new OgvSessionManager({
    microphone:
      options.microphone === false
        ? undefined
        : {
            start: async (_options, onLevel) => {
              listen = onLevel;
              return 'active';
            },
            stop: () => {
              listen = null;
            },
          },
    storage: options.storage ?? createTestStorage(),
    onRequestExit: () => {
      exitRequested = true;
    },
    onNotification: async (_session, payload) => {
      notifications.push(payload);
      return true;
    },
    onPermissionRequest: async (_session, _app, permission) => options.onPermissionRequest?.(permission) ?? false,
    onKeyboardRequest: async (_session, request) => {
      const value = options.onKeyboardRequest?.(request) ?? null;
      return { submitted: value !== null, value: value ?? request.initialValue ?? '' };
    },
    getViewport: viewport,
  });
  const record = manager.createSession(manifest, granted);
  const { sessionId } = record.descriptor;
  // A test that never calls ready() must still be able to finish.
  (record.bootTimer as { unref?: () => void } | null)?.unref?.();
  // Events leave the session through its port, exactly as they do in the console.
  record.port = {
    postMessage: (message: { type?: string; event?: string; payload?: unknown }) => {
      if (message.type === 'event') for (const run of [...(listeners.get(message.event ?? '') ?? [])]) run(message.payload);
    },
    close() {},
  } as unknown as MessagePort;

  let sequence = 0;
  const ogv = createOgvSdkClient(
    {
      async call<T>(method: string, params?: Record<string, unknown>): Promise<T> {
        sequence += 1;
        const response = await manager.handleRawMessage(sessionId, {
          channel: OGV_RPC_CHANNEL,
          sessionId,
          appId: manifest.id,
          nonce: record.nonce,
          id: `${sessionId}:${sequence}`,
          method,
          params: structuredClone(params ?? {}),
        });
        if (!response?.ok) throw new Error(response?.error?.message ?? 'OGV RPC error');
        return structuredClone(response.result) as T;
      },
      onEvent(event, listener) {
        const set = listeners.get(event) ?? new Set();
        listeners.set(event, set.add(listener));
        return () => set.delete(listener);
      },
      getAssetUrl: (path) => (files.has(normalize(path)) ? `blob:ogv-test/${normalize(path)}` : null),
      readAsset: async (path) => files.get(normalize(path))?.slice() ?? null,
    },
    { runtimeVersion: OGV_RUNTIME_VERSION, sdkVersion: OGV_SDK_VERSION, permissions: granted }
  );
  const session = () => manager.getSession(sessionId)!;
  const emit = (event: string, payload?: unknown) => manager.emitEvent(sessionId, event, payload);
  return {
    ogv,
    get state() {
      return session().state;
    },
    get logs() {
      return session().logs;
    },
    get errors() {
      return session().logs.filter((entry) => entry.level === 'error');
    },
    notifications,
    get exitRequested() {
      return exitRequested;
    },
    pause: () => void manager.pauseSession(sessionId),
    resume: () => void manager.resumeSession(sessionId),
    close: () => void manager.terminateSession(sessionId),
    setVolume: (volume, muted = false) => emit('volumeChange', { volume, muted }),
    setInputMethod: (method) => emit('inputMethod', { method }),
    gamepad(action, pressed) {
      if (pressed !== false) emit('gamepadAction', { action, pressed: true, index: 0 });
      if (pressed !== true) emit('gamepadAction', { action, pressed: false, index: 0 });
    },
    hear: (level) => listen?.(level),
    revokeMicrophone: () => manager.revokeMicrophone(sessionId),
    resize(width, height) {
      size = { width, height };
      emit('resize', viewport());
    },
  };
}

export { openTestGame, type OgvTestGame, type OgvTestGameOptions } from './game.js';
