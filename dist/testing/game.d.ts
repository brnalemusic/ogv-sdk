import { type OgvTestRuntime, type OgvTestRuntimeOptions } from './index.js';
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
export declare function openTestGame(folder: string, options?: OgvTestGameOptions): Promise<OgvTestGame>;
