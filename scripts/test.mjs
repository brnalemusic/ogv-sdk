#!/usr/bin/env node
// Runs tests/*.test.mjs. Node 20 on Windows does not expand the pattern by itself.
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const files = readdirSync(`${root}tests`).filter((name) => name.endsWith('.test.mjs')).map((name) => `tests/${name}`);
process.exitCode = spawnSync(process.execPath, ['--test', ...files], { cwd: root, stdio: 'inherit' }).status ?? 1;
