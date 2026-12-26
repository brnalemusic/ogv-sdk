#!/usr/bin/env node
import { runCli } from '../dist/cli/main.js';

// Set exitCode instead of calling process.exit(): on Windows, exiting while fetch
// handles are closing aborts Node after the remote operation has already succeeded.
runCli(process.argv.slice(2))
  .then((code) => {
    process.exitCode = code;
  })
  .catch((err) => {
    console.error('[ogv] Erro fatal:', err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
  });
