/** Connection of the CLI to the OGV developer API. */
import { type PortalTransport, type PortalUploadFields } from '../portal-client.js';
import type { OgvVersionRecord } from '../types.js';
import type { CliFlags } from './args.js';
export declare const DEFAULT_SERVER_URL = "https://chatvespera.vercel.app";
export declare function resolveServer(flags: CliFlags): string;
/** Refuse to send credentials over plain HTTP, except to this computer. */
export declare function assertSafeServer(server: string): URL;
export type TokenSource = 'flag' | 'env' | 'login';
export declare function resolveToken(flags: CliFlags, server: string): Promise<{
    token: string;
    source: TokenSource;
} | null>;
export interface OgvConnection {
    server: string;
    token: string;
    source: TokenSource;
    getToken: () => Promise<string>;
    transport: PortalTransport;
}
export declare function createTransport(server: string, extraHeaders?: Record<string, string>): PortalTransport;
export declare function connect(flags: CliFlags): Promise<OgvConnection>;
export interface OgvServerCapabilities {
    signatureVersions?: number[];
    upload?: {
        resumable?: boolean;
        maxPackageBytes?: number;
    };
    auth?: {
        browserLogin?: boolean;
    };
}
/** Null on servers older than this route: callers fall back to the first protocol. */
export declare function fetchCapabilities(server: string): Promise<{
    capabilities: OgvServerCapabilities | null;
    serverDate: number | null;
}>;
/** Upload with retries. Repeating it is safe: the server recognizes the same account, file and channel. */
export declare function uploadRelease(connection: OgvConnection, bytes: Uint8Array, fields: PortalUploadFields, options?: {
    idempotencyKey?: string;
    quiet?: boolean;
}): Promise<{
    version: OgvVersionRecord;
    idempotentReplay?: boolean;
} & Record<string, unknown>>;
