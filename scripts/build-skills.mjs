#!/usr/bin/env node
// Copies the docs pages each skill needs into skills/<name>/references and writes skills/index.json.
// Skills are installed in other projects, without the docs: they carry what they cite.
//   node scripts/build-skills.mjs
import fs from 'node:fs/promises';
import path from 'node:path';

const root = new URL('../', import.meta.url);
const SITE = 'https://chatvespera.vercel.app/ogv/docs/';

/** Files copied from the docs: { skill: { file: page } }. The others in references/ are written by hand. */
export const COPIED = {
  'ogv-development': { 'manifesto-e-formato': 'referencia/manifesto-e-formato', 'estrutura-do-projeto': 'construir/estrutura-do-projeto', cli: 'referencia/cli' },
  'ogv-game-development': { 'primeiro-jogo': 'comecar/primeiro-jogo', 'ciclo-de-vida': 'construir/ciclo-de-vida' },
  'ogv-application-development': { aplicativos: 'construir/aplicativos' },
  'ogv-kit': { api: 'kit/api', 'entrada-e-recursos': 'kit/entrada-e-recursos' },
  'ogv-game-recipes': { receitas: 'kit/receitas' },
  'ogv-sdk': { api: 'referencia/sdk', saves: 'construir/saves', 'arquivos-e-audio': 'construir/arquivos-e-audio' },
  'ogv-input': { entrada: 'construir/entrada' },
  'ogv-ui': { 'tela-e-acessibilidade': 'construir/tela-e-acessibilidade' },
  'ogv-performance': { desempenho: 'construir/desempenho' },
  'ogv-testing': { 'testes-automaticos': 'testar/testes-automaticos', 'ogv-dev': 'testar/ogv-dev' },
  'ogv-debugging': { 'solucao-de-problemas': 'referencia/solucao-de-problemas' },
  'ogv-security': { seguranca: 'referencia/seguranca' },
  'ogv-packaging': { 'manifesto-e-formato': 'referencia/manifesto-e-formato', 'estrutura-do-projeto': 'construir/estrutura-do-projeto' },
  'ogv-media': { 'imagens-da-loja': 'publicar/imagens-da-loja' },
  'ogv-signing': { chaves: 'assinar/chaves', 'guardar-e-trocar': 'assinar/guardar-e-trocar' },
  'ogv-publishing': {
    enviar: 'publicar/enviar', revisao: 'publicar/revisao', 'ci-cd': 'publicar/ci-cd', versoes: 'operar/versoes',
    'canais-e-distribuicao': 'operar/canais-e-distribuicao', 'voltar-e-revogar': 'operar/voltar-e-revogar',
  },
};

/** Words that lead the OGV Studio agent to each skill, without accents. The order is the reading order. */
const TRIGGERS = {
  'ogv-development': 'ogv iniciar projeto arquitetura criar desenvolver manifesto comecar estrutura',
  'ogv-game-development': 'jogo game canvas jogabilidade score arcade snake partida dificuldade mecanica',
  'ogv-kit': 'kit ogvkit creategame cena sprite loop fps camera colisao tilemap tween canvas',
  'ogv-game-recipes': 'receita plataforma pulo inimigo particulas onda tiro grade puzzle cobrinha snake combo cronometro dialogo',
  'ogv-application-development': 'aplicativo app editor ferramenta produtividade formulario lista calculadora notas',
  'ogv-sdk': 'sdk api storage save saves lifecycle rpc conquista notificacao permissoes window.ogv',
  'ogv-input': 'input entrada teclado controle gamepad touch toque mouse foco acoes',
  'ogv-ui': 'ui interface layout design responsivo menu hud tela acessibilidade contraste',
  'ogv-performance': 'performance desempenho lento otimizar memoria gpu travada webgl',
  'ogv-testing': 'teste testar smoke validar qa verificar robo',
  'ogv-debugging': 'erro bug falha debug corrigir quebrado tela-preta boot_timeout diagnostico problema',
  'ogv-security': 'seguranca sandbox csp permissao isolamento token xss biblioteca',
  'ogv-packaging': 'pacote empacotar zip build bundler hash inspecionar versao-do-pacote',
  'ogv-media': 'imagem banner capa icone png screenshot asset arte cover som',
  'ogv-signing': 'chave chaves assinar assinatura ed25519 fingerprint revogar vazou',
  'ogv-publishing': 'publicar store loja submissao revisao aprovacao desenvolvedor versao release rollout rollback cicd canal',
};

const read = async (file) => (await fs.readFile(new URL(file, root), 'utf8')).replace(/\r\n/g, '\n');

export async function copiedReference(skill, page) {
  const siblings = new Map(Object.entries(COPIED[skill]).map(([file, source]) => [source, file]));
  const text = await read(`docs/${page}.md`);
  return text.replace(/(\]\()([^)\s]+)(\))/g, (link, open, href, close) => {
    if (/^(?:https?:|#)/.test(href)) return link;
    const [file, anchor] = href.split('#');
    const target = path.posix.join(path.posix.dirname(page), file).replace(/\.md$/, '');
    const local = siblings.get(target);
    return `${open}${local ? `${local}.md` : SITE + target}${anchor ? `#${anchor}` : ''}${close}`;
  });
}

export async function skillsIndex() {
  const skills = await Promise.all(
    Object.entries(TRIGGERS).map(async ([name, triggers]) => {
      const description = /^description: (.+)$/m.exec(await read(`skills/${name}/SKILL.md`))[1];
      const files = await fs.readdir(new URL(`skills/${name}/`, root), { recursive: true, withFileTypes: true });
      const base = path.resolve(new URL(`skills/${name}/`, root).pathname.replace(/^\/(\w:)/, '$1'));
      const extras = files
        .filter((entry) => entry.isFile() && entry.name !== 'SKILL.md')
        .map((entry) => path.relative(base, path.join(entry.parentPath ?? entry.path, entry.name)).replaceAll('\\', '/'))
        .sort();
      return { name, description, triggers: triggers.split(' '), files: extras };
    })
  );
  return `${JSON.stringify({ version: (await read('VERSION')).trim(), skills }, null, 2)}\n`;
}

if (process.argv[1]?.endsWith('build-skills.mjs')) {
  for (const [skill, files] of Object.entries(COPIED)) {
    const folder = new URL(`skills/${skill}/references/`, root);
    await fs.mkdir(folder, { recursive: true });
    for (const [file, page] of Object.entries(files)) await fs.writeFile(new URL(`${file}.md`, folder), await copiedReference(skill, page));
  }
  await fs.writeFile(new URL('skills/index.json', root), await skillsIndex());
  console.log(`Skills geradas: ${Object.keys(TRIGGERS).length}.`);
}
