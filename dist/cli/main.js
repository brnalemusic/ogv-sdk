import fs from 'node:fs/promises';
import path from 'node:path';
import { buildProject, createProjectTemplate, inspectOgvPackage, packProject, validateProjectFiles, } from '../format/packager.js';
import { OGV_CLI_VERSION, OGV_DOCS_URL, OGV_REPO, OGV_SITE_URL } from '../version.js';
import { runReleaseCommand } from './release.js';
import { testProjectFiles } from './tester.js';
import { checkForUpdates, performSelfUpdate } from './updater.js';
function parseArgs(argv) {
    const positionals = [];
    const flags = {};
    for (let i = 0; i < argv.length; i += 1) {
        const token = argv[i];
        if (token.startsWith('--')) {
            const body = token.slice(2);
            const eqIdx = body.indexOf('=');
            if (eqIdx > 0) {
                flags[body.slice(0, eqIdx)] = body.slice(eqIdx + 1);
                continue;
            }
            const next = argv[i + 1];
            if (next && !next.startsWith('--')) {
                flags[body] = next;
                i += 1;
            }
            else {
                flags[body] = true;
            }
        }
        else if (token.startsWith('-') && token.length === 2) {
            flags[token.slice(1)] = true;
        }
        else {
            positionals.push(token);
        }
    }
    return { positionals, flags };
}
async function readDirRecursive(rootDir, currentDir = rootDir, map = new Map()) {
    const entries = await fs.readdir(currentDir, { withFileTypes: true });
    for (const entry of entries) {
        if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === '.ogv-build') {
            continue;
        }
        const full = path.join(currentDir, entry.name);
        if (entry.isDirectory()) {
            await readDirRecursive(rootDir, full, map);
        }
        else if (entry.isFile()) {
            if (entry.name.endsWith('.ogv'))
                continue;
            const rel = path.relative(rootDir, full).split(path.sep).join('/');
            const buf = await fs.readFile(full);
            map.set(rel, new Uint8Array(buf));
        }
    }
    return map;
}
function printUsage() {
    console.log(`OGV SDK CLI (${OGV_CLI_VERSION}) — Open Gaming Vespera

Uso:
  ogv init <dir> [--id <id>] [--name <nome>] [--type game|application] [--developer <nome>]
  ogv validate <dir>
  ogv build <dir> [--out <pasta>]
  ogv test <dir>
  ogv pack <dir> [--out <arquivo.ogv>]
  ogv inspect <arquivo.ogv>
  ogv release <create|validate|sign|submit|status|history|cancel|promote|rollout|keygen>
  ogv version
  ogv update [--check] [--force]
  ogv help

Documentação: ${OGV_DOCS_URL}
Site & downloads: ${OGV_SITE_URL}
Repositório: https://github.com/${OGV_REPO}`);
}
async function maybeNotifyUpdate() {
    if (process.env.OGV_NO_UPDATE_CHECK === '1' || process.env.CI === 'true') {
        return;
    }
    try {
        const info = await checkForUpdates({ currentVersion: OGV_CLI_VERSION, timeoutMs: 1200 });
        if (info.hasUpdate) {
            console.log(`\n[ogv] Nova versão disponível: ${info.latestVersion} (atual: ${info.currentVersion}).\n` +
                `      Atualize com: ogv update  (${info.releaseUrl})`);
        }
    }
    catch {
        // Non-blocking notice
    }
}
export async function runCli(argv) {
    const [command, ...rest] = argv;
    const { positionals, flags } = parseArgs(rest);
    if (!command || command === 'help' || command === '--help' || command === '-h') {
        printUsage();
        return 0;
    }
    if (command === 'version' || command === '--version' || command === '-v') {
        console.log(OGV_CLI_VERSION);
        return 0;
    }
    if (command === 'update') {
        const res = await performSelfUpdate({
            currentVersion: OGV_CLI_VERSION,
            checkOnly: Boolean(flags.check),
            force: Boolean(flags.force),
        });
        console.log(res.message);
        return res.ok ? 0 : 1;
    }
    if (command === 'release') {
        const code = await runReleaseCommand(positionals, flags);
        if (code === 0 && !flags.json) {
            await maybeNotifyUpdate();
        }
        return code;
    }
    if (command === 'init') {
        const targetDir = path.resolve(positionals[0] || '.');
        const rawId = typeof flags.id === 'string'
            ? flags.id
            : path.basename(targetDir).toLowerCase().replace(/[^a-z0-9._-]/g, '-');
        const id = rawId.length >= 3 ? rawId : `ogv-${rawId}`;
        const name = typeof flags.name === 'string' ? flags.name : path.basename(targetDir);
        const type = flags.type === 'application' ? 'application' : 'game';
        const developerName = typeof flags.developer === 'string' ? flags.developer : 'OGV Developer';
        const template = createProjectTemplate({ id, name, type, developerName });
        for (const [relPath, content] of Object.entries(template)) {
            if (relPath === '.keep')
                continue;
            const outPath = path.join(targetDir, relPath);
            await fs.mkdir(path.dirname(outPath), { recursive: true });
            await fs.writeFile(outPath, content);
        }
        console.log(`[ogv init] Projeto ${type} "${name}" (${id}) criado em ${targetDir}`);
        await maybeNotifyUpdate();
        return 0;
    }
    if (command === 'validate') {
        const dir = path.resolve(positionals[0] || '.');
        const files = await readDirRecursive(dir);
        const res = validateProjectFiles(files);
        for (const w of res.warnings) {
            console.warn(`[AVISO] ${w.code}: ${w.message}`);
        }
        for (const a of res.securityAlerts) {
            console.warn(`[SEGURANÇA:${a.severity}] ${a.code} (${a.path ?? '-'}): ${a.message}`);
        }
        if (!res.valid || !res.manifest) {
            for (const e of res.errors) {
                console.error(`[ERRO] ${e.code}: ${e.message}`);
            }
            return 1;
        }
        console.log(`[ogv validate] OK — ${res.manifest.id}@${res.manifest.version} (${files.size} arquivos)`);
        await maybeNotifyUpdate();
        return 0;
    }
    if (command === 'build') {
        const dir = path.resolve(positionals[0] || '.');
        const outDir = path.resolve(typeof flags.out === 'string' ? flags.out : path.join(dir, '.ogv-build'));
        const files = await readDirRecursive(dir);
        const res = await buildProject(files);
        for (const d of res.diagnostics) {
            const fn = d.severity === 'error' ? console.error : console.warn;
            fn(`[${d.severity.toUpperCase()}] ${d.file} (${d.code}): ${d.message}`);
        }
        if (!res.ok)
            return 1;
        await fs.rm(outDir, { recursive: true, force: true });
        for (const [relPath, bytes] of res.files) {
            const dest = path.join(outDir, relPath);
            await fs.mkdir(path.dirname(dest), { recursive: true });
            await fs.writeFile(dest, bytes);
        }
        console.log(`[ogv build] OK — ${res.files.size} arquivos (${res.uncompressedBytes} bytes) em ${outDir}`);
        await maybeNotifyUpdate();
        return 0;
    }
    if (command === 'test') {
        const dir = path.resolve(positionals[0] || '.');
        const files = await readDirRecursive(dir);
        const res = await testProjectFiles(files);
        for (const c of res.checks) {
            const tag = c.status === 'pass' ? 'PASS' : c.status === 'warn' ? 'WARN' : 'FAIL';
            const fn = c.status === 'fail' ? console.error : c.status === 'warn' ? console.warn : console.log;
            fn(`[${tag}] ${c.name}: ${c.detail}`);
        }
        if (res.ok) {
            console.log(`[ogv test] OK — ${res.appId}@${res.version} (${res.compressedBytes} B)`);
        }
        else {
            console.error('[ogv test] FALHOU — corrija os erros acima antes de empacotar.');
        }
        await maybeNotifyUpdate();
        return res.ok ? 0 : 1;
    }
    if (command === 'pack') {
        const dir = path.resolve(positionals[0] || '.');
        const files = await readDirRecursive(dir);
        const res = await packProject(files);
        for (const d of res.diagnostics) {
            const fn = d.severity === 'error' ? console.error : console.warn;
            fn(`[${d.severity.toUpperCase()}] ${d.file} (${d.code}): ${d.message}`);
        }
        if (!res.ok || !res.ogvBytes || !res.manifest)
            return 1;
        const defaultOut = path.join(dir, `${res.manifest.id}-${res.manifest.version}.ogv`);
        const outFile = path.resolve(typeof flags.out === 'string' ? flags.out : defaultOut);
        await fs.mkdir(path.dirname(outFile), { recursive: true });
        await fs.writeFile(outFile, res.ogvBytes);
        console.log(JSON.stringify({
            ok: true,
            output: outFile,
            id: res.manifest.id,
            version: res.manifest.version,
            sha256: res.sha256,
            compressedBytes: res.compressedBytes,
            uncompressedBytes: res.uncompressedBytes,
            fileCount: res.fileCount,
        }, null, 2));
        await maybeNotifyUpdate();
        return 0;
    }
    if (command === 'inspect') {
        const file = positionals[0];
        if (!file) {
            console.error('Erro: informe o caminho do arquivo .ogv');
            return 1;
        }
        const resolved = path.resolve(file);
        const buf = await fs.readFile(resolved);
        const report = await inspectOgvPackage(new Uint8Array(buf));
        console.log(JSON.stringify(report, null, 2));
        if (!report.valid)
            return 1;
        await maybeNotifyUpdate();
        return 0;
    }
    console.error(`Comando desconhecido: ${command}`);
    printUsage();
    return 1;
}
