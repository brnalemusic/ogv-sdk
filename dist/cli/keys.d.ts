import type { OgvDeveloperKeyRecord } from '../types.js';
import { type OgvConnection } from './api.js';
import type { CliFlags } from './args.js';
export declare function printKeysUsage(): void;
export declare const listAccountKeys: (connection: OgvConnection) => Promise<OgvDeveloperKeyRecord[]>;
export interface KeyPreflight {
    usable: boolean;
    status: OgvDeveloperKeyRecord['status'] | null;
    code?: string;
}
export declare const checkAccountKey: (connection: OgvConnection, publicKey: string) => Promise<KeyPreflight>;
export declare function runKeysCommand(positionals: string[], flags: CliFlags): Promise<number>;
