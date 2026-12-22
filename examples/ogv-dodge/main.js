(function () {
  "use strict";

  const STORAGE_KEY = "orbit-dodge-high-score-v1";
  const SURVIVOR_ACHIEVEMENT_ID = "survivor-15s";
  const SURVIVOR_TARGET_SECONDS = 15;
  const MAX_DPR = 2;
  const MAX_DT = 0.05;
  const GAMEPAD_DEADZONE = 0.2;
  const GAMEPAD_POLL_INTERVAL_MS = 66; // ~15 Hz to stay well under SDK rate limit

  const COLORS = {
    bg: "#09090B",
    fg: "#F4F4F6",
    fgSoft: "rgba(244, 244, 246, 0.72)",
    fgMuted: "rgba(244, 244, 246, 0.14)",
    fgFaint: "rgba(244, 244, 246, 0.05)",
    accent: "#38BDF8",
    accentSoft: "rgba(56, 189, 248, 0.26)",
    accentGlow: "rgba(56, 189, 248, 0.12)",
  };

  const sdk = typeof window !== "undefined" && window.OGV ? window.OGV : null;

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d", { alpha: false });

  const ui = {
    hudScore: document.getElementById("hud-score"),
    hudBest: document.getElementById("hud-best"),
    hudTime: document.getElementById("hud-time"),
    hudTier: document.getElementById("hud-tier"),
    btnPause: document.getElementById("btn-pause"),
    btnStart: document.getElementById("btn-start"),
    btnResume: document.getElementById("btn-resume"),
    btnRestartPaused: document.getElementById("btn-restart-paused"),
    btnRestart: document.getElementById("btn-restart"),
    overlayTitle: document.getElementById("overlay-title"),
    overlayPaused: document.getElementById("overlay-paused"),
    overlayGameover: document.getElementById("overlay-gameover"),
    titleBest: document.getElementById("title-best"),
    titleBadge: document.getElementById("title-badge"),
    overScore: document.getElementById("over-score"),
    overBest: document.getElementById("over-best"),
    overTime: document.getElementById("over-time"),
    overGrazes: document.getElementById("over-grazes"),
    overEyebrow: document.getElementById("gameover-eyebrow"),
    toast: document.getElementById("achievement-toast"),
    toastTitle: document.getElementById("toast-title"),
    hintTitle: document.getElementById("hint-title"),
    hintPaused: document.getElementById("hint-paused"),
    hintGameover: document.getElementById("hint-gameover"),
    touchPad: document.getElementById("touch-pad"),
  };

  const state = {
    mode: "title", // 'title' | 'playing' | 'paused' | 'gameover'
    shellPaused: false,
    userPaused: false,
    activeMethod: "keyboard",
    reducedMotion: false,
    volume: 0.7,
    muted: false,
    highScore: 0,
    score: 0,
    elapsed: 0,
    tier: 1,
    grazes: 0,
    newBest: false,
    survivorUnlocked: false,
    survivorAttempted: false,
    ambientTime: 0,
    shakeTime: 0,
    shakeMagnitude: 0,
    pulseAlpha: 0,
    spawnTimer: 0.5,
    barTimer: 3.4,
    lastFrameMs: 0,
    lastGamepadPollMs: 0,
    rafId: null,
    toastTimer: null,
    width: 800,
    height: 600,
    cx: 400,
    cy: 300,
    arenaRadius: 240,
  };

  const player = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    radius: 10,
    speed: 330,
    trail: [],
  };

  const input = {
    keys: new Set(),
    padActions: new Set(),
    padAxisX: 0,
    padAxisY: 0,
    touchDirs: new Set(),
    pointerActive: false,
    pointerId: null,
    pointerX: 0,
    pointerY: 0,
  };

  let obstacles = [];
  let particles = [];
  let rings = [];
  let backdropShards = [];
  let audioCtx = null;

  const cleanups = [];

  function hasPermission(name) {
    if (!sdk || !sdk.permissions || typeof sdk.permissions.has !== "function") {
      return false;
    }
    try {
      return Boolean(sdk.permissions.has(name));
    } catch {
      return false;
    }
  }

  function safeReadFallbackStorage() {
    if (sdk) return null;
    try {
      return window.localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  }

  function safeWriteFallbackStorage(value) {
    if (sdk) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, value);
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }

  async function loadPersistence() {
    let raw = null;
    if (sdk && sdk.storage && hasPermission("storage")) {
      try {
        raw = await sdk.storage.get(STORAGE_KEY);
      } catch {
        raw = null;
      }
    } else {
      raw = safeReadFallbackStorage();
    }

    const parsed = Number.parseInt(raw || "0", 10);
    if (Number.isFinite(parsed) && parsed > 0) {
      state.highScore = parsed;
      updateScoreUi();
    }

    if (sdk && sdk.achievements && hasPermission("achievements")) {
      try {
        const unlocked = await sdk.achievements.isUnlocked(SURVIVOR_ACHIEVEMENT_ID);
        if (unlocked) {
          state.survivorUnlocked = true;
          ui.titleBadge.textContent = "UNLOCKED";
        }
      } catch {
        // Ignore non-fatal achievement lookup errors
      }
    }
  }

  async function saveHighScore(value) {
    const serialized = String(Math.floor(value));
    if (sdk && sdk.storage && hasPermission("storage")) {
      try {
        await sdk.storage.set(STORAGE_KEY, serialized);
      } catch {
        // Keep in-memory high score if persistence fails
      }
    } else {
      safeWriteFallbackStorage(serialized);
    }
  }

  async function unlockSurvivorAchievement() {
    if (state.survivorUnlocked || state.survivorAttempted) return;
    state.survivorAttempted = true;

    let showBadge = true;
    if (sdk && sdk.achievements && hasPermission("achievements")) {
      try {
        const result = await sdk.achievements.unlock(
          SURVIVOR_ACHIEVEMENT_ID,
          "Orbital Survivor",
          "Survive for 15 seconds in Orbit Dodge."
        );
        state.survivorUnlocked = Boolean(result && result.unlocked);
        showBadge = Boolean(result && (result.newlyUnlocked || result.unlocked));
      } catch {
        showBadge = false;
      }
    } else {
      state.survivorUnlocked = true;
    }

    if (showBadge) {
      ui.titleBadge.textContent = "UNLOCKED";
      showToast("Orbital Survivor — 15s reached");
      playTone(660, 0.09, "triangle", 0.09);
      window.setTimeout(() => playTone(880, 0.14, "sine", 0.09), 90);
    }
  }

  function ensureAudioContext() {
    if (state.muted || state.volume <= 0) return null;
    if (!audioCtx) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      try {
        audioCtx = new Ctor();
      } catch {
        return null;
      }
    }
    if (audioCtx.state === "suspended" && !isLoopPaused()) {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function suspendAudio() {
    if (audioCtx && audioCtx.state === "running") {
      audioCtx.suspend().catch(() => {});
    }
  }

  function playTone(freq, duration, type, gainPeak) {
    if (state.muted || state.volume <= 0 || isLoopPaused()) return;
    const ac = ensureAudioContext();
    if (!ac) return;
    try {
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(
        Math.max(0.001, (gainPeak || 0.08) * state.volume),
        now + 0.012
      );
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Audio synthesis is optional
    }
  }

  function showToast(text) {
    ui.toastTitle.textContent = text;
    ui.toast.hidden = false;
    if (state.toastTimer) window.clearTimeout(state.toastTimer);
    state.toastTimer = window.setTimeout(() => {
      ui.toast.hidden = true;
      state.toastTimer = null;
    }, 3400);
  }

  function initBackdropShards() {
    backdropShards = [];
    for (let i = 0; i < 18; i++) {
      backdropShards.push({
        angle: (Math.PI * 2 * i) / 18 + Math.random() * 0.25,
        distFactor: 0.45 + Math.random() * 0.85,
        speed: (Math.random() * 0.12 + 0.04) * (Math.random() < 0.5 ? 1 : -1),
        size: 2.5 + Math.random() * 3.5,
      });
    }
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(240, Math.floor(rect.width || window.innerWidth || 800));
    const height = Math.max(240, Math.floor(rect.height || window.innerHeight || 600));
    const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);

    state.width = width;
    state.height = height;
    state.cx = width / 2;
    state.cy = height / 2;
    state.arenaRadius = Math.max(110, Math.min(width, height) * 0.42);

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Keep player inside arena after resize
    const dist = Math.hypot(player.x, player.y);
    const maxDist = Math.max(20, state.arenaRadius - player.radius - 6);
    if (dist > maxDist) {
      const scale = maxDist / dist;
      player.x *= scale;
      player.y *= scale;
    }

    if (isLoopPaused() || state.mode !== "playing") {
      render();
    }
  }

  function applySafeArea(insets) {
    if (!insets) return;
    const root = document.documentElement.style;
    root.setProperty("--safe-top", `${Math.max(0, Number(insets.top) || 0)}px`);
    root.setProperty("--safe-right", `${Math.max(0, Number(insets.right) || 0)}px`);
    root.setProperty("--safe-bottom", `${Math.max(0, Number(insets.bottom) || 0)}px`);
    root.setProperty("--safe-left", `${Math.max(0, Number(insets.left) || 0)}px`);
  }

  function updateInputHints() {
    const method = state.activeMethod;
    if (method === "gamepad") {
      ui.hintTitle.textContent = "Stick / D-Pad to move · A to play · Start to pause";
      ui.hintPaused.textContent = "A or Start to resume";
      ui.hintGameover.textContent = "Press A to restart";
    } else if (method === "touch") {
      ui.hintTitle.textContent = "Drag anywhere or use D-pad to evade";
      ui.hintPaused.textContent = "Tap Resume to continue";
      ui.hintGameover.textContent = "Tap Play Again to restart";
    } else if (method === "mouse") {
      ui.hintTitle.textContent = "Hold & drag to evade · WASD / Arrows also work";
      ui.hintPaused.textContent = "Click Resume or press P";
      ui.hintGameover.textContent = "Click Play Again or press Space";
    } else {
      ui.hintTitle.textContent = "WASD / Arrows to move · P to pause";
      ui.hintPaused.textContent = "Press Space or P to resume";
      ui.hintGameover.textContent = "Press Space or Enter to restart";
    }

    const showTouchPad = method === "touch" && state.mode === "playing";
    ui.touchPad.hidden = !showTouchPad;
  }

  function syncOverlays() {
    ui.overlayTitle.hidden = state.mode !== "title";
    ui.overlayPaused.hidden = state.mode !== "paused";
    ui.overlayGameover.hidden = state.mode !== "gameover";
    ui.btnPause.hidden = state.mode !== "playing";
    updateInputHints();
  }

  function updateScoreUi() {
    const displayScore = Math.floor(state.score);
    ui.hudScore.textContent = String(displayScore);
    ui.hudBest.textContent = String(state.highScore);
    ui.titleBest.textContent = String(state.highScore);
    ui.hudTime.textContent = `${state.elapsed.toFixed(1)}s`;
    ui.hudTier.textContent = `TIER ${state.tier}`;
  }

  function isLoopPaused() {
    return state.shellPaused || state.mode === "paused";
  }

  function startLoop() {
    if (state.rafId !== null || isLoopPaused()) return;
    state.lastFrameMs = performance.now();
    state.rafId = window.requestAnimationFrame(tick);
  }

  function stopLoop() {
    if (state.rafId !== null) {
      window.cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
  }

  function resetRun() {
    state.score = 0;
    state.elapsed = 0;
    state.tier = 1;
    state.grazes = 0;
    state.newBest = false;
    state.survivorAttempted = false;
    state.shakeTime = 0;
    state.shakeMagnitude = 0;
    state.pulseAlpha = 0.35;
    state.spawnTimer = 0.45;
    state.barTimer = 4.2;
    state.userPaused = false;

    player.x = 0;
    player.y = 0;
    player.vx = 0;
    player.vy = 0;
    player.angle = -Math.PI / 2;
    player.trail = [];

    obstacles = [];
    particles = [];
    rings = [{ x: 0, y: 0, r: 12, maxR: state.arenaRadius * 0.9, alpha: 0.45, color: COLORS.accent }];

    input.pointerActive = false;
    input.pointerId = null;
    input.touchDirs.clear();

    updateScoreUi();
  }

  function startGame() {
    ensureAudioContext();
    resetRun();
    state.mode = "playing";
    syncOverlays();
    playTone(440, 0.08, "triangle", 0.07);
    window.setTimeout(() => playTone(620, 0.09, "sine", 0.06), 60);
    startLoop();
  }

  function pauseByUser() {
    if (state.mode !== "playing") return;
    state.userPaused = true;
    state.mode = "paused";
    syncOverlays();
    stopLoop();
    suspendAudio();
    render();
  }

  function resumeByUser() {
    if (state.mode !== "paused") return;
    state.userPaused = false;
    state.mode = "playing";
    syncOverlays();
    if (!state.shellPaused) {
      ensureAudioContext();
      startLoop();
    }
  }

  function togglePause() {
    if (state.mode === "playing") pauseByUser();
    else if (state.mode === "paused") resumeByUser();
  }

  function triggerGameOver() {
    state.mode = "gameover";
    const finalScore = Math.floor(state.score);
    if (finalScore > state.highScore) {
      state.highScore = finalScore;
      state.newBest = true;
      void saveHighScore(state.highScore);
    }

    ui.overScore.textContent = String(finalScore);
    ui.overBest.textContent = String(state.highScore);
    ui.overTime.textContent = `${state.elapsed.toFixed(1)}s`;
    ui.overGrazes.textContent = String(state.grazes);
    ui.overEyebrow.textContent = state.newBest ? "NEW HIGH SCORE" : "SIGNAL LOST";

    if (!state.reducedMotion) {
      state.shakeTime = 0.28;
      state.shakeMagnitude = 9;
    }

    spawnBurst(player.x, player.y, 26, COLORS.accent, 220);
    spawnBurst(player.x, player.y, 16, COLORS.fg, 160);
    rings.push({
      x: player.x,
      y: player.y,
      r: 8,
      maxR: 130,
      alpha: 0.9,
      color: COLORS.fg,
    });

    playTone(180, 0.24, "sawtooth", 0.08);
    window.setTimeout(() => playTone(98, 0.3, "triangle", 0.09), 50);

    updateScoreUi();
    syncOverlays();
  }

  function spawnBurst(x, y, count, color, maxSpeed) {
    if (state.reducedMotion) count = Math.max(4, Math.floor(count * 0.35));
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * maxSpeed;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.35 + Math.random() * 0.4,
        maxLife: 0.75,
        size: 1.8 + Math.random() * 2.8,
        color,
      });
    }
  }

  function spawnShard(aimed) {
    const spawnRadius = state.arenaRadius + 36;
    const spawnAngle = Math.random() * Math.PI * 2;
    const sx = Math.cos(spawnAngle) * spawnRadius;
    const sy = Math.sin(spawnAngle) * spawnRadius;

    let tx = (Math.random() - 0.5) * state.arenaRadius * 0.65;
    let ty = (Math.random() - 0.5) * state.arenaRadius * 0.65;
    if (aimed) {
      const spread = 24;
      tx = player.x + (Math.random() - 0.5) * spread;
      ty = player.y + (Math.random() - 0.5) * spread;
    }

    const dx = tx - sx;
    const dy = ty - sy;
    const len = Math.hypot(dx, dy) || 1;
    const baseSpeed = 145 + state.tier * 22 + Math.random() * 48;

    obstacles.push({
      kind: aimed ? "dart" : "shard",
      x: sx,
      y: sy,
      vx: (dx / len) * baseSpeed,
      vy: (dy / len) * baseSpeed,
      angle: Math.atan2(dy, dx),
      radius: aimed ? 9 : 11,
      grazed: false,
      age: 0,
      maxAge: 7,
    });
  }

  function spawnPulseOrb() {
    const spawnRadius = state.arenaRadius + 40;
    const spawnAngle = Math.random() * Math.PI * 2;
    const sx = Math.cos(spawnAngle) * spawnRadius;
    const sy = Math.sin(spawnAngle) * spawnRadius;
    const speed = 115 + state.tier * 16;

    const toPlayerAngle = Math.atan2(player.y - sy, player.x - sx);
    obstacles.push({
      kind: "orb",
      x: sx,
      y: sy,
      vx: Math.cos(toPlayerAngle) * speed,
      vy: Math.sin(toPlayerAngle) * speed,
      speed,
      turnRate: 0.72 + Math.min(0.45, state.tier * 0.06),
      angle: toPlayerAngle,
      radius: 13,
      grazed: false,
      age: 0,
      maxAge: 4.5,
    });
  }

  function spawnGateSweep() {
    const vertical = Math.random() < 0.5;
    const fromPositive = Math.random() < 0.5;
    const speed = 128 + state.tier * 18;
    const span = state.arenaRadius * 1.15;
    const gapWidth = Math.max(76, 114 - state.tier * 4);
    const gapCenter = (Math.random() - 0.5) * (state.arenaRadius * 0.85);
    const startOffset = (state.arenaRadius + 44) * (fromPositive ? 1 : -1);
    const vel = fromPositive ? -speed : speed;

    // Split a sweeping line into two solid segments leaving a fair gap
    const segments = [
      { start: -span, end: gapCenter - gapWidth / 2 },
      { start: gapCenter + gapWidth / 2, end: span },
    ];

    for (const seg of segments) {
      if (seg.end - seg.start < 16) continue;
      if (vertical) {
        obstacles.push({
          kind: "bar",
          x: startOffset,
          y: (seg.start + seg.end) / 2,
          w: 10,
          h: seg.end - seg.start,
          vx: vel,
          vy: 0,
          grazed: false,
          age: 0,
          maxAge: 8,
        });
      } else {
        obstacles.push({
          kind: "bar",
          x: (seg.start + seg.end) / 2,
          y: startOffset,
          w: seg.end - seg.start,
          h: 10,
          vx: 0,
          vy: vel,
          grazed: false,
          age: 0,
          maxAge: 8,
        });
      }
    }
  }

  function getMoveVector() {
    let mx = 0;
    let my = 0;

    if (input.keys.has("ArrowLeft") || input.keys.has("KeyA") || input.padActions.has("left") || input.touchDirs.has("left")) mx -= 1;
    if (input.keys.has("ArrowRight") || input.keys.has("KeyD") || input.padActions.has("right") || input.touchDirs.has("right")) mx += 1;
    if (input.keys.has("ArrowUp") || input.keys.has("KeyW") || input.padActions.has("up") || input.touchDirs.has("up")) my -= 1;
    if (input.keys.has("ArrowDown") || input.keys.has("KeyS") || input.padActions.has("down") || input.touchDirs.has("down")) my += 1;

    if (Math.abs(input.padAxisX) > GAMEPAD_DEADZONE) mx += input.padAxisX;
    if (Math.abs(input.padAxisY) > GAMEPAD_DEADZONE) my += input.padAxisY;

    const mag = Math.hypot(mx, my);
    if (mag > 1) {
      mx /= mag;
      my /= mag;
    }

    return { mx, my, hasDigital: mag > 0.05 };
  }

  function updatePlayer(dt) {
    const move = getMoveVector();
    let targetVx = 0;
    let targetVy = 0;

    if (move.hasDigital) {
      targetVx = move.mx * player.speed;
      targetVy = move.my * player.speed;
    } else if (input.pointerActive) {
      const targetX = input.pointerX - state.cx;
      const targetY = input.pointerY - state.cy;
      const dx = targetX - player.x;
      const dy = targetY - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 4) {
        const clampedSpeed = Math.min(player.speed * 1.18, dist * 10);
        targetVx = (dx / dist) * clampedSpeed;
        targetVy = (dy / dist) * clampedSpeed;
      }
    }

    const smoothing = 1 - Math.exp(-16 * dt);
    player.vx += (targetVx - player.vx) * smoothing;
    player.vy += (targetVy - player.vy) * smoothing;

    player.x += player.vx * dt;
    player.y += player.vy * dt;

    const maxDist = Math.max(20, state.arenaRadius - player.radius - 6);
    const dist = Math.hypot(player.x, player.y);
    if (dist > maxDist) {
      const scale = maxDist / dist;
      player.x *= scale;
      player.y *= scale;
    }

    if (Math.hypot(player.vx, player.vy) > 18) {
      player.angle = Math.atan2(player.vy, player.vx);
    }

    player.trail.push({ x: player.x, y: player.y });
    if (player.trail.length > 14) player.trail.shift();
  }

  function registerGraze(x, y) {
    state.grazes += 1;
    state.score += 25;
    state.pulseAlpha = Math.min(0.8, state.pulseAlpha + 0.25);
    spawnBurst(x, y, 7, COLORS.accent, 120);
    playTone(540 + Math.min(320, state.grazes * 18), 0.06, "sine", 0.045);
  }

  function checkCircleHit(ox, oy, oradius) {
    const dist = Math.hypot(player.x - ox, player.y - oy);
    const hitDist = player.radius * 0.78 + oradius * 0.85;
    const grazeDist = hitDist + 20;
    return { hit: dist < hitDist, graze: dist < grazeDist };
  }

  function checkRectHit(ob) {
    const halfW = ob.w / 2;
    const halfH = ob.h / 2;
    const closestX = Math.max(ob.x - halfW, Math.min(player.x, ob.x + halfW));
    const closestY = Math.max(ob.y - halfH, Math.min(player.y, ob.y + halfH));
    const dist = Math.hypot(player.x - closestX, player.y - closestY);
    const hitDist = player.radius * 0.78;
    const grazeDist = hitDist + 20;
    return { hit: dist < hitDist, graze: dist < grazeDist, closestX, closestY };
  }

  function updateObstacles(dt) {
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const ob = obstacles[i];
      ob.age += dt;

      if (ob.kind === "orb" && ob.age < 2.2) {
        const desired = Math.atan2(player.y - ob.y, player.x - ob.x);
        let delta = desired - ob.angle;
        while (delta > Math.PI) delta -= Math.PI * 2;
        while (delta < -Math.PI) delta += Math.PI * 2;
        const maxTurn = ob.turnRate * dt;
        ob.angle += Math.max(-maxTurn, Math.min(maxTurn, delta));
        ob.vx = Math.cos(ob.angle) * ob.speed;
        ob.vy = Math.sin(ob.angle) * ob.speed;
      }

      ob.x += ob.vx * dt;
      ob.y += ob.vy * dt;

      if (state.mode === "playing") {
        if (ob.kind === "bar") {
          const check = checkRectHit(ob);
          if (check.hit) {
            triggerGameOver();
            return;
          }
          if (!ob.grazed && check.graze) {
            ob.grazed = true;
            registerGraze(check.closestX, check.closestY);
          }
        } else {
          const check = checkCircleHit(ob.x, ob.y, ob.radius);
          if (check.hit) {
            triggerGameOver();
            return;
          }
          if (!ob.grazed && check.graze) {
            ob.grazed = true;
            registerGraze((player.x + ob.x) / 2, (player.y + ob.y) / 2);
          }
        }
      }

      const far = Math.hypot(ob.x, ob.y) > state.arenaRadius + 160;
      if (ob.age > ob.maxAge || far) {
        obstacles.splice(i, 1);
      }
    }
  }

  function updateEffects(dt) {
    state.pulseAlpha = Math.max(0, state.pulseAlpha - dt * 1.4);

    if (state.shakeTime > 0) {
      state.shakeTime = Math.max(0, state.shakeTime - dt);
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-3.5 * dt);
      p.vy *= Math.exp(-3.5 * dt);
      if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.r += (r.maxR - r.r) * Math.min(1, dt * 6.5);
      r.alpha -= dt * 1.15;
      if (r.alpha <= 0) rings.splice(i, 1);
    }
  }

  function update(dt) {
    state.ambientTime += dt;

    if (state.mode === "title") {
      player.angle = state.ambientTime * 0.9 + Math.PI / 2;
      player.x = Math.cos(state.ambientTime * 0.9) * Math.min(54, state.arenaRadius * 0.25);
      player.y = Math.sin(state.ambientTime * 0.9) * Math.min(54, state.arenaRadius * 0.25);
      player.trail.push({ x: player.x, y: player.y });
      if (player.trail.length > 18) player.trail.shift();
      updateEffects(dt);
      return;
    }

    if (state.mode === "gameover") {
      updateObstacles(dt * 0.2);
      updateEffects(dt);
      return;
    }

    if (state.mode !== "playing") return;

    state.elapsed += dt;
    const nextTier = 1 + Math.floor(state.elapsed / 10);
    if (nextTier > state.tier) {
      state.tier = nextTier;
      rings.push({
        x: 0,
        y: 0,
        r: state.arenaRadius * 0.2,
        maxR: state.arenaRadius,
        alpha: 0.55,
        color: COLORS.accent,
      });
      playTone(520, 0.08, "triangle", 0.06);
    }

    state.score += dt * (10 + (state.tier - 1) * 4);

    if (state.elapsed >= SURVIVOR_TARGET_SECONDS && !state.survivorUnlocked) {
      void unlockSurvivorAchievement();
    }

    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      const roll = Math.random();
      if (state.tier >= 2 && roll < 0.22) {
        spawnPulseOrb();
      } else {
        spawnShard(roll > 0.48);
      }
      if (state.tier >= 3 && Math.random() < 0.35) {
        spawnShard(false);
      }
      const interval = Math.max(0.28, 0.86 - state.tier * 0.085);
      state.spawnTimer = interval * (0.85 + Math.random() * 0.3);
    }

    state.barTimer -= dt;
    if (state.barTimer <= 0) {
      spawnGateSweep();
      state.barTimer = Math.max(2.9, 5.4 - state.tier * 0.35);
    }

    updatePlayer(dt);
    updateObstacles(dt);
    updateEffects(dt);
    updateScoreUi();
  }

  function renderArena() {
    ctx.save();
    ctx.translate(state.cx, state.cy);

    // Soft radial aura behind center
    const grad = ctx.createRadialGradient(0, 0, 10, 0, 0, state.arenaRadius * 1.15);
    grad.addColorStop(0, "rgba(56, 189, 248, 0.05)");
    grad.addColorStop(0.7, "rgba(9, 9, 11, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, state.arenaRadius * 1.15, 0, Math.PI * 2);
    ctx.fill();

    // Concentric orbit guide rings
    ctx.lineWidth = 1;
    for (let i = 1; i <= 3; i++) {
      const r = (state.arenaRadius * i) / 4;
      ctx.strokeStyle = COLORS.fgFaint;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Outer arena boundary
    ctx.strokeStyle =
      state.pulseAlpha > 0.02
        ? `rgba(56, 189, 248, ${0.22 + state.pulseAlpha * 0.45})`
        : COLORS.fgMuted;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, state.arenaRadius, 0, Math.PI * 2);
    ctx.stroke();

    // Slow drifting ambient nodes
    for (const s of backdropShards) {
      const a = s.angle + state.ambientTime * s.speed;
      const d = state.arenaRadius * s.distFactor;
      ctx.fillStyle = "rgba(244, 244, 246, 0.12)";
      ctx.beginPath();
      ctx.arc(Math.cos(a) * d, Math.sin(a) * d, s.size * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crosshair hairlines
    ctx.strokeStyle = COLORS.fgFaint;
    ctx.beginPath();
    ctx.moveTo(-state.arenaRadius, 0);
    ctx.lineTo(state.arenaRadius, 0);
    ctx.moveTo(0, -state.arenaRadius);
    ctx.lineTo(0, state.arenaRadius);
    ctx.stroke();

    // Expanding rings
    for (const r of rings) {
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = Math.max(0, r.alpha);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  function renderObstacles() {
    ctx.save();
    ctx.translate(state.cx, state.cy);

    for (const ob of obstacles) {
      if (ob.kind === "bar") {
        ctx.fillStyle = COLORS.fg;
        ctx.strokeStyle = COLORS.accentSoft;
        ctx.lineWidth = 1.5;
        ctx.fillRect(ob.x - ob.w / 2, ob.y - ob.h / 2, ob.w, ob.h);
        ctx.strokeRect(ob.x - ob.w / 2, ob.y - ob.h / 2, ob.w, ob.h);
      } else if (ob.kind === "orb") {
        ctx.strokeStyle = COLORS.fg;
        ctx.fillStyle = COLORS.bg;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ob.x, ob.y, ob.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = COLORS.accent;
        ctx.beginPath();
        ctx.arc(ob.x, ob.y, 4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.save();
        ctx.translate(ob.x, ob.y);
        ctx.rotate(ob.angle);
        ctx.beginPath();
        if (ob.kind === "dart") {
          ctx.moveTo(ob.radius * 1.35, 0);
          ctx.lineTo(-ob.radius * 0.9, ob.radius * 0.78);
          ctx.lineTo(-ob.radius * 0.45, 0);
          ctx.lineTo(-ob.radius * 0.9, -ob.radius * 0.78);
        } else {
          ctx.moveTo(ob.radius, 0);
          ctx.lineTo(0, ob.radius * 0.85);
          ctx.lineTo(-ob.radius, 0);
          ctx.lineTo(0, -ob.radius * 0.85);
        }
        ctx.closePath();
        ctx.fillStyle = COLORS.fg;
        ctx.fill();
        ctx.restore();
      }
    }

    ctx.restore();
  }

  function renderPlayer() {
    if (state.mode === "gameover") return;

    ctx.save();
    ctx.translate(state.cx, state.cy);

    // Smooth trail
    if (player.trail.length > 1) {
      for (let i = 1; i < player.trail.length; i++) {
        const p0 = player.trail[i - 1];
        const p1 = player.trail[i];
        const ratio = i / player.trail.length;
        ctx.strokeStyle = `rgba(56, 189, 248, ${ratio * 0.42})`;
        ctx.lineWidth = ratio * 4;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
    }

    // Soft glow
    const glow = ctx.createRadialGradient(player.x, player.y, 1, player.x, player.y, 26);
    glow.addColorStop(0, "rgba(56, 189, 248, 0.45)");
    glow.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 26, 0, Math.PI * 2);
    ctx.fill();

    // Sleek craft
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.angle);
    ctx.beginPath();
    ctx.moveTo(player.radius * 1.35, 0);
    ctx.lineTo(-player.radius * 0.95, player.radius * 0.85);
    ctx.lineTo(-player.radius * 0.45, 0);
    ctx.lineTo(-player.radius * 0.95, -player.radius * 0.85);
    ctx.closePath();
    ctx.fillStyle = COLORS.accent;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(1.5, 0, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.fg;
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  function renderParticles() {
    ctx.save();
    ctx.translate(state.cx, state.cy);

    for (const p of particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function render() {
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, state.width, state.height);

    ctx.save();
    if (state.shakeTime > 0 && !state.reducedMotion) {
      const strength = state.shakeMagnitude * (state.shakeTime / 0.28);
      ctx.translate(
        (Math.random() - 0.5) * strength * 2,
        (Math.random() - 0.5) * strength * 2
      );
    }

    renderArena();
    renderObstacles();
    renderParticles();
    renderPlayer();
    ctx.restore();
  }

  function pollGamepadAnalog(nowMs) {
    if (!sdk || !sdk.input || typeof sdk.input.getGamepads !== "function") return;
    if (state.mode !== "playing") {
      input.padAxisX = 0;
      input.padAxisY = 0;
      return;
    }
    if (nowMs - state.lastGamepadPollMs < GAMEPAD_POLL_INTERVAL_MS) return;
    state.lastGamepadPollMs = nowMs;

    sdk.input
      .getGamepads()
      .then((pads) => {
        if (!Array.isArray(pads) || pads.length === 0) {
          input.padAxisX = 0;
          input.padAxisY = 0;
          return;
        }
        const pad = pads.find((p) => p && Array.isArray(p.axes));
        if (!pad) {
          input.padAxisX = 0;
          input.padAxisY = 0;
          return;
        }
        const ax = Number(pad.axes[0]) || 0;
        const ay = Number(pad.axes[1]) || 0;
        input.padAxisX = Math.abs(ax) > GAMEPAD_DEADZONE ? ax : 0;
        input.padAxisY = Math.abs(ay) > GAMEPAD_DEADZONE ? ay : 0;
      })
      .catch(() => {
        input.padAxisX = 0;
        input.padAxisY = 0;
      });
  }

  function tick(nowMs) {
    state.rafId = null;
    if (isLoopPaused()) return;

    const dt = Math.min(MAX_DT, Math.max(0.001, (nowMs - state.lastFrameMs) / 1000));
    state.lastFrameMs = nowMs;

    pollGamepadAnalog(nowMs);
    update(dt);
    render();

    if (!isLoopPaused()) {
      state.rafId = window.requestAnimationFrame(tick);
    }
  }

  function bindDomEvents() {
    const onKeyDown = (ev) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(ev.code)) {
        ev.preventDefault();
      }
      if (!sdk && state.activeMethod !== "keyboard") {
        state.activeMethod = "keyboard";
        updateInputHints();
      }

      input.keys.add(ev.code);

      if (ev.repeat) return;

      if (ev.code === "KeyP" || ev.code === "Escape") {
        togglePause();
        return;
      }

      if (ev.code === "Space" || ev.code === "Enter") {
        if (state.mode === "title" || state.mode === "gameover") {
          startGame();
        } else if (state.mode === "paused") {
          resumeByUser();
        }
      }
    };

    const onKeyUp = (ev) => {
      input.keys.delete(ev.code);
    };

    const onPointerDown = (ev) => {
      if (state.mode !== "playing") return;
      if (ev.target !== canvas) return;
      if (!sdk) {
        const nextMethod = ev.pointerType === "touch" ? "touch" : "mouse";
        if (state.activeMethod !== nextMethod) {
          state.activeMethod = nextMethod;
          updateInputHints();
        }
      }
      ensureAudioContext();
      input.pointerActive = true;
      input.pointerId = ev.pointerId;
      input.pointerX = ev.clientX;
      input.pointerY = ev.clientY;
    };

    const onPointerMove = (ev) => {
      if (!input.pointerActive || ev.pointerId !== input.pointerId) return;
      input.pointerX = ev.clientX;
      input.pointerY = ev.clientY;
    };

    const onPointerUp = (ev) => {
      if (ev.pointerId === input.pointerId) {
        input.pointerActive = false;
        input.pointerId = null;
      }
    };

    const onResize = () => resize();

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("resize", onResize);
    canvas.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);

    cleanups.push(() => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("resize", onResize);
      canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    });

    ui.btnStart.addEventListener("click", startGame);
    ui.btnPause.addEventListener("click", togglePause);
    ui.btnResume.addEventListener("click", resumeByUser);
    ui.btnRestartPaused.addEventListener("click", startGame);
    ui.btnRestart.addEventListener("click", startGame);

    // Discrete touch D-pad buttons
    const padButtons = ui.touchPad.querySelectorAll(".pad-btn");
    padButtons.forEach((btn) => {
      const dir = btn.getAttribute("data-dir");
      if (!dir) return;

      const press = (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        ensureAudioContext();
        input.touchDirs.add(dir);
        btn.classList.add("active");
      };

      const release = (ev) => {
        ev.preventDefault();
        input.touchDirs.delete(dir);
        btn.classList.remove("active");
      };

      btn.addEventListener("pointerdown", press);
      btn.addEventListener("pointerup", release);
      btn.addEventListener("pointercancel", release);
      btn.addEventListener("pointerleave", release);
    });
  }

  function bindSdk() {
    if (!sdk) return;

    try {
      if (sdk.input && typeof sdk.input.getActiveMethod === "function") {
        state.activeMethod = sdk.input.getActiveMethod() || "keyboard";
      }
      if (sdk.display && typeof sdk.display.isReducedMotion === "function") {
        state.reducedMotion = Boolean(sdk.display.isReducedMotion());
      }
      if (sdk.audio) {
        if (typeof sdk.audio.getVolume === "function") state.volume = sdk.audio.getVolume();
        if (typeof sdk.audio.isMuted === "function") state.muted = Boolean(sdk.audio.isMuted());
      }
    } catch {
      // Fall back to safe defaults
    }

    if (sdk.display && typeof sdk.display.getSafeArea === "function") {
      sdk.display.getSafeArea().then(applySafeArea).catch(() => {});
    }

    if (sdk.lifecycle) {
      if (typeof sdk.lifecycle.onPause === "function") {
        cleanups.push(
          sdk.lifecycle.onPause(() => {
            state.shellPaused = true;
            input.keys.clear();
            input.padActions.clear();
            input.touchDirs.clear();
            input.pointerActive = false;
            stopLoop();
            suspendAudio();
          })
        );
      }

      if (typeof sdk.lifecycle.onResume === "function") {
        cleanups.push(
          sdk.lifecycle.onResume(() => {
            state.shellPaused = false;
            if (state.mode !== "paused") {
              ensureAudioContext();
              startLoop();
            }
          })
        );
      }

      if (typeof sdk.lifecycle.onResize === "function") {
        cleanups.push(
          sdk.lifecycle.onResize(() => {
            resize();
          })
        );
      }

      if (typeof sdk.lifecycle.onBeforeExit === "function") {
        cleanups.push(
          sdk.lifecycle.onBeforeExit(() => {
            const finalScore = Math.floor(state.score);
            if (finalScore > state.highScore) {
              state.highScore = finalScore;
              void saveHighScore(state.highScore);
            }
          })
        );
      }
    }

    if (sdk.audio && typeof sdk.audio.onVolumeChange === "function") {
      cleanups.push(
        sdk.audio.onVolumeChange((ev) => {
          if (!ev) return;
          if (typeof ev.volume === "number") state.volume = Math.max(0, Math.min(1, ev.volume));
          if (typeof ev.muted === "boolean") state.muted = ev.muted;
          if (state.muted) suspendAudio();
        })
      );
    }

    if (sdk.input) {
      if (typeof sdk.input.onMethodChange === "function") {
        cleanups.push(
          sdk.input.onMethodChange((method) => {
            if (!method) return;
            state.activeMethod = method;
            updateInputHints();
          })
        );
      }

      if (typeof sdk.input.onGamepadAction === "function") {
        cleanups.push(
          sdk.input.onGamepadAction((ev) => {
            if (!ev || !ev.action) return;
            const action = ev.action;

            if (["up", "down", "left", "right"].includes(action)) {
              if (ev.pressed) input.padActions.add(action);
              else input.padActions.delete(action);
              return;
            }

            if (!ev.pressed) return;

            if (action === "menu") {
              togglePause();
            } else if (action === "cancel") {
              if (state.mode === "playing") pauseByUser();
            } else if (action === "confirm") {
              if (state.mode === "title" || state.mode === "gameover") {
                startGame();
              } else if (state.mode === "paused") {
                resumeByUser();
              }
            }
          })
        );
      }
    }
  }

  function init() {
    initBackdropShards();
    bindDomEvents();
    bindSdk();
    resize();
    syncOverlays();
    updateScoreUi();
    render();
    startLoop();

    if (sdk && sdk.lifecycle && typeof sdk.lifecycle.ready === "function") {
      sdk.lifecycle.ready().catch(() => {});
    }

    void loadPersistence();
  }

  init();
})();
