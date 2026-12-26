import type { CliFlags } from './args.js';
/** An expected failure: printed as a message with the way out, never as a stack trace. */
export declare class CliError extends Error {
    readonly code?: string | undefined;
    readonly action?: string | undefined;
    constructor(message: string, code?: string | undefined, action?: string | undefined);
}
export declare function stringFlag(flags: CliFlags, name: string): string | undefined;
/** Text from the server is untrusted terminal content. */
export declare function safeText(value: unknown): string;
export declare function printJson(value: unknown): void;
export declare function describeFailure(err: unknown): {
    message: string;
    code?: string;
    action?: string;
};
/** With --json the failure also goes to stdout, so scripts always receive one JSON document. */
export declare function printFailure(command: string, err: unknown, asJson?: boolean): 1;
