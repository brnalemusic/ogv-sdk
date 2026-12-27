/** Plays a canvas game in Node: loads index.html, runs its scripts against the real session and controls time and input. */
import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import type { OgvManifestV1 } from '../types.js';
import { createTestRuntime, type OgvTestRuntime, type OgvTestRuntimeOptions } from './index.js';

export interface OgvTestGameOptions extends OgvTestRuntimeOptions {
  /** Seed of Math.random. The same seed always plays the same game. */
  seed?: number;
}

export interface OgvTestGame {
  runtime: OgvTestRuntime;
  /** Texts drawn on the canvas in the last frame, in order. */
  readonly texts: string[];
  /** Advance the game. `each` runs before every frame, 60 per second. Rejects with the error if the game stops. */
  run(seconds: number, each?: (frame: number) => void): Promise<void>;
  /** KeyboardEvent.code. Press and release, or only one of them. */
  key(code: string, pressed?: boolean): void;
  /** Mouse or finger, in game units. Tap, or only press or release. While pressed, another `true` drags. */
  pointer(x: number, y: number, pressed?: boolean): void;
  /** Value of an expression in the scope of the game scripts, such as "player.x". */
  read<T = unknown>(expression: string): T;
  close(): void;
}

const noop = () => {};
const METHODS_2D =
  'arc arcTo beginPath bezierCurveTo clearRect clip closePath drawFocusIfNeeded drawImage ellipse fill fillRect lineTo moveTo ' +
  'putImageData quadraticCurveTo rect reset resetTransform restore rotate roundRect save scale setLineDash stroke strokeRect transform translate';

