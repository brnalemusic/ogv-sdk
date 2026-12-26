#!/usr/bin/env node
// Modules shared with the Vespera server and Portal. They must stay identical, except for import extensions.
//   node scripts/sync-vespera.mjs check|pull|push <path to the Vespera repository>
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const SHARED_MODULES = [
  'trust', 'errors', 'keys', 'key-vault', 'signing-key', 'signature-check', 'portal-client',
  'format/secrets', 'security/policy', 'security/rpc', 'runtime/session-manager', 'runtime/sandbox-bootstrap',
];

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const IMPORT = /(from\s+')(\.{1,2}\/[^']+)(')/g;
const toVespera = (text) =>
  text.replace(/\r\n/g, '\n').replace(IMPORT, (_, a, ref, b) => a + ref.replace(/(?:\/index)?\.js$/, '') + b);
const toSdk = (text) =>
  toVespera(text).replace(IMPORT, (_, a, ref, b) => `${a}${ref}${/\/format$/.test(ref) ? '/index' : ''}.js${b}`);

const [mode, vespera] = process.argv.slice(2);
if (!['check', 'pull', 'push'].includes(mode) || !vespera) {
  console.error('Uso: node scripts/sync-vespera.mjs check|pull|push <caminho do Vespera>');
  process.exitCode = 1;
} else {
  let different = 0;
  for (const name of SHARED_MODULES) {
    const sdkFile = path.join(root, 'src', `${name}.ts`);
    const vesperaFile = path.join(path.resolve(vespera), 'lib', 'ogv', `${name}.ts`);
    const read = (file) => fs.readFile(file, 'utf8').catch(() => '');
    const [ours, theirs] = await Promise.all([read(sdkFile), read(vesperaFile)]);
    if (toVespera(ours) === toVespera(theirs)) continue;
    different += 1;
    console.log(`${mode === 'check' ? 'diferente' : 'atualizado'}: ${name}.ts`);
    if (mode === 'pull') {
      await fs.mkdir(path.dirname(sdkFile), { recursive: true });
      await fs.writeFile(sdkFile, toSdk(theirs));
    } else if (mode === 'push') {
      const eol = theirs.includes('\r\n') ? '\r\n' : '\n';
      await fs.mkdir(path.dirname(vesperaFile), { recursive: true });
      await fs.writeFile(vesperaFile, toVespera(ours).replace(/\n/g, eol));
    }
  }
  if (!different) console.log('Módulos compartilhados iguais.');
  if (mode === 'check' && different) process.exitCode = 1;
}
