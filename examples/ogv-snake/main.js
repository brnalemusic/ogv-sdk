(() => {
  'use strict';

  const GRID_SIZE = 20;
  const BASE_STEP_SEC = 0.148;
  const MIN_STEP_SEC = 0.068;
  const STEP_ACCEL_PER_POINT = 0.0038;
  const MAX_DT = 0.05;
  const SWIPE_THRESHOLD_PX = 22;
  const STORAGE_KEY_BEST = 'ogv-snake:best';

  const ACHIEVEMENTS = {
    firstBite: {
      id: 'first-bite',
      title: 'First Bite',
      description: 'Collect your first energy node.',
      target: 1,
    },
    scoreTen: {
      id: 'score-10',
      title: 'Double Digits',
      description: 'Reach a score of 10 in a single run.',
      target: 10,
    },
  };

  const DIRECTIONS = {
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 },
  };

  const HINTS = {
    keyboard: 'Arrows / WASD move · P / Esc pause · Enter start · R restart',
    mouse: 'Click Play or use Arrows / WASD · P pause',
    gamepad: 'D-Pad / Stick move · Confirm start · Menu pause',
    touch: 'Swipe board or tap D-Pad · Center button pauses',
  };

  const ogv = window.OGV || null;

  const dom = {
    shell: document.getElementById('shell'),
    stage: document.getElementById('stage'),
    canvas: document.getElementById('game-canvas'),
    scoreValue: document.getElementById('score-value'),
    bestValue: document.getElementById('best-value'),
    muteBtn: document.getElementById('mute-btn'),
    pauseBtn: document.getElementById('pause-btn'),
    soundWave1: document.getElementById('sound-wave-1'),
    soundWave2: document.getElementById('sound-wave-2'),
    soundMuteX1: document.getElementById('sound-mute-x1'),
    soundMuteX2: document.getElementById('sound-mute-x2'),
    pauseBar1: document.getElementById('pause-bar-1'),
    pauseBar2: document.getElementById('pause-bar-2'),
    playTri: document.getElementById('play-tri'),
    overlay: document.getElementById('overlay'),
    overlayEyebrow: document.getElementById('overlay-eyebrow'),
    overlayTitle: document.getElementById('overlay-title'),
    overlaySubtitle: document.getElementById('overlay-subtitle'),
    resultRow: document.getElementById('result-row'),
    finalScore: document.getElementById('final-score'),
    finalBest: document.getElementById('final-best'),
    primaryBtn: document.getElementById('primary-btn'),
    restartBtn: document.getElementById('restart-btn'),
    controlHint: document.getElementById('control-hint'),
    methodPill: document.getElementById('method-pill'),
    dpad: document.getElementById('dpad'),
    dpadPause: document.getElementById('dpad-pause'),
    toast: document.getElementById('achievement-toast'),
    toastTitle: document.getElementById('toast-title'),
  };

  const ctx = dom.canvas.getContext('2d', { alpha: false });

  const state = {
    mode: 'ready', // 'ready' | 'playing' | 'paused' | 'gameover'
    shellPaused: false,
    reducedMotion: detectReducedMotion(),
    activeMethod: readActiveMethod(),
    userMuted: false,
    ogvMuted: ogv?.audio?.isMuted ? Boolean(ogv.audio.isMuted()) : false,
    ogvVolume: ogv?.audio?.getVolume ? clamp01(ogv.audio.getVolume()) : 1,

    snake: [],
    prevSnake: [],
    dir: { x: 1, y: 0 },
    dirQueue: [],
    food: { x: 14, y: 10 },
    particles: [],

    score: 0,
    bestScore: 0,
    isNewBest: false,
    unlocked: new Set(),

    moveAccum: 0,
    stepInterval: BASE_STEP_SEC,
    pulsePhase: 0,
    shakeTime: 0,
    boardPx: 480,
    cellPx: 24,
    dpr: 1,
    rafId: 0,
    lastFrame: 0,
    toastTimer: 0,
  };

  let audioCtx = null;
  let touchStart = null;
  const cleanups = [];

  function clamp01(n) {
    const v = Number(n);
    if (!Number.isFinite(v)) return 1;
    return Math.max(0, Math.min(1, v));
  }

  function detectReducedMotion() {
    try {
      if (ogv?.display?.isReducedMotion && ogv.display.isReducedMotion()) {
        return true;
      }
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return true;
      }
    } catch {
      // Ignore unavailable environment APIs.
    }
    return false;
  }

  function readActiveMethod() {
    try {
      if (ogv?.input?.getActiveMethod) {
        const method = ogv.input.getActiveMethod();
        if (method === 'keyboard' || method === 'mouse' || method === 'gamepad' || method === 'touch') {
          return method;
        }
      }
    } catch {
      // Fallback to touch detection.
    }
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) {
      return 'touch';
    }
    return 'keyboard';
  }

  function setActiveMethod(method, skipResize) {
    if (method !== 'keyboard' && method !== 'mouse' && method !== 'gamepad' && method !== 'touch') {
      return;
    }
    state.activeMethod = method;
    dom.methodPill.textContent = method.toUpperCase();
    dom.controlHint.textContent = HINTS[method] || HINTS.keyboard;
    dom.shell.classList.toggle('show-touch', method === 'touch');
    if (!skipResize) {
      resizeCanvas();
    }
  }

  function isEffectivelyMuted() {
    return state.userMuted || state.ogvMuted || state.ogvVolume <= 0.001;
  }

  function updateAudioIcon() {
    const muted = isEffectivelyMuted();
    dom.soundWave1.hidden = muted;
    dom.soundWave2.hidden = muted;
    dom.soundMuteX1.hidden = !muted;
    dom.soundMuteX2.hidden = !muted;
    dom.muteBtn.setAttribute('aria-pressed', String(muted));
  }

  function updatePauseIcon() {
    const showPlay = state.mode === 'paused' || state.mode === 'ready';
    dom.pauseBar1.hidden = showPlay;
    dom.pauseBar2.hidden = showPlay;
    dom.playTri.hidden = !showPlay;
    dom.pauseBtn.setAttribute('aria-label', showPlay ? 'Resume or play game' : 'Pause game');
  }

  function ensureAudioContext() {
    if (isEffectivelyMuted()) return null;
    if (!audioCtx) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      try {
        audioCtx = new Ctor();
      } catch {
        return null;
      }
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freqStart, freqEnd, durationSec, type, gainPeak) {
    if (isEffectivelyMuted() || state.shellPaused) return;
    const ac = ensureAudioContext();
    if (!ac) return;
    try {
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freqStart, now);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + durationSec);
      }
      const vol = clamp01(state.ogvVolume) * (gainPeak || 0.08);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    } catch {
      // Ignore Web Audio errors on restricted devices.
    }
  }

  function resetRunState() {
    const startX = Math.floor(GRID_SIZE / 2) - 1;
    const startY = Math.floor(GRID_SIZE / 2);
    state.snake = [
      { x: startX, y: startY },
      { x: startX - 1, y: startY },
      { x: startX - 2, y: startY },
    ];
    state.prevSnake = state.snake.map((seg) => ({ x: seg.x, y: seg.y }));
    state.dir = { x: 1, y: 0 };
    state.dirQueue = [];
    state.score = 0;
    state.isNewBest = false;
    state.moveAccum = 0;
    state.stepInterval = BASE_STEP_SEC;
    state.shakeTime = 0;
    state.particles = [];
    spawnFood();
    updateHud();
  }

  function spawnFood() {
    const occupied = new Set(state.snake.map((seg) => seg.x + ',' + seg.y));
    const free = [];
    for (let y = 0; y < GRID_SIZE; y += 1) {
      for (let x = 0; x < GRID_SIZE; x += 1) {
        if (!occupied.has(x + ',' + y)) {
          free.push({ x, y });
        }
      }
    }
    if (free.length === 0) {
      state.food = { x: 0, y: 0 };
      return;
    }
    const pick = free[Math.floor(Math.random() * free.length)];
    state.food = pick;
  }

  function spawnParticles(gridX, gridY, count) {
    if (state.reducedMotion) return;
    const cx = (gridX + 0.5) * state.cellPx;
    const cy = (gridY + 0.5) * state.cellPx;
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const speed = (40 + Math.random() * 80) * (state.cellPx / 24);
      state.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.36 + Math.random() * 0.16,
        maxLife: 0.52,
        size: Math.max(2, state.cellPx * 0.14),
      });
    }
  }

  function updateHud() {
    dom.scoreValue.textContent = String(state.score);
    dom.bestValue.textContent = String(state.bestScore);
    updatePauseIcon();
  }

  function showToast(title) {
    dom.toastTitle.textContent = title;
    dom.toast.hidden = false;
    if (state.toastTimer) {
      window.clearTimeout(state.toastTimer);
    }
    state.toastTimer = window.setTimeout(() => {
      dom.toast.hidden = true;
      state.toastTimer = 0;
    }, 3000);
  }

  function syncOverlay() {
    if (state.mode === 'playing' && !state.shellPaused) {
      dom.overlay.hidden = true;
      updatePauseIcon();
      return;
    }

    dom.overlay.hidden = false;

    if (state.mode === 'ready') {
      dom.overlayEyebrow.textContent = 'OPEN GAMING VESPERA';
      dom.overlayTitle.textContent = 'OGV Snake';
      dom.overlaySubtitle.textContent =
        'Collect energy nodes, keep your rhythm, and chase a new best score.';
      dom.resultRow.hidden = true;
      dom.primaryBtn.textContent = 'Play';
      dom.restartBtn.hidden = true;
    } else if (state.mode === 'paused' || state.shellPaused) {
      dom.overlayEyebrow.textContent = state.shellPaused ? 'SESSION SUSPENDED' : 'PAUSED';
      dom.overlayTitle.textContent = 'Paused';
      dom.overlaySubtitle.textContent = state.shellPaused
        ? 'The OGV Runtime paused this session. Resume when ready.'
        : 'Take a breather. Your run is preserved.';
      dom.resultRow.hidden = true;
      dom.primaryBtn.textContent = 'Resume';
      dom.restartBtn.hidden = false;
    } else if (state.mode === 'gameover') {
      dom.overlayEyebrow.textContent = state.isNewBest ? 'NEW RECORD' : 'RUN ENDED';
      dom.overlayTitle.textContent = state.isNewBest ? 'Best Score!' : 'Game Over';
      dom.overlaySubtitle.textContent =
        'Press confirm, Enter, Space, or Restart to jump right back in.';
      dom.finalScore.textContent = String(state.score);
      dom.finalBest.textContent = String(state.bestScore);
      dom.resultRow.hidden = false;
      dom.primaryBtn.textContent = 'Play Again';
      dom.restartBtn.hidden = true;
    }

    updatePauseIcon();
  }

  async function loadPersistence() {
    if (!ogv) return;

    if (ogv.storage?.get) {
      try {
        const raw = await ogv.storage.get(STORAGE_KEY_BEST);
        if (raw !== null && raw !== undefined) {
          const parsed = Number.parseInt(String(raw), 10);
          if (Number.isFinite(parsed) && parsed >= 0) {
            state.bestScore = Math.max(state.bestScore, parsed);
            updateHud();
          }
        }
      } catch {
        // Storage permission denied or unavailable.
      }
    }

    if (ogv.achievements?.list) {
      try {
        const list = await ogv.achievements.list();
        if (Array.isArray(list)) {
          for (const item of list) {
            if (item && typeof item.id === 'string') {
              state.unlocked.add(item.id);
            }
          }
        }
      } catch {
        // Achievements API unavailable.
      }
    }
  }

  async function persistBestScore() {
    if (!ogv?.storage?.set) return;
    try {
      await ogv.storage.set(STORAGE_KEY_BEST, String(state.bestScore));
    } catch {
      // Ignore persistence errors to keep gameplay uninterrupted.
    }
  }

  async function checkAchievements(score) {
    for (const key of Object.keys(ACHIEVEMENTS)) {
      const def = ACHIEVEMENTS[key];
      if (score >= def.target && !state.unlocked.has(def.id)) {
        state.unlocked.add(def.id);
        if (ogv?.achievements?.unlock) {
          try {
            const res = await ogv.achievements.unlock(def.id, def.title, def.description);
            if (!res || res.newlyUnlocked !== false) {
              showToast(def.title);
            }
          } catch {
            showToast(def.title);
          }
        } else {
          showToast(def.title);
        }
      }
    }
  }

  function queueDirection(dirName) {
    const next = DIRECTIONS[dirName];
    if (!next) return;
    if (state.mode !== 'playing' || state.shellPaused) return;

    const lastDir = state.dirQueue.length > 0 ? state.dirQueue[state.dirQueue.length - 1] : state.dir;
    if (next.x === lastDir.x && next.y === lastDir.y) return;
    if (next.x === -lastDir.x && next.y === -lastDir.y) return;
    if (state.dirQueue.length >= 2) {
      state.dirQueue[1] = next;
    } else {
      state.dirQueue.push(next);
    }
  }

  function startGame() {
    ensureAudioContext();
    resetRunState();
    state.mode = 'playing';
    syncOverlay();
    playTone(280, 460, 0.09, 'triangle', 0.06);
    ensureLoop();
  }

  function pauseGame() {
    if (state.mode !== 'playing') return;
    state.mode = 'paused';
    syncOverlay();
    stopLoop();
    render();
  }

  function resumeGame() {
    if (state.shellPaused) return;
    if (state.mode === 'paused') {
      ensureAudioContext();
      state.mode = 'playing';
      syncOverlay();
      ensureLoop();
    } else if (state.mode === 'ready' || state.mode === 'gameover') {
      startGame();
    }
  }

  function togglePause() {
    if (state.mode === 'playing') {
      pauseGame();
    } else if (state.mode === 'paused') {
      resumeGame();
    } else if (state.mode === 'ready' || state.mode === 'gameover') {
      startGame();
    }
  }

  function triggerConfirm() {
    if (state.shellPaused) return;
    if (state.mode === 'ready' || state.mode === 'gameover') {
      startGame();
    } else if (state.mode === 'paused') {
      resumeGame();
    }
  }

  function toggleMute() {
    state.userMuted = !state.userMuted;
    updateAudioIcon();
    if (!isEffectivelyMuted()) {
      ensureAudioContext();
      playTone(440, 520, 0.06, 'sine', 0.05);
    }
  }

  function stepSnake() {
    state.prevSnake = state.snake.map((seg) => ({ x: seg.x, y: seg.y }));

    if (state.dirQueue.length > 0) {
      state.dir = state.dirQueue.shift();
    }

    const head = state.snake[0];
    const nextHead = {
      x: head.x + state.dir.x,
      y: head.y + state.dir.y,
    };

    // Wall collision
    if (nextHead.x < 0 || nextHead.x >= GRID_SIZE || nextHead.y < 0 || nextHead.y >= GRID_SIZE) {
      handleGameOver();
      return;
    }

    const willEat = nextHead.x === state.food.x && nextHead.y === state.food.y;
    const collisionLimit = willEat ? state.snake.length : state.snake.length - 1;

    for (let i = 0; i < collisionLimit; i += 1) {
      if (state.snake[i].x === nextHead.x && state.snake[i].y === nextHead.y) {
        handleGameOver();
        return;
      }
    }

    state.snake.unshift(nextHead);

    if (willEat) {
      state.score += 1;
      state.stepInterval = Math.max(MIN_STEP_SEC, BASE_STEP_SEC - state.score * STEP_ACCEL_PER_POINT);
      if (state.score > state.bestScore) {
        state.bestScore = state.score;
        state.isNewBest = true;
        persistBestScore();
      }
      spawnParticles(nextHead.x, nextHead.y, 10);
      playTone(480 + Math.min(260, state.score * 16), 760 + Math.min(220, state.score * 12), 0.11, 'sine', 0.08);
      spawnFood();
      updateHud();
      checkAchievements(state.score);
    } else {
      state.snake.pop();
    }
  }

  function handleGameOver() {
    state.mode = 'gameover';
    state.shakeTime = state.reducedMotion ? 0 : 0.24;
    if (state.score > state.bestScore) {
      state.bestScore = state.score;
      state.isNewBest = true;
    }
    persistBestScore();
    playTone(190, 72, 0.28, 'sawtooth', 0.06);
    updateHud();
    syncOverlay();
    if (state.reducedMotion) {
      stopLoop();
      render();
    }
  }

  function update(dt) {
    state.pulsePhase += dt * 4.2;

    if (state.shakeTime > 0) {
      state.shakeTime = Math.max(0, state.shakeTime - dt);
    }

    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        state.particles.splice(i, 1);
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.92;
        p.vy *= 0.92;
      }
    }

    if (state.mode === 'playing' && !state.shellPaused) {
      state.moveAccum += dt;
      while (state.moveAccum >= state.stepInterval && state.mode === 'playing') {
        state.moveAccum -= state.stepInterval;
        stepSnake();
      }
    }
  }

  function drawRoundedRect(x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function render() {
    const size = state.boardPx;
    const cell = state.cellPx;
    const alpha = state.mode === 'playing' && !state.reducedMotion
      ? Math.max(0, Math.min(1, state.moveAccum / state.stepInterval))
      : 1;

    ctx.save();
    ctx.scale(state.dpr, state.dpr);

    // Optional micro-shake on game over
    if (state.shakeTime > 0) {
      const mag = (state.shakeTime / 0.24) * 5;
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

    // Obsidian board background
    ctx.fillStyle = '#0E0E12';
    ctx.fillRect(0, 0, size, size);

    // Crisp inner grid lines
    ctx.strokeStyle = 'rgba(244, 244, 246, 0.042)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 1; i < GRID_SIZE; i += 1) {
      const pos = Math.round(i * cell) + 0.5;
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, size);
      ctx.moveTo(0, pos);
      ctx.lineTo(size, pos);
    }
    ctx.stroke();

    // Subtle border ring
    ctx.strokeStyle = 'rgba(244, 244, 246, 0.11)';
    ctx.lineWidth = 1.5;
    drawRoundedRect(1, 1, size - 2, size - 2, 18);
    ctx.stroke();

    // Food node with gentle glow pulse
    const fx = (state.food.x + 0.5) * cell;
    const fy = (state.food.y + 0.5) * cell;
    const pulse = state.reducedMotion ? 1 : 0.92 + Math.sin(state.pulsePhase) * 0.12;
    const glowGrad = ctx.createRadialGradient(fx, fy, cell * 0.08, fx, fy, cell * 0.85 * pulse);
    glowGrad.addColorStop(0, 'rgba(56, 189, 248, 0.45)');
    glowGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.arc(fx, fy, cell * 0.85 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(fx, fy, Math.max(4, cell * 0.28 * pulse), 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#F4F4F6';
    ctx.beginPath();
    ctx.arc(fx - cell * 0.06, fy - cell * 0.06, Math.max(1.5, cell * 0.08), 0, Math.PI * 2);
    ctx.fill();

    // Snake segments (tail -> head)
    const len = state.snake.length;
    const pad = Math.max(1.5, cell * 0.11);
    const segSize = cell - pad * 2;
    const radius = Math.max(4, cell * 0.28);

    for (let i = len - 1; i >= 0; i -= 1) {
      const cur = state.snake[i];
      const prev = state.prevSnake[i] || cur;
      const interpX = prev.x + (cur.x - prev.x) * alpha;
      const interpY = prev.y + (cur.y - prev.y) * alpha;
      const x = interpX * cell + pad;
      const y = interpY * cell + pad;
      const t = len > 1 ? 1 - i / (len - 1) : 1;

      if (i === 0) {
        ctx.fillStyle = '#F4F4F6';
        ctx.shadowColor = 'rgba(56, 189, 248, 0.55)';
        ctx.shadowBlur = state.reducedMotion ? 0 : 12;
      } else {
        const shade = 0.26 + t * 0.62;
        ctx.fillStyle = i <= 2
          ? 'rgba(244, 244, 246, ' + (0.72 + t * 0.2).toFixed(2) + ')'
          : 'rgba(56, 189, 248, ' + shade.toFixed(2) + ')';
        ctx.shadowBlur = 0;
      }

      drawRoundedRect(x, y, segSize, segSize, radius);
      ctx.fill();

      // Eyes on the snake head
      if (i === 0) {
        ctx.shadowBlur = 0;
        const cx = x + segSize / 2;
        const cy = y + segSize / 2;
        const offsetFwd = segSize * 0.2;
        const offsetSide = segSize * 0.2;
        const eyeR = Math.max(1.4, cell * 0.075);

        const ex1 = cx + state.dir.x * offsetFwd - state.dir.y * offsetSide;
        const ey1 = cy + state.dir.y * offsetFwd + state.dir.x * offsetSide;
        const ex2 = cx + state.dir.x * offsetFwd + state.dir.y * offsetSide;
        const ey2 = cy + state.dir.y * offsetFwd - state.dir.x * offsetSide;

        ctx.fillStyle = '#09090B';
        ctx.beginPath();
        ctx.arc(ex1, ey1, eyeR, 0, Math.PI * 2);
        ctx.arc(ex2, ey2, eyeR, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.shadowBlur = 0;

    // Eat burst particles
    for (let i = 0; i < state.particles.length; i += 1) {
      const p = state.particles[i];
      const pAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = 'rgba(56, 189, 248, ' + pAlpha.toFixed(2) + ')';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * pAlpha, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function frame(now) {
    state.rafId = 0;
    if (state.shellPaused) return;
    if (state.mode === 'paused') return;
    if (state.mode === 'gameover' && state.shakeTime <= 0 && state.particles.length === 0) {
      render();
      return;
    }

    const dt = state.lastFrame ? Math.min(MAX_DT, (now - state.lastFrame) / 1000) : 0.016;
    state.lastFrame = now;

    update(dt);
    render();
    state.rafId = window.requestAnimationFrame(frame);
  }

  function ensureLoop() {
    if (state.shellPaused || state.mode === 'paused') return;
    if (state.rafId) return;
    state.lastFrame = performance.now();
    state.rafId = window.requestAnimationFrame(frame);
  }

  function stopLoop() {
    if (state.rafId) {
      window.cancelAnimationFrame(state.rafId);
      state.rafId = 0;
    }
  }

  function resizeCanvas() {
    const rect = dom.stage.getBoundingClientRect();
    const availW = Math.max(220, rect.width - 8);
    const availH = Math.max(220, rect.height - 8);
    const rawSide = Math.floor(Math.min(availW, availH, 680));
    const side = Math.max(220, Math.floor(rawSide / GRID_SIZE) * GRID_SIZE);

    state.dpr = Math.min(2, window.devicePixelRatio || 1);
    state.boardPx = side;
    state.cellPx = side / GRID_SIZE;

    dom.canvas.style.width = side + 'px';
    dom.canvas.style.height = side + 'px';
    dom.canvas.width = Math.round(side * state.dpr);
    dom.canvas.height = Math.round(side * state.dpr);

    render();
  }

  async function applySafeArea() {
    if (!ogv?.display?.getSafeArea) return;
    try {
      const area = await ogv.display.getSafeArea();
      if (!area) return;
      if (Number.isFinite(area.top)) {
        document.documentElement.style.setProperty('--safe-top', Math.max(0, area.top) + 'px');
      }
      if (Number.isFinite(area.right)) {
        document.documentElement.style.setProperty('--safe-right', Math.max(0, area.right) + 'px');
      }
      if (Number.isFinite(area.bottom)) {
        document.documentElement.style.setProperty('--safe-bottom', Math.max(0, area.bottom) + 'px');
      }
      if (Number.isFinite(area.left)) {
        document.documentElement.style.setProperty('--safe-left', Math.max(0, area.left) + 'px');
      }
      resizeCanvas();
    } catch {
      // Ignore if safe area is unavailable.
    }
  }

  function bindEvents() {
    const onKeyDown = (event) => {
      const code = event.code;
      if (
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'Space'
      ) {
        event.preventDefault();
      }

      if (code === 'ArrowUp' || code === 'KeyW') {
        setActiveMethod('keyboard');
        if (state.mode === 'ready') startGame();
        queueDirection('up');
      } else if (code === 'ArrowDown' || code === 'KeyS') {
        setActiveMethod('keyboard');
        if (state.mode === 'ready') startGame();
        queueDirection('down');
      } else if (code === 'ArrowLeft' || code === 'KeyA') {
        setActiveMethod('keyboard');
        if (state.mode === 'ready') startGame();
        queueDirection('left');
      } else if (code === 'ArrowRight' || code === 'KeyD') {
        setActiveMethod('keyboard');
        if (state.mode === 'ready') startGame();
        queueDirection('right');
      } else if (code === 'Space' || code === 'Enter') {
        triggerConfirm();
      } else if (code === 'KeyP' || code === 'Escape') {
        togglePause();
      } else if (code === 'KeyM') {
        toggleMute();
      } else if (code === 'KeyR' && state.mode !== 'ready') {
        startGame();
      }
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    cleanups.push(() => window.removeEventListener('keydown', onKeyDown));

    const onResize = () => resizeCanvas();
    window.addEventListener('resize', onResize);
    cleanups.push(() => window.removeEventListener('resize', onResize));

    // Touch swipe on board stage
    const onTouchStart = (event) => {
      if (!event.touches || event.touches.length === 0) return;
      const t = event.touches[0];
      touchStart = { x: t.clientX, y: t.clientY };
    };

    const onTouchEnd = (event) => {
      if (!touchStart || !event.changedTouches || event.changedTouches.length === 0) return;
      const t = event.changedTouches[0];
      const dx = t.clientX - touchStart.x;
      const dy = t.clientY - touchStart.y;
      touchStart = null;

      if (Math.abs(dx) < SWIPE_THRESHOLD_PX && Math.abs(dy) < SWIPE_THRESHOLD_PX) return;
      setActiveMethod('touch');
      if (state.mode === 'ready') startGame();
      if (Math.abs(dx) > Math.abs(dy)) {
        queueDirection(dx > 0 ? 'right' : 'left');
      } else {
        queueDirection(dy > 0 ? 'down' : 'up');
      }
    };

    dom.stage.addEventListener('touchstart', onTouchStart, { passive: true });
    dom.stage.addEventListener('touchend', onTouchEnd, { passive: true });
    cleanups.push(() => {
      dom.stage.removeEventListener('touchstart', onTouchStart);
      dom.stage.removeEventListener('touchend', onTouchEnd);
    });

    // UI Buttons
    dom.primaryBtn.addEventListener('click', () => triggerConfirm());
    dom.restartBtn.addEventListener('click', () => startGame());
    dom.pauseBtn.addEventListener('click', () => togglePause());
    dom.muteBtn.addEventListener('click', () => toggleMute());
    dom.dpadPause.addEventListener('click', () => togglePause());

    const dpadDirs = dom.dpad.querySelectorAll('[data-dir]');
    dpadDirs.forEach((btn) => {
      btn.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        const dir = btn.getAttribute('data-dir');
        setActiveMethod('touch');
        if (state.mode === 'ready') startGame();
        if (dir) queueDirection(dir);
      });
    });

    // OGV SDK subscriptions
    if (ogv?.input?.onMethodChange) {
      const off = ogv.input.onMethodChange((method) => setActiveMethod(method));
      if (typeof off === 'function') cleanups.push(off);
    }

    if (ogv?.input?.onGamepadAction) {
      const off = ogv.input.onGamepadAction((ev) => {
        if (!ev || !ev.pressed) return;
        setActiveMethod('gamepad');
        if (ev.action === 'up' || ev.action === 'down' || ev.action === 'left' || ev.action === 'right') {
          if (state.mode === 'ready') startGame();
          queueDirection(ev.action);
        } else if (ev.action === 'confirm') {
          triggerConfirm();
        } else if (ev.action === 'menu' || ev.action === 'cancel') {
          if (state.mode === 'playing') {
            pauseGame();
          } else if (state.mode === 'paused') {
            resumeGame();
          }
        }
      });
      if (typeof off === 'function') cleanups.push(off);
    }

    if (ogv?.audio?.onVolumeChange) {
      const off = ogv.audio.onVolumeChange((info) => {
        if (!info) return;
        if (typeof info.volume === 'number') state.ogvVolume = clamp01(info.volume);
        if (typeof info.muted === 'boolean') state.ogvMuted = info.muted;
        updateAudioIcon();
      });
      if (typeof off === 'function') cleanups.push(off);
    }

    if (ogv?.lifecycle?.onPause) {
      const off = ogv.lifecycle.onPause(() => {
        state.shellPaused = true;
        if (state.mode === 'playing') {
          state.mode = 'paused';
        }
        stopLoop();
        syncOverlay();
        render();
      });
      if (typeof off === 'function') cleanups.push(off);
    }

    if (ogv?.lifecycle?.onResume) {
      const off = ogv.lifecycle.onResume(() => {
        state.shellPaused = false;
        syncOverlay();
        resizeCanvas();
        if (state.mode === 'ready' || state.mode === 'gameover') {
          ensureLoop();
        } else {
          render();
        }
      });
      if (typeof off === 'function') cleanups.push(off);
    }

    if (ogv?.lifecycle?.onBeforeExit) {
      const off = ogv.lifecycle.onBeforeExit(() => {
        persistBestScore();
        stopLoop();
      });
      if (typeof off === 'function') cleanups.push(off);
    }

    if (ogv?.lifecycle?.onResize) {
      const off = ogv.lifecycle.onResize(() => {
        resizeCanvas();
      });
      if (typeof off === 'function') cleanups.push(off);
    }

    window.addEventListener('beforeunload', () => {
      stopLoop();
      while (cleanups.length > 0) {
        const fn = cleanups.pop();
        try {
          fn();
        } catch {
          // Ignore cleanup errors.
        }
      }
    });
  }

  async function init() {
    resetRunState();
    setActiveMethod(state.activeMethod, true);
    updateAudioIcon();
    syncOverlay();
    bindEvents();
    resizeCanvas();
    ensureLoop();

    // Load persisted record, achievements, and safe area in parallel without blocking first frame.
    await Promise.allSettled([loadPersistence(), applySafeArea()]);

    if (ogv?.lifecycle?.ready) {
      try {
        await ogv.lifecycle.ready();
      } catch {
        // Ignore if running outside OGV Runtime.
      }
    }
  }

  init();
})();
