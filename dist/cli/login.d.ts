import type { CliFlags } from './args.js';
/** The URL is passed as an argument, never through a shell. */
export declare function openInBrowser(url: string): void;
export declare function runLogin(flags: CliFlags): Promise<number>;
export declare function runLogout(flags: CliFlags): Promise<number>;
export declare function runWhoami(flags: CliFlags): Promise<number>;
