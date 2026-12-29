#!/usr/bin/env node
// Modules shared with the Vespera server and Portal must stay identical, except for import extensions.
// The docs, the skills and the kit are written here and copied to Vespera: "push" updates them, "pull" never does.
//   node scripts/sync-vespera.mjs check|pull|push <path to the Vespera repository>
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const SHARED_MODULES = [
  'trust', 'errors', 'keys', 'key-vault', 'signing-key', 'signature-check', 'portal-client',
  'format/secrets', 'security/policy', 'security/rpc', 'runtime/session-manager', 'runtime/sandbox-bootstrap',
  'microphone/voice-detector', 'microphone/monitor',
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
  const { tracks } = JSON.parse(await fs.readFile(path.join(root, 'docs/index.json'), 'utf8'));
  const base = path.resolve(vespera);
  const list = async (folder) =>
    (await fs.readdir(folder, { recursive: true, withFileTypes: true }).catch(() => []))
      .filter((entry) => entry.isFile())
      .map((entry) => path.relative(folder, path.join(entry.parentPath ?? entry.path, entry.name)));
  // [ours, theirs]: whole folders, where files that no longer exist here are removed there, and single files.
  const folders = [...tracks.map(({ id }) => [`docs/${id}`, `docs/ogv/${id}`]), ['skills', 'docs/ogv/skills']];
  const copies = [['docs/index.json', 'docs/ogv/index.json'], ['browser/ogv-kit.js', 'public/ogv/sdk/ogv-kit.js']];
  for (const [ours, theirs] of folders) {
    const names = new Set([...(await list(path.join(root, ours))), ...(await list(path.join(base, theirs)))]);
    for (const name of names) copies.push([path.join(ours, name), path.join(theirs, name)]);
  }
  for (const [from, to] of copies) {
    const read = (file) => fs.readFile(file, 'utf8').then((text) => text.replace(/\r\n/g, '\n'), () => null);
    const target = path.join(base, to);
    const [ours, theirs] = await Promise.all([read(path.join(root, from)), read(target)]);
    if (ours === theirs) continue;
    different += 1;
    console.log(`${mode === 'push' ? 'atualizado' : 'diferente'}: ${to.replaceAll('\\', '/')}`);
    if (mode !== 'push') continue;
    if (ours === null) await fs.rm(target);
    else {
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.writeFile(target, ours);
    }
  }
  if (!different) console.log('Módulos, docs, skills e kit iguais.');
  if (mode === 'check' && different) process.exitCode = 1;
}