export async function openTestGame(folder: string, options: OgvTestGameOptions = {}): Promise<OgvTestGame> {
  const root = path.resolve(folder);
  const manifest = JSON.parse(await fs.readFile(path.join(root, 'manifest.json'), 'utf8')) as OgvManifestV1;
  const files: Record<string, string | Uint8Array> = {};
  const collect = async (relative: string): Promise<void> => {
    for (const entry of await fs.readdir(path.join(root, relative), { withFileTypes: true })) {
      if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
      const name = relative ? `${relative}/${entry.name}` : entry.name;
      if (entry.isDirectory()) await collect(name);
      else if (entry.isFile()) files[name] = await fs.readFile(path.join(root, name));
    }
  };
  await collect('');
  const html = new TextDecoder().decode(files[manifest.entry] as Uint8Array);
  const runtime = createTestRuntime({ ...options, manifest: { ...manifest, ...options.manifest }, files: { ...files, ...options.files } });

  let now = 0;
  let frames = new Map<number, (time: number) => void>();
  let timers = new Map<number, { at: number; every: number | null; run: () => void }>();
  let ids = 0;
  let texts: string[] = [];
  let pointerDown = false;
  let view = { scale: 1, x: 0, y: 0 };
  const size = { ...(options.viewport ?? { width: 1280, height: 720 }) };

  class FakeElement extends EventTarget {
    style: Record<string, unknown> = { setProperty: noop };
    dataset: Record<string, string> = {};
    classList = { add: noop, remove: noop, toggle: noop, contains: () => false };
    width = size.width;
    height = size.height;
    textContent = '';
    hidden = false;
    isContentEditable = false;
    private context: unknown;
    constructor(readonly tagName = 'DIV') {
      super();
    }
    append() {}
    appendChild() {}
    remove() {}
    focus() {}
    setAttribute() {}
    removeAttribute() {}
    setPointerCapture() {}
    releasePointerCapture() {}
    get clientWidth() {
      return size.width;
    }
    get clientHeight() {
      return size.height;
    }
    getBoundingClientRect() {
      return { left: 0, top: 0, right: size.width, bottom: size.height, x: 0, y: 0, ...size };
    }
    getContext(kind: string) {
      if (this.tagName !== 'CANVAS' || kind !== '2d') return null;
      const gradient = () => ({ addColorStop: noop });
      const write = (text: unknown) => void texts.push(String(text));
      // A misspelled method stays undefined, so it fails here as it would in the browser.
      this.context ??= {
        canvas: this,
        ...Object.fromEntries(METHODS_2D.split(' ').map((name) => [name, noop])),
        fillText: write,
        strokeText: write,
        setTransform: (scale: number | object, _b: number, _c: number, _d: number, x: number, y: number) => {
          if (typeof scale === 'number') view = { scale, x, y };
        },
        measureText: (text: string) => ({ width: String(text).length * 8, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }),
        createLinearGradient: gradient,
        createRadialGradient: gradient,
        createConicGradient: gradient,
        createPattern: () => ({}),
        getImageData: (_x: number, _y: number, width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
        createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
      };
      return this.context;
    }
  }
  class FakeImage extends FakeElement {
    src = '';
    complete = true;
    naturalWidth = 64;
    naturalHeight = 64;
    constructor() {
      super('IMG');
      this.width = this.height = 64;
    }
    async decode() {}
  }

  const target = new EventTarget();
  const canvas = new FakeElement('CANVAS');
  const body = new FakeElement('BODY');
  let random = (options.seed ?? 1) >>> 0;
  const timer = (every: boolean) => (run: () => void, wait = 0) => {
    ids += 1;
    timers.set(ids, { at: now + Math.max(wait, 1), every: every ? Math.max(wait, 1) : null, run });
    return ids;
  };
  const clearTimer = (id: number) => void timers.delete(id);
  const find = (selector: string) => (/canvas|game/i.test(selector) ? canvas : new FakeElement());
  const context: Record<string, unknown> = vm.createContext({
    OGV: runtime.ogv,
    console: { ...console, error: noop },
    HTMLElement: FakeElement,
    HTMLButtonElement: class extends FakeElement {},
    HTMLCanvasElement: FakeElement,
    Image: FakeImage,
    document: Object.assign(new EventTarget(), {
      body,
      documentElement: new FakeElement('HTML'),
      hidden: false,
      visibilityState: 'visible',
      getElementById: find,
      querySelector: find,
      querySelectorAll: () => [],
      createElement: (tag: string) => new FakeElement(tag.toUpperCase()),
    }),
    addEventListener: target.addEventListener.bind(target),
    removeEventListener: target.removeEventListener.bind(target),
    dispatchEvent: target.dispatchEvent.bind(target),
    requestAnimationFrame: (run: (time: number) => void) => {
      ids += 1;
      frames.set(ids, run);
      return ids;
    },
    cancelAnimationFrame: (id: number) => void frames.delete(id),
    setTimeout: timer(false),
    setInterval: timer(true),
    clearTimeout: clearTimer,
    clearInterval: clearTimer,
    performance: { now: () => now },
    matchMedia: () => ({ matches: false, addEventListener: noop, removeEventListener: noop }),
    navigator: { language: 'pt-BR', getGamepads: () => [] },
    devicePixelRatio: 1,
    innerWidth: size.width,
    innerHeight: size.height,
    TextDecoder,
    TextEncoder,
    structuredClone,
    queueMicrotask,
    URL,
    Event,
    seededRandom: () => {
      random = (random + 0x6d2b79f5) | 0;
      let t = Math.imul(random ^ (random >>> 15), 1 | random);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
    },
  });
  vm.runInContext('globalThis.window = globalThis.self = globalThis; Math.random = seededRandom; delete globalThis.seededRandom;', context);

  const settle = async (rounds = 1) => {
    for (let i = 0; i < rounds; i += 1) await new Promise((resolve) => setImmediate(resolve));
  };
  const check = () => {
    const [error] = runtime.errors;
    if (error) throw new Error(`O jogo parou: ${error.message}`);
  };
  for (const [, attributes, inline] of html.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const source = /\bsrc\s*=\s*["']([^"']+)["']/i.exec(attributes)?.[1]?.replace(/^\.\//, '');
    const code = source ? files[source] : inline;
    if (code === undefined) throw new Error(`Script não encontrado: ${source}`);
    vm.runInContext(typeof code === 'string' ? code : new TextDecoder().decode(code), context, { filename: source ?? manifest.entry });
  }
  for (const type of ['DOMContentLoaded', 'load']) target.dispatchEvent(new Event(type));
  await settle(20);
  check();

  const send = (to: EventTarget, type: string, detail: object) =>
    to.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), detail));
  const game: OgvTestGame = {
    runtime,
    get texts() {
      return [...texts];
    },
    async run(seconds, each) {
      const total = Math.round(seconds * 60);
      for (let frame = 0; frame < total; frame += 1) {
        each?.(frame);
        now += 1000 / 60;
        for (const [id, item] of [...timers]) {
          if (item.at > now || !timers.has(id)) continue;
          if (item.every === null) timers.delete(id);
          else item.at += item.every;
          item.run();
        }
        const due = frames;
        frames = new Map();
        if (due.size) texts = [];
        for (const run of due.values()) run(now);
        await settle();
        check();
      }
    },
    key(code, pressed) {
      const detail = { code, key: code.replace(/^Key|^Digit/, ''), repeat: false };
      if (pressed !== false) send(target, 'keydown', detail);
      if (pressed !== true) send(target, 'keyup', detail);
    },
    pointer(x, y, pressed) {
      const detail = { clientX: x * view.scale + view.x, clientY: y * view.scale + view.y, button: 0, isPrimary: true, pointerId: 1 };
      send(target, 'pointermove', detail);
      if (pressed !== false && !pointerDown) send(canvas, 'pointerdown', detail);
      if (pressed !== true) send(target, 'pointerup', detail);
      pointerDown = pressed === true;
    },
    read: (expression) => vm.runInContext(expression, context),
    close() {
      frames = new Map();
      timers = new Map();
      runtime.close();
    },
  };
  return game;
}
