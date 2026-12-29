// Page of `ogv dev`. The sandbox, the RPC firewall and the session rules are the same modules the console uses.
import {
  OgvSessionManager,
  buildIframePermissionsPolicy,
  buildIframeSandboxAttribute,
  buildSandboxedEntryHtml,
  createBrowserMicrophone,
} from '/__ogv/dist/runtime/index.js';
import { getMimeTypeForPath } from '/__ogv/dist/format/index.js';

const $ = (id) => document.getElementById(id);
const STATES = { initializing: 'Iniciando', running: 'Rodando', suspended: 'Pausado', failed: 'Falhou', terminated: 'Encerrado' };
const STANDARD_BUTTONS = { 0: 'confirm', 1: 'cancel', 4: 'shoulder_l', 5: 'shoulder_r', 9: 'menu', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
const STICK_DEADZONE = 0.5;

let project = null;
let files = new Map();
let launch = null; // { sessionId, iframe }
let method = 'mouse';
let generation = 0;

const storageKey = (appId, key) => `ogv-dev:${appId}:${key}`;
const storage = {
  async get(appId, key) {
    return localStorage.getItem(storageKey(appId, key));
  },
  async set(appId, key, value) {
    localStorage.setItem(storageKey(appId, key), value);
    void showUsage();
  },
  async remove(appId, key) {
    localStorage.removeItem(storageKey(appId, key));
    void showUsage();
  },
  async clear(appId) {
    for (const key of await storage.keys(appId)) await storage.remove(appId, key);
  },
  async keys(appId) {
    const prefix = storageKey(appId, '');
    return Object.keys(localStorage).filter((key) => key.startsWith(prefix)).map((key) => key.slice(prefix.length)).sort();
  },
  async getUsageBytes(appId) {
    const encoder = new TextEncoder();
    let total = 0;
    for (const key of await storage.keys(appId)) total += encoder.encode(key + (await storage.get(appId, key))).byteLength;
    return total;
  },
};

const pads = () => [...navigator.getGamepads()].filter(Boolean);
const viewport = () => {
  const { width, height } = $('host').getBoundingClientRect();
  return { width: Math.round(width), height: Math.round(height), dpr: Math.min(devicePixelRatio || 1, 2), orientation: width >= height ? 'landscape' : 'portrait' };
};

const manager = new OgvSessionManager({
  storage,
  microphone: createBrowserMicrophone(),
  onStateChange: (session) => session.sessionId === launch?.sessionId && showState(session),
  onLog: (sessionId, entry) => {
    if (launch && sessionId !== launch.sessionId) return;
    const item = document.createElement('li');
    item.className = entry.level;
    item.textContent = `${entry.timestamp.slice(11, 19)} ${entry.source}: ${entry.message}${entry.detail ? ` — ${entry.detail}` : ''}`;
    $('logs').prepend(item);
    while ($('logs').children.length > 300) $('logs').lastChild.remove();
  },
  onRequestExit: () => {
    manager.terminateSession(launch.sessionId);
    launch.iframe.remove();
    showCover('O jogo pediu para sair', 'No console, o jogador voltaria ao início. Use Reiniciar para abrir de novo.');
  },
  onNotification: async (_session, { title, body }) => {
    const toast = document.createElement('div');
    toast.textContent = body ? `${title}: ${body}` : title;
    $('toasts').append(toast);
    setTimeout(() => toast.remove(), 4000);
    return true;
  },
  onPermissionRequest: async (_session, _app, permission) => {
    const granted = confirm(`O jogo pede a permissão "${permission}". Permitir?`);
    if (granted) {
      denied.delete(permission);
      showPermissions();
    }
    return granted;
  },
  onKeyboardRequest: (_session, options) =>
    new Promise((resolve) => {
      const dialog = $('keyboard');
      const input = $('typed');
      $('typed-label').textContent = options.placeholder || 'Teclado virtual';
      input.value = options.initialValue ?? '';
      input.maxLength = options.maxLength ?? 500;
      dialog.returnValue = '';
      dialog.onclose = () => {
        resolve({ submitted: dialog.returnValue === 'ok', value: input.value });
        focusGame();
      };
      dialog.showModal();
    }),
  onKeyboardDismiss: () => $('keyboard').close(),
  onRequestFullscreen: () => $('frame').requestFullscreen().then(() => true, () => false),
  onExitFullscreen: () => (document.fullscreenElement ? document.exitFullscreen().then(() => true, () => false) : Promise.resolve(false)),
  getViewport: viewport,
  getGamepads: () => pads().map((pad) => ({ index: pad.index, id: pad.id, buttons: pad.buttons.map((button) => button.value), axes: [...pad.axes] })),
  rumble: async (index, duration, intensity) => {
    const actuator = navigator.getGamepads()[index]?.vibrationActuator;
    if (!actuator?.playEffect) return false;
    await actuator.playEffect('dual-rumble', { duration, strongMagnitude: intensity, weakMagnitude: intensity });
    return true;
  },
  getActiveInputMethod: () => method,
  getAudioState: () => ({ volume: Number($('volume').value), muted: $('muted').checked }),
  isReducedMotion: () => $('reduced').checked,
  isOffline: () => $('offline').checked,
});

const emit = (event, payload) => launch && manager.emitEvent(launch.sessionId, event, payload);
const focusGame = () => launch?.iframe.focus({ preventScroll: true });

function showState(session) {
  $('mic').hidden = session.microphone !== 'active';
  $('state').textContent = STATES[session.state] ?? session.state;
  $('pause').textContent = session.state === 'suspended' ? 'Retomar' : 'Pausar';
  if (session.state === 'failed') showCover('O jogo não iniciou', session.lastError ?? '');
}

function showCover(title, text, items = []) {
  $('cover').hidden = false;
  $('cover-title').textContent = title;
  $('cover-text').textContent = text;
  $('cover-list').replaceChildren(
    ...items.map(({ code, message, field, path }) => {
      const item = document.createElement('li');
      item.textContent = `${code}${field || path ? ` (${field ?? path})` : ''}: ${message}`;
      return item;
    })
  );
}

$('mic').addEventListener('click', () => launch && manager.revokeMicrophone(launch.sessionId));

const denied = new Set();
function showPermissions() {
  const list = project?.manifest?.permissions ?? [];
  $('permissions').replaceChildren(
    ...(list.length
      ? list.map((permission) => {
          const label = document.createElement('label');
          const box = Object.assign(document.createElement('input'), { type: 'checkbox', checked: !denied.has(permission) });
          box.addEventListener('change', () => {
            denied[box.checked ? 'delete' : 'add'](permission);
            start();
          });
          label.append(box, permission);
          return label;
        })
      : [document.createTextNode('O manifesto não pede nenhuma.')])
  );
}

async function showUsage() {
  if (!project?.manifest) return;
  const bytes = await storage.getUsageBytes(project.manifest.id);
  $('usage').textContent = bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`;
}

function stop() {
  if (!launch) return;
  const previous = launch;
  manager.terminateSession(previous.sessionId);
  launch = null;
  previous.iframe.remove();
}

function start() {
  stop();
  if (!project?.manifest || project.errors.length) return;
  $('cover').hidden = true;
  const { manifest } = project;
  const granted = manifest.permissions.filter((permission) => !denied.has(permission));
  const iframe = document.createElement('iframe');
  const session = manager.createSession(manifest, granted);
  const { sessionId } = session.descriptor;
  launch = { sessionId, nonce: session.nonce, iframe };
  iframe.title = manifest.name;
  iframe.setAttribute('sandbox', buildIframeSandboxAttribute());
  iframe.setAttribute('allow', buildIframePermissionsPolicy(granted));
  iframe.srcdoc = buildSandboxedEntryHtml({
    manifest,
    entryHtml: new TextDecoder().decode(files.get(manifest.entry)),
    files,
    sessionId,
    appId: manifest.id,
    nonce: session.nonce,
    grantedPermissions: granted,
    initialInputMethod: method,
    initialVolume: Number($('volume').value),
    initialMuted: $('muted').checked,
    offline: $('offline').checked,
    reducedMotion: $('reduced').checked,
  });
  iframe.addEventListener(
    'load',
    () => {
      const channel = new MessageChannel();
      manager.attachPort(sessionId, channel.port1);
      const vfsEntries = [...files].map(([path, bytes]) => ({ path, mime: getMimeTypeForPath(path), buffer: bytes.slice().buffer }));
      iframe.contentWindow.postMessage({ type: 'ogv-boot-port', sessionId, nonce: session.nonce, vfsEntries }, '*', [
        channel.port2,
        ...vfsEntries.map((entry) => entry.buffer),
      ]);
      focusGame();
    },
    { once: true }
  );
  $('host').replaceChildren(iframe);
  showState(manager.getSession(sessionId));
}

async function load() {
  const mine = ++generation;
  const next = await (await fetch('/__ogv/project')).json();
  const contents = new Map(
    await Promise.all(
      next.files.map(async (path) => {
        const res = await fetch(`/__ogv/file?path=${encodeURIComponent(path)}`);
        return [path, new Uint8Array(await res.arrayBuffer())];
      })
    )
  );
  if (mine !== generation) return; // A newer save is already loading.
  project = next;
  files = contents;
  const name = project.manifest ? `${project.manifest.name} ${project.manifest.version}` : 'Projeto com erro';
  $('title').textContent = name;
  document.title = `${name} · OGV Dev`;
  showPermissions();
  void showUsage();
  if (project.errors.length) {
    stop();
    $('state').textContent = 'Com erros';
    showCover('Corrija o projeto', 'O jogo volta a abrir quando você salvar.', project.errors);
  } else {
    start();
  }
}

function setMethod(next, tellGame = true) {
  if (method === next) return;
  method = next;
  $('method').value = next;
  if (tellGame) emit('inputMethod', { method });
}

const press = (action, pressed, index = 0) => {
  if (pressed) setMethod('gamepad');
  emit('gamepadAction', { action, pressed, index });
};

for (const [action, label] of [['left', '←'], ['up', '↑'], ['down', '↓'], ['right', '→'], ['confirm', 'A'], ['cancel', 'B']]) {
  const button = Object.assign(document.createElement('button'), { type: 'button', textContent: label });
  button.setAttribute('aria-label', `Controle: ${action}`);
  let down = false;
  const set = (value) => {
    if (down === value) return;
    down = value;
    press(action, value);
  };
  button.addEventListener('pointerdown', (event) => {
    button.setPointerCapture(event.pointerId);
    set(true);
  });
  for (const type of ['pointerup', 'pointercancel', 'blur']) button.addEventListener(type, () => set(false));
  button.addEventListener('keydown', (event) => ['Enter', ' '].includes(event.key) && set(true));
  button.addEventListener('keyup', () => set(false));
  $('pad').append(button);
}

// A real controller uses the same path as the console: normalized actions sent as events.
const padState = new Map();
function pollPads() {
  requestAnimationFrame(pollPads);
  for (const pad of pads()) {
    const now = new Set();
    for (const [button, action] of Object.entries(STANDARD_BUTTONS)) if (pad.buttons[button]?.pressed) now.add(action);
    if (pad.axes[0] < -STICK_DEADZONE) now.add('left');
    if (pad.axes[0] > STICK_DEADZONE) now.add('right');
    if (pad.axes[1] < -STICK_DEADZONE) now.add('up');
    if (pad.axes[1] > STICK_DEADZONE) now.add('down');
    const before = padState.get(pad.index) ?? new Set();
    for (const action of now) if (!before.has(action)) press(action, true, pad.index);
    for (const action of before) if (!now.has(action)) press(action, false, pad.index);
    padState.set(pad.index, now);
  }
}
requestAnimationFrame(pollPads);

$('pause').addEventListener('click', () => {
  if (!launch) return;
  const paused = manager.getSession(launch.sessionId)?.state === 'suspended';
  if (paused) {
    manager.resumeSession(launch.sessionId);
    focusGame();
  } else {
    manager.pauseSession(launch.sessionId);
  }
});
$('restart').addEventListener('click', start);
$('method').addEventListener('change', (event) => setMethod(event.target.value));
for (const id of ['volume', 'muted']) {
  $(id).addEventListener('input', () => emit('volumeChange', { volume: Number($('volume').value), muted: $('muted').checked }));
}
$('offline').addEventListener('change', () => emit('offlineChange', { offline: $('offline').checked }));
$('reduced').addEventListener('change', start);
$('clear').addEventListener('click', async () => {
  if (!project?.manifest || !confirm('Apagar o progresso salvo deste jogo neste navegador?')) return;
  await storage.clear(project.manifest.id);
  start();
});
$('viewport').addEventListener('change', (event) => {
  const [width, height] = event.target.value.split('x');
  $('frame').style.width = width ? `${width}px` : '';
  $('frame').style.height = height ? `${height}px` : '';
});
new ResizeObserver(() => emit('resize', viewport())).observe($('frame'));
window.addEventListener('message', (event) => {
  if (!launch || event.source !== launch.iframe.contentWindow || event.data?.sessionId !== launch.sessionId) return;
  if (event.data.type === 'ogv-input-method') setMethod(event.data.method, false);
});

let known = 0;
const events = new EventSource('/__ogv/events');
events.onmessage = (event) => {
  if (Number(event.data) === known) return;
  known = Number(event.data);
  void load();
};
events.onerror = () => {
  $('state').textContent = 'O ogv dev foi encerrado';
};
events.onopen = () => {
  known = 0;
};
