/** Local console: the real sandbox and session manager, with reload and controls to simulate the player. */
import { watch } from 'node:fs';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { validateProjectFiles } from '../format/packager.js';
import { openInBrowser } from './login.js';
import { CliError, stringFlag } from './output.js';
import { readProjectFiles } from './project-files.js';
import { packageRoot } from './project-tools.js';
const DEFAULT_PORT = 4321;
const RELOAD_DELAY_MS = 120;
export async function startDevServer(dir, port) {
    let files = new Map();
    let project = {};
    let revision = 0;
    const clients = new Set();
    const load = async () => {
        revision += 1;
        try {
            files = await readProjectFiles(dir);
            const result = validateProjectFiles(files);
            project = {
                revision,
                manifest: result.manifest,
                files: [...files.keys()],
                errors: result.valid ? [] : result.errors,
                warnings: result.warnings,
            };
        }
        catch (err) {
            project = { revision, manifest: null, files: [], warnings: [], errors: [{ code: 'READ_FAILED', message: err.message }] };
        }
    };
    await load();
    const server = http.createServer((req, res) => {
        handle(req, res).catch((err) => {
            console.error(`[ogv dev] ${err instanceof Error ? err.message : String(err)}`);
            if (!res.headersSent)
                res.writeHead(500);
            res.end();
        });
    });
    async function handle(req, res) {
        const actualPort = server.address()?.port;
        // Only this computer, by its own address: blocks other sites from reading the project through DNS tricks.
        if (![`127.0.0.1:${actualPort}`, `localhost:${actualPort}`].includes(req.headers.host ?? '')) {
            res.writeHead(403).end('Host não permitido.');
            return;
        }
        if (req.method !== 'GET' && req.method !== 'HEAD') {
            res.writeHead(405).end();
            return;
        }
        const url = new URL(req.url ?? '/', 'http://localhost');
        const send = (type, body) => res
            .writeHead(200, {
            'Content-Type': type,
            'Cache-Control': 'no-store',
            'X-Content-Type-Options': 'nosniff',
            'Cross-Origin-Resource-Policy': 'same-origin',
            'X-Frame-Options': 'DENY',
        })
            .end(body);
        if (url.pathname === '/')
            return void send('text/html; charset=utf-8', await fs.readFile(path.join(packageRoot, 'dev', 'host.html')));
        if (url.pathname === '/__ogv/host.js')
            return void send('text/javascript; charset=utf-8', await fs.readFile(path.join(packageRoot, 'dev', 'host.js')));
        if (url.pathname === '/__ogv/project')
            return void send('application/json; charset=utf-8', JSON.stringify(project));
        if (url.pathname === '/__ogv/file') {
            const bytes = files.get(url.searchParams.get('path') ?? '');
            if (bytes)
                return void send('application/octet-stream', bytes);
        }
        const moduleName = /^\/__ogv\/dist\/([a-z-]+(?:\/[a-z-]+)?\.js)$/.exec(url.pathname)?.[1];
        if (moduleName && !moduleName.startsWith('cli/')) {
            const code = await fs.readFile(path.join(packageRoot, 'dist', moduleName)).catch(() => null);
            if (code)
                return void send('text/javascript; charset=utf-8', code);
        }
        if (url.pathname === '/__ogv/events') {
            res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
            res.write(`data: ${revision}\n\n`);
            clients.add(res);
            req.on('close', () => clients.delete(res));
            return;
        }
        res.writeHead(404).end('Não encontrado.');
    }
    await new Promise((resolve, reject) => {
        server.once('error', (err) => reject(err.code === 'EADDRINUSE' ? new CliError(`A porta ${port} já está em uso.`, undefined, 'Escolha outra com --port.') : err));
        server.listen(port, '127.0.0.1', resolve);
    });
    let timer;
    const watcher = watch(dir, { recursive: true }, (_event, name) => {
        // Packages and temporary builds are outputs, not sources.
        if (name && /(^|[\\/])(node_modules|\.git|\.ogv-build)([\\/]|$)|\.ogv(\.\w+\.json)?$/.test(String(name)))
            return;
        clearTimeout(timer);
        timer = setTimeout(async () => {
            const before = JSON.stringify([...files].map(([file, bytes]) => [file, Buffer.from(bytes).toString('base64')]));
            await load();
            if (before === JSON.stringify([...files].map(([file, bytes]) => [file, Buffer.from(bytes).toString('base64')])))
                return;
            for (const client of clients)
                client.write(`data: ${revision}\n\n`);
            const errors = project.errors ?? [];
            console.log(errors.length ? `[ogv dev] ${errors.length} erro(s): ${errors[0].code} — ${errors[0].message}` : '[ogv dev] Recarregado.');
        }, RELOAD_DELAY_MS);
    });
    watcher.on('error', (err) => console.error(`[ogv dev] O recarregamento automático parou: ${err.message}`));
    return {
        url: `http://localhost:${server.address().port}/`,
        async close() {
            clearTimeout(timer);
            watcher.close();
            for (const client of clients)
                client.end();
            server.closeAllConnections();
            await new Promise((resolve) => server.close(() => resolve()));
        },
    };
}
export async function runDev(positionals, flags) {
    const dir = path.resolve(positionals[0] ?? '.');
    if (!(await fs.access(path.join(dir, 'manifest.json')).then(() => true, () => false))) {
        throw new CliError(`Não há manifest.json em ${dir}.`, 'MANIFEST_MISSING');
    }
    const rawPort = stringFlag(flags, 'port');
    const port = rawPort ? Number(rawPort) : DEFAULT_PORT;
    if (!Number.isInteger(port) || port < 0 || port > 65535)
        throw new CliError('--port deve ser um número entre 0 e 65535.');
    const server = await startDevServer(dir, port);
    console.log(`[ogv dev] ${server.url}\n  O jogo recarrega quando você salva um arquivo. Ctrl+C encerra.`);
    if (!flags['no-open'])
        openInBrowser(server.url);
    await new Promise((resolve) => {
        process.once('SIGINT', resolve);
        process.once('SIGTERM', resolve);
    });
    await server.close();
    return 0;
}
