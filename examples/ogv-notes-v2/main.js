(function () {
  'use strict';

  const noteListEl = document.getElementById('noteList');
  const searchInputEl = document.getElementById('searchInput');
  const titleEl = document.getElementById('titleInput');
  const tagsEl = document.getElementById('tagsInput');
  const bodyEl = document.getElementById('bodyInput');
  const saveStatusEl = document.getElementById('saveStatus');
  const charCountEl = document.getElementById('charCount');
  const migrationBadgeEl = document.getElementById('migrationBadge');
  const newBtn = document.getElementById('newBtn');
  const pinBtn = document.getElementById('pinBtn');
  const delBtn = document.getElementById('delBtn');
  const vkBtn = document.getElementById('vkBtn');

  const ogv = window.OGV;
  let slots = [];
  let activeSlot = 'nota_1';
  let activePinned = false;
  let saveTimer = null;

  function parseTags(raw) {
    return String(raw || '')
      .split(',')
      .map((t) => t.trim().replace(/^#/, '').toLowerCase())
      .filter(Boolean)
      .slice(0, 8);
  }

  function renderCount() {
    const text = bodyEl.value;
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    charCountEl.textContent = words + ' palavras · ' + text.length + ' caracteres';
  }

  function renderPinButton() {
    pinBtn.classList.toggle('active', activePinned);
    pinBtn.textContent = activePinned ? 'Fixada' : 'Fixar';
  }

  function renderList() {
    while (noteListEl.firstChild) noteListEl.removeChild(noteListEl.firstChild);
    const q = String(searchInputEl.value || '').trim().toLowerCase().replace(/^#/, '');
    const sorted = [...slots].sort((a, b) => {
      const pA = a.meta && a.meta.pinned ? 1 : 0;
      const pB = b.meta && b.meta.pinned ? 1 : 0;
      if (pA !== pB) return pB - pA;
      return String(b.savedAt || '').localeCompare(String(a.savedAt || ''));
    });

    sorted
      .filter((s) => {
        if (!q) return true;
        const title = String((s.meta && s.meta.title) || s.slot).toLowerCase();
        const tags = Array.isArray(s.meta && s.meta.tags)
          ? s.meta.tags.join(' ').toLowerCase()
          : '';
        return title.includes(q) || tags.includes(q);
      })
      .forEach((s) => {
        const li = document.createElement('li');
        li.className = s.slot === activeSlot ? 'active' : '';

        const row = document.createElement('div');
        row.className = 'note-row';
        const nameSpan = document.createElement('span');
        nameSpan.textContent = (s.meta && s.meta.title) || s.slot;
        row.appendChild(nameSpan);
        if (s.meta && s.meta.pinned) {
          const pinSpan = document.createElement('span');
          pinSpan.className = 'pin-mark';
          pinSpan.textContent = '★';
          row.appendChild(pinSpan);
        }
        li.appendChild(row);

        const tags = Array.isArray(s.meta && s.meta.tags) ? s.meta.tags : [];
        if (tags.length > 0) {
          const tagsDiv = document.createElement('div');
          tagsDiv.className = 'note-tags';
          tagsDiv.textContent = tags.map((t) => '#' + t).join(' ');
          li.appendChild(tagsDiv);
        }

        li.addEventListener('click', () => {
          void openSlot(s.slot);
        });
        noteListEl.appendChild(li);
      });
  }

  async function saveCurrent() {
    if (!ogv || !ogv.permissions.has('storage')) return;
    saveStatusEl.textContent = 'Salvando…';
    const title = titleEl.value.trim() || 'Sem título';
    const tags = parseTags(tagsEl.value);
    const data = {
      schema: 2,
      title,
      body: bodyEl.value,
      tags,
      pinned: activePinned,
    };
    await ogv.saves.saveSlot(activeSlot, data, {
      title,
      tags,
      pinned: activePinned,
      schema: 2,
    });
    slots = await ogv.saves.listSlots();
    renderList();
    saveStatusEl.textContent = 'Salvo ' + new Date().toLocaleTimeString('pt-BR');
  }

  function scheduleSave() {
    renderCount();
    saveStatusEl.textContent = 'Alterações pendentes…';
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      void saveCurrent();
    }, 400);
  }

  async function openSlot(slotId) {
    activeSlot = slotId;
    if (ogv && ogv.permissions.has('storage')) {
      const rec = await ogv.saves.loadSlot(slotId);
      const d = (rec && rec.data) || {};
      titleEl.value = d.title || 'Nota';
      bodyEl.value = d.body || '';
      tagsEl.value = Array.isArray(d.tags) ? d.tags.join(', ') : '';
      activePinned = Boolean(d.pinned);
    }
    renderPinButton();
    renderCount();
    renderList();
  }

  newBtn.addEventListener('click', async () => {
    const id = 'nota_' + Date.now();
    activeSlot = id;
    activePinned = false;
    titleEl.value = 'Nova nota';
    tagsEl.value = '';
    bodyEl.value = '';
    renderPinButton();
    renderCount();
    await saveCurrent();
  });

  pinBtn.addEventListener('click', () => {
    activePinned = !activePinned;
    renderPinButton();
    scheduleSave();
  });

  delBtn.addEventListener('click', async () => {
    if (!ogv || slots.length <= 1) return;
    await ogv.saves.deleteSlot(activeSlot);
    slots = await ogv.saves.listSlots();
    if (slots.length > 0) await openSlot(slots[0].slot);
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

  searchInputEl.addEventListener('input', renderList);
  titleEl.addEventListener('input', scheduleSave);
  tagsEl.addEventListener('input', scheduleSave);
  bodyEl.addEventListener('input', scheduleSave);

  async function init() {
    if (ogv) {
      ogv.lifecycle.onBeforeExit(() => {
        void saveCurrent();
      });

      if (ogv.permissions.has('storage') && ogv.saves && typeof ogv.saves.migrate === 'function') {
        const mig = await ogv.saves.migrate({
          targetVersion: 2,
          backupBeforeDestructive: true,
          steps: [
            {
              fromVersion: 1,
              toVersion: 2,
              name: 'upgrade-v1-notes-to-v2-tagged',
              migrate: async ({ saves }) => {
                const existing = await saves.listSlots();
                for (const meta of existing) {
                  const rec = await saves.loadSlot(meta.slot);
                  if (!rec || !rec.data) continue;
                  if (rec.data.schema === 2) continue;
                  const upgraded = {
                    schema: 2,
                    title: rec.data.title || meta.slot,
                    body: rec.data.body || '',
                    tags: Array.isArray(rec.data.tags) ? rec.data.tags : [],
                    pinned: Boolean(rec.data.pinned),
                    migratedFromV1: true,
                  };
                  await saves.saveSlot(meta.slot, upgraded, {
                    title: upgraded.title,
                    tags: upgraded.tags,
                    pinned: upgraded.pinned,
                    schema: 2,
                  });
                }
              },
            },
          ],
        });
        if (mig && mig.migrated) {
          migrationBadgeEl.textContent = 'Migrado v1 → v2';
        }
      }

      slots = await ogv.saves.listSlots();
      if (slots.length === 0) {
        titleEl.value = 'Bem-vindo ao OGV Notes v0.2.0';
        tagsEl.value = 'ogv, v2';
        activePinned = true;
        bodyEl.value =
          'Suas notas da versão 0.1.0 são preservadas e migradas automaticamente para o schema v2 com tags, busca e fixação.';
        renderPinButton();
        await saveCurrent();
      } else {
        await openSlot(slots[0].slot);
      }
      ogv.lifecycle.ready();
    } else {
      titleEl.value = 'Nota standalone v0.2.0';
      renderCount();
    }
  }

  void init();
})();
