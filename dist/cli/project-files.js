import fs from 'node:fs/promises';
import path from 'node:path';
const SKIPPED_DIRECTORIES = new Set(['node_modules', '.git', '.github', '.vscode', '.ogv-build', '.claude', '.agents', '.cursor']);
const SKIPPED_FILES = new Set(['.ogvignore', '.ds_store', 'thumbs.db']);
/** CLI outputs and local environment files never belong to a distributed package. */
function isAlwaysExcluded(name) {
    const lower = name.toLowerCase();
    return (SKIPPED_FILES.has(lower) ||
        lower === '.env' ||
        lower.startsWith('.env.') ||
        /\.ogv(?:\.release\.json|\.sig\.json)?$/.test(lower));
}
function globToRegExp(glob) {
    let out = '';
    for (let i = 0; i < glob.length; i += 1) {
        const char = glob[i];
        if (char === '*') {
            if (glob[i + 1] === '*') {
                if (glob[i + 2] === '/') {
                    out += '(?:.*/)?';
                    i += 2;
                }
                else {
                    out += '.*';
                    i += 1;
                }
            }
            else {
                out += '[^/]*';
            }
        }
        else if (char === '?') {
            out += '[^/]';
        }
        else {
            out += char.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');
        }
    }
    return out;
}
/** Subset of .gitignore: comments, `!`, `*`, `**`, `?`, leading and trailing `/`. */
export function parseOgvIgnore(content) {
    const rules = [];
    for (const rawLine of content.replace(/^\uFEFF/, '').split(/\r?\n/)) {
        let line = rawLine.trim();
        if (!line || line.startsWith('#'))
            continue;
        const negated = line.startsWith('!');
        if (negated)
            line = line.slice(1);
        const directoryOnly = line.endsWith('/');
        if (directoryOnly)
            line = line.replace(/\/+$/, '');
        const anchored = line.includes('/');
        line = line.replace(/^\/+/, '');
        if (!line)
            continue;
        rules.push({
            pattern: new RegExp(`^${anchored ? '' : '(?:.*/)?'}${globToRegExp(line)}$`),
            negated,
            directoryOnly,
        });
    }
    return (relPath, isDirectory) => {
        let ignored = false;
        for (const rule of rules) {
            if (rule.directoryOnly && !isDirectory)
                continue;
            if (rule.pattern.test(relPath))
                ignored = !rule.negated;
        }
        return ignored;
    };
}
/** Read the files that belong to a project, using the same rules for every CLI command. */
export async function readProjectFiles(rootDir) {
    let ignoreContent = '';
    try {
        ignoreContent = await fs.readFile(path.join(rootDir, '.ogvignore'), 'utf8');
    }
    catch (err) {
        if (err.code !== 'ENOENT')
            throw err;
    }
    const isIgnored = parseOgvIgnore(ignoreContent);
    const files = new Map();
    async function visit(currentDir) {
        for (const entry of await fs.readdir(currentDir, { withFileTypes: true })) {
            const full = path.join(currentDir, entry.name);
            const rel = path.relative(rootDir, full).split(path.sep).join('/');
            if (entry.isDirectory()) {
                if (!SKIPPED_DIRECTORIES.has(entry.name) && !isIgnored(rel, true))
                    await visit(full);
            }
            else if (entry.isFile() && !isAlwaysExcluded(entry.name) && !isIgnored(rel, false)) {
                files.set(rel, new Uint8Array(await fs.readFile(full)));
            }
        }
    }
    await visit(rootDir);
    return files;
}
