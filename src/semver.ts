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

// Strict SemVer 2.0.0 regex (rejects leading zeros on numeric core and numeric prerelease identifiers)
const STRICT_SEMVER_RE =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;

const NUMERIC_IDENT_RE = /^(0|[1-9]\d*)$/;

export function parseSemver(input: unknown): ParsedSemver | null {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  const match = STRICT_SEMVER_RE.exec(trimmed);
  if (!match) return null;

  const major = Number.parseInt(match[1], 10);
  const minor = Number.parseInt(match[2], 10);
  const patch = Number.parseInt(match[3], 10);
  if (!Number.isSafeInteger(major) || !Number.isSafeInteger(minor) || !Number.isSafeInteger(patch)) {
    return null;
  }

  const prerelease: Array<string | number> = match[4]
    ? match[4].split('.').map((ident) => (NUMERIC_IDENT_RE.test(ident) ? Number.parseInt(ident, 10) : ident))
    : [];
  const build = match[5] ? match[5].split('.') : [];

  return {
    major,
    minor,
    patch,
    prerelease,
    build,
    raw: trimmed,
  };
}

export function isValidSemver(value: unknown): value is string {
  return parseSemver(value) !== null;
}

export function isPrerelease(version: string): boolean {
  const parsed = parseSemver(version);
  return parsed !== null && parsed.prerelease.length > 0;
}

function compareParsedSemver(a: ParsedSemver, b: ParsedSemver): -1 | 0 | 1 {
  if (a.major !== b.major) return a.major < b.major ? -1 : 1;
  if (a.minor !== b.minor) return a.minor < b.minor ? -1 : 1;
  if (a.patch !== b.patch) return a.patch < b.patch ? -1 : 1;

  const preA = a.prerelease;
  const preB = b.prerelease;

  // Normal version has higher precedence than a pre-release version
  if (preA.length === 0 && preB.length === 0) return 0;
  if (preA.length === 0 && preB.length > 0) return 1;
  if (preA.length > 0 && preB.length === 0) return -1;

  // Compare dot-separated prerelease identifiers left-to-right (SemVer 2.0.0 §11.4)
  const len = Math.min(preA.length, preB.length);
  for (let i = 0; i < len; i += 1) {
    const idA = preA[i];
    const idB = preB[i];
    if (idA === idB) continue;

    const aIsNum = typeof idA === 'number';
    const bIsNum = typeof idB === 'number';

    if (aIsNum && bIsNum) {
      return idA < idB ? -1 : 1;
    }
    // Numeric identifiers always have lower precedence than non-numeric identifiers
    if (aIsNum && !bIsNum) return -1;
    if (!aIsNum && bIsNum) return 1;

    // Both strings: ASCII sort order
    return idA < idB ? -1 : 1;
  }

  // Larger set of pre-release fields has higher precedence if all preceding identifiers are equal
  if (preA.length !== preB.length) {
    return preA.length < preB.length ? -1 : 1;
  }

  // Build metadata is ignored when determining version precedence
  return 0;
}

/**
 * Strict SemVer 2.0.0 comparator. Throws if either input is not a valid SemVer 2.0.0 string.
 */
export function compareSemverStrict(a: string, b: string): -1 | 0 | 1 {
  const pa = parseSemver(a);
  if (!pa) {
    throw Object.assign(new Error(`Versão SemVer inválida: "${a}".`), { code: 'INVALID_SEMVER' });
  }
  const pb = parseSemver(b);
  if (!pb) {
    throw Object.assign(new Error(`Versão SemVer inválida: "${b}".`), { code: 'INVALID_SEMVER' });
  }
  return compareParsedSemver(pa, pb);
}

/**
 * Backward-compatible SemVer 2.0.0 comparator (returns 0 if either version is unparseable).
 */
export function compareSemver(a: string, b: string): -1 | 0 | 1 {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (!pa || !pb) return 0;
  return compareParsedSemver(pa, pb);
}

export function sortSemverDesc(versions: readonly string[]): string[] {
  return [...versions].sort((a, b) => compareSemver(b, a));
}

export function sortSemverAsc(versions: readonly string[]): string[] {
  return [...versions].sort((a, b) => compareSemver(a, b));
}

export function assertVersionStrictlyGreater(nextVersion: string, previousVersion: string): void {
  const cmp = compareSemverStrict(nextVersion, previousVersion);
  if (cmp <= 0) {
    throw Object.assign(
      new Error(
        `A nova versão ("${nextVersion}") deve ser estritamente superior à versão anterior ("${previousVersion}") segundo SemVer 2.0.0.`
      ),
      { code: 'VERSION_NOT_MONOTONIC' }
    );
  }
}

export function suggestNextVersion(
  currentVersion: string | null | undefined,
  bump: 'patch' | 'minor' | 'major' | 'alpha' | 'beta' | 'rc' = 'patch'
): string {
  if (!currentVersion) {
    if (bump === 'alpha' || bump === 'beta' || bump === 'rc') {
      return `0.1.0-${bump}.1`;
    }
    return '1.0.0';
  }
  const parsed = parseSemver(currentVersion);
  if (!parsed) {
    return bump === 'alpha' || bump === 'beta' || bump === 'rc' ? `1.0.0-${bump}.1` : '1.0.0';
  }

  if (bump === 'major') {
    return `${parsed.major + 1}.0.0`;
  }
  if (bump === 'minor') {
    return `${parsed.major}.${parsed.minor + 1}.0`;
  }
  if (bump === 'patch') {
    if (parsed.prerelease.length > 0) {
      return `${parsed.major}.${parsed.minor}.${parsed.patch}`;
    }
    return `${parsed.major}.${parsed.minor}.${parsed.patch + 1}`;
  }

  // Prerelease bump: alpha | beta | rc
  if (parsed.prerelease.length > 0 && parsed.prerelease[0] === bump) {
    const last = parsed.prerelease[parsed.prerelease.length - 1];
    if (typeof last === 'number') {
      const nextPre = [...parsed.prerelease.slice(0, -1), last + 1].join('.');
      return `${parsed.major}.${parsed.minor}.${parsed.patch}-${nextPre}`;
    }
    return `${parsed.major}.${parsed.minor}.${parsed.patch}-${parsed.prerelease.join('.')}.1`;
  }

  if (parsed.prerelease.length > 0) {
    const candidate = `${parsed.major}.${parsed.minor}.${parsed.patch}-${bump}.1`;
    if (compareSemverStrict(candidate, currentVersion) > 0) {
      return candidate;
    }
  }

  return `${parsed.major}.${parsed.minor}.${parsed.patch + 1}-${bump}.1`;
}
