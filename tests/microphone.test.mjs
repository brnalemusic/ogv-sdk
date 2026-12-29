import assert from 'node:assert/strict';
import { test } from 'node:test';
import { OgvSessionManager, OgvVoiceDetector, OGV_VOICE_WINDOW, buildIframePermissionsPolicy, buildSandboxedEntryHtml } from '../dist/runtime/index.js';
import { OGV_RPC_CHANNEL } from '../dist/constants.js';
import { createTestRuntime } from '../dist/testing/index.js';

const manifest = { permissions: ['microphone'] };
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const open = async (options = {}) => {
  const runtime = createTestRuntime({ manifest, onPermissionRequest: () => true, ...options });
  await runtime.ogv.lifecycle.ready();
  const levels = [];
  const states = [];
  runtime.ogv.microphone.onLevel((level) => levels.push(level));
  runtime.ogv.microphone.onStateChange((state) => states.push(state));
  return { ...runtime, runtime, levels, states, mic: runtime.ogv.microphone };
};

test('microphone: the game gets three clean numbers and nothing else', async () => {
  const { runtime, mic, levels, states } = await open();
  runtime.hear({ level: 1, voice: 1, peak: 1 });
  assert.equal(levels.length, 0, 'nothing before start');
  assert.equal(await mic.start(), 'active');
  assert.equal(mic.getState(), 'active');
  assert.deepEqual(states, ['requesting', 'active']);
  runtime.hear({ level: 0.123456, voice: 7, peak: NaN, samples: new Float32Array(9), text: 'segredo' });
  assert.deepEqual(levels, [{ level: 0.12, voice: 1, peak: 0 }]);
  runtime.hear({ level: 1, voice: 1, peak: 1 });
  assert.equal(levels.length, 1, 'readings are limited in time');
  await wait(40);
  runtime.hear({ level: 1, voice: 1, peak: 1 });
  assert.equal(levels.length, 2);
});

test('microphone: installation permission is not enough, the player answers in each session', async () => {
  let asked = 0;
  const { mic, states } = await open({ onPermissionRequest: (permission) => { asked += 1; assert.equal(permission, 'microphone'); return false; } });
  assert.equal(await mic.start(), 'denied');
  assert.equal(await mic.start(), 'denied');
  assert.equal(await mic.start(), 'denied');
  assert.equal(asked, 2, 'asks at most twice');
  assert.equal(states.includes('active'), false);
});

test('microphone: closes on pause and on exit, and may start again without a new question', async () => {
  let asked = 0;
  const { runtime, mic, levels } = await open({ onPermissionRequest: () => { asked += 1; return true; } });
  await mic.start();
  runtime.pause();
  assert.equal(mic.getState(), 'off');
  runtime.hear({ level: 1, voice: 1, peak: 1 });
  assert.equal(levels.length, 0);
  assert.equal(await mic.start(), 'off', 'a paused game cannot listen');
  runtime.resume();
  assert.equal(await mic.start(), 'active');
  assert.equal(asked, 1);
  assert.equal((await mic.stop()).ok, true);
  assert.equal(mic.getState(), 'off');
  await mic.start();
  runtime.close();
  runtime.hear({ level: 1, voice: 1, peak: 1 });
  assert.equal(levels.length, 0);
});

test('microphone: the player turns it off in the console and the game cannot insist', async () => {
  const { runtime, mic } = await open();
  await mic.start();
  runtime.revokeMicrophone();
  assert.equal(mic.getState(), 'denied');
  assert.equal(await mic.start(), 'denied');
});

test('microphone: permissions.request has the same limit and cannot undo the choice of the player', async () => {
  let asked = 0;
  const { runtime, mic } = await open({ granted: [], onPermissionRequest: () => { asked += 1; return false; } });
  for (let i = 0; i < 6; i++) assert.equal(await runtime.ogv.permissions.request('microphone'), false);
  assert.equal(asked, 2, 'asks at most twice');
  await assert.rejects(mic.start(), /Permissão obrigatória ausente/);

  const other = await open();
  await other.mic.start();
  other.runtime.revokeMicrophone();
  await other.runtime.ogv.permissions.request('microphone');
  assert.equal(await other.mic.start(), 'denied');
});

