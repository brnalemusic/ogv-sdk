import {
  MAX_APP_STORAGE_BYTES,
  MAX_BOOT_TIMEOUT_MS,
  MAX_SAVE_SLOTS_PER_APP,
  MAX_SESSION_LOGS,
  OGV_MAX_SAVE_BACKUPS_PER_APP,
  OGV_RPC_CHANNEL,
  OGV_RUNTIME_VERSION,
  OGV_SDK_VERSION,
} from '../constants.js';

const META_SCHEMA_KEY = '__ogv_meta__:schemaVersion';
const BACKUP_PREFIX = '__ogv_backup__:';
import {
  OgvRpcFirewall,
  type OgvRpcRequestEnvelope,
  type OgvRpcResponseEnvelope,
} from '../security/rpc.js';
import type { OgvMicrophoneHost } from '../microphone/monitor.js';
import type {
  OgvInputMethod,
  OgvManifestV1,
  OgvMicrophoneLevel,
  OgvMicrophoneState,
  OgvPermission,
  OgvRuntimeState,
  OgvSessionDescriptor,
  OgvSessionLogEntry,
} from '../types.js';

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
  onKeyboardRequest?: (
    sessionId: string,
    options: { initialValue?: string; placeholder?: string; maxLength?: number; multiline?: boolean }
  ) => Promise<{ submitted: boolean; value: string }>;
  onKeyboardDismiss?: (sessionId: string) => void;
  onNotification?: (
    sessionId: string,
    payload: { title: string; body?: string; level?: 'info' | 'success' | 'warning' }
  ) => Promise<boolean>;
  onPermissionRequest?: (
    sessionId: string,
    appId: string,
    permission: OgvPermission
  ) => Promise<boolean>;
  onRequestFullscreen?: () => Promise<boolean>;
  onExitFullscreen?: () => Promise<boolean>;
  getViewport?: () => { width: number; height: number; dpr: number; orientation: 'landscape' | 'portrait' };
  getSafeArea?: () => { top: number; right: number; bottom: number; left: number };
  getGamepads?: () => Array<{ index: number; id: string; buttons: number[]; axes: number[] }>;
  rumble?: (index: number, durationMs: number, intensity: number) => Promise<boolean>;
  getActiveInputMethod?: () => OgvInputMethod;
  getAudioState?: () => { volume: number; muted: boolean };
  isReducedMotion?: () => boolean;
  isOffline?: () => boolean;
  /** Opens the microphone in the console page. Without it, `microphone.start` answers `unavailable`. */
  microphone?: OgvMicrophoneHost;
}

/** The player is asked at most twice per session. */
const MAX_MICROPHONE_REFUSALS = 2;
const MIN_MICROPHONE_LEVEL_INTERVAL_MS = 25;

class InMemoryIsolatedStorage implements OgvSessionHostStorage {
  private map = new Map<string, string>();
  private key(appId: string, k: string): string {
    return `${appId}::${k}`;
  }
  async get(appId: string, k: string) {
    return this.map.get(this.key(appId, k)) ?? null;
  }
  async set(appId: string, k: string, v: string) {
    this.map.set(this.key(appId, k), v);
  }
  async remove(appId: string, k: string) {
    this.map.delete(this.key(appId, k));
  }
  async clear(appId: string) {
    const prefix = `${appId}::`;
    for (const k of Array.from(this.map.keys())) {
      if (k.startsWith(prefix)) this.map.delete(k);
    }
  }
  async keys(appId: string) {
    const prefix = `${appId}::`;
    return Array.from(this.map.keys())
      .filter((k) => k.startsWith(prefix))
      .map((k) => k.slice(prefix.length))
      .sort();
  }
  async getUsageBytes(appId: string) {
    const enc = new TextEncoder();
    let total = 0;
    const keys = await this.keys(appId);
    for (const k of keys) {
      const v = this.map.get(this.key(appId, k)) ?? '';
      total += enc.encode(k).byteLength + enc.encode(v).byteLength;
    }
    return total;
  }
}

const VALID_STATE_TRANSITIONS: Readonly<Record<OgvRuntimeState, readonly OgvRuntimeState[]>> = {
  installed: ['initializing'],
  initializing: ['running', 'terminating', 'terminated', 'failed'],
  running: ['background', 'suspended', 'terminating', 'terminated', 'failed'],
  background: ['running', 'suspended', 'terminating', 'terminated', 'failed'],
  suspended: ['running', 'background', 'terminating', 'terminated', 'failed'],
  terminating: ['terminated', 'failed'],
  terminated: [],
  failed: ['terminating', 'terminated'],
};

