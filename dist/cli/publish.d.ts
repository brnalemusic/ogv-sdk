import type { CliFlags } from './args.js';
/**
 * Test, pack, sign, upload, confirm and submit. Every step can be repeated: running the
 * command again after an interruption finds the same draft and continues from it.
 */
export declare function runPublish(positionals: string[], flags: CliFlags): Promise<number>;
