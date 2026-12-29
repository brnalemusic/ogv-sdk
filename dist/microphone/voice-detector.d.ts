/**
 * Tells near speech, whispers and small screams from the noise of the room. Pure code: samples in, three numbers out.
 * It runs in the console page only. Samples are read from a 43 ms buffer that is overwritten on every step.
 */
import type { OgvMicrophoneLevel } from '../types.js';
/** Samples the detector needs in every step. */
export declare const OGV_VOICE_WINDOW = 2048;
export declare class OgvVoiceDetector {
    private readonly detector;
    private loudest;
    constructor(sensitivity?: number);
    /** `samples` are the last OGV_VOICE_WINDOW samples, from -1 to 1. `dt` is the time since the previous step, in seconds. */
    push(samples: Float32Array, sampleRate: number, dt: number): OgvMicrophoneLevel;
}
