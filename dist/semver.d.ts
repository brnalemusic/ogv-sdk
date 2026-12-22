/**
 * Strict Semantic Versioning 2.0.0 parser, validator, and precedence engine for OGV.
 * Never uses naive lexicographical comparison for versions or numeric prerelease identifiers.
 */
export interface ParsedSemver {
    major: number;
    minor: number;
    patch: number;
    prerelease: Array<string | number>;
    build: string[];
    raw: string;
}
export declare function parseSemver(input: unknown): ParsedSemver | null;
export declare function isValidSemver(value: unknown): value is string;
export declare function isPrerelease(version: string): boolean;
/**
 * Strict SemVer 2.0.0 comparator. Throws if either input is not a valid SemVer 2.0.0 string.
 */
export declare function compareSemverStrict(a: string, b: string): -1 | 0 | 1;
/**
 * Backward-compatible SemVer 2.0.0 comparator (returns 0 if either version is unparseable).
 */
export declare function compareSemver(a: string, b: string): -1 | 0 | 1;
export declare function sortSemverDesc(versions: readonly string[]): string[];
export declare function sortSemverAsc(versions: readonly string[]): string[];
export declare function assertVersionStrictlyGreater(nextVersion: string, previousVersion: string): void;
export declare function suggestNextVersion(currentVersion: string | null | undefined, bump?: 'patch' | 'minor' | 'major' | 'alpha' | 'beta' | 'rc'): string;
