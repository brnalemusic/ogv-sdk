/** Checks shared by the docs and the skills: what they cite must exist. */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { parseArgs } from '../dist/cli/args.js';
import { OGV_ERROR_CODES } from '../dist/error-catalog.js';
import * as kit from '../dist/kit/index.js';

const root = fileURLToPath(new URL('../', import.meta.url));

export const blocks = (text) =>
  [...text.matchAll(/^```(\w*)[ ]?(.*)\n([\s\S]*?)^```$/gm)].map(([, lang, label, code]) => ({ lang, label, code }));
export const prose = (text) => text.replace(/^```[\s\S]*?^```$/gm, '');
/** Same rule as the site and GitHub. */
export const slug = (heading) =>
  heading.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').trim().replace(/\s/g, '-');
export const anchors = (text) => new Set([...prose(text).matchAll(/^#{2,4} (.+)$/gm)].map(([, heading]) => slug(heading)));

export function checkErrorCodes(pages, ignored = []) {
  for (const [id, { text }] of pages) {
    for (const [, code] of prose(text).matchAll(/`([A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+)`/g)) {
      if (code.startsWith('OGV_') || ignored.includes(code)) continue;
      assert(OGV_ERROR_CODES.includes(code), `${id}: ${code}`);
    }
  }
}

export const cliHelp = () =>
  ['help', 'keys help', 'release help']
    .map((args) => spawnSync(process.execPath, [path.join(root, 'bin/ogv.mjs'), ...args.split(' ')], { encoding: 'utf8', env: { ...process.env, OGV_NO_UPDATE_CHECK: '1' } }))
    .map((run) => run.stdout + run.stderr)
    .join('\n');

/** Every ogv command uses subcommands and options that exist. Returns how many were checked. */
export function checkCommands(pages, help) {
  let checked = 0;
  for (const [id, page] of pages) {
    const commands = [
      ...blocks(page.text).filter((b) => b.lang === 'bash').flatMap((b) => b.code.split('\n')),
      ...[...prose(page.text).matchAll(/`(ogv [^`]+)`/g)].map(([, command]) => command.replace(/<[^>]+>/g, 'valor')),
    ].filter((line) => line.startsWith('ogv ') && !/\\\||…/.test(line));
    for (const command of commands) {
      const words = command.match(/"[^"]*"|\S+/g).slice(1).map((word) => word.replace(/"/g, ''));
      if (words[0].startsWith('-')) continue;
      assert.doesNotThrow(() => parseArgs(words), `${id}: ${command}`);
      const grouped = ['release', 'keys', 'media', 'skills'].includes(words[0]) && words[1] && !words[1].startsWith('-');
      const name = grouped ? `ogv ${words[0]} ${words[1]}` : `ogv ${words[0]}`;
      // The help writes related commands together: "ogv logout | ogv whoami", "ogv keys retire <chave> | reactivate <chave>".
      const known = grouped ? new RegExp(`ogv ${words[0]} [^\\n]*\\b${words[1]}\\b`).test(help) : new RegExp(`^\\s+ogv [^\\n]*\\b${words[0]}\\b`, 'm').test(help);
      assert(known, `${id}: "${name}" não está na ajuda`);
      checked += 1;
    }
  }
  return checked;
}

export function checkApiNames(pages, ogv) {
  for (const [id, page] of pages) {
    for (const [, module, method] of page.text.matchAll(/\b(?:OGV|ogv)\??\.(\w+)\??\.(\w+)/g)) {
      if (['js', 'json', 'mjs', 'app'].includes(method)) continue;
      assert.equal(typeof ogv[module]?.[method], 'function', `${id}: OGV.${module}.${method}`);
    }
    for (const [, names] of page.text.matchAll(/\{([^}]+)\} = OGVKit|import \{([^}]+)\} from '@brnalemusic\/ogv-sdk\/kit'/g)) {
      for (const name of (names ?? '').split(',').map((item) => item.trim()).filter(Boolean)) assert(name in kit, `${id}: ${name}`);
    }
  }
}

export function checkCodeCompiles(pages) {
  for (const [id, page] of pages) {
    for (const { lang, code } of blocks(page.text)) {
      if (lang === 'json') assert.doesNotThrow(() => JSON.parse(code), id);
      if (lang !== 'js') continue;
      const body = code.replace(/^import .*;$/gm, '');
      assert.doesNotThrow(() => new vm.Script(`async function example() {\n${body}\n}`), `${id}:\n${code}`);
    }
  }
}
