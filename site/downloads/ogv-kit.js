/*! OGV Kit 2.0.0 | MIT | https://brnalemusic.github.io/ogv-sdk/ */
(function () {
'use strict';
/** The Runtime API, or null in a plain browser tab. Every part of the kit accepts null. */
function getOgv() {
    return globalThis.OGV ?? null;
}
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const lerp = (from, to, t) => from + (to - from) * t;
/** Move towards a target without passing it. */
const approach = (value, target, step) => value < target ? Math.min(target, value + step) : Math.max(target, value - step);
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const rectsOverlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const circlesOverlap = (a, b) => distance(a, b) < a.r + b.r;
const pointInRect = (point, rect) => point.x >= rect.x && point.x < rect.x + rect.w && point.y >= rect.y && point.y < rect.y + rect.h;
/** The same seed always gives the same sequence. */
function createRandom(seed = Math.random() * 2 ** 32) {
    let state = seed >>> 0;
    const next = () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const int = (min, max) => Math.floor(min + next() * (max - min + 1));
    return {
        next,
        range: (min, max) => min + next() * (max - min),
        int,
        pick: (items) => items[int(0, items.length - 1)],
        shuffle: (items) => {
            const out = [...items];
            for (let i = out.length - 1; i > 0; i -= 1) {
                const j = int(0, i);
                [out[i], out[j]] = [out[j], out[i]];
            }
            return out;
        },
    };
}
/** A level written as text: one character per tile. */
function createTileMap(rows, options) {
    const cells = rows.map((row) => [...row]);
    const columns = Math.max(0, ...cells.map((row) => row.length));
    const { tileSize } = options;
    const solid = new Set(options.solid);
    const at = (column, row) => cells[row]?.[column] ?? ' ';
    return {
        tileSize,
        columns,
        rows: cells.length,
        at,
        set: (column, row, tile) => {
            if (cells[row] && column >= 0 && column < columns)
                cells[row][column] = tile;
        },
        isSolid: (column, row) => solid.has(at(column, row)),
        touching: (rect) => {
            const found = [];
            for (let row = Math.floor(rect.y / tileSize); row < (rect.y + rect.h) / tileSize; row += 1) {
                for (let column = Math.floor(rect.x / tileSize); column < (rect.x + rect.w) / tileSize; column += 1) {
                    found.push({ column, row, tile: at(column, row) });
                }
            }
            return found;
        },
    };
}
/** Move a body through a tile map, one axis at a time, stopping at solid tiles. Fast bodies never tunnel. */
function moveAndCollide(body, dx, dy, map) {
    const contacts = { left: false, right: false, up: false, down: false };
    const size = map.tileSize;
    const blocked = (x, y) => {
        for (let row = Math.floor(y / size); row < (y + body.h) / size; row += 1) {
            for (let column = Math.floor(x / size); column < (x + body.w) / size; column += 1) {
                if (map.isSolid(column, row))
                    return true;
            }
        }
        return false;
    };
    const move = (axis, amount, before, after) => {
        const extent = axis === 'x' ? body.w : body.h;
        for (let left = Math.abs(amount); left > 0;) {
            const step = Math.min(left, size / 2) * Math.sign(amount);
            const next = body[axis] + step;
            if (blocked(axis === 'x' ? next : body.x, axis === 'y' ? next : body.y)) {
                // Rest exactly against the tile that stopped the body.
                body[axis] =
                    amount > 0
                        ? Math.floor((next + extent) / size) * size - extent
                        : (Math.floor(next / size) + 1) * size;
                contacts[amount > 0 ? after : before] = true;
                return;
            }
            body[axis] = next;
            left -= Math.abs(step);
        }
    };
    move('x', dx, 'left', 'right');
    move('y', dy, 'up', 'down');
    return contacts;
}
/** Fixed-step loop: the game runs at the same speed on 30, 60 and 144 Hz screens. */
function createLoop(options) {
    const step = 1 / (options.stepsPerSecond ?? 60);
    const maxSteps = 5;
    let frame = 0;
    let last = 0;
    let pending = 0;
    let running = false;
    let paused = false;
    const advance = (elapsedMs) => {
        // After a stall, slow down instead of simulating every missed second.
        pending = Math.min(pending + elapsedMs / 1000, step * maxSteps);
        while (pending >= step - 1e-9) {
            options.update(step);
            pending = Math.max(0, pending - step);
        }
        options.render(pending / step);
    };
    const onFrame = (now) => {
        if (!running || paused)
            return;
        frame = requestAnimationFrame(onFrame);
        const elapsed = last ? now - last : 0;
        last = now;
        try {
            advance(elapsed);
        }
        catch (error) {
            running = false;
            cancelAnimationFrame(frame);
            if (!options.onError)
                throw error;
            options.onError(error);
        }
    };
    const schedule = () => {
        last = 0;
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(onFrame);
    };
    return {
        get running() {
            return running;
        },
        get paused() {
            return paused;
        },
        start() {
            if (running)
                return;
            running = true;
            paused = false;
            schedule();
        },
        stop() {
            running = false;
            cancelAnimationFrame(frame);
        },
        pause() {
            paused = true;
            cancelAnimationFrame(frame);
        },
        resume() {
            if (!paused)
                return;
            paused = false;
            if (running)
                schedule();
        },
        advance,
    };
}
const easings = {
    linear: (t) => t,
    easeIn: (t) => t * t * t,
    easeOut: (t) => 1 - (1 - t) ** 3,
    easeInOut: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
    backOut: (t) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2,
};
function createTweens() {
    let tweens = [];
    let timers = [];
    return {
        to(target, values, seconds, easing = easings.easeOut) {
            const object = target;
            const to = values;
            // A new animation of the same property replaces the previous one.
            tweens = tweens.filter((tween) => {
                if (tween.target !== object || !Object.keys(to).some((name) => name in tween.to))
                    return true;
                tween.finish(false);
                return false;
            });
            return new Promise((finish) => {
                const from = Object.fromEntries(Object.keys(to).map((name) => [name, object[name]]));
                tweens.push({ target: object, from, to, time: 0, duration: Math.max(seconds, 1e-6), easing, finish });
            });
        },
        after(seconds, run) {
            const timer = { left: seconds, run };
            timers.push(timer);
            return () => {
                timers = timers.filter((item) => item !== timer);
            };
        },
        update(dt) {
            for (const tween of [...tweens]) {
                tween.time = Math.min(tween.duration, tween.time + dt);
                const t = tween.easing(tween.time / tween.duration);
                const done = tween.time >= tween.duration;
                for (const name of Object.keys(tween.to)) {
                    tween.target[name] = done ? tween.to[name] : lerp(tween.from[name], tween.to[name], t);
                }
                if (done) {
                    tweens = tweens.filter((item) => item !== tween);
                    tween.finish(true);
                }
            }
            for (const timer of [...timers]) {
                timer.left -= dt;
                if (timer.left > 0 || !timers.includes(timer))
                    continue;
                timers = timers.filter((item) => item !== timer);
                timer.run();
            }
        },
        clear() {
            for (const tween of tweens)
                tween.finish(false);
            tweens = [];
            timers = [];
        },
    };
}
/** The game keeps a fixed size in its own units and is scaled to fit any screen, sharp on high-density displays. */
function createScreen(canvas, options) {
    const ctx = canvas.getContext('2d');
    if (!ctx)
        throw new Error('Este dispositivo não oferece Canvas 2D.');
    const { width, height } = options;
    let scale = 1;
    let offsetX = 0;
    let offsetY = 0;
    let density = 1;
    const resize = () => {
        const bounds = canvas.getBoundingClientRect();
        density = Math.min(globalThis.devicePixelRatio || 1, 2);
        const pixelWidth = Math.max(1, Math.round(bounds.width * density));
        const pixelHeight = Math.max(1, Math.round(bounds.height * density));
        if (canvas.width !== pixelWidth)
            canvas.width = pixelWidth;
        if (canvas.height !== pixelHeight)
            canvas.height = pixelHeight;
        const fit = Math.min(pixelWidth / width, pixelHeight / height);
        // Whole multiples keep every pixel of pixel art the same size.
        scale = options.pixelArt && fit >= 1 ? Math.floor(fit) : fit;
        offsetX = Math.round((pixelWidth - width * scale) / 2);
        offsetY = Math.round((pixelHeight - height * scale) / 2);
    };
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
    observer?.observe(canvas);
    resize();
    return {
        canvas,
        ctx,
        width,
        height,
        begin(background = '#000') {
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.fillStyle = background;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.save();
            ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(width, 0);
            ctx.lineTo(width, height);
            ctx.lineTo(0, height);
            ctx.closePath();
            ctx.clip();
            ctx.imageSmoothingEnabled = !options.pixelArt;
            return ctx;
        },
        end: () => ctx.restore(),
        toWorld(clientX, clientY) {
            const bounds = canvas.getBoundingClientRect();
            return {
                x: ((clientX - bounds.left) * density - offsetX) / scale,
                y: ((clientY - bounds.top) * density - offsetY) / scale,
            };
        },
        resize,
        destroy: () => observer?.disconnect(),
    };
}
function createCamera(view, options = {}) {
    let power = 0;
    let left = 0;
    let total = 1;
    let followed = false;
    return {
        x: 0,
        y: 0,
        follow(target, dt, { level, speed = 8 } = {}) {
            left = Math.max(0, left - dt);
            followed = true;
            const limit = (value, size, max) => max === undefined ? value : max <= size ? (max - size) / 2 : clamp(value, 0, max - size);
            const x = limit(target.x + target.w / 2 - view.width / 2, view.width, level?.w);
            const y = limit(target.y + target.h / 2 - view.height / 2, view.height, level?.h);
            const t = 1 - Math.exp(-speed * dt);
            this.x = lerp(this.x, x, t);
            this.y = lerp(this.y, y, t);
        },
        shake(strength, seconds = 0.25) {
            if (options.reducedMotion)
                return;
            power = strength;
            left = total = seconds;
        },
        draw(ctx, render) {
            // A fixed camera never calls follow: the shake must end anyway.
            if (!followed)
                left = Math.max(0, left - 1 / 60);
            followed = false;
            const amount = left > 0 ? power * (left / total) : 0;
            ctx.save();
            ctx.translate(-Math.round(this.x + (Math.random() - 0.5) * amount), -Math.round(this.y + (Math.random() - 0.5) * amount));
            render();
            ctx.restore();
        },
    };
}
const defaultActions = {
    left: { keys: ['ArrowLeft', 'KeyA'], gamepad: ['left'] },
    right: { keys: ['ArrowRight', 'KeyD'], gamepad: ['right'] },
    up: { keys: ['ArrowUp', 'KeyW'], gamepad: ['up'] },
    down: { keys: ['ArrowDown', 'KeyS'], gamepad: ['down'] },
    confirm: { keys: ['Enter', 'Space'], gamepad: ['confirm'] },
    cancel: { keys: ['Escape', 'Backspace'], gamepad: ['cancel'] },
};
/** Keyboard, controller, mouse and touch become the same named actions. */
function createInput(options = {}) {
    const bindings = { ...defaultActions, ...options.actions };
    const byKey = new Map();
    const byGamepad = new Map();
    const link = (map, name, action) => map.set(name, [...(map.get(name) ?? []), action]);
    for (const [action, binding] of Object.entries(bindings)) {
        for (const key of binding.keys ?? [])
            link(byKey, key, action);
        for (const button of binding.gamepad ?? [])
            link(byGamepad, button, action);
    }
    const holding = new Map();
    const started = new Set();
    const pointer = { x: 0, y: 0, down: false, pressed: false };
    const press = (action, source = 'code') => {
        const sources = holding.get(action) ?? new Set();
        if (!sources.size)
            started.add(action);
        sources.add(source);
        holding.set(action, sources);
    };
    const release = (action, source = 'code') => {
        holding.get(action)?.delete(source);
    };
    const clear = () => {
        holding.clear();
        started.clear();
        pointer.down = pointer.pressed = false;
    };
    const isTyping = (target) => target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
    const cleanups = [];
    const listen = (target, type, run) => {
        target.addEventListener(type, run);
        cleanups.push(() => target.removeEventListener(type, run));
    };
    if (typeof window !== 'undefined') {
        listen(window, 'keydown', (event) => {
            const actions = byKey.get(event.code);
            if (!actions || event.ctrlKey || event.metaKey || event.altKey || isTyping(event.target))
                return;
            // Buttons keep their native Enter and Space.
            if (event.target instanceof HTMLButtonElement)
                return;
            event.preventDefault();
            if (!event.repeat)
                for (const action of actions)
                    press(action, event.code);
        });
        listen(window, 'keyup', (event) => {
            for (const action of byKey.get(event.code) ?? [])
                release(action, event.code);
        });
        listen(window, 'blur', clear);
    }
    const { screen, ogv } = options;
    if (screen) {
        const move = (event) => Object.assign(pointer, screen.toWorld(event.clientX, event.clientY));
        listen(screen.canvas, 'pointerdown', (event) => {
            if (event.button !== 0 || !event.isPrimary)
                return;
            move(event);
            pointer.down = pointer.pressed = true;
        });
        listen(window, 'pointermove', (event) => {
            if (event.isPrimary)
                move(event);
        });
        const up = (event) => {
            if (event.isPrimary)
                pointer.down = false;
        };
        listen(window, 'pointerup', up);
        listen(window, 'pointercancel', up);
    }
    if (ogv) {
        cleanups.push(ogv.input.onGamepadAction(({ action, pressed, index }) => {
            for (const name of byGamepad.get(action) ?? [])
                (pressed ? press : release)(name, `pad${index}:${action}`);
        }), ogv.lifecycle.onPause(clear));
    }
    const held = (action) => Boolean(holding.get(action)?.size);
    return {
        held,
        pressed: (action) => started.has(action),
        // A quick tap that started and ended between two steps still counts.
        axis: (negative, positive) => Number(held(positive) || started.has(positive)) - Number(held(negative) || started.has(negative)),
        pointer,
        press,
        release,
        endStep() {
            started.clear();
            pointer.pressed = false;
        },
        clear,
        destroy() {
            for (const cleanup of cleanups.splice(0))
                cleanup();
            clear();
        },
    };
}
/** On-screen buttons, visible only while the player is using touch. */
function createTouchControls(input, buttons, ogv = getOgv()) {
    const root = document.createElement('div');
    root.style.cssText =
        'position:fixed;inset:auto 0 0 0;display:flex;justify-content:space-between;pointer-events:none;z-index:10;' +
            'padding:0 max(16px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));';
    for (const side of ['left', 'right']) {
        const group = document.createElement('div');
        group.style.cssText = 'display:flex;gap:12px';
        for (const { action, label } of buttons.filter((button) => button.side === side)) {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = label;
            button.setAttribute('aria-label', action);
            button.style.cssText =
                'min-width:64px;height:64px;padding:0 12px;border:1px solid #ffffff66;border-radius:32px;background:#00000059;color:#fff;' +
                    'font:600 20px system-ui,sans-serif;pointer-events:auto;touch-action:none;user-select:none;-webkit-user-select:none';
            const release = () => input.release(action, 'touch');
            button.addEventListener('pointerdown', (event) => {
                event.preventDefault();
                button.setPointerCapture(event.pointerId);
                input.press(action, 'touch');
            });
            for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
                button.addEventListener(type, release);
            button.addEventListener('contextmenu', (event) => event.preventDefault());
            group.append(button);
        }
        root.append(group);
    }
    const show = (method) => {
        root.style.visibility = method === 'touch' ? 'visible' : 'hidden';
    };
    const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    show(coarse ? 'touch' : (ogv?.input.getActiveMethod() ?? 'mouse'));
    const stop = ogv?.input.onMethodChange(show);
    document.body.append(root);
    return {
        destroy() {
            stop?.();
            root.remove();
        },
    };
}
// ---------------------------------------------------------------------------
// Assets and audio
// ---------------------------------------------------------------------------
/** Files travel with the package and only become available after the Runtime connects. */
async function waitForRuntime(ogv) {
    await ogv?.system.getInfo();
}
async function readFile(ogv, path) {
    const bytes = ogv
        ? await ogv.system.readAsset(path)
        : await fetch(path).then(async (res) => (res.ok ? new Uint8Array(await res.arrayBuffer()) : null));
    if (!bytes)
        throw new Error(`Arquivo não encontrado no pacote: ${path}`);
    return new Uint8Array(bytes);
}
/** Follows the console volume, mute and pause. Browsers release sound after the first interaction. */
function createAudio(ogv = getOgv()) {
    let context = null;
    let master = null;
    const buffers = new Map();
    const silent = { stop() { } };
    let suspendedByPause = false;
    const applyVolume = () => {
        if (context && master) {
            master.gain.setTargetAtTime(ogv?.audio.isMuted() ? 0 : (ogv?.audio.getVolume() ?? 1), context.currentTime, 0.02);
        }
    };
    const open = () => {
        if (!context && typeof AudioContext === 'function') {
            context = new AudioContext();
            master = context.createGain();
            master.connect(context.destination);
            applyVolume();
        }
        if (context?.state === 'suspended' && !suspendedByPause)
            context.resume().catch(() => { });
        return context;
    };
    const stops = ogv
        ? [
            ogv.audio.onVolumeChange(applyVolume),
            ogv.lifecycle.onPause(() => {
                suspendedByPause = true;
                context?.suspend().catch(() => { });
            }),
            ogv.lifecycle.onResume(() => {
                suspendedByPause = false;
                context?.resume().catch(() => { });
            }),
        ]
        : [];
    return {
        async load(name, path) {
            await waitForRuntime(ogv);
            const bytes = await readFile(ogv, path);
            const audio = open();
            if (audio)
                buffers.set(name, await audio.decodeAudioData(bytes.buffer));
        },
        play(name, { volume = 1, rate = 1, loop = false } = {}) {
            const audio = open();
            const buffer = buffers.get(name);
            if (!audio || !master || !buffer)
                return silent;
            const source = audio.createBufferSource();
            const gain = audio.createGain();
            source.buffer = buffer;
            source.loop = loop;
            source.playbackRate.value = rate;
            gain.gain.value = volume;
            source.connect(gain).connect(master);
            source.start();
            return {
                stop() {
                    try {
                        source.stop();
                    }
                    catch {
                        // It had already ended.
                    }
                },
            };
        },
        tone({ frequency, seconds = 0.12, type = 'square', volume = 0.15, slideTo }) {
            const audio = open();
            if (!audio || !master)
                return;
            const oscillator = audio.createOscillator();
            const gain = audio.createGain();
            const now = audio.currentTime;
            oscillator.type = type;
            oscillator.frequency.setValueAtTime(frequency, now);
            if (slideTo)
                oscillator.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
            gain.gain.setValueAtTime(volume, now);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
            oscillator.connect(gain).connect(master);
            oscillator.start(now);
            oscillator.stop(now + seconds);
        },
        destroy() {
            for (const stop of stops)
                stop();
            context?.close().catch(() => { });
        },
    };
}
async function loadAssets(list, options = {}) {
    const { ogv = getOgv(), audio, onProgress } = options;
    await waitForRuntime(ogv);
    const assets = { images: {}, json: {} };
    const jobs = [];
    let done = 0;
    const add = (job) => jobs.push(job.then(() => {
        done += 1;
        onProgress?.(done, jobs.length);
    }));
    for (const [name, path] of Object.entries(list.images ?? {})) {
        const url = ogv ? ogv.system.getAssetUrl(path) : path;
        if (!url)
            throw new Error(`Arquivo não encontrado no pacote: ${path}`);
        const image = new Image();
        image.src = url;
        assets.images[name] = image;
        add(image.decode().catch(() => {
            throw new Error(`Não foi possível abrir a imagem: ${path}`);
        }));
    }
    for (const [name, path] of Object.entries(list.json ?? {})) {
        add(readFile(ogv, path).then((bytes) => {
            assets.json[name] = JSON.parse(new TextDecoder().decode(bytes));
        }));
    }
    if (audio)
        for (const [name, path] of Object.entries(list.sounds ?? {}))
            add(audio.load(name, path));
    await Promise.all(jobs);
    return assets;
}
/** One versioned save. An unreadable or newer save is never overwritten by accident. */
function createSaves(options) {
    const { ogv = getOgv(), slot = 'main', version = 1, defaults, migrate } = options;
    // Saves are JSON, so a JSON copy is exact and works on every device.
    const copy = (value) => JSON.parse(JSON.stringify(value));
    const fresh = () => copy(defaults);
    let persistent = Boolean(ogv);
    let writing = null;
    let again = false;
    const write = async () => {
        let ok = true;
        do {
            again = false;
            try {
                await ogv.saves.saveSlot(slot, { version, data: copy(saves.data) });
                ok = true;
            }
            catch (error) {
                console.warn('[OGV Kit] O progresso não foi salvo:', error);
                ok = false;
            }
        } while (again);
        writing = null;
        return ok;
    };
    const saves = {
        data: fresh(),
        get persistent() {
            return persistent;
        },
        async load() {
            saves.data = fresh();
            if (!ogv)
                return saves.data;
            try {
                const record = await ogv.saves.loadSlot(slot);
                if (!record)
                    return saves.data;
                const stored = record.data;
                if (!stored?.data || typeof stored.version !== 'number')
                    throw new Error('formato desconhecido');
                if (stored.version > version)
                    throw new Error(`save da versão ${stored.version}, mais nova que ${version}`);
                const data = stored.version < version && migrate ? migrate(stored.data, stored.version) : stored.data;
                saves.data = { ...fresh(), ...data };
            }
            catch (error) {
                persistent = false;
                console.warn('[OGV Kit] O save não pôde ser lido. Nada será sobrescrito, e esta partida fica só na memória:', error);
            }
            return saves.data;
        },
        save() {
            if (!persistent)
                return Promise.resolve(false);
            // Requests made during a write become a single one with the latest data.
            if (writing)
                again = true;
            else
                writing = write();
            return writing;
        },
        reset() {
            saves.data = fresh();
            persistent = Boolean(ogv);
            return saves.save();
        },
    };
    return saves;
}
/** Everything wired together: loading, scenes, input, audio, saves, pause and errors. */
function createGame(options) {
    const ogv = options.ogv === undefined ? getOgv() : (options.ogv ?? null);
    const background = options.background ?? '#07070a';
    const screen = createScreen(options.canvas, options);
    const input = createInput({ ogv, actions: options.actions, screen });
    const audio = createAudio(ogv);
    const tweens = createTweens();
    const saves = createSaves({ ...(options.save ?? { defaults: {} }), ogv: options.save ? ogv : null });
    const touch = options.touch?.length ? createTouchControls(input, options.touch, ogv) : null;
    let current = '';
    let next = null;
    const cleanups = [];
    const message = (text, progress) => {
        const ctx = screen.begin(background);
        ctx.fillStyle = '#f6f3ee';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `${Math.round(screen.height / 24)}px system-ui, sans-serif`;
        ctx.fillText(text, screen.width / 2, screen.height / 2, screen.width * 0.9);
        if (progress !== undefined) {
            const width = screen.width * 0.4;
            ctx.fillStyle = '#ffffff33';
            ctx.fillRect((screen.width - width) / 2, screen.height * 0.58, width, 4);
            ctx.fillStyle = '#f59e6c';
            ctx.fillRect((screen.width - width) / 2, screen.height * 0.58, width * progress, 4);
        }
        screen.end();
    };
    const fail = (error) => {
        const text = error instanceof Error ? error.message : String(error);
        console.error(error);
        ogv?.lifecycle.reportError(text, error instanceof Error ? error.stack : undefined).catch(() => { });
        message(`O jogo parou: ${text}`);
    };
    const changeScene = () => {
        while (next) {
            const { name, data } = next;
            next = null;
            const scene = options.scenes[name];
            if (!scene)
                throw new Error(`A cena "${name}" não existe.`);
            options.scenes[current]?.exit?.(game);
            tweens.clear();
            current = name;
            game.time = 0;
            scene.enter?.(game, data);
        }
    };
    const loop = createLoop({
        update(dt) {
            game.time += dt;
            tweens.update(dt);
            options.scenes[current]?.update?.(game, dt);
            input.endStep();
            changeScene();
        },
        render(alpha) {
            const ctx = screen.begin(background);
            options.scenes[current]?.render?.(game, ctx, alpha);
            screen.end();
        },
        onError: fail,
    });
    const game = {
        ogv,
        screen,
        input,
        audio,
        saves,
        tweens,
        loop,
        reducedMotion: ogv?.display.isReducedMotion() ?? (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches),
        assets: { images: {}, json: {} },
        time: 0,
        get scene() {
            return current;
        },
        go(name, data) {
            next = { name, data };
        },
        async start() {
            try {
                message('Carregando…', 0);
                // The loading screen is already a first screen: large files must not hit the boot limit.
                await ogv?.lifecycle.ready();
                game.assets = await loadAssets(options.assets ?? {}, {
                    ogv,
                    audio,
                    onProgress: (done, total) => message('Carregando…', done / total),
                });
                if (options.save)
                    await saves.load();
                if (ogv) {
                    cleanups.push(ogv.lifecycle.onPause(() => {
                        loop.pause();
                        if (options.save)
                            void saves.save();
                    }), ogv.lifecycle.onResume(() => loop.resume()), ogv.lifecycle.onBeforeExit(() => {
                        if (options.save)
                            void saves.save();
                    }));
                }
                next ??= { name: options.first ?? Object.keys(options.scenes)[0] };
                changeScene();
                loop.start();
            }
            catch (error) {
                fail(error);
            }
        },
        destroy() {
            loop.stop();
            for (const cleanup of cleanups.splice(0))
                cleanup();
            touch?.destroy();
            input.destroy();
            audio.destroy();
            screen.destroy();
        },
    };
    return game;
}
globalThis.OGVKit = Object.freeze({ version: '2.0.0', getOgv, clamp, lerp, approach, distance, rectsOverlap, circlesOverlap, pointInRect, createRandom, createTileMap, moveAndCollide, createLoop, easings, createTweens, createScreen, createCamera, defaultActions, createInput, createTouchControls, createAudio, loadAssets, createSaves, createGame });
})();
