/** Subset of .gitignore: comments, `!`, `*`, `**`, `?`, leading and trailing `/`. */
export declare function parseOgvIgnore(content: string): (relPath: string, isDirectory: boolean) => boolean;
/** Read the files that belong to a project, using the same rules for every CLI command. */
export declare function readProjectFiles(rootDir: string): Promise<Map<string, Uint8Array>>;
