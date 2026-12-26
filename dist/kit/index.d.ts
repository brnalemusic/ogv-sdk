/**
 * OGV Kit: optional building blocks for games. No dependencies and no imports at run time,
 * so the same code works as a module or as the single file vendor/ogv-kit.js (window.OGVKit).
 */
import type { OgvSdk, OgvSdkGamepadAction } from '../sdk/types.js';
type Ogv = OgvSdk | null | undefined;
/** The Runtime API, or null in a plain browser tab. Every part of the kit accepts null. */
export declare function getOgv(): OgvSdk | null;
export interface Rect {
    x: number;
    y: number;
    w: number;
    h: number;
}
export declare const clamp: (value: number, min: number, max: number) => number;
export declare const lerp: (from: number, to: number, t: number) => number;
/** Move towards a target without passing it. */
export declare const approach: (value: number, target: number, step: number) => number;
export declare const distance: (a: {
    x: number;
    y: number;
}, b: {
    x: number;
    y: number;
}) => number;
export declare const rectsOverlap: (a: Rect, b: Rect) => boolean;
export declare const circlesOverlap: (a: {
    x: number;
    y: number;
    r: number;
}, b: {
    x: number;
    y: number;
    r: number;
}) => boolean;
export declare const pointInRect: (point: {
    x: number;
    y: number;
}, rect: Rect) => boolean;
export interface Random {
    /** From 0 up to, but not including, 1. */
    next(): number;
    range(min: number, max: number): number;
    /** Whole number, both ends included. */
    int(min: number, max: number): number;
    pick<T>(items: readonly T[]): T;
    shuffle<T>(items: readonly T[]): T[];
}
/** The same seed always gives the same sequence. */
export declare function createRandom(seed?: number): Random;
export interface TileMap {
    tileSize: number;
    columns: number;
    rows: number;
    at(column: number, row: number): string;
    set(column: number, row: number, tile: string): void;
    isSolid(column: number, row: number): boolean;
    /** Tiles touched by a rectangle. */
    touching(rect: Rect): Array<{
        column: number;
        row: number;
        tile: string;
    }>;
}
/** A level written as text: one character per tile. */
export declare function createTileMap(rows: readonly string[], options: {
    tileSize: number;
    solid: string;
}): TileMap;
export interface MoveContacts {
    left: boolean;
    right: boolean;
    up: boolean;
    down: boolean;
}
/** Move a body through a tile map, one axis at a time, stopping at solid tiles. Fast bodies never tunnel. */
export declare function moveAndCollide(body: Rect, dx: number, dy: number, map: Pick<TileMap, 'tileSize' | 'isSolid'>): MoveContacts;
export interface Loop {
    readonly running: boolean;
    readonly paused: boolean;
    start(): void;
    stop(): void;
    pause(): void;
    resume(): void;
    /** Advance by elapsed milliseconds. Called every frame; also useful in tests. */
    advance(elapsedMs: number): void;
}
/** Fixed-step loop: the game runs at the same speed on 30, 60 and 144 Hz screens. */
export declare function createLoop(options: {
    update: (dt: number) => void;
    /** alpha is how far the next step is, from 0 to 1, to smooth movement. */
    render: (alpha: number) => void;
    stepsPerSecond?: number;
    onError?: (error: unknown) => void;
}): Loop;
export declare const easings: {
    linear: (t: number) => number;
    easeIn: (t: number) => number;
    easeOut: (t: number) => number;
    easeInOut: (t: number) => number;
    backOut: (t: number) => number;
};
export interface Tweens {
    /** Animate numeric properties of an object. Resolves with false when it is replaced or cleared. */
    to<T extends object>(target: T, values: Partial<Record<keyof T, number>>, seconds: number, easing?: (t: number) => number): Promise<boolean>;
    /** Run after some game time, which stops while the game is paused. */
    after(seconds: number, run: () => void): () => void;
    update(dt: number): void;
    clear(): void;
}
export declare function createTweens(): Tweens;
export interface Screen {
    readonly canvas: HTMLCanvasElement;
    readonly ctx: CanvasRenderingContext2D;
    readonly width: number;
    readonly height: number;
    /** Clear and prepare to draw in game coordinates. Call end() after drawing. */
    begin(background?: string): CanvasRenderingContext2D;
    end(): void;
    /** Convert a pointer position to game coordinates. */
    toWorld(clientX: number, clientY: number): {
        x: number;
        y: number;
    };
    resize(): void;
    destroy(): void;
}
/** The game keeps a fixed size in its own units and is scaled to fit any screen, sharp on high-density displays. */
export declare function createScreen(canvas: HTMLCanvasElement, options: {
    width: number;
    height: number;
    pixelArt?: boolean;
}): Screen;
export interface Camera {
    x: number;
    y: number;
    /** Follow a target smoothly, staying inside the level. */
    follow(target: Rect, dt: number, options?: {
        level?: {
            w: number;
            h: number;
        };
        speed?: number;
    }): void;
    shake(strength: number, seconds?: number): void;
    /** Draw with the camera applied. */
    draw(ctx: CanvasRenderingContext2D, render: () => void): void;
}
export declare function createCamera(view: {
    width: number;
    height: number;
}, options?: {
    reducedMotion?: boolean;
}): Camera;
export interface ActionBinding {
    /** KeyboardEvent.code values, such as "Space" or "ArrowLeft". */
    keys?: readonly string[];
    /** Normalized controller actions sent by the Runtime. */
    gamepad?: ReadonlyArray<OgvSdkGamepadAction['action']>;
}
export declare const defaultActions: Record<string, ActionBinding>;
export interface Input {
    /** The action is being held. */
    held(action: string): boolean;
    /** The action started since the last step. */
    pressed(action: string): boolean;
    /** -1, 0 or 1 from two opposite actions. */
    axis(negative: string, positive: string): number;
    /** Position in game units. `pressed` is true for one step. */
    readonly pointer: {
        x: number;
        y: number;
        down: boolean;
        pressed: boolean;
    };
    /** For on-screen buttons: hold and release an action from any source. */
    press(action: string, source?: string): void;
    release(action: string, source?: string): void;
    /** Call at the end of each step. createGame does it for you. */
    endStep(): void;
    clear(): void;
    destroy(): void;
}
/** Keyboard, controller, mouse and touch become the same named actions. */
export declare function createInput(options?: {
    ogv?: Ogv;
    actions?: Record<string, ActionBinding>;
    screen?: Screen;
}): Input;
export interface TouchButton {
    action: string;
    label: string;
    side: 'left' | 'right';
}
/** On-screen buttons, visible only while the player is using touch. */
export declare function createTouchControls(input: Input, buttons: readonly TouchButton[], ogv?: Ogv): {
    destroy(): void;
};
export interface Audio {
    load(name: string, path: string): Promise<void>;
    play(name: string, options?: {
        volume?: number;
        rate?: number;
        loop?: boolean;
    }): {
        stop(): void;
    };
    /** A synthesized sound, for games without audio files. */
    tone(options: {
        frequency: number;
        seconds?: number;
        type?: OscillatorType;
        volume?: number;
        slideTo?: number;
    }): void;
    destroy(): void;
}
/** Follows the console volume, mute and pause. Browsers release sound after the first interaction. */
export declare function createAudio(ogv?: Ogv): Audio;
export interface AssetList {
    images?: Record<string, string>;
    sounds?: Record<string, string>;
    json?: Record<string, string>;
}
export interface Assets {
    images: Record<string, HTMLImageElement>;
    json: Record<string, unknown>;
}
export declare function loadAssets(list: AssetList, options?: {
    ogv?: Ogv;
    audio?: Audio;
    onProgress?: (done: number, total: number) => void;
}): Promise<Assets>;
export interface Saves<T extends object> {
    /** Change it freely, then call save(). */
    data: T;
    /** False when progress is only kept in memory. */
    readonly persistent: boolean;
    load(): Promise<T>;
    save(): Promise<boolean>;
    reset(): Promise<boolean>;
}
/** One versioned save. An unreadable or newer save is never overwritten by accident. */
export declare function createSaves<T extends object>(options: {
    ogv?: Ogv;
    slot?: string;
    version?: number;
    defaults: T;
    /** Convert data from an older version of the game. */
    migrate?: (data: Record<string, unknown>, fromVersion: number) => object;
}): Saves<T>;
export interface Scene<T extends object = Record<string, unknown>> {
    enter?(game: Game<T>, data?: unknown): void;
    update?(game: Game<T>, dt: number): void;
    render?(game: Game<T>, ctx: CanvasRenderingContext2D, alpha: number): void;
    exit?(game: Game<T>): void;
}
export interface Game<T extends object = Record<string, unknown>> {
    readonly ogv: OgvSdk | null;
    readonly screen: Screen;
    readonly input: Input;
    readonly audio: Audio;
    readonly saves: Saves<T>;
    readonly tweens: Tweens;
    readonly loop: Loop;
    readonly reducedMotion: boolean;
    assets: Assets;
    /** Seconds of play in the current scene. */
    time: number;
    readonly scene: string;
    /** Change scene at the end of the current step. */
    go(scene: string, data?: unknown): void;
    start(): Promise<void>;
    destroy(): void;
}
export interface GameOptions<T extends object> {
    canvas: HTMLCanvasElement;
    width: number;
    height: number;
    background?: string;
    pixelArt?: boolean;
    scenes: Record<string, Scene<T>>;
    /** First scene. By default, the first of the list. */
    first?: string;
    actions?: Record<string, ActionBinding>;
    touch?: readonly TouchButton[];
    assets?: AssetList;
    save?: {
        slot?: string;
        version?: number;
        defaults: T;
        migrate?: (data: Record<string, unknown>, fromVersion: number) => object;
    };
    ogv?: Ogv;
}
/** Everything wired together: loading, scenes, input, audio, saves, pause and errors. */
export declare function createGame<T extends object = Record<string, unknown>>(options: GameOptions<T>): Game<T>;
export {};
