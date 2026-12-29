/**
 * Opens the microphone in the console page and turns it into levels. The game never receives audio:
 * nothing here records, encodes or sends samples, and the capture ends together with stop().
 */
import type { OgvMicrophoneLevel, OgvMicrophoneState } from '../types.js';
export interface OgvMicrophoneHost {
    start(options: {
        sensitivity: number;
    }, onLevel: (level: OgvMicrophoneLevel) => void, 
    /** The device was unplugged, or the player blocked it in the browser. */
    onEnd: (state: OgvMicrophoneState) => void): Promise<OgvMicrophoneState>;
    stop(): void;
}
export declare function createBrowserMicrophone(): OgvMicrophoneHost;
