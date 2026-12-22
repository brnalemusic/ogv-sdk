/**
 * OGV Public SDK Browser Helper (0.3.0-beta.1)
 *
 * Inside the OGV Runtime, `window.OGV` is injected automatically by the
 * sandbox bootstrap with an authenticated MessageChannel RPC connection.
 *
 * This file provides a safe standalone guard when developing outside the
 * Runtime so apps can run cleanly in a regular browser during quick checks.
 */
(function (global) {
  'use strict';

  if (global.OGV && typeof global.OGV.version === 'string') {
    return;
  }

  /* @ogv-version */ var VERSION = '0.3.0-beta.1';
  var memStorage = new Map();
  var memSaves = new Map();
  var memBackups = new Map();
  var memSchemaVersion = 1;
  var memAchievements = new Map();
  var noopUnsub = function () {
    return function () {};
  };

  global.OGV = {
    version: VERSION,
    standaloneFallback: true,
    system: {
      getInfo: function () {
        return Promise.resolve({
          runtimeVersion: VERSION,
          sdkVersion: VERSION,
          appId: 'standalone-dev',
          appVersion: '0.1.0',
          appType: 'application',
          platform: 'web',
          offline: typeof navigator !== 'undefined' ? navigator.onLine === false : false,
          reducedMotion:
            typeof window !== 'undefined' && window.matchMedia
              ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
              : false,
        });
      },
      getVersion: function () {
        return { runtime: VERSION, sdk: VERSION };
      },
      getAssetUrl: function (assetPath) {
        return assetPath;
      },
      readAsset: function (assetPath) {
        return fetch(assetPath)
          .then(function (r) {
            return r.arrayBuffer();
          })
          .then(function (b) {
            return new Uint8Array(b);
          })
          .catch(function () {
            return null;
          });
      },
      isOffline: function () {
        return typeof navigator !== 'undefined' ? navigator.onLine === false : false;
      },
    },
    lifecycle: {
      ready: function () {
        return Promise.resolve({ ok: true });
      },
      onPause: noopUnsub,
      onResume: noopUnsub,
      onBeforeExit: noopUnsub,
      onResize: function (cb) {
        if (typeof window === 'undefined') return function () {};
        var handler = function () {
          cb({
            width: window.innerWidth,
            height: window.innerHeight,
            dpr: Math.min(window.devicePixelRatio || 1, 2),
            orientation: window.innerWidth >= window.innerHeight ? 'landscape' : 'portrait',
          });
        };
        window.addEventListener('resize', handler);
        return function () {
          window.removeEventListener('resize', handler);
        };
      },
      requestExit: function () {
        return Promise.resolve({ ok: true });
      },
      reportError: function (message, detail) {
        console.error('[OGV standalone]', message, detail || '');
        return Promise.resolve({ ok: true });
      },
    },
    input: {
      getActiveMethod: function () {
        return typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches
          ? 'touch'
          : 'mouse';
      },
      onMethodChange: noopUnsub,
      getGamepads: function () {
        if (typeof navigator === 'undefined' || !navigator.getGamepads) return Promise.resolve([]);
        var pads = Array.prototype.slice
          .call(navigator.getGamepads())
          .filter(Boolean)
          .map(function (p) {
            return {
              index: p.index,
              id: p.id,
              buttons: p.buttons.map(function (b) {
                return b.value;
              }),
              axes: Array.prototype.slice.call(p.axes),
            };
          });
        return Promise.resolve(pads);
      },
      onGamepadAction: noopUnsub,
      rumble: function () {
        return Promise.resolve(false);
      },
      getBindings: function () {
        return Promise.resolve({
          confirm: ['Enter', 'Space', 'GamepadA'],
          cancel: ['Escape', 'Backspace', 'GamepadB'],
          menu: ['Tab', 'GamepadStart'],
          up: ['ArrowUp', 'KeyW', 'GamepadUp'],
          down: ['ArrowDown', 'KeyS', 'GamepadDown'],
          left: ['ArrowLeft', 'KeyA', 'GamepadLeft'],
          right: ['ArrowRight', 'KeyD', 'GamepadRight'],
        });
      },
    },
    storage: {
      get: function (key) {
        return Promise.resolve(memStorage.has(key) ? memStorage.get(key) : null);
      },
      set: function (key, value) {
        memStorage.set(String(key), String(value));
        return Promise.resolve({ ok: true });
      },
      remove: function (key) {
        memStorage.delete(String(key));
        return Promise.resolve({ ok: true });
      },
      clear: function () {
        memStorage.clear();
        return Promise.resolve({ ok: true });
      },
      keys: function () {
        return Promise.resolve(Array.from(memStorage.keys()));
      },
      getQuota: function () {
        return Promise.resolve({ usageBytes: 0, quotaBytes: 4 * 1024 * 1024 });
      },
    },
    saves: {
      saveSlot: function (slot, data, meta) {
        memSaves.set(String(slot), {
          slot: String(slot),
          data: data,
          meta: meta || null,
          savedAt: new Date().toISOString(),
        });
        return Promise.resolve({ ok: true, slot: String(slot) });
      },
      loadSlot: function (slot) {
        return Promise.resolve(memSaves.get(String(slot)) || null);
      },
      listSlots: function () {
        return Promise.resolve(
          Array.from(memSaves.values()).map(function (s) {
            return { slot: s.slot, savedAt: s.savedAt, meta: s.meta };
          })
        );
      },
      deleteSlot: function (slot) {
        memSaves.delete(String(slot));
        return Promise.resolve({ ok: true });
      },
      getSchemaVersion: function () {
        return Promise.resolve(memSchemaVersion);
      },
      setSchemaVersion: function (version) {
        memSchemaVersion = Number(version) >= 1 ? Math.floor(Number(version)) : 1;
        return Promise.resolve({ ok: true, schemaVersion: memSchemaVersion });
      },
      createBackup: function (label) {
        var backupId = 'bak_' + Date.now() + '_' + Math.floor(Math.random() * 10000);
        var snap = {
          backupId: backupId,
          label: label || null,
          schemaVersion: memSchemaVersion,
          entryCount: memStorage.size + memSaves.size,
          createdAt: new Date().toISOString(),
          storage: Array.from(memStorage.entries()),
          saves: Array.from(memSaves.entries()),
        };
        memBackups.set(backupId, snap);
        return Promise.resolve({
          backupId: snap.backupId,
          label: snap.label,
          schemaVersion: snap.schemaVersion,
          entryCount: snap.entryCount,
          createdAt: snap.createdAt,
        });
      },
      listBackups: function () {
        return Promise.resolve(
          Array.from(memBackups.values()).map(function (b) {
            return {
              backupId: b.backupId,
              label: b.label,
              schemaVersion: b.schemaVersion,
              entryCount: b.entryCount,
              createdAt: b.createdAt,
            };
          })
        );
      },
      restoreBackup: function (backupId) {
        var snap = memBackups.get(String(backupId));
        if (!snap) return Promise.reject(new Error('Backup not found'));
        memStorage = new Map(snap.storage);
        memSaves = new Map(snap.saves);
        memSchemaVersion = snap.schemaVersion;
        return Promise.resolve({
          ok: true,
          restoredEntries: memStorage.size + memSaves.size,
          schemaVersion: memSchemaVersion,
        });
      },
      migrate: async function (options) {
        var opts = options || {};
        var target = Number(opts.targetVersion || 1);
        var fromVer = await global.OGV.saves.getSchemaVersion();
        if (fromVer >= target) {
          return { migrated: false, fromVersion: fromVer, toVersion: fromVer, stepsRun: [] };
        }
        var steps = Array.isArray(opts.steps)
          ? opts.steps
              .filter(function (s) {
                return s && s.fromVersion >= fromVer && s.toVersion <= target && s.toVersion > s.fromVersion;
              })
              .sort(function (a, b) {
                return a.fromVersion - b.fromVersion;
              })
          : [];
        var backupId;
        if (opts.backupBeforeDestructive !== false) {
          var bak = await global.OGV.saves.createBackup('pre-migrate-v' + fromVer + '-to-v' + target);
          backupId = bak.backupId;
        }
        var stepsRun = [];
        var cur = fromVer;
        try {
          while (cur < target) {
            var step = steps.find(function (s) {
              return s.fromVersion === cur;
            });
            if (!step) throw new Error('Missing migration step from v' + cur + ' to v' + target);
            await step.migrate({ storage: global.OGV.storage, saves: global.OGV.saves });
            stepsRun.push(step.name || 'v' + step.fromVersion + '->v' + step.toVersion);
            cur = step.toVersion;
          }
          await global.OGV.saves.setSchemaVersion(target);
          return {
            migrated: true,
            fromVersion: fromVer,
            toVersion: target,
            stepsRun: stepsRun,
            backupId: backupId,
          };
        } catch (err) {
          var rolledBack = false;
          if (backupId) {
            try {
              await global.OGV.saves.restoreBackup(backupId);
              rolledBack = true;
            } catch (_) {}
          }
          if (opts.throwOnError) throw err;
          return {
            migrated: false,
            fromVersion: fromVer,
            toVersion: fromVer,
            stepsRun: stepsRun,
            backupId: backupId,
            rolledBack: rolledBack,
            error: err && err.message ? err.message : String(err),
          };
        }
      },
    },
    display: {
      getViewport: function () {
        return Promise.resolve({
          width: typeof window !== 'undefined' ? window.innerWidth : 1280,
          height: typeof window !== 'undefined' ? window.innerHeight : 720,
          dpr: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1,
          orientation:
            typeof window !== 'undefined' && window.innerWidth >= window.innerHeight
              ? 'landscape'
              : 'portrait',
        });
      },
      requestFullscreen: function () {
        return Promise.resolve(false);
      },
      exitFullscreen: function () {
        return Promise.resolve(false);
      },
      getSafeArea: function () {
        return Promise.resolve({ top: 0, right: 0, bottom: 0, left: 0 });
      },
      isReducedMotion: function () {
        return (
          typeof window !== 'undefined' &&
          Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
        );
      },
    },
    audio: {
      getVolume: function () {
        return 1;
      },
      isMuted: function () {
        return false;
      },
      onVolumeChange: noopUnsub,
    },
    keyboard: {
      requestInput: function (options) {
        var initial = (options && options.initialValue) || '';
        var placeholder = (options && options.placeholder) || 'Digite o texto';
        var result = typeof window !== 'undefined' && window.prompt ? window.prompt(placeholder, initial) : initial;
        return Promise.resolve({
          submitted: result !== null,
          value: result !== null ? result : initial,
        });
      },
      dismiss: function () {
        return Promise.resolve({ ok: true });
      },
    },
    notifications: {
      show: function (options) {
        console.info('[OGV standalone notification]', options && options.title, options && options.body);
        return Promise.resolve({ ok: true });
      },
    },
    achievements: {
      unlock: function (id, title, description) {
        var newly = !memAchievements.has(id);
        var ach = {
          id: String(id),
          title: title || String(id),
          description: description || '',
          unlockedAt: new Date().toISOString(),
        };
        if (newly) memAchievements.set(id, ach);
        return Promise.resolve({ unlocked: true, newlyUnlocked: newly, achievement: memAchievements.get(id) });
      },
      list: function () {
        return Promise.resolve(Array.from(memAchievements.values()));
      },
      isUnlocked: function (id) {
        return Promise.resolve(memAchievements.has(id));
      },
    },
    permissions: {
      list: function () {
        return ['storage', 'audio', 'gamepad', 'keyboard', 'notifications', 'fullscreen', 'achievements'];
      },
      has: function () {
        return true;
      },
      request: function () {
        return Promise.resolve(true);
      },
    },
  };
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
