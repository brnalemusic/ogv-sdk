/**
 * OGV Deterministic Staged Rollout Engine.
 * Assigns cohorts deterministically using SHA-256 without invasive device fingerprinting.
 */

import { OGV_ROLLOUT_PERCENTAGES } from './constants.js';
import { sha256HexOfString } from './trust.js';
import type { OgvRolloutPercentage, OgvRolloutState } from './types.js';

const VALID_PCT_SET = new Set<number>(OGV_ROLLOUT_PERCENTAGES);

export function isValidRolloutPercentage(n: unknown): n is OgvRolloutPercentage {
  return typeof n === 'number' && Number.isInteger(n) && VALID_PCT_SET.has(n);
}

/**
 * Deterministic cohort bucket in [0, 99] computed via SHA-256.
 * Same (appInternalId, versionId, cohortSalt, cohortIdentity) always maps to the same bucket.
 */
export async function computeDeterministicCohortBucket(params: {
  appInternalId: string;
  versionId: string;
  cohortSalt: string;
  cohortIdentity: string;
}): Promise<number> {
  const input = `${params.appInternalId}:${params.versionId}:${params.cohortSalt}:${params.cohortIdentity}`;
  const hex = await sha256HexOfString(input);
  const first32Bits = Number.parseInt(hex.slice(0, 8), 16) >>> 0;
  return first32Bits % 100;
}

export async function isCohortEligibleForRollout(params: {
  appInternalId: string;
  versionId: string;
  rollout: OgvRolloutState | null | undefined;
  cohortIdentity: string;
}): Promise<{ eligible: boolean; bucket: number; reason: string }> {
  const { rollout } = params;
  if (!rollout) {
    return { eligible: true, bucket: 0, reason: 'no_rollout_gate' };
  }

  const bucket = await computeDeterministicCohortBucket({
    appInternalId: params.appInternalId,
    versionId: params.versionId,
    cohortSalt: rollout.cohortSalt,
    cohortIdentity: params.cohortIdentity,
  });

  if (rollout.status === 'completed' || (rollout.status === 'active' && rollout.percentage === 100)) {
    return { eligible: true, bucket, reason: 'full_rollout' };
  }

  if (rollout.status === 'paused' || rollout.status === 'halted' || rollout.status === 'idle') {
    return { eligible: false, bucket, reason: rollout.status };
  }

  return {
    eligible: bucket < rollout.percentage,
    bucket,
    reason: bucket < rollout.percentage ? 'in_cohort' : 'outside_cohort',
  };
}

function generateSalt(): string {
  const bytes = new Uint8Array(8);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function createInitialRolloutState(
  percentage: OgvRolloutPercentage,
  cohortSalt?: string
): OgvRolloutState {
  const now = new Date().toISOString();
  return {
    status: percentage === 100 ? 'completed' : 'active',
    percentage,
    cohortSalt: cohortSalt || generateSalt(),
    startedAt: now,
    updatedAt: now,
    pausedAt: null,
    haltedAt: null,
    haltReason: null,
    eligibleChecksCount: 0,
    deliveredCount: 0,
    failureReportsCount: 0,
  };
}

export type OgvRolloutUpdateAction =
  | { type: 'increase'; percentage: OgvRolloutPercentage }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'halt'; reason: string };

export function validateRolloutUpdate(
  current: OgvRolloutState,
  action: OgvRolloutUpdateAction
): { ok: boolean; next?: OgvRolloutState; error?: string; code?: string } {
  const now = new Date().toISOString();

  if (action.type === 'halt') {
    const cleanReason = action.reason.trim();
    if (cleanReason.length < 3) {
      return {
        ok: false,
        code: 'HALT_REASON_REQUIRED',
        error: 'Informe uma justificativa (mín. 3 caracteres) para interromper o rollout.',
      };
    }
    return {
      ok: true,
      next: {
        ...current,
        status: 'halted',
        haltedAt: now,
        haltReason: cleanReason,
        updatedAt: now,
      },
    };
  }

  if (current.status === 'halted') {
    return {
      ok: false,
      code: 'ROLLOUT_HALTED',
      error: 'Rollout interrompido emergencialmente não pode ser retomado ou alterado.',
    };
  }

  if (action.type === 'pause') {
    if (current.status === 'completed') {
      return {
        ok: false,
        code: 'ROLLOUT_ALREADY_COMPLETED',
        error: 'Rollout já concluído em 100%.',
      };
    }
    return {
      ok: true,
      next: {
        ...current,
        status: 'paused',
        pausedAt: now,
        updatedAt: now,
      },
    };
  }

  if (action.type === 'resume') {
    if (current.status !== 'paused') {
      return {
        ok: false,
        code: 'ROLLOUT_NOT_PAUSED',
        error: 'Apenas rollouts pausados podem ser retomados.',
      };
    }
    return {
      ok: true,
      next: {
        ...current,
        status: current.percentage === 100 ? 'completed' : 'active',
        pausedAt: null,
        updatedAt: now,
      },
    };
  }

  // increase
  if (!isValidRolloutPercentage(action.percentage)) {
    return {
      ok: false,
      code: 'INVALID_ROLLOUT_PERCENTAGE',
      error: `Porcentagem inválida. Use: ${OGV_ROLLOUT_PERCENTAGES.join(', ')}%.`,
    };
  }
  if (action.percentage < current.percentage) {
    return {
      ok: false,
      code: 'ROLLOUT_DECREASE_FORBIDDEN',
      error: `Não é permitido reduzir o rollout de ${current.percentage}% para ${action.percentage}%. Pause ou solicite rollback.`,
    };
  }
  return {
    ok: true,
    next: {
      ...current,
      percentage: action.percentage,
      status: action.percentage === 100 ? 'completed' : 'active',
      pausedAt: null,
      updatedAt: now,
    },
  };
}
