export interface UpdateCheckResult {
    currentVersion: string;
    latestVersion: string;
    hasUpdate: boolean;
    releaseUrl: string;
    checkedAt: string;
    offline: boolean;
}
export interface SelfUpdateOptions {
    currentVersion?: string;
    checkOnly?: boolean;
    force?: boolean;
    dryRun?: boolean;
    timeoutMs?: number;
}
export interface SelfUpdateResult {
    ok: boolean;
    check: UpdateCheckResult;
    updated: boolean;
    command?: string;
    message: string;
}
/**
 * Compares two SemVer strings strictly per SemVer 2.0.0 rules, including
 * numeric prerelease identifiers (e.g. 0.1.0-beta.1 < 0.1.0-beta.2 < 0.1.0-beta.10 < 0.1.0).
 * Returns -1 if a < b, 0 if a == b, 1 if a > b.
 */
export declare function compareSemverExact(a: string, b: string): number;
export declare function checkForUpdates(options?: {
    currentVersion?: string;
    force?: boolean;
    timeoutMs?: number;
}): Promise<UpdateCheckResult>;
export declare function performSelfUpdate(options?: SelfUpdateOptions): Promise<SelfUpdateResult>;
