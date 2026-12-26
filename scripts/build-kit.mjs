#!/usr/bin/env node
// Turns the compiled kit module into one classic script, for games without a bundler.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const version = (await fs.readFile(path.join(root, 'VERSION'), 'utf8')).trim();
const code = (await fs.readFile(path.join(root, 'dist', 'kit', 'index.js'), 'utf8')).replace(/\r\n/g, '\n');
const names = [];
const body = code.replace(/^export (async function|function|const|class) (\w+)/gm, (_, kind, name) => {
  names.push(name);
  return `${kind} ${name}`;
});
if (/^\s*(import|export)\b/m.test(body)) throw new Error('O kit não pode ter import nem outra forma de export.');
const out = `/*! OGV Kit ${version} | MIT | https://brnalemusic.github.io/ogv-sdk/ */
(function () {
'use strict';
${body.trim()}
globalThis.OGVKit = Object.freeze({ version: '${version}', ${names.join(', ')} });
})();
`;
await fs.writeFile(path.join(root, 'browser', 'ogv-kit.js'), out);
await fs.mkdir(path.join(root, 'site', 'downloads'), { recursive: true });
await fs.writeFile(path.join(root, 'site', 'downloads', 'ogv-kit.js'), out);
console.log(`[build-kit] browser/ogv-kit.js com ${names.length} itens (${Math.round(out.length / 1024)} KB)`);
