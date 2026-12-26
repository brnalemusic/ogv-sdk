import readline from 'node:readline';
import { Writable } from 'node:stream';
import { OGV_VAULT_MIN_PASSPHRASE } from '../key-vault.js';
import { CliError } from './output.js';
export const isInteractive = () => Boolean(process.stdin.isTTY && process.stderr.isTTY) && process.env.CI !== 'true';
/** Questions go to stderr: stdout stays clean for --json and pipes. */
function question(text, hidden) {
    return new Promise((resolve, reject) => {
        const output = hidden
            ? new Writable({ write: (_chunk, _encoding, done) => done() })
            : process.stderr;
        if (hidden)
            process.stderr.write(text);
        const rl = readline.createInterface({ input: process.stdin, output, terminal: true });
        let answered = false;
        rl.on('close', () => {
            if (hidden)
                process.stderr.write('\n');
            if (!answered)
                reject(new CliError('Cancelado.', 'ABORTED'));
        });
        rl.question(hidden ? '' : text, (answer) => {
            answered = true;
            rl.close();
            resolve(answer);
        });
    });
}
export const ask = async (text) => (await question(text, false)).trim();
export const askHidden = (text) => question(text, true);
export async function confirm(text) {
    return /^(s|sim|y|yes)$/i.test(await ask(`${text} [s/N] `));
}
/** Ask twice, because a typo in a new passphrase would lock the key forever. */
export async function askNewPassphrase(options) {
    for (;;) {
        const first = await askHidden(`Senha para proteger a chave (${OGV_VAULT_MIN_PASSPHRASE} caracteres ou mais${options.allowEmpty ? '; Enter para não usar senha' : ''}): `);
        if (!first && options.allowEmpty)
            return null;
        if (first.length < OGV_VAULT_MIN_PASSPHRASE) {
            console.error(`Use ao menos ${OGV_VAULT_MIN_PASSPHRASE} caracteres.`);
        }
        else if (first !== (await askHidden('Repita a senha: '))) {
            console.error('As senhas não são iguais.');
        }
        else {
            return first;
        }
    }
}
