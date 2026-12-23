import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { OGV_PACKAGE_VERSION, OGV_REPO } from '../version.js';
const SEMVER_EXACT_RE = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/;
const UPDATE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
function getCacheFilePath() {
    return path.join(os.homedir(), '.ogv', 'update-check.json');
}
function parseSemverExact(value) {
    const match = SEMVER_EXACT_RE.exec(value.trim());
    if (!match)
        return null;
    return {
        major: Number.parseInt(match[1], 10),
        minor: Number.parseInt(match[2], 10),
        patch: Number.parseInt(match[3], 10),
        prerelease: match[4] ? match[4].split('.') : [],
    };
}
/**
 * Compares two SemVer strings strictly per SemVer 2.0.0 rules, including
 * numeric prerelease identifiers (e.g. 0.1.0-beta.1 < 0.1.0-beta.2 < 0.1.0-beta.10 < 0.1.0).
 * Returns -1 if a < b, 0 if a == b, 1 if a > b.
 */
export function compareSemverExact(a, b) {
    const pa = parseSemverExact(a);
    const pb = parseSemverExact(b);
    if (!pa || !pb)
        return 0;
    if (pa.major !== pb.major)
        return pa.major < pb.major ? -1 : 1;
    if (pa.minor !== pb.minor)
        return pa.minor < pb.minor ? -1 : 1;
    if (pa.patch !== pb.patch)
        return pa.patch < pb.patch ? -1 : 1;
    if (pa.prerelease.length === 0 && pb.prerelease.length === 0)
        return 0;
    if (pa.prerelease.length === 0)
        return 1;
    if (pb.prerelease.length === 0)
        return -1;
    const len = Math.max(pa.prerelease.length, pb.prerelease.length);
    for (let i = 0; i < len; i += 1) {
        const idA = pa.prerelease[i];
        const idB = pb.prerelease[i];
        if (idA === undefined)
            return -1;
        if (idB === undefined)
            return 1;
        if (idA === idB)
            continue;
        const numA = /^\d+$/.test(idA);
        const numB = /^\d+$/.test(idB);
        if (numA && numB) {
            const va = Number.parseInt(idA, 10);
            const vb = Number.parseInt(idB, 10);
            if (va !== vb)
                return va < vb ? -1 : 1;
        }
        else if (numA && !numB) {
            return -1;
        }
        else if (!numA && numB) {
            return 1;
        }
        else {
            return idA < idB ? -1 : 1;
        }
    }
    return 0;
}
async function readCache() {
    try {
        const raw = await fs.readFile(getCacheFilePath(), 'utf8');
        const parsed = JSON.parse(raw);
        if (typeof parsed.latestVersion === 'string' &&
            typeof parsed.checkedAt === 'string' &&
            typeof parsed.releaseUrl === 'string') {
            return {
                currentVersion: parsed.currentVersion ?? OGV_PACKAGE_VERSION,
                latestVersion: parsed.latestVersion,
                hasUpdate: Boolean(parsed.hasUpdate),
                releaseUrl: parsed.releaseUrl,
                checkedAt: parsed.checkedAt,
                offline: Boolean(parsed.offline),
            };
        }
    }
    catch {
        // Cache read failures are silently ignored
    }
    return null;
}
async function writeCache(result) {
    try {
        const cachePath = getCacheFilePath();
        await fs.mkdir(path.dirname(cachePath), { recursive: true });
        await fs.writeFile(cachePath, JSON.stringify(result, null, 2), 'utf8');
    }
    catch {
        // Cache write failures are silently ignored
    }
}
export async function checkForUpdates(options = {}) {
    const currentVersion = (options.currentVersion ?? OGV_PACKAGE_VERSION).replace(/^v/, '');
    const nowIso = new Date().toISOString();
    const defaultReleaseUrl = `https://github.com/${OGV_REPO}/releases`;
    if (!options.force) {
        const cached = await readCache();
        if (cached && cached.latestVersion) {
            const age = Date.now() - Date.parse(cached.checkedAt);
            if (Number.isFinite(age) && age >= 0 && age < UPDATE_CACHE_TTL_MS) {
                return {
                    ...cached,
                    currentVersion,
                    hasUpdate: compareSemverExact(currentVersion, cached.latestVersion) < 0,
                };
            }
        }
    }
    const timeoutMs = options.timeoutMs ?? 2500;
    let latestVersion = null;
    let releaseUrl = defaultReleaseUrl;
    // Query /releases?per_page=10 because GitHub's /releases/latest excludes prereleases.
    try {
        const res = await fetch(`https://api.github.com/repos/${OGV_REPO}/releases?per_page=10`, {
            headers: {
                Accept: 'application/vnd.github+json',
                'User-Agent': `ogv-cli/${currentVersion}`,
            },
            signal: AbortSignal.timeout(timeoutMs),
        });
        if (res.ok) {
            const list = (await res.json());
            if (Array.isArray(list)) {
                for (const item of list) {
                    if (item.draft || typeof item.tag_name !== 'string')
                        continue;
                    const clean = item.tag_name.replace(/^v/, '').trim();
                    if (!parseSemverExact(clean))
                        continue;
                    if (!latestVersion || compareSemverExact(latestVersion, clean) < 0) {
                        latestVersion = clean;
                        releaseUrl = typeof item.html_url === 'string' ? item.html_url : `${defaultReleaseUrl}/tag/v${clean}`;
                    }
                }
            }
        }
    }
    catch {
        // Fallback below
    }
    // Fallback to raw VERSION on main branch
    if (!latestVersion) {
        try {
            const res = await fetch(`https://raw.githubusercontent.com/${OGV_REPO}/main/VERSION`, {
                headers: { 'User-Agent': `ogv-cli/${currentVersion}` },
                signal: AbortSignal.timeout(timeoutMs),
            });
            if (res.ok) {
                const text = (await res.text()).trim().replace(/^v/, '');
                if (parseSemverExact(text)) {
                    latestVersion = text;
                    releaseUrl = `${defaultReleaseUrl}/tag/v${text}`;
                }
            }
        }
        catch {
            // Offline / unreachable
        }
    }
    if (!latestVersion) {
        return {
            currentVersion,
            latestVersion: currentVersion,
            hasUpdate: false,
            releaseUrl: defaultReleaseUrl,
            checkedAt: nowIso,
            offline: true,
        };
    }
    const result = {
        currentVersion,
        latestVersion,
        hasUpdate: compareSemverExact(currentVersion, latestVersion) < 0,
        releaseUrl,
        checkedAt: nowIso,
        offline: false,
    };
    await writeCache(result);
    return result;
}
export async function performSelfUpdate(options = {}) {
    const currentVersion = (options.currentVersion ?? OGV_PACKAGE_VERSION).replace(/^v/, '');
    const check = await checkForUpdates({
        currentVersion,
        force: true,
        timeoutMs: options.timeoutMs ?? 4000,
    });
    if (check.offline) {
        return {
            ok: false,
            check,
            updated: false,
            message: 'Não foi possível verificar atualizações (sem conexão ou limite de API do GitHub). Tente novamente mais tarde.',
        };
    }
    if (options.checkOnly) {
        return {
            ok: true,
            check,
            updated: false,
            message: check.hasUpdate
                ? `Nova versão disponível: ${check.latestVersion} (atual: ${check.currentVersion}). Execute: ogv update`
                : `Você já está na versão mais recente (${check.currentVersion}).`,
        };
    }
    if (!check.hasUpdate && !options.force) {
        return {
            ok: true,
            check,
            updated: false,
            message: `OGV CLI já está atualizado na versão ${check.currentVersion}.`,
        };
    }
    // Install the built npm artifact rather than asking npm to repack a Git tag.
    const version = check.hasUpdate ? check.latestVersion : currentVersion;
    const tarballUrl = `https://github.com/${OGV_REPO}/releases/download/v${version}/brnalemusic-ogv-sdk-${version}.tgz`;
    const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    const fullCommand = `${npmCmd} install -g ${tarballUrl}`;
    if (options.dryRun) {
        return {
            ok: true,
            check,
            updated: false,
            command: fullCommand,
            message: `[dry-run] Executaria: ${fullCommand}`,
        };
    }
    const proc = spawnSync(npmCmd, ['install', '-g', tarballUrl], {
        stdio: 'inherit',
        shell: process.platform === 'win32',
    });
    if (proc.status === 0) {
        return {
            ok: true,
            check,
            updated: true,
            command: fullCommand,
            message: `OGV CLI instalado com sucesso na versão v${version}.`,
        };
    }
    return {
        ok: false,
        check,
        updated: false,
        command: fullCommand,
        message: `Falha ao atualizar automaticamente (exit ${proc.status ?? 'erro'}). Atualize manualmente com: ${fullCommand}`,
    };
}
