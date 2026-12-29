/**
 * Opens the microphone in the console page and turns it into levels. The game never receives audio:
 * nothing here records, encodes or sends samples, and the capture ends together with stop().
 */
import type { OgvMicrophoneLevel, OgvMicrophoneState } from '../types.js';
import { OGV_VOICE_WINDOW, OgvVoiceDetector } from './voice-detector.js';

export interface OgvMicrophoneHost {
  start(
    options: { sensitivity: number },
    onLevel: (level: OgvMicrophoneLevel) => void,
    /** The device was unplugged, or the player blocked it in the browser. */
    onEnd: (state: OgvMicrophoneState) => void
  ): Promise<OgvMicrophoneState>;
  stop(): void;
}

const STEP_MS = 33;

export function createBrowserMicrophone(): OgvMicrophoneHost {
  let run = 0;
  let close: (() => void) | null = null;

  const stop = () => {
    run += 1;
    close?.();
    close = null;
  };

  return {
    stop,
    async start({ sensitivity }, onLevel, onEnd) {
      stop();
      const current = run;
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof AudioContext === 'undefined') {
        return 'unavailable';
      }
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          // Echo cancellation keeps the sound of the game itself out of the reading.
          audio: {
            echoCancellation: { ideal: true },
            noiseSuppression: { ideal: false },
            autoGainControl: { ideal: false },
            channelCount: { ideal: 1 },
          },
          video: false,
        });
      } catch (error) {
        const name = (error as { name?: string } | null)?.name;
        return name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'unavailable';
      }
      const release = () => stream.getTracks().forEach((track) => track.stop());
      // stop() was called while the browser was asking.
      if (current !== run) {
        release();
        return 'off';
      }

      let timer: ReturnType<typeof setInterval> | null = null;
      let context: AudioContext | null = null;
      const hidden = () => {
        for (const track of stream.getTracks()) track.enabled = document.visibilityState !== 'hidden';
      };
      close = () => {
        if (timer) clearInterval(timer);
        document.removeEventListener('visibilitychange', hidden);
        release();
        void context?.close().catch(() => {});
      };
      try {
        context = new AudioContext({ latencyHint: 'interactive' });
        const analyser = context.createAnalyser();
        analyser.fftSize = OGV_VOICE_WINDOW;
        // The analyser has no output: nothing reaches the speakers.
        context.createMediaStreamSource(stream).connect(analyser);
        const detector = new OgvVoiceDetector(sensitivity);
        const samples = new Float32Array(OGV_VOICE_WINDOW);
        const { sampleRate } = context;
        let last = performance.now();
        timer = setInterval(() => {
          const now = performance.now();
          const dt = (now - last) / 1000;
          last = now;
          // In a hidden tab the console listens to nothing.
          if (document.visibilityState === 'hidden') return;
          if (context?.state === 'suspended') void context.resume().catch(() => {});
          analyser.getFloatTimeDomainData(samples);
          onLevel(detector.push(samples, sampleRate, dt));
          samples.fill(0);
        }, STEP_MS);
        document.addEventListener('visibilitychange', hidden);
        hidden();
        stream.getAudioTracks()[0]?.addEventListener('ended', () => {
          if (current !== run) return;
          stop();
          onEnd('unavailable');
        });
        return 'active';
      } catch {
        stop();
        return 'unavailable';
      }
    },
  };
}
