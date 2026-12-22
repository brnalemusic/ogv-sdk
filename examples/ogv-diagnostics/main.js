(function () {
  'use strict';

  const sysEl = document.getElementById('sysInfo');
  const methodEl = document.getElementById('inputMethod');
  const padEl = document.getElementById('gamepadState');
  const logEl = document.getElementById('logOut');
  const ogv = window.OGV;

  function log(line) {
    const stamp = new Date().toLocaleTimeString('pt-BR');
    logEl.textContent = '[' + stamp + '] ' + line + '\n' + logEl.textContent.slice(0, 1200);
  }

  async function pollPads() {
    if (!ogv) return;
    try {
      const pads = await ogv.input.getGamepads();
      if (!pads || pads.length === 0) {
        padEl.textContent = 'Nenhum controle conectado.';
      } else {
        padEl.textContent = pads
          .map((p) => '#' + p.index + ' ' + p.id + '\nEixos: ' + p.axes.map((a) => a.toFixed(2)).join(', '))
          .join('\n\n');
      }
    } catch {}
  }

  document.getElementById('rumbleBtn').addEventListener('click', async () => {
    const ok = await ogv?.input.rumble(180, 0.7, 0);
    log('input.rumble() => ' + String(ok));
  });
  document.getElementById('kbBtn').addEventListener('click', async () => {
    const res = await ogv?.keyboard.requestInput({ initialValue: 'Teste OGV', placeholder: 'Digite…' });
    log('keyboard.requestInput() => ' + JSON.stringify(res));
  });
  document.getElementById('storageBtn').addEventListener('click', async () => {
    const now = String(Date.now());
    await ogv?.storage.set('diag_ping', now);
    const read = await ogv?.storage.get('diag_ping');
    const quota = await ogv?.storage.getQuota();
    log('storage round-trip: ' + (read === now ? 'OK' : 'FAIL') + ' | cota: ' + JSON.stringify(quota));
  });
  document.getElementById('notifBtn').addEventListener('click', async () => {
    await ogv?.notifications.show({ title: 'OGV Diagnostics', body: 'Notificação RPC funcional!', level: 'success' });
    log('notifications.show() => enviada');
  });
  document.getElementById('achBtn').addEventListener('click', async () => {
    const res = await ogv?.achievements.unlock('diag-run', 'Testador OGV', 'Executou o diagnóstico completo.');
    log('achievements.unlock() => ' + JSON.stringify(res));
  });
  document.getElementById('fsBtn').addEventListener('click', async () => {
    const ok = await ogv?.display.requestFullscreen();
    log('display.requestFullscreen() => ' + String(ok));
  });

  async function init() {
    if (!ogv) {
      sysEl.textContent = 'window.OGV indisponível (modo standalone).';
      return;
    }
    const info = await ogv.system.getInfo();
    const vp = await ogv.display.getViewport();
    const perms = ogv.permissions.list();
    sysEl.textContent = JSON.stringify(
      { info, viewport: vp, audio: { volume: ogv.audio.getVolume(), muted: ogv.audio.isMuted() }, permissions: perms },
      null,
      2
    );
    methodEl.textContent = ogv.input.getActiveMethod();
    ogv.input.onMethodChange((m) => { methodEl.textContent = m; log('Método -> ' + m); });
    ogv.input.onGamepadAction((ev) => {
      if (ev.pressed) log('Gamepad action: ' + ev.action);
    });
    ogv.lifecycle.ready();
    setInterval(() => { void pollPads(); }, 350);
    void pollPads();
  }

  void init();
})();
