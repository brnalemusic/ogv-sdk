export type CliFlags = Record<string, string | boolean>;
export declare class CliUsageError extends Error {
}
/** The most similar option, when it is close enough to be a typo. */
export declare function closest(value: string, options: readonly string[]): string | null;
/** Flags are declared so a boolean flag never consumes the argument that follows it. */
export declare function parseArgs(argv: string[]): {
    positionals: string[];
    flags: CliFlags;
};
