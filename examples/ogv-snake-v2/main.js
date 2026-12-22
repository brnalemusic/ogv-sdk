(() => {
  'use strict';

  const GRID_SIZE = 20;
  const LEGACY_KEY_BEST = 'ogv-snake:best';
  const PROFILE_SLOT = 'profile';
  const SPEED_INTERVALS = {
    chill: 0.19,
    classic: 0.145,
    turbo: 0.098,
  };
  const COMBO_WINDOW_MS = 3200;

  const ogv = window.OGV || null;
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas ? canvas.getContext('2d', { alpha: false }) : null;
  const scoreEl = document.getElementById('score-value');
  const comboEl = document.getElementById('combo-value');
  const bestEl = document.getElementById('best-value');
  const overlayEl = document.getElementById('overlay');
  const overlayTitleEl = document.getElementById('overlay-title');
  const overlaySubEl = document.getElementById('overlay-subtitle');
  const profileMetaEl = document.getElementById('profile-meta');
  const primaryBtn = document.getElementById('primary-btn');
  const pauseBtn = document.getElementById('pause-btn');
  const methodPill = document.getElementById('method-pill');
  const modeBtns = Array.from(document.querySelectorAll('.mode-btn'));
  const dpadBtns = Array.from(document.querySelectorAll('[data-dir]'));

  const state = {
    mode: 'ready', // 'ready' | 'playing' | 'paused' | 'gameover'
    speedMode: 'classic',
    snake: [],
    dir: { x: 1, y: 0 },
    nextDir: { x: 1, y: 0 },
    food: { x: 14, y: 10 },
    score: 0,
    combo: 1,
    lastEatMs: 0,
    profile: {
      schema: 2,
      bestScore: 0,
      gamesPlayed: 0,
      totalApples: 0,
      speedMode: 'classic',
      migratedFromV1: false,
    },
    lastFrame: 0,
    accum: 0,
  };

  function renderProfileMeta() {
    const p = state.profile;
    const mig = p.migratedFromV1 ? ' · Migrated v1→v2' : ' · Schema v2';
    profileMetaEl.textContent = 'Games: ' + p.gamesPlayed + ' · Apples: ' + p.totalApples + mig;
    bestEl.textContent = String(p.bestScore);
    modeBtns.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.speed === state.speedMode);
    });
  }

  function updateHud() {
    scoreEl.textContent = String(state.score);
    comboEl.textContent = 'x' + state.combo;
    bestEl.textContent = String(state.profile.bestScore);
  }

  async function saveProfile() {
    if (!ogv || !ogv.permissions.has('storage')) return;
    state.profile.speedMode = state.speedMode;
    await ogv.storage.set(LEGACY_KEY_BEST, String(state.profile.bestScore)).catch(() => {});
    await ogv.saves.saveSlot(PROFILE_SLOT, state.profile, {
      bestScore: state.profile.bestScore,
      schema: 2,
    }).catch(() => {});
  }

  function spawnFood() {
    for (let i = 0; i < 200; i += 1) {
      const fx = Math.floor(Math.random() * GRID_SIZE);
      const fy = Math.floor(Math.random() * GRID_SIZE);
      if (!state.snake.some((s) => s.x === fx && s.y === fy)) {
        state.food = { x: fx, y: fy };
        return;
      }
    }
  }

  function startRun() {
    state.snake = [
      { x: 6, y: 10 },
      { x: 5, y: 10 },
      { x: 4, y: 10 },
    ];
    state.dir = { x: 1, y: 0 };
    state.nextDir = { x: 1, y: 0 };
    state.score = 0;
    state.combo = 1;
    state.lastEatMs = 0;
    state.accum = 0;
    state.mode = 'playing';
    state.profile.gamesPlayed += 1;
    spawnFood();
    overlayEl.hidden = true;
    updateHud();
    void saveProfile();
  }

  function togglePause() {
    if (state.mode === 'playing') {
      state.mode = 'paused';
      overlayEl.hidden = false;
      overlayTitleEl.textContent = 'Paused';
      overlaySubEl.textContent = 'Press Play or P to resume.';
      primaryBtn.textContent = 'Resume';
    } else if (state.mode === 'paused') {
      state.mode = 'playing';
      overlayEl.hidden = true;
    }
  }

  function setDirection(dirName) {
    const map = {
      up: { x: 0, y: -1 },
      down: { x: 0, y: 1 },
      left: { x: -1, y: 0 },
      right: { x: 1, y: 0 },
    };
    const next = map[dirName];
    if (!next) return;
    if (next.x === -state.dir.x && next.y === -state.dir.y) return;
    state.nextDir = next;
  }

  function step() {
    state.dir = state.nextDir;
    const head = {
      x: state.snake[0].x + state.dir.x,
      y: state.snake[0].y + state.dir.y,
    };
    const hitWall = head.x < 0 || head.y < 0 || head.x >= GRID_SIZE || head.y >= GRID_SIZE;
    const hitSelf = state.snake.some((s) => s.x === head.x && s.y === head.y);
    if (hitWall || hitSelf) {
      state.mode = 'gameover';
      if (state.score > state.profile.bestScore) {
        state.profile.bestScore = state.score;
      }
      void saveProfile();
      renderProfileMeta();
      overlayEl.hidden = false;
      overlayTitleEl.textContent = 'Game Over';
      overlaySubEl.textContent = 'Final score: ' + state.score + ' · Best: ' + state.profile.bestScore;
      primaryBtn.textContent = 'Play Again';
      return;
    }

    state.snake.unshift(head);
    if (head.x === state.food.x && head.y === state.food.y) {
      const nowMs = Date.now();
      state.combo = state.lastEatMs && nowMs - state.lastEatMs <= COMBO_WINDOW_MS ? Math.min(3, state.combo + 1) : 1;
      state.lastEatMs = nowMs;
      state.score += state.combo;
      state.profile.totalApples += 1;
      if (state.score > state.profile.bestScore) state.profile.bestScore = state.score;
      if (ogv && ogv.achievements && ogv.permissions.has('achievements')) {
        if (state.score >= 1) void ogv.achievements.unlock('first-bite', 'First Bite', 'Collect your first node.').catch(() => {});
        if (state.combo >= 3) void ogv.achievements.unlock('combo-x3', 'Velocity Chain', 'Reach a x3 combo multiplier.').catch(() => {});
      }
      spawnFood();
      updateHud();
    } else {
      state.snake.pop();
    }
  }

  function draw() {
    if (!ctx) return;
    const size = canvas.width;
    const cell = size / GRID_SIZE;
    ctx.fillStyle = '#0c0d12';
    ctx.fillRect(0, 0, size, size);

    // Subtle grid
    ctx.strokeStyle = 'rgba(255,255,255,0.03)';
    ctx.lineWidth = 1;
    for (let i = 1; i < GRID_SIZE; i += 1) {
      const p = i * cell;
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, size); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(size, p); ctx.stroke();
    }

    // Food node
    ctx.fillStyle = state.combo >= 3 ? '#fbbf24' : '#38bdf8';
    ctx.beginPath();
    ctx.arc((state.food.x + 0.5) * cell, (state.food.y + 0.5) * cell, cell * 0.34, 0, Math.PI * 2);
    ctx.fill();

    // Snake segments
    state.snake.forEach((seg, idx) => {
      ctx.fillStyle = idx === 0 ? '#f4f4f6' : idx % 2 === 0 ? '#38bdf8' : '#0284c7';
      ctx.fillRect(seg.x * cell + 2, seg.y * cell + 2, cell - 4, cell - 4);
    });
  }

  function loop(ts) {
    const dt = state.lastFrame ? Math.min(0.05, (ts - state.lastFrame) / 1000) : 0;
    state.lastFrame = ts;
    if (state.mode === 'playing') {
      state.accum += dt;
      const interval = SPEED_INTERVALS[state.speedMode] || SPEED_INTERVALS.classic;
      while (state.accum >= interval) {
        state.accum -= interval;
        step();
      }
    }
    draw();
    window.requestAnimationFrame(loop);
  }

  primaryBtn.addEventListener('click', () => {
    if (state.mode === 'paused') togglePause();
    else startRun();
  });
  pauseBtn.addEventListener('click', togglePause);
  modeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.speedMode = btn.dataset.speed || 'classic';
      renderProfileMeta();
      void saveProfile();
    });
  });
  dpadBtns.forEach((btn) => {
    btn.addEventListener('click', () => setDirection(btn.dataset.dir));
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') setDirection('up');
    else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') setDirection('down');
    else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') setDirection('left');
    else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') setDirection('right');
    else if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') togglePause();
    else if (e.key === 'Enter' && state.mode !== 'playing') {
      if (state.mode === 'paused') togglePause();
      else startRun();
    }
  });

  async function init() {
    if (ogv) {
      if (methodPill && ogv.input) {
        methodPill.textContent = String(ogv.input.getActiveMethod()).toUpperCase();
        ogv.input.onMethodChange((m) => { methodPill.textContent = String(m).toUpperCase(); });
      }
      ogv.lifecycle.onPause(() => { if (state.mode === 'playing') togglePause(); });
      ogv.lifecycle.onBeforeExit(() => { void saveProfile(); });

      if (ogv.permissions.has('storage') && ogv.saves && typeof ogv.saves.migrate === 'function') {
        await ogv.saves.migrate({
          targetVersion: 2,
          backupBeforeDestructive: true,
          steps: [
            {
              fromVersion: 1,
              toVersion: 2,
              name: 'migrate-v1-best-to-v2-profile',
              migrate: async ({ storage, saves }) => {
                const legacyRaw = await storage.get(LEGACY_KEY_BEST);
                const legacyBest = legacyRaw ? Math.max(0, Number.parseInt(legacyRaw, 10) || 0) : 0;
                const migratedProfile = {
                  schema: 2,
                  bestScore: legacyBest,
                  gamesPlayed: 0,
                  totalApples: 0,
                  speedMode: 'classic',
                  migratedFromV1: legacyBest > 0,
                };
                await saves.saveSlot(PROFILE_SLOT, migratedProfile, {
                  bestScore: legacyBest,
                  schema: 2,
                });
              },
            },
          ],
        });
      }

      if (ogv.permissions.has('storage')) {
        const rec = await ogv.saves.loadSlot(PROFILE_SLOT).catch(() => null);
        if (rec && rec.data) {
          state.profile = { ...state.profile, ...rec.data };
          if (SPEED_INTERVALS[state.profile.speedMode]) {
            state.speedMode = state.profile.speedMode;
          }
        }
        const legacyRaw = await ogv.storage.get(LEGACY_KEY_BEST).catch(() => null);
        const legacyBest = legacyRaw ? Math.max(0, Number.parseInt(legacyRaw, 10) || 0) : 0;
        if (legacyBest > state.profile.bestScore) state.profile.bestScore = legacyBest;
      }

      renderProfileMeta();
      updateHud();
      void ogv.lifecycle.ready();
    } else {
      renderProfileMeta();
      updateHud();
    }
    window.requestAnimationFrame(loop);
  }

  void init();
})();
