/** Connection of the CLI to the OGV developer API. */
import { OgvPortalError, uploadOgvPackage, type PortalTransport, type PortalUploadFields } from '../portal-client.js';
import type { OgvVersionRecord } from '../types.js';
import type { CliFlags } from './args.js';
import { readCredential } from './local-store.js';
import { CliError, stringFlag } from './output.js';

export const DEFAULT_SERVER_URL = 'https://chatvespera.vercel.app';
const REQUEST_TIMEOUT_MS = 30_000;
const UPLOAD_TIMEOUT_MS = 180_000;

export function resolveServer(flags: CliFlags): string {
  return (stringFlag(flags, 'server') ?? process.env.OGV_API_URL?.trim() ?? DEFAULT_SERVER_URL).replace(/\/+$/, '');
}

/** Refuse to send credentials over plain HTTP, except to this computer. */
export function assertSafeServer(server: string): URL {
  let url: URL;
  try {
    url = new URL(server);
  } catch {
    throw new CliError(`Endereço de servidor inválido: ${server}`, 'INSECURE_SERVER');
  }
  const loopback = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
  if (url.username || url.password || (url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback))) {
    throw new CliError('Use HTTPS para a API OGV; HTTP permitido apenas para testes locais.', 'INSECURE_SERVER');
  }
  return url;
}

export type TokenSource = 'flag' | 'env' | 'login';

export async function resolveToken(
  flags: CliFlags,
  server: string
): Promise<{ token: string; source: TokenSource } | null> {
  const explicit = stringFlag(flags, 'token');
  if (explicit) return { token: explicit, source: 'flag' };
  const env = process.env.OGV_TOKEN?.trim();
  if (env) return { token: env, source: 'env' };
  const stored = await readCredential(assertSafeServer(server).href);
  if (!stored) return null;
  if (Date.parse(stored.expiresAt) <= Date.now()) {
    throw new CliError('O login deste computador expirou.', 'LOGIN_REQUIRED', 'Rode "ogv login" de novo.');
  }
  return { token: stored.token, source: 'login' };
}

export interface OgvConnection {
  server: string;
  token: string;
  source: TokenSource;
  getToken: () => Promise<string>;
  transport: PortalTransport;
}

export function createTransport(server: string, extraHeaders: Record<string, string> = {}): PortalTransport {
  assertSafeServer(server);
  return async ({ method, url, headers, body, onProgress, signal }) => {
    const isUpload = url.includes('/upload');
    const timeout = AbortSignal.timeout(isUpload ? UPLOAD_TIMEOUT_MS : REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(new URL(server + url), {
        method,
        headers: { ...headers, ...extraHeaders },
        body: (body ?? undefined) as BodyInit | undefined,
        redirect: 'error',
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      });
      const text = await res.text();
      if (res.ok && body instanceof Uint8Array) onProgress?.(body.byteLength);
      const token = headers.Authorization?.slice('Bearer '.length);
      return { status: res.status, text: token ? text.split(token).join('[TOKEN REDIGIDO]') : text };
    } catch (err) {
      if (signal?.aborted) throw new OgvPortalError('Envio cancelado.', 'ABORTED');
      const reason = timeout.aborted
        ? 'o servidor demorou demais para responder'
        : ((err as { cause?: { code?: string } }).cause?.code ?? (err instanceof Error ? err.message : String(err)));
      throw new OgvPortalError(`Não foi possível falar com ${new URL(server).host}: ${reason}.`, 'NETWORK_ERROR');
    }
  };
}

export async function connect(flags: CliFlags): Promise<OgvConnection> {
  const server = resolveServer(flags);
  assertSafeServer(server);
  const auth = await resolveToken(flags, server);
  if (!auth) throw new CliError('Autenticação obrigatória: este computador não está conectado à sua conta.', 'LOGIN_REQUIRED');
  return { server, ...auth, getToken: async () => auth.token, transport: createTransport(server) };
}

export interface OgvServerCapabilities {
  signatureVersions?: number[];
  upload?: { resumable?: boolean; maxPackageBytes?: number };
  auth?: { browserLogin?: boolean };
}

/** Null on servers older than this route: callers fall back to the first protocol. */
export async function fetchCapabilities(
  server: string
): Promise<{ capabilities: OgvServerCapabilities | null; serverDate: number | null }> {
  assertSafeServer(server);
  let res: Response;
  try {
    res = await fetch(`${server}/api/ogv/developer/capabilities`, {
      redirect: 'error',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new OgvPortalError(`Não foi possível falar com ${new URL(server).host}.`, 'NETWORK_ERROR');
  }
  const date = Date.parse(res.headers.get('date') ?? '');
  const body = res.ok ? await res.json().catch(() => null) : null;
  return { capabilities: body as OgvServerCapabilities | null, serverDate: Number.isNaN(date) ? null : date };
}

/** Upload with retries. Repeating it is safe: the server recognizes the same account, file and channel. */
export async function uploadRelease(
  connection: OgvConnection,
  bytes: Uint8Array,
  fields: PortalUploadFields,
  options: { idempotencyKey?: string; quiet?: boolean } = {}
): Promise<{ version: OgvVersionRecord; idempotentReplay?: boolean } & Record<string, unknown>> {
  let shown = -1;
  const live = Boolean(process.stderr.isTTY) && !options.quiet;
  const transport = options.idempotencyKey
    ? createTransport(connection.server, { 'Idempotency-Key': options.idempotencyKey })
    : connection.transport;
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await uploadOgvPackage({
        getToken: connection.getToken,
        transport,
        bytes,
        fields,
        onProgress: ({ phase, percent, resumedParts }) => {
          if (!live || percent === shown) return;
          if (shown === -1 && resumedParts) process.stderr.write(`Retomando: ${resumedParts} parte(s) já estavam no servidor.\n`);
          shown = percent;
          process.stderr.write(`\r${phase === 'finishing' ? 'Validando no servidor…   ' : `Enviando… ${percent}%   `}`);
        },
      });
    } catch (err) {
      const transient = err instanceof OgvPortalError && (err.code === 'NETWORK_ERROR' || err.status >= 502);
      if (!transient || attempt >= 3) throw err;
      await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
    } finally {
      if (live && shown !== -1) process.stderr.write('\n');
      shown = -1;
    }
  }
}
