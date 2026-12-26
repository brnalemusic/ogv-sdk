import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import http from 'node:http';
import os from 'node:os';
import { portalRequest, OgvPortalError } from '../portal-client.js';
import { createTransport, connect, fetchCapabilities, resolveServer } from './api.js';
import { ogvHome, readCredential, saveCredential } from './local-store.js';
import { CliError, printJson } from './output.js';
const LOGIN_TIMEOUT_MS = 5 * 60_000;
/** The URL is passed as an argument, never through a shell. */
export function openInBrowser(url) {
    const [command, args] = process.platform === 'win32'
        ? ['rundll32.exe', ['url.dll,FileProtocolHandler', url]]
        : process.platform === 'darwin'
            ? ['open', [url]]
            : ['xdg-open', [url]];
    const child = spawn(command, args, { stdio: 'ignore', detached: true });
    child.on('error', () => { }); // The URL is always printed too.
    child.unref();
}
function answerPage(title, text) {
    return `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title>
<body style="margin:0;min-height:100vh;display:grid;place-content:center;gap:12px;text-align:center;padding:24px;background:#07070a;color:#f6f3ee;font:16px/1.5 system-ui,sans-serif"><h1 style="margin:0;font-size:24px;font-weight:600">${title}</h1><p style="margin:0;color:#b8b1a8">${text}</p></body></html>`;
}
/** Receives the browser's answer on this computer only, and only with the state of this login. */
async function waitForCode(state, onReady) {
    const server = http.createServer();
    try {
        return await new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject(new CliError('O login não foi confirmado a tempo.', 'LOGIN_TIMEOUT')), LOGIN_TIMEOUT_MS);
            server.on('close', () => clearTimeout(timer));
            server.on('error', reject);
            server.on('request', (req, res) => {
                const url = new URL(req.url ?? '/', 'http://127.0.0.1');
                const reply = (status, title, text) => res
                    .writeHead(status, {
                    'Content-Type': 'text/html; charset=utf-8',
                    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
                    'Referrer-Policy': 'no-referrer',
                    'Cache-Control': 'no-store',
                    Connection: 'close',
                })
                    .end(answerPage(title, text));
                if (req.method !== 'GET' || url.pathname !== '/callback')
                    return reply(404, 'Página não encontrada', '');
                if (url.searchParams.get('state') !== state) {
                    return reply(400, 'Este link não é deste login', 'Volte ao terminal e rode ogv login de novo.');
                }
                const code = url.searchParams.get('code');
                if (!code) {
                    reply(200, 'Acesso recusado', 'A CLI não foi conectada. Você pode fechar esta aba.');
                    return reject(new CliError('O acesso foi recusado no navegador.', 'LOGIN_DENIED'));
                }
                reply(200, 'Tudo certo', 'Volte ao terminal. Você pode fechar esta aba.');
                resolve(code);
            });
            server.listen(0, '127.0.0.1', () => onReady(server.address().port));
        });
    }
    finally {
        server.close();
        server.closeIdleConnections();
    }
}
export async function runLogin(flags) {
    const server = resolveServer(flags);
    const { capabilities } = await fetchCapabilities(server);
    if (!capabilities?.auth?.browserLogin) {
        throw new CliError('Este servidor não oferece login pelo navegador.', undefined, 'Crie um token no Developer Center e defina OGV_TOKEN.');
    }
    const codeVerifier = randomBytes(48).toString('base64url');
    const codeChallenge = createHash('sha256').update(codeVerifier).digest('base64url');
    const state = randomBytes(24).toString('base64url');
    const clientName = `OGV CLI em ${os.hostname()}`.replace(/[^\p{L}\p{N} ._()-]/gu, '').slice(0, 60);
    const code = await waitForCode(state, (port) => {
        const query = new URLSearchParams({ code_challenge: codeChallenge, port: String(port), state, name: clientName });
        const url = `${server}/ogv/developer/connect?${query}`;
        console.error(`Confirme o acesso no navegador. Se ele não abrir, use este link neste computador:\n\n  ${url}\n`);
        if (!flags['no-open'])
            openInBrowser(url);
    });
    const result = await portalRequest(async () => '', '/device', { method: 'POST', json: { action: 'exchange', code, codeVerifier }, transport: createTransport(server) });
    await saveCredential(server, { ...result, clientName });
    const summary = { ok: true, server, scopes: result.scopes, expiresAt: result.expiresAt, clientName };
    if (flags.json)
        printJson(summary);
    else {
        console.log(`[ogv login] Conectado a ${new URL(server).host} até ${new Date(result.expiresAt).toLocaleDateString('pt-BR')}.`);
        if (process.env.OGV_TOKEN?.trim())
            console.log('  Atenção: OGV_TOKEN está definido e tem prioridade sobre este login.');
    }
    return 0;
}
export async function runLogout(flags) {
    const server = resolveServer(flags);
    const stored = await readCredential(server);
    if (stored)
        await saveCredential(server, null);
    if (flags.json)
        printJson({ ok: true, server, removed: Boolean(stored) });
    else if (!stored)
        console.log('[ogv logout] Este computador já não estava conectado.');
    else {
        console.log('[ogv logout] O acesso foi apagado deste computador.');
        console.log(`  Para encerrá-lo também no servidor, revogue "${stored.clientName}" em ${server}/ogv/developer/security`);
    }
    return 0;
}
export async function runWhoami(flags) {
    const connection = await connect(flags);
    const stored = connection.source === 'login' ? await readCredential(connection.server) : null;
    let keys = null;
    try {
        ({ keys } = await portalRequest(connection.getToken, '/keys', {
            transport: connection.transport,
        }));
    }
    catch (err) {
        // A CI token is valid even though it cannot list keys.
        if (!(err instanceof OgvPortalError && err.code === 'SCOPE_MISSING'))
            throw err;
    }
    const active = keys?.filter((key) => key.status === 'active').length ?? null;
    const origin = { flag: '--token', env: 'OGV_TOKEN', login: 'ogv login' }[connection.source];
    if (flags.json) {
        printJson({
            ok: true,
            server: connection.server,
            source: connection.source,
            clientName: stored?.clientName ?? null,
            scopes: stored?.scopes ?? null,
            expiresAt: stored?.expiresAt ?? null,
            activeKeys: active,
        });
        return 0;
    }
    console.log(`[ogv whoami] Conectado a ${new URL(connection.server).host} por ${origin}.`);
    if (stored) {
        console.log(`  Acesso: ${stored.clientName}, até ${new Date(stored.expiresAt).toLocaleDateString('pt-BR')}`);
        console.log(`  Guardado em: ${ogvHome()}`);
    }
    console.log(active === null ? '  Este token não lê as chaves da conta.' : `  Chaves ativas na conta: ${active}`);
    return 0;
}
