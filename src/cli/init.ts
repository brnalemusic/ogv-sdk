import fs from 'node:fs/promises';
import path from 'node:path';
import { createProjectTemplate } from '../format/packager.js';
import type { CliFlags } from './args.js';
import { CliError, stringFlag } from './output.js';
import { packageRoot } from './project-tools.js';

interface TemplateInfo {
  type: 'game' | 'application';
  title: string;
  /** Folder with the files shared by several templates. */
  base?: string;
  permissions: string[];
  categories: string[];
  graphics?: Record<string, unknown>;
}

const templatesDir = path.join(packageRoot, 'templates');

export async function listTemplates(): Promise<Array<{ name: string } & TemplateInfo>> {
  const names = (await fs.readdir(templatesDir)).filter((name) => !name.startsWith('_')).sort();
  return Promise.all(
    names.map(async (name) => ({ name, ...(JSON.parse(await fs.readFile(path.join(templatesDir, name, 'template.json'), 'utf8')) as TemplateInfo) }))
  );
}

const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Safe inside any JavaScript string, including template literals and inlined scripts. */
const escapeScript = (text: string) => text.replace(/[\\'"`$<>\n\r\u2028\u2029]/g, (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`);

export async function runInit(positionals: string[], flags: CliFlags): Promise<number> {
  const dir = path.resolve(positionals[0] ?? '.');
  const templateName = stringFlag(flags, 'template');
  const templates = await listTemplates();
  const template = templates.find((item) => item.name === templateName);
  if (templateName && !template) {
    throw new CliError(`Modelo desconhecido: ${templateName}.`, undefined, `Use: ${templates.map((item) => item.name).join(', ')}.`);
  }
  const rawId = stringFlag(flags, 'id') ?? path.basename(dir).toLowerCase().replace(/[^a-z0-9._-]/g, '-');
  const id = rawId.length >= 3 ? rawId : `ogv-${rawId}`;
  const folder = path.basename(dir);
  const name = stringFlag(flags, 'name') ?? (folder.length >= 2 ? folder.slice(0, 80) : id);
  if (name.trim().length < 2 || name.length > 80) throw new CliError('--name deve ter entre 2 e 80 caracteres.', 'MANIFEST_INVALID_NAME');
  const type = template?.type ?? (flags.type === 'application' ? 'application' : 'game');
  const files = new Map(
    Object.entries(createProjectTemplate({ id, name, type, developerName: stringFlag(flags, 'developer') ?? 'OGV Developer' }))
  );
  files.delete('.keep');

  if (template) {
    const manifest = JSON.parse(String(files.get('manifest.json'))) as Record<string, unknown>;
    Object.assign(manifest, { permissions: template.permissions, categories: template.categories });
    if (template.graphics) manifest.graphics = template.graphics;
    files.set('manifest.json', `${JSON.stringify(manifest, null, 2)}\n`);
    for (const source of [template.base, template.name]) {
      if (!source) continue;
      for (const file of await fs.readdir(path.join(templatesDir, source))) {
        if (file === 'template.json') continue;
        const text = (await fs.readFile(path.join(templatesDir, source, file), 'utf8')).replace(/\r\n/g, '\n');
        const value = file.endsWith('.js') ? escapeScript(name) : escapeHtml(name);
        files.set(file, text.replaceAll('{{name}}', () => value));
      }
    }
    files.set('vendor/ogv-kit.js', await fs.readFile(path.join(packageRoot, 'browser', 'ogv-kit.js'), 'utf8'));
  }

  // Check everything first: a refused init must not leave a half-written project.
  const existing: string[] = [];
  for (const file of files.keys()) {
    if (await fs.access(path.join(dir, file)).then(() => true, () => false)) existing.push(file);
  }
  if (existing.length && !flags.force) {
    throw new CliError(`${dir} já tem ${existing.slice(0, 4).join(', ')}${existing.length > 4 ? '…' : ''}. Nada foi alterado.`, undefined, 'Escolha outra pasta ou use --force para substituir esses arquivos.');
  }
  for (const [file, content] of files) {
    await fs.mkdir(path.dirname(path.join(dir, file)), { recursive: true });
    await fs.writeFile(path.join(dir, file), content);
  }
  const shown = path.relative(process.cwd(), dir) || '.';
  const quoted = /\s/.test(shown) ? `"${shown}"` : shown;
  console.log(`[ogv init] Projeto ${type} "${name}" (${id}) criado em ${dir}`);
  console.log(`  Para jogar: ogv dev ${quoted}`);
  if (!template) console.log(`  Modelos prontos: ogv init <dir> --template ${templates.map((item) => item.name).join('|')}`);
  return 0;
}
