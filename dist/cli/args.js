const BOOLEAN_FLAGS = new Set([
    'check', 'confirm-review-terms', 'dry-run', 'force', 'global', 'help', 'json', 'local', 'no-open', 'no-passphrase',
    'public', 'register', 'replace', 'sign', 'submit', 'upload', 'yes',
]);
const VALUE_FLAGS = new Set([
    'action', 'agent', 'app', 'app-internal-id', 'base', 'channel', 'critical-justification', 'developer',
    'fingerprint', 'id', 'idempotency-key', 'key', 'label', 'limit', 'name', 'notes', 'out', 'percentage',
    'port', 'prefix', 'public-out', 'reason', 'release-number', 'rollout', 'runtime', 'server', 'signature',
    'slot', 'template', 'to', 'token', 'type', 'uid', 'version-id',
]);
const SHORT_FLAGS = { h: 'help', y: 'yes' };
export class CliUsageError extends Error {
}
function editDistance(a, b) {
    let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i += 1) {
        const current = [i];
        for (let j = 1; j <= b.length; j += 1) {
            current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        }
        previous = current;
    }
    return previous[b.length];
}
/** The most similar option, when it is close enough to be a typo. */
export function closest(value, options) {
    const limit = Math.max(2, Math.floor(value.length / 6));
    const [best] = options
        .map((option) => ({ option, distance: editDistance(value, option) }))
        .sort((a, b) => a.distance - b.distance);
    return best && best.distance <= limit ? best.option : null;
}
function unknownFlag(name) {
    const near = closest(name, [...BOOLEAN_FLAGS, ...VALUE_FLAGS]);
    return new CliUsageError(`Opção desconhecida: --${name}.${near ? ` Você quis dizer --${near}?` : ''}`);
}
/** Flags are declared so a boolean flag never consumes the argument that follows it. */
export function parseArgs(argv) {
    const positionals = [];
    const flags = {};
    for (let i = 0; i < argv.length; i += 1) {
        const token = argv[i];
        if (token === '--') {
            positionals.push(...argv.slice(i + 1));
            break;
        }
        if (!token.startsWith('--')) {
            if (/^-[A-Za-z]$/.test(token)) {
                const long = SHORT_FLAGS[token[1]];
                if (!long)
                    throw new CliUsageError(`Opção desconhecida: ${token}.`);
                flags[long] = true;
            }
            else {
                positionals.push(token);
            }
            continue;
        }
        const eqIdx = token.indexOf('=');
        const name = eqIdx === -1 ? token.slice(2) : token.slice(2, eqIdx);
        const inline = eqIdx === -1 ? undefined : token.slice(eqIdx + 1);
        if (BOOLEAN_FLAGS.has(name)) {
            if (inline === undefined || inline === 'true')
                flags[name] = true;
            else if (inline === 'false')
                delete flags[name];
            else
                throw new CliUsageError(`A opção --${name} aceita apenas true ou false.`);
        }
        else if (VALUE_FLAGS.has(name)) {
            const next = argv[i + 1];
            if (inline !== undefined) {
                flags[name] = inline;
            }
            else if (next !== undefined && !next.startsWith('--')) {
                flags[name] = next;
                i += 1;
            }
            else {
                throw new CliUsageError(`A opção --${name} exige um valor.`);
            }
        }
        else {
            throw unknownFlag(name);
        }
    }
    return { positionals, flags };
}
