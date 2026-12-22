(function () {
  'use strict';

  const noteListEl = document.getElementById('noteList');
  const titleEl = document.getElementById('titleInput');
  const bodyEl = document.getElementById('bodyInput');
  const saveStatusEl = document.getElementById('saveStatus');
  const charCountEl = document.getElementById('charCount');
  const newBtn = document.getElementById('newBtn');
  const delBtn = document.getElementById('delBtn');
  const vkBtn = document.getElementById('vkBtn');

  const ogv = window.OGV;
  let slots = [];
  let activeSlot = 'nota_1';
  let saveTimer = null;

  function renderCount() {
    charCountEl.textContent = bodyEl.value.length + ' caracteres';
  }

  function renderList() {
    while (noteListEl.firstChild) noteListEl.removeChild(noteListEl.firstChild);
    slots.forEach((s) => {
      const li = document.createElement('li');
      li.className = s.slot === activeSlot ? 'active' : '';
      li.textContent = (s.meta && s.meta.title) || s.slot;
      li.addEventListener('click', () => { void openSlot(s.slot); });
      noteListEl.appendChild(li);
    });
  }

  async function saveCurrent() {
    if (!ogv || !ogv.permissions.has('storage')) return;
    saveStatusEl.textContent = 'Salvando…';
    const title = titleEl.value.trim() || 'Sem título';
    await ogv.saves.saveSlot(activeSlot, { title, body: bodyEl.value }, { title });
    slots = await ogv.saves.listSlots();
    renderList();
    saveStatusEl.textContent = 'Salvo ' + new Date().toLocaleTimeString('pt-BR');
  }

  function scheduleSave() {
    renderCount();
    saveStatusEl.textContent = 'Alterações pendentes…';
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { void saveCurrent(); }, 400);
  }

  async function openSlot(slotId) {
    activeSlot = slotId;
    if (ogv && ogv.permissions.has('storage')) {
      const rec = await ogv.saves.loadSlot(slotId);
      titleEl.value = (rec && rec.data && rec.data.title) || 'Nota';
      bodyEl.value = (rec && rec.data && rec.data.body) || '';
    }
    renderCount();
    renderList();
  }

  newBtn.addEventListener('click', async () => {
    const id = 'nota_' + Date.now();
    activeSlot = id;
    titleEl.value = 'Nova nota';
    bodyEl.value = '';
    renderCount();
    await saveCurrent();
  });

  delBtn.addEventListener('click', async () => {
    if (!ogv || slots.length <= 1) return;
    await ogv.saves.deleteSlot(activeSlot);
    slots = await ogv.saves.listSlots();
    await openSlot(slots[0].slot);
  });

  vkBtn.addEventListener('click', async () => {
    if (!ogv) return;
    const res = await ogv.keyboard.requestInput({
      initialValue: bodyEl.value,
      placeholder: 'Editar nota no teclado virtual…',
      maxLength: 4000,
      multiline: true,
    });
    if (res && res.submitted) {
      bodyEl.value = res.value;
      scheduleSave();
    }
  });

  titleEl.addEventListener('input', scheduleSave);
  bodyEl.addEventListener('input', scheduleSave);

  async function init() {
    if (ogv) {
      ogv.lifecycle.onBeforeExit(() => { void saveCurrent(); });
      slots = await ogv.saves.listSlots();
      if (slots.length === 0) {
        titleEl.value = 'Bem-vindo ao OGV Notes';
        bodyEl.value = 'Este editor roda isolado no OGV Runtime usando OGV.saves e OGV.keyboard.';
        await saveCurrent();
      } else {
        await openSlot(slots[0].slot);
      }
      ogv.lifecycle.ready();
    } else {
      titleEl.value = 'Nota standalone';
      renderCount();
    }
  }

  void init();
})();
