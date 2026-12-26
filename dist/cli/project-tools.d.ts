import { type CliFlags } from './args.js';
/** ogv bump [dir] [patch|minor|major|alpha|beta|rc|x.y.z], in any order. */
export declare function runBump(positionals: string[], flags: CliFlags): Promise<number>;
export declare function runMedia(positionals: string[], flags: CliFlags): Promise<number>;
export declare function runExplain(positionals: string[], flags: CliFlags): number;
export declare const packageRoot: string;
/** ogv skills list | install [dir] [--agent claude|codex|cursor|all] [--global] [--force] */
export declare function runSkills(positionals: string[], flags: CliFlags): Promise<number>;
