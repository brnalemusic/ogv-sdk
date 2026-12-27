/** Small everyday commands: bump, media, explain and skills. */
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { explainOgvError, OGV_ERROR_CODES } from '../error-catalog.js';
import { createProceduralOgvPng, OGV_MEDIA_SPECS, parsePngInfo, validateOgvMediaPng } from '../format/media.js';
import { compareSemverStrict, isValidSemver, suggestNextVersion } from '../semver.js';
import { closest, type CliFlags } from './args.js';
import { CliError, printJson, stringFlag } from './output.js';
import { decodePng, encodePng, resizeToCover } from './png.js';

const BUMPS = ['patch', 'minor', 'major', 'alpha', 'beta', 'rc'] as const;

async function readManifest(dir: string): Promise<{ file: string; manifest: Record<string, unknown>; text: string }> {
  const file = path.join(dir, 'manifest.json');
  let text: string;
  try {
    text = await fs.readFile(file, 'utf8');
  } catch {
    throw new CliError(`Não há manifest.json em ${dir}.`, 'MANIFEST_MISSING');
  }
  try {
    return { file, text, manifest: JSON.parse(text.replace(/^\uFEFF/, '')) as Record<string, unknown> };
  } catch (err) {
    throw new CliError(`manifest.json inválido: ${(err as Error).message}`, 'MANIFEST_INVALID_JSON');
  }
}

async function saveManifest(file: string, text: string, manifest: Record<string, unknown>): Promise<void> {
  const indent = /\n([ \t]+)"/.exec(text)?.[1] ?? 2;
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  await fs.writeFile(file, `${JSON.stringify(manifest, null, indent)}\n`.replace(/\n/g, eol));
}

/** ogv bump [dir] [patch|minor|major|alpha|beta|rc|x.y.z], in any order. */
export async function runBump(positionals: string[], flags: CliFlags): Promise<number> {
  const isTarget = (value: string) => (BUMPS as readonly string[]).includes(value) || isValidSemver(value);
  const target = positionals.find(isTarget) ?? 'patch';
  const { file, manifest, text } = await readManifest(path.resolve(positionals.find((value) => !isTarget(value)) ?? '.'));
  const current = String(manifest.version ?? '');
  if (!isValidSemver(current)) throw new CliError(`A versão atual ("${current}") não é SemVer.`, 'MANIFEST_INVALID_VERSION');
  const next = isValidSemver(target) ? target : suggestNextVersion(current, target as (typeof BUMPS)[number]);
  if (compareSemverStrict(next, current) <= 0) throw new CliError(`${next} não é maior que a versão atual, ${current}.`, 'VERSION_NOT_MONOTONIC');
  manifest.version = next;
  const notes = stringFlag(flags, 'notes');
  if (notes) manifest.publish = { ...(manifest.publish as object | undefined), releaseNotes: notes };
  await saveManifest(file, text, manifest);
  if (flags.json) printJson({ ok: true, previous: current, version: next });
  else {
    console.log(`[ogv bump] ${current} → ${next}`);
    if (!notes) console.log('  As notas da versão não mudaram. Use --notes "<o que mudou>".');
  }
  return 0;
}

const STORE_SLOTS = ['icon', 'cover', 'banner'] as const;
type StoreSlot = (typeof STORE_SLOTS)[number];

function mediaPath(manifest: Record<string, unknown>, slot: StoreSlot): string {
  const icons = manifest.icons as { default?: string } | undefined;
  const covers = manifest.covers as { landscape?: string; banner?: string } | undefined;
  const declared = { icon: icons?.default, cover: covers?.landscape, banner: covers?.banner }[slot];
  // The manifest is user input: never write outside assets/.
  return declared && /^assets\/[\w./-]+\.png$/i.test(declared) && !declared.includes('..') ? declared : OGV_MEDIA_SPECS[slot].examplePath;
}

