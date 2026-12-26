export type CliFlags = Record<string, string | boolean>;
export declare class CliUsageError extends Error {
}
/** Flags are declared so a boolean flag never consumes the argument that follows it. */
export declare function parseArgs(argv: string[]): {
    positionals: string[];
    flags: CliFlags;
};
