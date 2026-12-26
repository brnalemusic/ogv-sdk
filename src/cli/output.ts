import { explainOgvError } from '../error-catalog.js';
import type { CliFlags } from './args.js';

/** An expected failure: printed as a message with the way out, never as a stack trace. */
export class CliError extends Error {
  constructor(
    message: string,
    readonly code?: string,
    readonly action?: string
  ) {
    super(message);
  }
}

export function stringFlag(flags: CliFlags, name: string): string | undefined {
  const value = flags[name];
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

/** Text from the server is untrusted terminal content. */
export function safeText(value: unknown): string {
  return String(value ?? '').replace(/[\p{Cc}\p{Cf}]/gu, (char) => (char === '\n' || char === '\t' ? char : ' '));
}

export function printJson(value: unknown): void {
  console.log(JSON.stringify(value, null, 2));
}

export function describeFailure(err: unknown): { message: string; code?: string; action?: string } {
  const message = safeText(err instanceof Error ? err.message : err);
  const { code, action } = (err ?? {}) as { code?: unknown; action?: unknown };
  const known = typeof code === 'string' ? explainOgvError(code) : null;
  return {
    message,
    code: known?.code ?? (typeof code === 'string' && /^[A-Z][A-Z0-9_]+$/.test(code) ? code : undefined),
    action: typeof action === 'string' && action ? safeText(action) : known?.action,
  };
}

/** With --json the failure also goes to stdout, so scripts always receive one JSON document. */
export function printFailure(command: string, err: unknown, asJson = false): 1 {
  const { message, code, action } = describeFailure(err);
  console.error(`[ogv ${command}] ${message}${code ? ` (${code})` : ''}`);
  if (action) console.error(`  Como resolver: ${action}`);
  if (code && explainOgvError(code)) console.error(`  Detalhes: ogv explain ${code}`);
  if (asJson) printJson({ ok: false, error: message, code: code ?? null, action: action ?? null });
  return 1;
}
