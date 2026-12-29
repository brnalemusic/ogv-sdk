import { OGV_RPC_CHANNEL, OGV_RUNTIME_VERSION, OGV_SDK_VERSION } from '../constants.js';
import { getMimeTypeForPath, normalizeArchivePath } from '../format/index.js';
import { buildSandboxCsp } from '../security/policy.js';
import type { OgvInputMethod, OgvManifestV1, OgvPermission } from '../types.js';

export interface SandboxBootstrapParams {
  manifest: OgvManifestV1;
  entryHtml: string;
  files: Map<string, Uint8Array>;
  sessionId: string;
  appId: string;
  nonce: string;
  grantedPermissions: readonly OgvPermission[];
  initialInputMethod?: OgvInputMethod;
  initialVolume?: number;
  initialMuted?: boolean;
  offline?: boolean;
  reducedMotion?: boolean;
  runtimeVersion?: string;
  sdkVersion?: string;
}

function escapeJsonForScript(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function inlineRelativeAssets(
  entryPath: string,
  html: string,
  files: Map<string, Uint8Array>
): string {
  const decoder = new TextDecoder('utf-8', { fatal: false });
  const baseDir = entryPath.includes('/')
    ? entryPath.slice(0, entryPath.lastIndexOf('/') + 1)
    : '';

  const resolveRel = (rawRef: string): string | null => {
    const trimmed = rawRef.trim();
    if (
      !trimmed ||
      trimmed.startsWith('data:') ||
      trimmed.startsWith('blob:') ||
      trimmed.startsWith('http://') ||
      trimmed.startsWith('https://') ||
      trimmed.startsWith('//')
    ) {
      return null;
    }
    const clean = trimmed.split(/[?#]/)[0];
    const joined = clean.startsWith('./')
      ? `${baseDir}${clean.slice(2)}`
      : `${baseDir}${clean}`;
    const norm = normalizeArchivePath(joined);
    return norm.ok ? norm.path : null;
  };

  // Inline local stylesheets
  let out = html.replace(
    /<link\b[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*\/?>/gi,
    (full, href: string) => {
      const key = resolveRel(href);
      if (!key) return full;
      const bytes = files.get(key);
      if (!bytes) return full;
      const css = decoder.decode(bytes);
      return `<style data-ogv-inline="${key}">${css}</style>`;
    }
  );

  // Also handle href before rel
  out = out.replace(
    /<link\b[^>]*href=["']([^"']+)["'][^>]*rel=["']stylesheet["'][^>]*\/?>/gi,
    (full, href: string) => {
      const key = resolveRel(href);
      if (!key) return full;
      const bytes = files.get(key);
      if (!bytes) return full;
      const css = decoder.decode(bytes);
      return `<style data-ogv-inline="${key}">${css}</style>`;
    }
  );

  // Child documents of the page itself: the parser creates them before any policy can look
  out = out.replace(/<(?=\/?(?:iframe|frame|frameset|object|embed)\b)/gi, '&lt;');

  // Inline local classic scripts (avoid external ogv-sdk.js since bootstrap injects live window.OGV)
  out = out.replace(
    /<script\b([^>]*)src=["']([^"']+)["']([^>]*)><\/script>/gi,
    (full, before: string, src: string, after: string) => {
      if (/ogv-sdk\.js$/i.test(src.trim())) {
        return `<!-- OGV SDK injected by runtime bootstrap -->`;
      }
      const key = resolveRel(src);
      if (!key) return full;
      const bytes = files.get(key);
      if (!bytes) return full;
      const js = decoder.decode(bytes).replace(/<\/(script)/gi, '<\\/$1');
      const attrs = `${before} ${after}`.trim();
      const typeAttr = /type=["']module["']/i.test(attrs) ? ' type="module"' : '';
      return `<script${typeAttr} data-ogv-inline="${key}">${js}</script>`;
    }
  );

  return out;
}

export function buildOgvRuntimeInlineSdkBootstrap(config: {
  channel: string;
  sessionId: string;
  appId: string;
  nonce: string;
  version: string;
  runtimeVersion: string;
  sdkVersion: string;
  type: 'game' | 'application';
  permissions: readonly OgvPermission[];
  initialInputMethod: OgvInputMethod;
  initialVolume: number;
  initialMuted: boolean;
  offline: boolean;
  reducedMotion: boolean;
  assetMimes: Record<string, string>;
}): string {
  const safeConfig = escapeJsonForScript(config);
  return `(function () {
  "use strict";
  var cfg = ${safeConfig};
  try { window.open = function () { return null; }; } catch (_) {}
  closeNetwork();

  // connect-src does not cover WebRTC, so a game could send data through a STUN server. The constructors are
  // removed here, before any code of the game, and child documents (which would bring new ones) are refused.
  function closeNetwork() {
    ["RTCPeerConnection", "webkitRTCPeerConnection", "mozRTCPeerConnection", "XSLTProcessor"].forEach(function (name) {
      if (!(name in window)) return;
      try { delete window[name]; } catch (_) {}
      try { Object.defineProperty(window, name, { value: undefined, writable: false, configurable: false }); } catch (_) {}
    });
    var factory = window.trustedTypes;
    if (!factory || !factory.createPolicy) return;
    var child = /<(?:[^\\s<>\\/]*:)?(?:iframe|frame|object|embed)|srcdoc|<!entity/i;
    var same = function (value) { return value; };
    factory.createPolicy("default", {
      createHTML: function (html, _type, sink) {
        if (/srcdoc/i.test(String(sink)) || child.test(html)) throw new TypeError("OGV: um jogo não pode criar iframe, object ou embed.");
        return html;
      },
      createScript: same,
      createScriptURL: same
    });
    // Policies of libraries keep working, but give back plain text, so the default policy still sees every use.
    var run = function (rules, method) {
      return function () {
        if (!rules || typeof rules[method] !== "function") throw new TypeError("Policy sem " + method + ".");
        return String(rules[method].apply(rules, arguments));
      };
    };
    Object.defineProperty(Object.getPrototypeOf(factory), "createPolicy", {
      value: function (name, rules) {
        return { name: String(name), createHTML: run(rules, "createHTML"), createScript: run(rules, "createScript"), createScriptURL: run(rules, "createScriptURL") };
      },
      writable: false,
      configurable: false
    });
  }

  var port = null;
  var pendingCalls = new Map();
  var queuedCalls = [];
  var seq = 0;
  var activeMethod = cfg.initialInputMethod || "mouse";
  var volume = typeof cfg.initialVolume === "number" ? cfg.initialVolume : 1;
  var muted = Boolean(cfg.initialMuted);
  var offline = Boolean(cfg.offline);
  var reducedMotion = Boolean(cfg.reducedMotion);
  var grantedPerms = new Set(cfg.permissions || []);
  var vfsBlobs = new Map();
  var vfsBuffers = new Map();
  var listeners = {
    pause: new Set(),
    resume: new Set(),
    beforeExit: new Set(),
    resize: new Set(),
    methodChange: new Set(),
    gamepadAction: new Set(),
    volumeChange: new Set(),
    microphoneLevel: new Set(),
    microphoneState: new Set(),
  };
  var microphoneState = "off";

  function emit(name, payload) {
    var set = listeners[name];
    if (!set) return;
    set.forEach(function (fn) {
      try { fn(payload); } catch (_) {}
    });
  }

  function registerListener(name, fn) {
    if (typeof fn !== "function" || !listeners[name]) return function () {};
    listeners[name].add(fn);
    return function () { listeners[name].delete(fn); };
  }

  function rpc(method, params) {
    return new Promise(function (resolve, reject) {
      seq += 1;
      var id = cfg.sessionId + ":" + seq;
      var envelope = {
        channel: cfg.channel,
        sessionId: cfg.sessionId,
        appId: cfg.appId,
        nonce: cfg.nonce,
        id: id,
        method: method,
        params: params || {}
      };
      pendingCalls.set(id, { resolve: resolve, reject: reject });
      if (port) {
        try {
          port.postMessage(envelope);
        } catch (err) {
          pendingCalls.delete(id);
          reject(err);
        }
      } else {
        queuedCalls.push(envelope);
      }
    });
  }

  function normalizeVfsPath(p) {
    if (typeof p !== "string") return "";
    var s = p.trim();
    while (s.indexOf("./") === 0) s = s.slice(2);
    if (s.indexOf("/") === 0) s = s.slice(1);
    return s.split("?")[0].split("#")[0];
  }

  // Track Web Audio AudioContexts so user gestures (including controller presses)
  // automatically unlock/resume audio inside the sandboxed iframe.
  var ogvAudioContexts = [];
  var OrigAudioCtx = window.AudioContext || window.webkitAudioContext;
  if (typeof OrigAudioCtx === "function") {
    var WrappedAudioCtx = function () {
      var args = Array.prototype.slice.call(arguments);
      var ctx = new (Function.prototype.bind.apply(OrigAudioCtx, [null].concat(args)))();
      ogvAudioContexts.push(ctx);
      return ctx;
    };
    WrappedAudioCtx.prototype = OrigAudioCtx.prototype;
    try {
      window.AudioContext = WrappedAudioCtx;
      if (window.webkitAudioContext) window.webkitAudioContext = WrappedAudioCtx;
    } catch (_) {}
  }

  function unlockOgvAudio() {
    for (var i = 0; i < ogvAudioContexts.length; i++) {
      var ctx = ogvAudioContexts[i];
      if (ctx && ctx.state === "suspended" && typeof ctx.resume === "function") {
        ctx.resume().catch(function () {});
      }
    }
  }

  function handlePortMessage(ev) {
    var data = ev && ev.data;
    if (!data || typeof data !== "object") return;
    if (data.channel !== cfg.channel) return;

    if (data.type === "event") {
      if (data.event === "pause") emit("pause");
      else if (data.event === "resume") emit("resume");
      else if (data.event === "beforeExit") emit("beforeExit");
      else if (data.event === "resize") emit("resize", data.payload);
      else if (data.event === "inputMethod") {
        if (data.payload && data.payload.method) {
          activeMethod = data.payload.method;
          emit("methodChange", activeMethod);
        }
      } else if (data.event === "gamepadAction") {
        if (data.payload && data.payload.pressed) {
          unlockOgvAudio();
          notifyHostActivity();
        }
        emit("gamepadAction", data.payload);
      } else if (data.event === "volumeChange") {
        if (data.payload) {
          if (typeof data.payload.volume === "number") volume = data.payload.volume;
          if (typeof data.payload.muted === "boolean") muted = data.payload.muted;
          emit("volumeChange", { volume: volume, muted: muted });
        }
      } else if (data.event === "microphoneLevel") {
        emit("microphoneLevel", data.payload);
      } else if (data.event === "microphoneState") {
        if (data.payload && data.payload.state) {
          microphoneState = data.payload.state;
          emit("microphoneState", microphoneState);
        }
      } else if (data.event === "offlineChange") {
        offline = Boolean(data.payload && data.payload.offline);
      } else if (data.event === "permissionGranted") {
        if (data.payload && data.payload.permission) {
          grantedPerms.add(data.payload.permission);
        }
      }
      return;
    }

    if (data.id && pendingCalls.has(data.id)) {
      var entry = pendingCalls.get(data.id);
      pendingCalls.delete(data.id);
      if (data.ok) entry.resolve(data.result);
      else entry.reject(new Error((data.error && data.error.message) || "OGV RPC error"));
    }
  }

  var handshakeDone = false;
  window.addEventListener("message", function (ev) {
    if (handshakeDone) return;
    var data = ev && ev.data;
    if (!data || data.type !== "ogv-boot-port") return;
    if (data.sessionId !== cfg.sessionId || data.nonce !== cfg.nonce) return;
    if (!ev.ports || !ev.ports[0]) return;
    handshakeDone = true;
    port = ev.ports[0];
    port.onmessage = handlePortMessage;

    if (Array.isArray(data.vfsEntries)) {
      for (var i = 0; i < data.vfsEntries.length; i++) {
        var item = data.vfsEntries[i];
        if (!item || !item.path || !item.buffer) continue;
        var norm = normalizeVfsPath(item.path);
        var mime = item.mime || cfg.assetMimes[norm] || "application/octet-stream";
        var copy = item.buffer;
        vfsBuffers.set(norm, copy);
        try {
          var blob = new Blob([copy], { type: mime });
          vfsBlobs.set(norm, URL.createObjectURL(blob));
        } catch (_) {}
      }
    }

    while (queuedCalls.length > 0) {
      var queued = queuedCalls.shift();
      try { port.postMessage(queued); } catch (_) {}
    }
  });

  // Intercept relative fetch calls to serve from iframe-local VFS blobs
  if (typeof window.fetch === "function") {
    var origFetch = window.fetch.bind(window);
    window.fetch = function (input, init) {
      var urlStr = typeof input === "string" ? input : (input && input.url) || "";
      if (/^https?:\\/\\//i.test(urlStr)) {
        return Promise.reject(new Error("OGV Sandbox bloqueou requisição de rede externa."));
      }
      var norm = normalizeVfsPath(urlStr);
      if (vfsBuffers.has(norm)) {
        var buf = vfsBuffers.get(norm);
        var mime = cfg.assetMimes[norm] || "application/octet-stream";
        return Promise.resolve(new Response(buf.slice(0), { status: 200, headers: { "Content-Type": mime } }));
      }
      if (vfsBlobs.has(norm)) {
        return origFetch(vfsBlobs.get(norm), init);
      }
      return origFetch(input, init);
    };
  }

  // Forward uncaught errors to runtime host
  window.addEventListener("error", function (ev) {
    rpc("lifecycle.reportError", {
      message: String(ev && ev.message ? ev.message : "Erro JavaScript não tratado"),
      detail: ev && ev.filename ? (ev.filename + ":" + (ev.lineno || 0)) : undefined
    }).catch(function () {});
  });
  window.addEventListener("unhandledrejection", function (ev) {
    var reason = ev && ev.reason ? (ev.reason.message || String(ev.reason)) : "Promise rejeitada";
    rpc("lifecycle.reportError", { message: String(reason) }).catch(function () {});
  });

  // Throttled activity heartbeat so gameplay inside the sandbox prevents idle standby
  var lastActivitySent = 0;
  function notifyHostActivity() {
    var now = Date.now();
    if (now - lastActivitySent < 5000) return;
    lastActivitySent = now;
    try {
      window.parent.postMessage({ type: "ogv-activity", sessionId: cfg.sessionId, nonce: cfg.nonce }, "*");
    } catch (_) {}
  }
  function notifyHostMethod(method) {
    if (activeMethod === method) return;
    activeMethod = method;
    try {
      window.parent.postMessage({ type: "ogv-input-method", method: method, sessionId: cfg.sessionId, nonce: cfg.nonce }, "*");
    } catch (_) {}
    emit("methodChange", activeMethod);
  }
  // F1-F4 are reserved by the console: the iframe holds keyboard focus during
  // gameplay, so without this relay the shell would never see them.
  var SHELL_KEYS = { F1: 1, F2: 1, F3: 1, F4: 1 };
  window.addEventListener("keydown", function (ev) {
    if (!ev.isTrusted || !SHELL_KEYS[ev.key] || ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    if (ev.repeat) return;
    try {
      window.parent.postMessage({ type: "ogv-shell-key", key: ev.key, sessionId: cfg.sessionId, nonce: cfg.nonce }, "*");
    } catch (_) {}
  }, true);
  window.addEventListener("pointerdown", function (ev) {
    unlockOgvAudio();
    notifyHostActivity();
    if (ev.isTrusted) notifyHostMethod(ev.pointerType === "touch" ? "touch" : "mouse");
  }, { passive: true });
  window.addEventListener("keydown", function (ev) {
    unlockOgvAudio();
    notifyHostActivity();
    if (ev.isTrusted) notifyHostMethod("keyboard");
  }, { passive: true, capture: true });

  window.OGV = {
    version: cfg.sdkVersion,
    system: {
      getInfo: function () { return rpc("system.getInfo"); },
      getVersion: function () { return { runtime: cfg.runtimeVersion, sdk: cfg.sdkVersion }; },
      getAssetUrl: function (assetPath) {
        var norm = normalizeVfsPath(assetPath);
        return vfsBlobs.get(norm) || null;
      },
      readAsset: function (assetPath) {
        var norm = normalizeVfsPath(assetPath);
        var buf = vfsBuffers.get(norm);
        return Promise.resolve(buf ? new Uint8Array(buf.slice(0)) : null);
      },
      isOffline: function () { return offline; }
    },
    lifecycle: {
      ready: function () { return rpc("lifecycle.ready"); },
      onPause: function (fn) { return registerListener("pause", fn); },
      onResume: function (fn) { return registerListener("resume", fn); },
      onBeforeExit: function (fn) { return registerListener("beforeExit", fn); },
      onResize: function (fn) { return registerListener("resize", fn); },
      requestExit: function () { return rpc("lifecycle.requestExit"); },
      reportError: function (message, detail) {
        return rpc("lifecycle.reportError", { message: String(message), detail: detail ? String(detail) : undefined });
      }
    },
    input: {
      getActiveMethod: function () { return activeMethod; },
      onMethodChange: function (fn) { return registerListener("methodChange", fn); },
      getGamepads: function () { return rpc("input.getGamepads"); },
      onGamepadAction: function (fn) { return registerListener("gamepadAction", fn); },
      rumble: function (durationMs, intensity, index) {
        return rpc("input.rumble", { durationMs: durationMs, intensity: intensity, index: index || 0 });
      },
      getBindings: function () { return rpc("input.getBindings"); }
    },
    storage: {
      get: function (key) { return rpc("storage.get", { key: String(key) }); },
      set: function (key, value) { return rpc("storage.set", { key: String(key), value: String(value) }); },
      remove: function (key) { return rpc("storage.remove", { key: String(key) }); },
      clear: function () { return rpc("storage.clear"); },
      keys: function () { return rpc("storage.keys"); },
      getQuota: function () { return rpc("storage.getQuota"); }
    },
    saves: {
      saveSlot: function (slot, data, meta) { return rpc("saves.saveSlot", { slot: String(slot), data: data, meta: meta || null }); },
      loadSlot: function (slot) { return rpc("saves.loadSlot", { slot: String(slot) }); },
      listSlots: function () { return rpc("saves.listSlots"); },
      deleteSlot: function (slot) { return rpc("saves.deleteSlot", { slot: String(slot) }); },
      getSchemaVersion: function () { return rpc("saves.getSchemaVersion"); },
      setSchemaVersion: function (version) { return rpc("saves.setSchemaVersion", { version: version }); },
      createBackup: function (label) { return rpc("saves.createBackup", label ? { label: String(label) } : {}); },
      listBackups: function () { return rpc("saves.listBackups"); },
      restoreBackup: function (backupId) { return rpc("saves.restoreBackup", { backupId: String(backupId) }); },
      migrate: async function (options) {
        var opts = options || {};
        var target = Number(opts.targetVersion || 1);
        var fromVer = await window.OGV.saves.getSchemaVersion();
        if (fromVer >= target) return { migrated: false, fromVersion: fromVer, toVersion: fromVer, stepsRun: [] };
        var steps = Array.isArray(opts.steps) ? opts.steps.filter(function (s) { return s && s.fromVersion >= fromVer && s.toVersion <= target && s.toVersion > s.fromVersion; }).sort(function (a, b) { return a.fromVersion - b.fromVersion; }) : [];
        var backupId;
        if (opts.backupBeforeDestructive !== false) {
          var bak = await window.OGV.saves.createBackup("pre-migrate-v" + fromVer + "-to-v" + target);
          backupId = bak && bak.backupId;
        }
        var stepsRun = [];
        var cur = fromVer;
        try {
          while (cur < target) {
            var step = steps.find(function (s) { return s.fromVersion === cur; });
            if (!step) throw new Error("Missing migration step from v" + cur + " to v" + target);
            await step.migrate({ storage: window.OGV.storage, saves: window.OGV.saves });
            stepsRun.push(step.name || ("v" + step.fromVersion + "->v" + step.toVersion));
            cur = step.toVersion;
          }
          await window.OGV.saves.setSchemaVersion(target);
          return { migrated: true, fromVersion: fromVer, toVersion: target, stepsRun: stepsRun, backupId: backupId };
        } catch (err) {
          var rolledBack = false;
          if (backupId) {
            try { await window.OGV.saves.restoreBackup(backupId); rolledBack = true; } catch (_) {}
          }
          if (opts.throwOnError) throw err;
          return { migrated: false, fromVersion: fromVer, toVersion: fromVer, stepsRun: stepsRun, backupId: backupId, rolledBack: rolledBack, error: err && err.message ? err.message : String(err) };
        }
      }
    },
    display: {
      getViewport: function () { return rpc("display.getViewport"); },
      requestFullscreen: function () { return rpc("display.requestFullscreen"); },
      exitFullscreen: function () { return rpc("display.exitFullscreen"); },
      getSafeArea: function () { return rpc("display.getSafeArea"); },
      isReducedMotion: function () { return reducedMotion; }
    },
    audio: {
      getVolume: function () { return volume; },
      isMuted: function () { return muted; },
      onVolumeChange: function (fn) { return registerListener("volumeChange", fn); }
    },
    keyboard: {
      requestInput: function (options) { return rpc("keyboard.requestInput", options || {}); },
      dismiss: function () { return rpc("keyboard.dismiss"); }
    },
    notifications: {
      show: function (options) { return rpc("notifications.show", options || {}); }
    },
    achievements: {
      unlock: function (id, title, description) {
        return rpc("achievements.unlock", { id: String(id), title: title, description: description });
      },
      list: function () { return rpc("achievements.list"); },
      isUnlocked: function (id) { return rpc("achievements.isUnlocked", { id: String(id) }); }
    },
    microphone: {
      start: function (options) {
        return rpc("microphone.start", { sensitivity: options ? options.sensitivity : undefined });
      },
      stop: function () { return rpc("microphone.stop"); },
      getState: function () { return microphoneState; },
      onLevel: function (fn) { return registerListener("microphoneLevel", fn); },
      onStateChange: function (fn) { return registerListener("microphoneState", fn); }
    },
    permissions: {
      list: function () { return Array.from(grantedPerms); },
      has: function (perm) { return grantedPerms.has(perm); },
      request: function (perm) { return rpc("permissions.request", { permission: String(perm) }); }
    }
  };
})();`;
}

export function buildSandboxedEntryHtml(params: SandboxBootstrapParams): string {
  const csp = buildSandboxCsp(params.manifest);
  const assetMimes: Record<string, string> = {};
  for (const path of params.files.keys()) {
    assetMimes[path] = getMimeTypeForPath(path);
  }

  const bootstrapScript = buildOgvRuntimeInlineSdkBootstrap({
    channel: OGV_RPC_CHANNEL,
    sessionId: params.sessionId,
    appId: params.appId,
    nonce: params.nonce,
    version: params.manifest.version,
    runtimeVersion: params.runtimeVersion ?? OGV_RUNTIME_VERSION,
    sdkVersion: params.sdkVersion ?? OGV_SDK_VERSION,
    type: params.manifest.type,
    permissions: params.grantedPermissions,
    initialInputMethod: params.initialInputMethod ?? 'mouse',
    initialVolume: params.initialVolume ?? 1,
    initialMuted: params.initialMuted ?? false,
    offline: params.offline ?? false,
    reducedMotion: params.reducedMotion ?? false,
    assetMimes,
  });

  const injectedHead = `<meta http-equiv="Content-Security-Policy" content="${csp.replace(/"/g, '&quot;')}" />
<script data-ogv-runtime-bootstrap="true">${bootstrapScript}</script>`;

  const inlinedHtml = inlineRelativeAssets(
    params.manifest.entry,
    params.entryHtml,
    params.files
  );

  if (/<head[^>]*>/i.test(inlinedHtml)) {
    return inlinedHtml.replace(/<head([^>]*)>/i, `<head$1>\n${injectedHead}`);
  }
  return `<!doctype html><html><head>${injectedHead}</head><body>${inlinedHtml}</body></html>`;
}
