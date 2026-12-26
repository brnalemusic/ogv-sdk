#!/usr/bin/env node
// Generates docs/referencia/erros.md from the error catalog, the index in docs/README.md and the version in docs/index.json.
//   node scripts/build-docs.mjs
import fs from 'node:fs/promises';
import { explainOgvError, OGV_ERROR_CODES } from '../dist/error-catalog.js';

const docs = new URL('../docs/', import.meta.url);

// The first group that matches wins.
const GROUPS = [
  ['Manifesto', /^MANIFEST_/],
  ['Imagens', /^MEDIA_/],
  ['Arquivo .ogv', /^ZIP_|^DEFLATE_/],
  ['Runtime', /^RPC_|^BOOT_/],
  ['Distribuição e versões anteriores', /^ROLLOUT_|^ROLLBACK_|^HALT_|^INVALID_ROLLOUT|^METADATA_|^INVALID_METADATA|^INVALID_COUNTER|^UNTRUSTED_|_INCOMPATIBLE$/],
  ['Mudanças entre versões', /_EXPANDED$|_ADDED$|_CHANGED$|_RAISED$|^NEW_/],
  ['Envio', /^UPLOAD_/],
  ['Chaves e assinatura', /KEY|SIGN|VAULT|PASSPHRASE|CHALLENGE|ALGORITHM/],
  ['Conta e acesso', /^LOGIN_|^TOKEN_|^AUTH_|^ACCOUNT_|^FORBIDDEN|^SCOPE_|^REAUTH|^PRIVILEGE/],
  ['Projeto e código do jogo', /EMBEDDED$|ATTEMPT$|^EXTERNAL_|^RELATIVE_|^BROKEN_|^MISSING_|^REQUIRED_|^DYNAMIC_|^FORM_|^DISALLOWED_|^INVALID_FILE_PATH$/],
  ['Releases e pedidos', /./],
];

export function errorsPage() {
  const groups = new Map(GROUPS.map(([title]) => [title, []]));
  for (const code of OGV_ERROR_CODES) groups.get(GROUPS.find(([, match]) => match.test(code))[0]).push(code);
  const lines = [
    '# Índice de erros',
    '',
    'Procure o código com Ctrl+K, ou pergunte ao terminal, mesmo sem internet:',
    '',
    '```bash',
    'ogv explain KEY_NOT_REGISTERED',
    '```',
  ];
  for (const [title, codes] of groups) {
    lines.push('', `## ${title}`);
    for (const code of codes) {
      const { cause, action } = explainOgvError(code);
      lines.push('', `### ${code}`, '', cause, '', `**Como corrigir:** ${action}`);
    }
  }
  return `${lines.join('\n')}\n`;
}

export async function readmePage() {
  const { tracks } = JSON.parse(await fs.readFile(new URL('index.json', docs), 'utf8'));
  const index = tracks
    .map(
      (track) =>
        `## ${track.title}\n\n${track.articles.map((a) => `- [${a.title}](${track.id}/${a.slug}.md): ${a.summary}`).join('\n')}`
    )
    .join('\n\n');
  const readme = (await fs.readFile(new URL('README.md', docs), 'utf8')).replace(/\r\n/g, '\n');
  return readme.replace(/<!-- indice -->[\s\S]*<!-- \/indice -->/, () => `<!-- indice -->\n\n${index}\n\n<!-- /indice -->`);
}

if (process.argv[1]?.endsWith('build-docs.mjs')) {
  const indexFile = new URL('index.json', docs);
  const version = (await fs.readFile(new URL('../VERSION', docs), 'utf8')).trim();
  const index = await fs.readFile(indexFile, 'utf8');
  await fs.writeFile(indexFile, index.replace(/"version": "[^"]*"/, `"version": "${version}"`));
  await fs.writeFile(new URL('referencia/erros.md', docs), errorsPage());
  await fs.writeFile(new URL('README.md', docs), await readmePage());
  console.log(`Docs geradas: ${OGV_ERROR_CODES.length} códigos de erro.`);
}