test('sandbox: no WebRTC and no child documents, so nothing reaches the network', () => {
  const files = new Map([
    ['a.css', new TextEncoder().encode('b{}</style><iframe srcdoc="x"></iframe>')],
    ['a.js', new TextEncoder().encode('var x = "</script ><iframe>";')],
  ]);
  const html = buildSandboxedEntryHtml({
    manifest: { type: 'game', entry: 'index.html', permissions: [] }, files, sessionId: 's', appId: 'a.b', nonce: 'n', grantedPermissions: [],
    entryHtml: '<!doctype html><html><head><link rel="stylesheet" href="a.css"></head><body><IFRAME srcdoc="x"></IFRAME><object></object><script src="a.js"></script></body></html>',
  });
  const markup = html.replace(/<script\b[\s\S]*?<\/script/gi, '');
  assert.doesNotMatch(markup, /<\/?(?:iframe|object|embed)/i);
  assert.match(html, /<\\\/script ><iframe>/, 'a script cannot close its own tag');
  assert.match(html, /require-trusted-types-for 'script'/);
  assert.ok(html.indexOf('closeNetwork()') < html.indexOf('data-ogv-inline="a.js"'), 'runs before the game');
});

test('microphone: without the permission or the device the game goes on', async () => {
  const none = await open({ manifest: { permissions: [] } });
  await assert.rejects(none.mic.start(), /Permissão obrigatória ausente/);
  const deaf = await open({ microphone: false });
  assert.equal(await deaf.mic.start(), 'unavailable');
});

test('microphone: a session closed while the player answers never opens the device', async () => {
  let answer;
  let opened = 0;
  const manager = new OgvSessionManager({
    onPermissionRequest: () => new Promise((resolve) => (answer = resolve)),
    microphone: { start: async () => ((opened += 1), 'active'), stop() {} },
  });
  const record = manager.createSession({ id: 'a', name: 'A', version: '1.0.0', type: 'game', permissions: ['microphone'] }, ['microphone']);
  const { sessionId } = record.descriptor;
  manager.transitionState(sessionId, 'running');
  const start = manager.handleRawMessage(sessionId, { channel: OGV_RPC_CHANNEL, sessionId, appId: 'a', nonce: record.nonce, id: '1', method: 'microphone.start', params: {} });
  await wait(5);
  manager.terminateSession(sessionId);
  answer(true);
  assert.equal((await start).result, 'off');
  assert.equal(opened, 0);
});

test('microphone: the iframe itself stays blocked, and the bootstrap offers the module', () => {
  assert.ok(buildIframePermissionsPolicy(['microphone']).includes('microphone=()'));
  const html = buildSandboxedEntryHtml({ manifest: { ...manifest, version: '1.0.0', type: 'game', entry: 'index.html' }, entryHtml: '<html><head></head></html>', files: new Map(), sessionId: 's', appId: 'a', nonce: 'n', grantedPermissions: ['microphone'] });
  for (const name of ['microphone.start', 'microphone.stop', 'microphoneLevel']) assert.ok(html.includes(name), name);
  const script = /<script data-ogv-runtime-bootstrap="true">([\s\S]*?)<\/script>/.exec(html)[1];
  assert.doesNotThrow(() => new Function(script));
});

test('voice detector: near voice counts, steady noise and silence do not', () => {
  const rate = 48000;
  const hear = (signal, seconds = 3) => {
    const detector = new OgvVoiceDetector();
    let voiced = 0;
    for (let end = OGV_VOICE_WINDOW; end < seconds * rate; end += 1600) {
      const samples = Float32Array.from({ length: OGV_VOICE_WINDOW }, (_, i) => signal((end - OGV_VOICE_WINDOW + i) / rate));
      if (detector.push(samples, rate, 1600 / rate).voice >= 0.5) voiced += 1600 / rate;
    }
    return voiced;
  };
  const room = () => (Math.random() - 0.5) * 0.002;
  const vowel = (t) => (t > 1 ? [1, 2, 3, 4, 5, 6, 8].reduce((sum, h) => sum + Math.sin(2 * Math.PI * h * (170 * t + 1.2 * Math.sin(5 * t))) / h, 0) * 0.04 : 0);
  assert.equal(hear(room), 0);
  assert.equal(hear((t) => (t > 1 ? (Math.random() - 0.5) * 0.05 : room())), 0);
  assert.ok(hear((t) => room() + vowel(t)) > 1.5);

  // A whisper has no tone: breath noise that rises and falls like syllables. One long gust is not a whisper.
  let low = 0;
  const breath = (envelope) => (t) => {
    const noise = (Math.random() - 0.5) * envelope(t);
    low += (noise - low) * 0.12;
    return room() * 0.3 + (noise - low) * 0.05;
  };
  assert.ok(hear(breath((t) => (t > 1 ? Math.max(0, Math.sin(2 * Math.PI * 2.5 * t)) ** 0.6 : 0))) > 0.5, 'whisper');
  assert.equal(hear(breath((t) => (t > 1 ? Math.exp(-(t - 1) * 2) : 0))), 0, 'one gust');
});