/** Only these three numbers cross to the game, in steps of 0.01: too coarse to carry speech. */
function cleanMicrophoneLevel(raw: OgvMicrophoneLevel): OgvMicrophoneLevel {
  const clean = (value: number) => (Number.isFinite(value) ? Math.round(Math.min(1, Math.max(0, value)) * 100) / 100 : 0);
  return { level: clean(raw.level), voice: clean(raw.voice), peak: clean(raw.peak) };
}

export interface OgvRuntimeSessionRecord {
  descriptor: OgvSessionDescriptor;
  manifest: OgvManifestV1;
  nonce: string;
  firewall: OgvRpcFirewall;
  bootTimer: ReturnType<typeof setTimeout> | null;
  port: MessagePort | null;
  /** Answer of the player in this session. The permission of the installation is not enough to listen. */
  microphoneConsent: boolean;
  microphoneRefusals: number;
  /** Changes on every start and stop, so late answers of an old request are ignored. */
  microphoneRun: number;
  microphoneStart: Promise<OgvMicrophoneState> | null;
}

function generateId(prefix: string): string {
  const randomBytes = new Uint8Array(12);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(randomBytes);
  } else {
    for (let i = 0; i < randomBytes.length; i += 1) {
      randomBytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(randomBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `${prefix}_${hex}`;
}

export class OgvSessionManager {
  private sessions = new Map<string, OgvRuntimeSessionRecord>();
  private storage: OgvSessionHostStorage;
  private callbacks: OgvSessionHostCallbacks;
  private bootTimeoutMs: number;

  constructor(callbacks?: OgvSessionHostCallbacks, bootTimeoutMs = MAX_BOOT_TIMEOUT_MS) {
    this.callbacks = callbacks ?? {};
    this.storage = callbacks?.storage ?? new InMemoryIsolatedStorage();
    this.bootTimeoutMs = bootTimeoutMs;
  }

  createSession(
    manifest: OgvManifestV1,
    grantedPermissions: readonly OgvPermission[]
  ): OgvRuntimeSessionRecord {
    const now = new Date().toISOString();
    const sessionId = generateId('ogv_sess');
    const nonce = generateId('ogv_nonce');

    const descriptor: OgvSessionDescriptor = {
      sessionId,
      appId: manifest.id,
      version: manifest.version,
      name: manifest.name,
      type: manifest.type,
      state: 'initializing',
      startedAt: now,
      updatedAt: now,
      endedAt: null,
      lastError: null,
      activeInputMethod: this.callbacks.getActiveInputMethod?.() ?? 'mouse',
      grantedPermissions: [...grantedPermissions],
      microphone: 'off',
      logs: [],
    };

    const firewall = new OgvRpcFirewall({
      sessionId,
      appId: manifest.id,
      nonce,
      grantedPermissions,
    });

    const record: OgvRuntimeSessionRecord = {
      descriptor,
      manifest,
      nonce,
      firewall,
      bootTimer: null,
      port: null,
      microphoneConsent: false,
      microphoneRefusals: 0,
      microphoneRun: 0,
      microphoneStart: null,
    };

    record.bootTimer = setTimeout(() => {
      if (record.descriptor.state === 'initializing') {
        this.appendLog(
          sessionId,
          'error',
          'runtime',
          `Tempo limite de inicialização excedido (${this.bootTimeoutMs}ms).`
        );
        this.transitionState(
          sessionId,
          'failed',
          `O aplicativo não sinalizou OGV.lifecycle.ready() em ${this.bootTimeoutMs}ms.`
        );
      }
    }, this.bootTimeoutMs);

    this.sessions.set(sessionId, record);
    this.appendLog(sessionId, 'info', 'runtime', `Sessão criada para ${manifest.id}@${manifest.version}.`);
    this.callbacks.onStateChange?.(this.cloneDescriptor(descriptor));
    return record;
  }

  attachPort(sessionId: string, port: MessagePort): void {
    const record = this.sessions.get(sessionId);
    if (!record) return;
    record.port = port;
    port.onmessage = (event) => {
      void this.handleRawMessage(sessionId, event.data).then((response) => {
        if (response && record.port === port) {
          try {
            port.postMessage(response);
          } catch {
            // Port closed
          }
        }
      });
    };
  }

  getSession(sessionId: string): OgvSessionDescriptor | null {
    const record = this.sessions.get(sessionId);
    return record ? this.cloneDescriptor(record.descriptor) : null;
  }

  listSessions(): OgvSessionDescriptor[] {
    return Array.from(this.sessions.values()).map((r) => this.cloneDescriptor(r.descriptor));
  }

  transitionState(
    sessionId: string,
    next: OgvRuntimeState,
    errorMessage?: string
  ): boolean {
    const record = this.sessions.get(sessionId);
    if (!record) return false;
    const current = record.descriptor.state;
    if (current === next) return true;
    const allowed = VALID_STATE_TRANSITIONS[current] ?? [];
    if (!allowed.includes(next)) return false;

    // Paused, minimized, closed or failed: the console stops listening before anything else.
    if (next !== 'running') this.stopMicrophone(sessionId);

    record.descriptor.state = next;
    record.descriptor.updatedAt = new Date().toISOString();
    if (errorMessage) record.descriptor.lastError = errorMessage;

    if (next === 'running' && record.bootTimer) {
      clearTimeout(record.bootTimer);
      record.bootTimer = null;
    }

    if (next === 'terminated' || next === 'failed') {
      if (record.bootTimer) {
        clearTimeout(record.bootTimer);
        record.bootTimer = null;
      }
      record.descriptor.endedAt = new Date().toISOString();
      if (record.port) {
        try {
          record.port.close();
        } catch {
          // ignore
        }
        record.port = null;
      }
    }

    this.callbacks.onStateChange?.(this.cloneDescriptor(record.descriptor));
    return true;
  }

  emitEvent(sessionId: string, eventName: string, payload?: unknown): void {
    const record = this.sessions.get(sessionId);
    if (!record || !record.port) return;
    if (eventName === 'inputMethod' && payload && typeof payload === 'object') {
      const m = (payload as { method?: OgvInputMethod }).method;
      if (m) record.descriptor.activeInputMethod = m;
    }
    try {
      record.port.postMessage({
        channel: OGV_RPC_CHANNEL,
        type: 'event',
        event: eventName,
        payload,
      });
    } catch {
      // ignore closed port
    }
  }

  pauseSession(sessionId: string): boolean {
    const ok = this.transitionState(sessionId, 'suspended');
    if (ok) {
      this.emitEvent(sessionId, 'pause');
      this.appendLog(sessionId, 'info', 'runtime', 'Sessão suspensa cooperativamente.');
    }
    return ok;
  }

  resumeSession(sessionId: string): boolean {
    const ok = this.transitionState(sessionId, 'running');
    if (ok) {
      this.emitEvent(sessionId, 'resume');
      this.appendLog(sessionId, 'info', 'runtime', 'Sessão retomada.');
    }
    return ok;
  }

  terminateSession(sessionId: string): boolean {
    const record = this.sessions.get(sessionId);
    if (!record) return false;
    this.emitEvent(sessionId, 'beforeExit');
    this.transitionState(sessionId, 'terminating');
    const done = this.transitionState(sessionId, 'terminated');
    this.appendLog(sessionId, 'info', 'runtime', 'Sessão encerrada.');
    return done;
  }

  /** Closes the capture. The answer of the player is kept, so the game may start again after a pause. */
  stopMicrophone(sessionId: string): void {
    const record = this.sessions.get(sessionId);
    if (!record) return;
    const { microphone } = record.descriptor;
    record.microphoneRun += 1;
    record.microphoneStart = null;
    if (microphone !== 'active' && microphone !== 'requesting') return;
    this.callbacks.microphone?.stop();
    this.setMicrophoneState(record, 'off');
  }

  /** The player turned it off in the console. The game cannot ask again until it is opened again. */
  revokeMicrophone(sessionId: string): void {
    const record = this.sessions.get(sessionId);
    if (!record) return;
    this.stopMicrophone(sessionId);
    record.microphoneConsent = false;
    record.microphoneRefusals = MAX_MICROPHONE_REFUSALS;
    this.setMicrophoneState(record, 'denied');
  }

  private setMicrophoneState(record: OgvRuntimeSessionRecord, state: OgvMicrophoneState): OgvMicrophoneState {
    const { descriptor } = record;
    if (descriptor.microphone === state) return state;
    descriptor.microphone = state;
    this.emitEvent(descriptor.sessionId, 'microphoneState', { state });
    this.appendLog(descriptor.sessionId, 'info', 'runtime', `Microfone: ${state}.`);
    this.callbacks.onStateChange?.(this.cloneDescriptor(descriptor));
    return state;
  }

  private startMicrophone(record: OgvRuntimeSessionRecord, sensitivity: unknown): Promise<OgvMicrophoneState> {
    if (record.microphoneStart) return record.microphoneStart;
    if (record.descriptor.microphone === 'active') return Promise.resolve('active');
    if (record.descriptor.state !== 'running') return Promise.resolve('off');
    const host = this.callbacks.microphone;
    if (!host) return Promise.resolve(this.setMicrophoneState(record, 'unavailable'));
    record.microphoneRun += 1;
    const run = record.microphoneRun;
    const value = typeof sensitivity === 'number' && Number.isFinite(sensitivity) ? Math.min(1, Math.max(0, sensitivity)) : 0.5;
    const start = this.openMicrophone(record, host, run, value).finally(() => {
      if (record.microphoneRun === run) record.microphoneStart = null;
    });
    record.microphoneStart = start;
    return start;
  }

  private async openMicrophone(
    record: OgvRuntimeSessionRecord,
    host: OgvMicrophoneHost,
    run: number,
    sensitivity: number
  ): Promise<OgvMicrophoneState> {
    const { sessionId } = record.descriptor;
    const current = () => record.microphoneRun === run;
    if (!record.microphoneConsent) {
      if (record.microphoneRefusals >= MAX_MICROPHONE_REFUSALS) return this.setMicrophoneState(record, 'denied');
      this.setMicrophoneState(record, 'requesting');
      const allowed =
        (await this.callbacks.onPermissionRequest?.(sessionId, record.manifest.id, 'microphone').catch(() => false)) ?? false;
      if (!allowed) record.microphoneRefusals += 1;
      // Paused, closed or turned off while the question was open: that answer no longer counts.
      if (!current()) return 'off';
      if (!allowed) return this.setMicrophoneState(record, 'denied');
      record.microphoneConsent = true;
    }
    this.setMicrophoneState(record, 'requesting');
    // One device, one listener.
    for (const other of this.sessions.keys()) if (other !== sessionId) this.stopMicrophone(other);

    let last = 0;
    const state = await host
      .start(
        { sensitivity },
        (level) => {
          const now = Date.now();
          if (!current() || record.descriptor.state !== 'running' || now - last < MIN_MICROPHONE_LEVEL_INTERVAL_MS) return;
          last = now;
          this.emitEvent(sessionId, 'microphoneLevel', cleanMicrophoneLevel(level));
        },
        (end) => {
          if (current()) this.setMicrophoneState(record, end);
        }
      )
      .catch((): OgvMicrophoneState => 'unavailable');
    return current() ? this.setMicrophoneState(record, state) : 'off';
  }

  appendLog(
    sessionId: string,
    level: OgvSessionLogEntry['level'],
    source: OgvSessionLogEntry['source'],
    message: string,
    detail?: string
  ): void {
    const record = this.sessions.get(sessionId);
    if (!record) return;
    const entry: OgvSessionLogEntry = {
      id: generateId('log'),
      level,
      source,
      message: message.slice(0, 1000),
      ...(detail ? { detail: detail.slice(0, 1000) } : {}),
      timestamp: new Date().toISOString(),
    };
    record.descriptor.logs.push(entry);
    if (record.descriptor.logs.length > MAX_SESSION_LOGS) {
      record.descriptor.logs.shift();
    }
    record.descriptor.updatedAt = entry.timestamp;
    this.callbacks.onLog?.(sessionId, entry);
  }

  async handleRawMessage(
    sessionId: string,
    raw: unknown
  ): Promise<OgvRpcResponseEnvelope | null> {
    const record = this.sessions.get(sessionId);
    if (!record) return null;

    const validation = record.firewall.validate(raw);
    const id =
      raw && typeof raw === 'object' && typeof (raw as { id?: unknown }).id === 'string'
        ? (raw as { id: string }).id
        : 'unknown';

    if (!validation.ok || !validation.request) {
      this.appendLog(
        sessionId,
        'warn',
        'rpc',
        `Chamada RPC rejeitada: ${validation.error?.code} — ${validation.error?.message}`
      );
      return {
        channel: OGV_RPC_CHANNEL,
        id,
        ok: false,
        error: validation.error ?? {
          code: 'RPC_REJECTED',
          message: 'Chamada RPC rejeitada.',
        },
      };
    }

    try {
      const result = await this.dispatchRpc(record, validation.request);
      return {
        channel: OGV_RPC_CHANNEL,
        id: validation.request.id,
        ok: true,
        result,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.appendLog(sessionId, 'error', 'sdk', `Erro em ${validation.request.method}: ${msg}`);
      return {
        channel: OGV_RPC_CHANNEL,
        id: validation.request.id,
        ok: false,
        error: { code: 'RPC_HANDLER_ERROR', message: msg },
      };
    }
  }

  private async dispatchRpc(
    record: OgvRuntimeSessionRecord,
    req: OgvRpcRequestEnvelope
  ): Promise<unknown> {
    const appId = record.manifest.id;
    const p = req.params ?? {};

    switch (req.method) {
      case 'system.getInfo':
        return {
          runtimeVersion: OGV_RUNTIME_VERSION,
          sdkVersion: OGV_SDK_VERSION,
          appId: record.manifest.id,
          appVersion: record.manifest.version,
          appType: record.manifest.type,
          platform: 'web',
          offline: this.callbacks.isOffline?.() ?? false,
          reducedMotion: this.callbacks.isReducedMotion?.() ?? false,
        };
      case 'system.isOffline':
        return this.callbacks.isOffline?.() ?? false;
      case 'lifecycle.ready':
        if (record.descriptor.state === 'initializing') {
          this.transitionState(record.descriptor.sessionId, 'running');
          this.appendLog(record.descriptor.sessionId, 'info', 'app', 'Aplicativo sinalizou ready().');
        }
        return { ok: true };
      case 'lifecycle.requestExit':
        this.callbacks.onRequestExit?.(record.descriptor.sessionId);
        return { ok: true };
      case 'lifecycle.reportError':
        this.appendLog(
          record.descriptor.sessionId,
          'error',
          'app',
          String(p.message ?? 'Erro reportado pelo aplicativo.'),
          typeof p.detail === 'string' ? p.detail : undefined
        );
        return { ok: true };
      case 'input.getActiveMethod':
        return this.callbacks.getActiveInputMethod?.() ?? record.descriptor.activeInputMethod;
      case 'input.getGamepads':
        return this.callbacks.getGamepads?.() ?? [];
      case 'input.rumble': {
        const idx = typeof p.index === 'number' ? p.index : 0;
        const duration = typeof p.durationMs === 'number' ? p.durationMs : 120;
        const intensity = typeof p.intensity === 'number' ? p.intensity : 0.6;
        return this.callbacks.rumble
          ? this.callbacks.rumble(idx, duration, intensity)
          : false;
      }
      case 'input.getBindings':
        return {
          confirm: ['Enter', 'Space', 'GamepadA'],
          cancel: ['Escape', 'Backspace', 'GamepadB'],
          menu: ['Tab', 'GamepadStart'],
          up: ['ArrowUp', 'KeyW', 'GamepadUp'],
          down: ['ArrowDown', 'KeyS', 'GamepadDown'],
          left: ['ArrowLeft', 'KeyA', 'GamepadLeft'],
          right: ['ArrowRight', 'KeyD', 'GamepadRight'],
        };
      case 'storage.get':
        return this.storage.get(appId, String(p.key ?? ''));
      case 'storage.set': {
        const key = String(p.key ?? '').slice(0, 128);
        const value = String(p.value ?? '');
        if (!key) throw new Error('Chave de armazenamento vazia.');
        const currentUsage = await this.storage.getUsageBytes(appId);
        const addBytes = new TextEncoder().encode(key).byteLength + new TextEncoder().encode(value).byteLength;
        if (currentUsage + addBytes > MAX_APP_STORAGE_BYTES) {
          throw new Error(`Cota de armazenamento do aplicativo excedida (${MAX_APP_STORAGE_BYTES} bytes).`);
        }
        await this.storage.set(appId, key, value);
        return { ok: true };
      }
      case 'storage.remove':
        await this.storage.remove(appId, String(p.key ?? ''));
        return { ok: true };
      case 'storage.clear': {
        // Clear app KV, saves and achievements while preserving recovery backups
        const allKeys = await this.storage.keys(appId);
        for (const k of allKeys) {
          if (!k.startsWith(BACKUP_PREFIX)) {
            await this.storage.remove(appId, k);
          }
        }
        return { ok: true };
      }
      case 'storage.keys': {
        const allKeys = await this.storage.keys(appId);
        return allKeys.filter(
          (k) =>
            !k.startsWith('__ogv_save__:') &&
            !k.startsWith('__ogv_ach__:') &&
            !k.startsWith('__ogv_meta__:') &&
            !k.startsWith(BACKUP_PREFIX)
        );
      }
      case 'storage.getQuota': {
        const usageBytes = await this.storage.getUsageBytes(appId);
        return { usageBytes, quotaBytes: MAX_APP_STORAGE_BYTES };
      }
      case 'saves.saveSlot': {
        const slot = String(p.slot ?? '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
        if (!slot) throw new Error('Nome de slot de save inválido.');
        const existingKeys = await this.storage.keys(appId);
        const saveKeys = existingKeys.filter((k) => k.startsWith('__ogv_save__:'));
        const storageKey = `__ogv_save__:${slot}`;
        if (!saveKeys.includes(storageKey) && saveKeys.length >= MAX_SAVE_SLOTS_PER_APP) {
          throw new Error(`Máximo de ${MAX_SAVE_SLOTS_PER_APP} slots de save atingido.`);
        }
        const payload = JSON.stringify({
          slot,
          data: p.data ?? null,
          meta: p.meta ?? null,
          savedAt: new Date().toISOString(),
        });
        await this.storage.set(appId, storageKey, payload);
        return { ok: true, slot };
      }
      case 'saves.loadSlot': {
        const slot = String(p.slot ?? '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
        const raw = await this.storage.get(appId, `__ogv_save__:${slot}`);
        return raw ? JSON.parse(raw) : null;
      }
      case 'saves.listSlots': {
        const keys = (await this.storage.keys(appId)).filter((k) =>
          k.startsWith('__ogv_save__:')
        );
        const slots = [];
        for (const k of keys) {
          const raw = await this.storage.get(appId, k);
          if (raw) {
            const parsed = JSON.parse(raw) as { slot: string; savedAt: string; meta?: unknown };
            slots.push({ slot: parsed.slot, savedAt: parsed.savedAt, meta: parsed.meta ?? null });
          }
        }
        return slots;
      }
      case 'saves.deleteSlot': {
        const slot = String(p.slot ?? '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
        await this.storage.remove(appId, `__ogv_save__:${slot}`);
        return { ok: true };
      }
      case 'saves.getSchemaVersion': {
        const raw = await this.storage.get(appId, META_SCHEMA_KEY);
        const parsed = raw ? Number.parseInt(raw, 10) : 1;
        return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : 1;
      }
      case 'saves.setSchemaVersion': {
        const v = Number(p.version);
        if (!Number.isSafeInteger(v) || v < 1 || v > 10_000) {
          throw new Error('schemaVersion deve ser um número inteiro entre 1 e 10000.');
        }
        await this.storage.set(appId, META_SCHEMA_KEY, String(v));
        return { ok: true, schemaVersion: v };
      }
      case 'saves.createBackup': {
        const allKeys = await this.storage.keys(appId);
        const dataKeys = allKeys.filter((k) => !k.startsWith(BACKUP_PREFIX));
        const entries: Record<string, string> = {};
        for (const k of dataKeys) {
          const val = await this.storage.get(appId, k);
          if (val !== null) entries[k] = val;
        }
        const rawVer = await this.storage.get(appId, META_SCHEMA_KEY);
        const schemaVersion = rawVer ? Math.max(1, Number.parseInt(rawVer, 10) || 1) : 1;
        const backupId = generateId('bak');
        const createdAt = new Date().toISOString();
        const label = typeof p.label === 'string' && p.label.trim() ? p.label.trim().slice(0, 80) : null;
        const snapshot = JSON.stringify({
          backupId,
          label,
          schemaVersion,
          entryCount: Object.keys(entries).length,
          createdAt,
          entries,
        });
        const currentUsage = await this.storage.getUsageBytes(appId);
        const addBytes = new TextEncoder().encode(snapshot).byteLength;
        if (currentUsage + addBytes > MAX_APP_STORAGE_BYTES * 2) {
          throw new Error('Cota de armazenamento insuficiente para criar backup de segurança.');
        }
        await this.storage.set(appId, `${BACKUP_PREFIX}${backupId}`, snapshot);

        // Prune oldest backups beyond OGV_MAX_SAVE_BACKUPS_PER_APP
        const backupKeys = (await this.storage.keys(appId)).filter((k) =>
          k.startsWith(BACKUP_PREFIX)
        );
        if (backupKeys.length > OGV_MAX_SAVE_BACKUPS_PER_APP) {
          const metas: Array<{ key: string; createdAt: string }> = [];
          for (const bk of backupKeys) {
            const raw = await this.storage.get(appId, bk);
            if (!raw) continue;
            try {
              const parsed = JSON.parse(raw) as { createdAt?: string };
              metas.push({ key: bk, createdAt: parsed.createdAt ?? '' });
            } catch {
              metas.push({ key: bk, createdAt: '' });
            }
          }
          metas.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          for (const old of metas.slice(OGV_MAX_SAVE_BACKUPS_PER_APP)) {
            await this.storage.remove(appId, old.key);
          }
        }

        return {
          backupId,
          label,
          schemaVersion,
          entryCount: Object.keys(entries).length,
          createdAt,
        };
      }
      case 'saves.listBackups': {
        const backupKeys = (await this.storage.keys(appId)).filter((k) =>
          k.startsWith(BACKUP_PREFIX)
        );
        const list: Array<{
          backupId: string;
          label: string | null;
          schemaVersion: number;
          entryCount: number;
          createdAt: string;
        }> = [];
        for (const bk of backupKeys) {
          const raw = await this.storage.get(appId, bk);
          if (!raw) continue;
          try {
            const parsed = JSON.parse(raw) as {
              backupId: string;
              label: string | null;
              schemaVersion: number;
              entryCount: number;
              createdAt: string;
            };
            list.push({
              backupId: parsed.backupId,
              label: parsed.label ?? null,
              schemaVersion: parsed.schemaVersion ?? 1,
              entryCount: parsed.entryCount ?? 0,
              createdAt: parsed.createdAt,
            });
          } catch {
            // ignore corrupted backup entry
          }
        }
        return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      }
      case 'saves.restoreBackup': {
        const backupId = String(p.backupId ?? '').replace(/[^a-zA-Z0-9_-]/g, '');
        if (!backupId) throw new Error('backupId inválido.');
        const raw = await this.storage.get(appId, `${BACKUP_PREFIX}${backupId}`);
        if (!raw) throw new Error('Backup não encontrado para este aplicativo.');
        const parsed = JSON.parse(raw) as {
          schemaVersion?: number;
          entries?: Record<string, string>;
        };
        const entries = parsed.entries ?? {};
        const currentKeys = await this.storage.keys(appId);
        for (const k of currentKeys) {
          if (!k.startsWith(BACKUP_PREFIX)) {
            await this.storage.remove(appId, k);
          }
        }
        let restoredEntries = 0;
        for (const [k, v] of Object.entries(entries)) {
          if (!k.startsWith(BACKUP_PREFIX)) {
            await this.storage.set(appId, k, String(v));
            restoredEntries += 1;
          }
        }
        const schemaVersion =
          typeof parsed.schemaVersion === 'number' && parsed.schemaVersion >= 1
            ? parsed.schemaVersion
            : 1;
        await this.storage.set(appId, META_SCHEMA_KEY, String(schemaVersion));
        return { ok: true, restoredEntries, schemaVersion };
      }
      case 'display.getViewport':
        return (
          this.callbacks.getViewport?.() ?? {
            width: 1280,
            height: 720,
            dpr: 1,
            orientation: 'landscape',
          }
        );
      case 'display.requestFullscreen':
        return this.callbacks.onRequestFullscreen
          ? this.callbacks.onRequestFullscreen()
          : false;
      case 'display.exitFullscreen':
        return this.callbacks.onExitFullscreen ? this.callbacks.onExitFullscreen() : false;
      case 'display.getSafeArea':
        return this.callbacks.getSafeArea?.() ?? { top: 0, right: 0, bottom: 0, left: 0 };
      case 'display.isReducedMotion':
        return this.callbacks.isReducedMotion?.() ?? false;
      case 'audio.getState':
        return this.callbacks.getAudioState?.() ?? { volume: 1, muted: false };
      case 'keyboard.requestInput':
        if (!this.callbacks.onKeyboardRequest) {
          return { submitted: false, value: String(p.initialValue ?? '') };
        }
        return this.callbacks.onKeyboardRequest(record.descriptor.sessionId, {
          initialValue: typeof p.initialValue === 'string' ? p.initialValue : '',
          placeholder: typeof p.placeholder === 'string' ? p.placeholder : '',
          maxLength: typeof p.maxLength === 'number' ? p.maxLength : 500,
          multiline: Boolean(p.multiline),
        });
      case 'keyboard.dismiss':
        this.callbacks.onKeyboardDismiss?.(record.descriptor.sessionId);
        return { ok: true };
      case 'notifications.show': {
        const title = String(p.title ?? '').trim().slice(0, 80);
        if (!title) throw new Error('Título da notificação é obrigatório.');
        const level: 'info' | 'success' | 'warning' =
          p.level === 'success' || p.level === 'warning' ? p.level : 'info';
        const payload = {
          title,
          body: typeof p.body === 'string' ? p.body.slice(0, 200) : undefined,
          level,
        };
        if (this.callbacks.onNotification) {
          await this.callbacks.onNotification(record.descriptor.sessionId, payload);
        }
        return { ok: true };
      }
      case 'achievements.unlock': {
        const id = String(p.id ?? '').replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 64);
        if (!id) throw new Error('ID de conquista inválido.');
        const key = `__ogv_ach__:${id}`;
        const existing = await this.storage.get(appId, key);
        if (existing) {
          return { unlocked: true, newlyUnlocked: false, achievement: JSON.parse(existing) };
        }
        const ach = {
          id,
          title: typeof p.title === 'string' ? p.title.slice(0, 80) : id,
          description: typeof p.description === 'string' ? p.description.slice(0, 200) : '',
          unlockedAt: new Date().toISOString(),
        };
        await this.storage.set(appId, key, JSON.stringify(ach));
        return { unlocked: true, newlyUnlocked: true, achievement: ach };
      }
      case 'achievements.list': {
        const keys = (await this.storage.keys(appId)).filter((k) =>
          k.startsWith('__ogv_ach__:')
        );
        const list = [];
        for (const k of keys) {
          const raw = await this.storage.get(appId, k);
          if (raw) list.push(JSON.parse(raw));
        }
        return list;
      }
      case 'achievements.isUnlocked': {
        const id = String(p.id ?? '').replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 64);
        const raw = await this.storage.get(appId, `__ogv_ach__:${id}`);
        return Boolean(raw);
      }
      case 'microphone.start':
        return this.startMicrophone(record, p.sensitivity);
      case 'microphone.stop':
        this.stopMicrophone(record.descriptor.sessionId);
        return { ok: true };
      case 'permissions.list':
        return record.firewall.listPermissions();
      case 'permissions.has':
        return record.firewall.hasPermission(String(p.permission ?? '') as OgvPermission);
      case 'permissions.request': {
        const perm = String(p.permission ?? '') as OgvPermission;
        if (record.firewall.hasPermission(perm)) return true;
        if (!record.manifest.permissions.includes(perm)) return false;
        // Same limit of microphone.start: the player is not asked over and over.
        if (perm === 'microphone' && record.microphoneRefusals >= MAX_MICROPHONE_REFUSALS) return false;
        const granted = this.callbacks.onPermissionRequest
          ? await this.callbacks.onPermissionRequest(record.descriptor.sessionId, appId, perm)
          : false;
        if (!granted && perm === 'microphone') record.microphoneRefusals += 1;
        if (granted) {
          record.firewall.grantPermission(perm);
          // The player has just answered about the microphone: do not ask twice in a row.
          if (perm === 'microphone' && record.microphoneRefusals < MAX_MICROPHONE_REFUSALS) record.microphoneConsent = true;
          record.descriptor.grantedPermissions = record.firewall.listPermissions();
          this.emitEvent(record.descriptor.sessionId, 'permissionGranted', { permission: perm });
        }
        return granted;
      }
      default:
        throw new Error(`Método não implementado: ${req.method}`);
    }
  }

  private cloneDescriptor(d: OgvSessionDescriptor): OgvSessionDescriptor {
    return {
      ...d,
      grantedPermissions: [...d.grantedPermissions],
      logs: [...d.logs],
    };
  }
}
