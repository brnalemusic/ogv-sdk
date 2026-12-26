import type { CliFlags } from './args.js';
interface TemplateInfo {
    type: 'game' | 'application';
    title: string;
    /** Folder with the files shared by several templates. */
    base?: string;
    permissions: string[];
    categories: string[];
    graphics?: Record<string, unknown>;
}
export declare function listTemplates(): Promise<Array<{
    name: string;
} & TemplateInfo>>;
export declare function runInit(positionals: string[], flags: CliFlags): Promise<number>;
export {};
