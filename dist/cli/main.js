import fs from 'node:fs/promises';
import path from 'node:path';
import { buildProject, inspectOgvPackage, packProject, validateProjectFiles, } from '../format/packager.js';
import { OGV_CLI_VERSION, OGV_DOCS_URL, OGV_REPO, OGV_SITE_URL } from '../version.js';
import { OGV_EMBEDDED_SECRET_CODES } from '../format/secrets.js';
import { CliUsageError, closest, parseArgs } from './args.js';
import { readProjectFiles } from './project-files.js';
import { runDev } from './dev.js';
import { runDoctor } from './doctor.js';
import { runInit } from './init.js';
import { runKeysCommand } from './keys.js';
import { runLogin, runLogout, runWhoami } from './login.js';
import { printFailure } from './output.js';
import { runBump, runExplain, runMedia, runSkills } from './project-tools.js';
import { runPublish } from './publish.js';
import { runReleaseCommand } from './release.js';
import { testProjectFiles } from './tester.js';
import { checkForUpdates, performSelfUpdate } from './updater.js';
function printUsage() {
    console.log(`OGV SDK CLI (${OGV_CLI_VERSION}) — Open Gaming Vespera

Uso:

Criar e testar
  ogv init <dir> [--template canvas|platformer|puzzle|webgl|app] [--name <nome>] [--id <id>]
           [--type game|application] [--developer <nome>] [--force]
  ogv dev [dir] [--port <n>] [--no-open]        Abre o jogo no Runtime real, com recarga
  ogv test <dir>                                Verifica o projeto inteiro
  ogv validate <dir>                            Verifica manifesto, arquivos e segurança
  ogv media check|generate|resize <arte.png> [dir] [--slot icon|cover|banner] [--force]
  ogv bump [dir] [patch|minor|major|beta|<versão>] [--notes <texto>]

Publicar
  ogv login | logout | whoami                   Conecta este computador à sua conta
  ogv keys <new|import|list|use|register|...>   Chaves de assinatura; veja "ogv keys help"
  ogv publish [dir] [--channel stable|beta|alpha] [--notes <texto>] [--key <chave>] [--dry-run]
              [--register] [--replace] [--submit --confirm-review-terms] [--json]
  ogv release <create|sign|verify|submit|status|...>  Etapas separadas; veja "ogv release help"

Pacote
  ogv build <dir> [--out <pasta>]
  ogv pack <dir> [--out <arquivo.ogv>]
  ogv inspect <arquivo.ogv>

Ajuda
  ogv doctor [dir]                              Encontra problemas de ambiente, conta e chave
  ogv explain [código]                          Explica um código de erro, sem internet
  ogv skills list|install [dir] [--agent claude|codex|cursor|all] [--global]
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
    let positionals;
    let flags;
    try {
        ({ positionals, flags } = parseArgs(rest));
    }
    catch (err) {
        if (!(err instanceof CliUsageError))
            throw err;
        console.error(`[ogv] ${err.message} Consulte "ogv help" ou "ogv release help".`);
        return 1;
    }
    if (!command || command === 'help' || command === '--help' || command === '-h' || (flags.help && command !== 'release' && command !== 'keys')) {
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
    const commands = {
        init: () => runInit(positionals, flags),
        dev: () => runDev(positionals, flags),
        login: () => runLogin(flags),
        logout: () => runLogout(flags),
        whoami: () => runWhoami(flags),
        keys: () => runKeysCommand(positionals, flags),
        publish: () => runPublish(positionals, flags),
        doctor: () => runDoctor(positionals, flags),
        bump: () => runBump(positionals, flags),
        media: () => runMedia(positionals, flags),
        explain: () => runExplain(positionals, flags),
        skills: () => runSkills(positionals, flags),
    };
    if (Object.hasOwn(commands, command)) {
        try {
            const code = await commands[command]();
            if (code === 0 && !flags.json && ['init', 'publish'].includes(command))
                await maybeNotifyUpdate();
            return code;
        }
        catch (err) {
            return printFailure(command, err, Boolean(flags.json));
        }
    }
    if (command === 'validate') {
        const dir = path.resolve(positionals[0] || '.');
        const files = await readProjectFiles(dir);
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
        const files = await readProjectFiles(dir);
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
        const files = await readProjectFiles(dir);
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
        const files = await readProjectFiles(dir);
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
        if (report.errors.some((e) => OGV_EMBEDDED_SECRET_CODES.includes(e.code))) {
            console.error('[ogv inspect] ATENÇÃO: o pacote contém uma credencial. Não o distribua; se já foi enviado ou compartilhado, revogue a credencial no Developer Center.');
        }
        if (!report.valid)
            return 1;
        await maybeNotifyUpdate();
        return 0;
    }
    const near = closest(command, [...Object.keys(commands), 'validate', 'build', 'test', 'pack', 'inspect', 'release', 'update', 'version']);
    console.error(`Comando desconhecido: ${command}.${near ? ` Você quis dizer "ogv ${near}"?` : ''}`);
    printUsage();
    return 1;
}
