#!/usr/bin/env node
import { runCli } from '../dist/cli/main.js';

runCli(process.argv.slice(2))
  .then((code) => {
    process.exit(code);
  })
  .catch((err) => {
    console.error('[ogv] Erro fatal:', err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
