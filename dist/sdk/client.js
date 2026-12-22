import { OGV_RPC_CHANNEL, OGV_RUNTIME_VERSION, OGV_SDK_VERSION } from '../constants.js';
export function createOgvSdkClient(transport, config = {}) {
    const runtimeVersion = config.runtimeVersion ?? OGV_RUNTIME_VERSION;
    const sdkVersion = config.sdkVersion ?? OGV_SDK_VERSION;
    const grantedPerms = new Set(config.permissions ?? []);
    let activeMethod = config.initialInputMethod ?? 'mouse';
    let volume = config.initialVolume ?? 1;
    let muted = config.initialMuted ?? false;
    let offline = config.offline ?? false;
    const reducedMotion = config.reducedMotion ?? false;
    transport.onEvent('inputMethod', (payload) => {
        const method = payload?.method;
        if (method)
            activeMethod = method;
    });
    transport.onEvent('volumeChange', (payload) => {
        const state = payload;
        if (typeof state?.volume === 'number')
            volume = state.volume;
        if (typeof state?.muted === 'boolean')
            muted = state.muted;
    });
    transport.onEvent('offlineChange', (payload) => {
        offline = Boolean(payload?.offline);
    });
    transport.onEvent('permissionGranted', (payload) => {
        const perm = payload?.permission;
        if (perm)
            grantedPerms.add(perm);
    });
    return {
        version: sdkVersion,
        system: {
            getInfo: () => transport.call('system.getInfo'),
            getVersion: () => ({ runtime: runtimeVersion, sdk: sdkVersion }),
            getAssetUrl: (assetPath) => transport.getAssetUrl?.(assetPath) ?? null,
            readAsset: (assetPath) => transport.readAsset ? transport.readAsset(assetPath) : Promise.resolve(null),
            isOffline: () => offline,
        },
        lifecycle: {
            ready: () => transport.call('lifecycle.ready'),
            onPause: (cb) => transport.onEvent('pause', () => cb()),
            onResume: (cb) => transport.onEvent('resume', () => cb()),
            onBeforeExit: (cb) => transport.onEvent('beforeExit', () => cb()),
            onResize: (cb) => transport.onEvent('resize', (p) => cb(p)),
            requestExit: () => transport.call('lifecycle.requestExit'),
            reportError: (message, detail) => transport.call('lifecycle.reportError', {
                message,
                ...(detail ? { detail } : {}),
            }),
        },
        input: {
            getActiveMethod: () => activeMethod,
            onMethodChange: (cb) => transport.onEvent('inputMethod', (p) => {
                const method = p?.method;
                if (method)
                    cb(method);
            }),
            getGamepads: () => transport.call('input.getGamepads'),
            onGamepadAction: (cb) => transport.onEvent('gamepadAction', (p) => cb(p)),
            rumble: (durationMs, intensity = 0.6, index = 0) => transport.call('input.rumble', { durationMs, intensity, index }),
            getBindings: () => transport.call('input.getBindings'),
        },
        storage: {
            get: (key) => transport.call('storage.get', { key }),
            set: (key, value) => transport.call('storage.set', { key, value }),
            remove: (key) => transport.call('storage.remove', { key }),
            clear: () => transport.call('storage.clear'),
            keys: () => transport.call('storage.keys'),
            getQuota: () => transport.call('storage.getQuota'),
        },
        saves: {
            saveSlot: (slot, data, meta = null) => transport.call('saves.saveSlot', {
                slot,
                data,
                meta,
            }),
            loadSlot: (slot) => transport.call('saves.loadSlot', { slot }),
            listSlots: () => transport.call('saves.listSlots'),
            deleteSlot: (slot) => transport.call('saves.deleteSlot', { slot }),
        },
        display: {
            getViewport: () => transport.call('display.getViewport'),
            requestFullscreen: () => transport.call('display.requestFullscreen'),
            exitFullscreen: () => transport.call('display.exitFullscreen'),
            getSafeArea: () => transport.call('display.getSafeArea'),
            isReducedMotion: () => reducedMotion,
        },
        audio: {
            getVolume: () => volume,
            isMuted: () => muted,
            onVolumeChange: (cb) => transport.onEvent('volumeChange', (p) => {
                cb(p);
            }),
        },
        keyboard: {
            requestInput: (options) => transport.call('keyboard.requestInput', (options ?? {})),
            dismiss: () => transport.call('keyboard.dismiss'),
        },
        notifications: {
            show: (options) => transport.call('notifications.show', options),
        },
        achievements: {
            unlock: (id, title, description) => transport.call('achievements.unlock', { id, title, description }),
            list: () => transport.call('achievements.list'),
            isUnlocked: (id) => transport.call('achievements.isUnlocked', { id }),
        },
        permissions: {
            list: () => Array.from(grantedPerms),
            has: (perm) => grantedPerms.has(perm),
            request: async (perm) => {
                const granted = await transport.call('permissions.request', {
                    permission: perm,
                });
                if (granted)
                    grantedPerms.add(perm);
                return granted;
            },
        },
    };
}
export function createMessagePortTransport(options) {
    const channel = options.channel ?? OGV_RPC_CHANNEL;
    const pending = new Map();
    const eventListeners = new Map();
    let seq = 0;
    options.port.onmessage = (event) => {
        const data = event.data;
        if (!data || data.channel !== channel)
            return;
        if (data.type === 'event' && data.event) {
            const set = eventListeners.get(data.event);
            if (set) {
                for (const fn of set)
                    fn(data.payload);
            }
            return;
        }
        if (data.id && pending.has(data.id)) {
            const entry = pending.get(data.id);
            pending.delete(data.id);
            if (data.ok)
                entry.resolve(data.result);
            else
                entry.reject(new Error(data.error?.message ?? 'OGV RPC error'));
        }
    };
    return {
        call(method, params) {
            seq += 1;
            const id = `${options.sessionId}:${seq}`;
            return new Promise((resolve, reject) => {
                pending.set(id, {
                    resolve: (v) => resolve(v),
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
        onEvent(event, listener) {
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
export function getOgvSdk() {
    if (typeof window !== 'undefined') {
        const w = window;
        if (w.OGV)
            return w.OGV;
    }
    throw new Error('window.OGV não está disponível. Este código precisa ser executado dentro do OGV Runtime.');
}
