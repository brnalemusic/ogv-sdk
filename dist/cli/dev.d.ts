import type { CliFlags } from './args.js';
export interface DevServer {
    url: string;
    close(): Promise<void>;
}
export declare function startDevServer(dir: string, port: number): Promise<DevServer>;
export declare function runDev(positionals: string[], flags: CliFlags): Promise<number>;
