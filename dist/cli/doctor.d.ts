import type { CliFlags } from './args.js';
/** Checks what usually breaks a build, a signature or an upload, and says how to fix each item. */
export declare function runDoctor(positionals: string[], flags: CliFlags): Promise<number>;
