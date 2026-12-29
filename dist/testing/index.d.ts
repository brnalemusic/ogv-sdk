import type { OgvSdk, OgvSdkGamepadAction, OgvSdkInputMethod, OgvSdkNotificationOptions } from '../sdk/types.js';
import { type OgvSessionHostStorage } from '../runtime/session-manager.js';
import type { OgvManifestV1, OgvPermission, OgvRuntimeState, OgvSessionLogEntry } from '../types.js';
export interface OgvTestRuntimeOptions {
    manifest?: Partial<OgvManifestV1>;
    /** Permissions already granted. By default, all the ones in the manifest. */
    granted?: readonly OgvPermission[];
    /** Files of the package, by path. */
    files?: Record<string, string | Uint8Array>;
    viewport?: {
        width: number;
        height: number;
    };
    /** Answer of the player when the game asks for a permission. */
    onPermissionRequest?: (permission: OgvPermission) => boolean;
    /** false simulates a computer without a microphone. */
    microphone?: boolean;
    /** Text typed in the virtual keyboard, or null to cancel. */
    onKeyboardRequest?: (options: {
        initialValue?: string;
        placeholder?: string;
    }) => string | null;
    /** Share it between two runtimes to test closing and opening the game again. */
    storage?: OgvSessionHostStorage;
}
export interface OgvTestRuntime {
    ogv: OgvSdk;
    readonly state: OgvRuntimeState;
    readonly logs: OgvSessionLogEntry[];
    readonly errors: OgvSessionLogEntry[];
    readonly notifications: OgvSdkNotificationOptions[];
    readonly exitRequested: boolean;
    pause(): void;
    resume(): void;
    close(): void;
    setVolume(volume: number, muted?: boolean): void;
    setInputMethod(method: OgvSdkInputMethod): void;
    /** Press and release, or only one of them. */
    gamepad(action: OgvSdkGamepadAction['action'], pressed?: boolean): void;
    resize(width: number, height: number): void;
    /** Delivers one reading of the microphone, if the game started it. */
    hear(level: {
        level: number;
        voice: number;
        peak: number;
    }): void;
    /** The player turns the microphone off in the console. */
    revokeMicrophone(): void;
}
export declare function createTestStorage(): OgvSessionHostStorage;
export declare function createTestRuntime(options?: OgvTestRuntimeOptions): OgvTestRuntime;
export { openTestGame, type OgvTestGame, type OgvTestGameOptions } from './game.js';