export async function runMedia(positionals: string[], flags: CliFlags): Promise<number> {
  const [action = 'check', ...rest] = positionals;
  if (!['check', 'generate', 'resize'].includes(action)) {
    throw new CliError(`Ação desconhecida: ${action}. Use check, generate ou resize.`);
  }
  const source = action === 'resize' ? rest.shift() : undefined;
  if (action === 'resize' && !source) throw new CliError('Informe a arte: ogv media resize <arte.png> [dir].');
  const dir = path.resolve(rest[0] ?? '.');
  const { file, manifest, text } = await readManifest(dir);
  const wanted = stringFlag(flags, 'slot') ?? 'all';
  if (wanted !== 'all' && !(STORE_SLOTS as readonly string[]).includes(wanted)) {
    throw new CliError(`--slot inválido. Use ${STORE_SLOTS.join(', ')} ou all.`);
  }
  const slots = wanted === 'all' ? STORE_SLOTS : [wanted as StoreSlot];

  if (action === 'check') {
    let ok = true;
    for (const slot of slots) {
      const rel = mediaPath(manifest, slot);
      const bytes = await fs.readFile(path.join(dir, rel)).catch(() => null);
      const errors = bytes
        ? validateOgvMediaPng(new Uint8Array(bytes), slot, rel, OGV_MEDIA_SPECS[slot].field).errors.map((issue) => issue.message)
        : ['arquivo não encontrado'];
      const info = bytes ? parsePngInfo(new Uint8Array(bytes)) : null;
      const size = info?.ok ? ` ${info.width}×${info.height}` : '';
      ok &&= errors.length === 0;
      (errors.length ? console.error : console.log)(`[${errors.length ? 'FAIL' : 'PASS'}] ${slot}: ${rel}${size}${errors.length ? ` — ${errors.join('; ')}` : ''}`);
    }
    if (!ok) console.error('  Gere os tamanhos certos com "ogv media resize <arte.png>".');
    return ok ? 0 : 1;
  }

  const art = source ? decodePng(new Uint8Array(await fs.readFile(path.resolve(source)))) : null;
  for (const slot of slots) {
    const rel = mediaPath(manifest, slot);
    const out = path.join(dir, rel);
    if (source && path.resolve(source) === out) throw new CliError(`A arte de origem é o próprio ${rel}. Use uma cópia.`);
    const exists = await fs.access(out).then(() => true, () => false);
    if (exists && !flags.force) throw new CliError(`${rel} já existe.`, undefined, 'Use --force para substituir.');
    const spec = OGV_MEDIA_SPECS[slot];
    if (art && (art.width < spec.minWidth || art.height < spec.minHeight)) {
      throw new CliError(`A arte tem ${art.width}×${art.height}; ${slot} precisa de ao menos ${spec.minWidth}×${spec.minHeight}.`, 'MEDIA_RESOLUTION_TOO_LOW');
    }
    const bytes = art
      ? encodePng(resizeToCover(art, spec.recommendedWidth, spec.recommendedHeight))
      : createProceduralOgvPng({ kind: slot, seed: String(manifest.id ?? 'ogv') });
    await fs.mkdir(path.dirname(out), { recursive: true });
    await fs.writeFile(out, bytes);
    if (slot === 'icon') manifest.icons = { ...(manifest.icons as object | undefined), default: rel };
    else manifest.covers = { ...(manifest.covers as object | undefined), [slot === 'cover' ? 'landscape' : 'banner']: rel };
    console.log(`[ogv media] ${rel} (${Math.round(bytes.byteLength / 1024)} KB)`);
  }
  await saveManifest(file, text, manifest);
  if (art) console.log('  O corte é central. Confira se nada importante ficou de fora.');
  return 0;
}

export function runExplain(positionals: string[], flags: CliFlags): number {
  const [code] = positionals;
  if (!code) {
    if (flags.json) printJson({ ok: true, codes: OGV_ERROR_CODES.map((item) => explainOgvError(item)) });
    else console.log(`Uso: ogv explain <código>\n\n${OGV_ERROR_CODES.join('\n')}`);
    return 0;
  }
  const found = explainOgvError(code);
  if (!found) {
    const near = closest(code.toUpperCase(), OGV_ERROR_CODES);
    throw new CliError(`Código desconhecido: ${code}.${near ? ` Você quis dizer ${near}?` : ''}`, undefined, 'Rode "ogv explain" para ver a lista.');
  }
  if (flags.json) printJson({ ok: true, ...found });
  else console.log(`${found.code}${found.status ? ` (HTTP ${found.status})` : ''}\n\nCausa:    ${found.cause}\nCorreção: ${found.action}`);
  return 0;
}

const SKILL_TARGETS: Record<string, string> = { claude: '.claude/skills', codex: '.agents/skills', cursor: '.cursor/skills' };
export const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** ogv skills list | install [dir] [--agent claude|codex|cursor|all] [--global] [--force] */
export async function runSkills(positionals: string[], flags: CliFlags): Promise<number> {
  const [action = 'list', dirArg] = positionals;
  const source = path.join(packageRoot, 'skills');
  const names = (await fs.readdir(source, { withFileTypes: true })).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
  if (action === 'list') {
    console.log(names.join('\n'));
    return 0;
  }
  if (action !== 'install') throw new CliError(`Ação desconhecida: ${action}. Use list ou install.`);
  const agent = stringFlag(flags, 'agent') ?? 'claude';
  if (agent !== 'all' && !Object.hasOwn(SKILL_TARGETS, agent)) {
    throw new CliError(`--agent inválido. Use ${Object.keys(SKILL_TARGETS).join(', ')} ou all.`);
  }
  const base = flags.global ? os.homedir() : path.resolve(dirArg ?? '.');
  const files = (await fs.readdir(source, { recursive: true, withFileTypes: true })).filter((entry) => entry.isFile() && (entry.parentPath ?? entry.path) !== source);
  let kept = 0;
  for (const target of agent === 'all' ? Object.values(SKILL_TARGETS) : [SKILL_TARGETS[agent]]) {
    let written = 0;
    for (const entry of files) {
      const from = path.join(entry.parentPath ?? entry.path, entry.name);
      const to = path.join(base, target, path.relative(source, from));
      const content = await fs.readFile(from);
      const current = await fs.readFile(to).catch(() => null);
      if (current?.equals(content)) continue;
      if (current && !flags.force) {
        kept += 1;
        console.error(`  Mantido, porque é diferente: ${to}`);
        continue;
      }
      await fs.mkdir(path.dirname(to), { recursive: true });
      await fs.writeFile(to, content);
      written += 1;
    }
    console.log(`[ogv skills] ${names.length} skills em ${path.join(base, target)} (${written} arquivo(s) gravado(s))`);
  }
  if (kept) console.log('  Use --force para substituir os arquivos mantidos.');
  return 0;
}
