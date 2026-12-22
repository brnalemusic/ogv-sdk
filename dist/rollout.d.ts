/**
 * OGV Deterministic Staged Rollout Engine.
 * Assigns cohorts deterministically using SHA-256 without invasive device fingerprinting.
 */
import type { OgvRolloutPercentage, OgvRolloutState } from './types.js';
export declare function isValidRolloutPercentage(n: unknown): n is OgvRolloutPercentage;
/**
 * Deterministic cohort bucket in [0, 99] computed via SHA-256.
 * Same (appInternalId, versionId, cohortSalt, cohortIdentity) always maps to the same bucket.
 */
export declare function computeDeterministicCohortBucket(params: {
    appInternalId: string;
    versionId: string;
    cohortSalt: string;
    cohortIdentity: string;
}): Promise<number>;
export declare function isCohortEligibleForRollout(params: {
    appInternalId: string;
    versionId: string;
    rollout: OgvRolloutState | null | undefined;
    cohortIdentity: string;
}): Promise<{
    eligible: boolean;
    bucket: number;
    reason: string;
}>;
export declare function createInitialRolloutState(percentage: OgvRolloutPercentage, cohortSalt?: string): OgvRolloutState;
export type OgvRolloutUpdateAction = {
    type: 'increase';
    percentage: OgvRolloutPercentage;
} | {
    type: 'pause';
} | {
    type: 'resume';
} | {
    type: 'halt';
    reason: string;
};
export declare function validateRolloutUpdate(current: OgvRolloutState, action: OgvRolloutUpdateAction): {
    ok: boolean;
    next?: OgvRolloutState;
    error?: string;
    code?: string;
};
