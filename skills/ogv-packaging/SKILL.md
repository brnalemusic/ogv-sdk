---
name: ogv-packaging
description: Gere, confira e compare pacotes .ogv, corrija o manifest.json, configure bundlers e controle o que entra no arquivo. Use para transformar uma pasta em um .ogv válido, resolver FAIL ou MANIFEST_*, reduzir o pacote ou subir a versão.
---

# Empacotar

## Quando usar

- Gerar o `.ogv` final ou para teste em outro aparelho.
- Erros `MANIFEST_*`, `MEDIA_*`, `ZIP_*`, arquivo que falta ou sobra.
- Projeto com TypeScript, npm ou Vite.

Para enviar, `ogv publish` já empacota: use `ogv-publishing`.

## Contrato

Um `.ogv` é um ZIP com `manifest.json` na raiz. **Nunca monte o ZIP à mão.** O SHA-256 do arquivo é a identidade do pacote: teste, assine e envie o mesmo arquivo.

| Limite | Valor |
| --- | --- |
| Compactado, aberto, por arquivo | 200 MiB, 600 MiB, 100 MiB |
| Arquivos | 2.000 |
| Caminho | 256 caracteres, com `/`, sem `..` |

Obrigatórios: `manifest.json`, o HTML de `entry` e três PNG (`icons.default`, `covers.landscape`, `covers.banner`).

Ficam fora sozinhos: `node_modules`, `.git`, `.github`, `.vscode`, `.claude`, `.agents`, `.cursor`, `.env`, pacotes `.ogv` e saídas da CLI. O resto **entra**.

| Comando | Para |
| --- | --- |
| `ogv validate <pasta>` | Diagnóstico do manifesto e das imagens |
| `ogv test <pasta>` | Tudo isso, mais referências, segurança e um pacote de prova |
| `ogv pack <pasta> --out <arquivo>` | Gerar o arquivo |
| `ogv inspect <arquivo>` | Relatório em JSON do que está dentro |
| `ogv bump <pasta> [patch\|minor\|major\|beta]` | Subir a versão |

## Fluxo

1. **Confira:** `ogv test meu-jogo`. Resolva cada `FAIL` pelo código.
2. **Tire o que não é do jogo** com um `.ogvignore` na raiz:

   ```text
   tests/
   package.json
   package-lock.json
   *.psd
   /rascunhos/
   ```

3. **Gere e inspecione:**

   ```bash
   ogv pack meu-jogo --out meu-jogo.ogv
   ogv inspect meu-jogo.ogv
   ```

   No JSON, confira `valid`, `errors`, `warnings`, `securityAlerts`, a lista de arquivos e `sha256`.
4. **Teste o arquivo**, não só a pasta: no Developer Center, em Modo Dev.
5. **Não gere de novo** entre o teste e o envio. Se mudou algo, volte ao passo 1.

### Corrigir o manifesto

Parta do que `ogv init` gerou. Erros frequentes:

| Mensagem ou código | Corrija |
| --- | --- |
| Campo obrigatório ausente | Compare com o exemplo de [manifesto-e-formato.md](references/manifesto-e-formato.md) |
| `id` inválido | 3 a 64 caracteres: `a-z`, `0-9`, ponto, hífen, `_` |
| Versão inválida | `1.0.0`, sem `v` |
| `entry` não encontrado | Caminho relativo à raiz, com maiúsculas exatas |
| Imagem recusada | Precisa ser PNG de verdade, na proporção certa: `ogv-media` |

### Bundler

Empacote a **pasta de saída**. Ela precisa do manifesto, do HTML e de `assets/`. Um `build.mjs` completo com esbuild:

```js
import { build } from 'esbuild';
import { cp, rm } from 'node:fs/promises';

await rm('dist', { recursive: true, force: true });
await build({ entryPoints: ['src/main.ts'], bundle: true, format: 'iife', minify: true, outfile: 'dist/main.js' });
for (const item of ['manifest.json', 'index.html', 'assets']) await cp(item, `dist/${item}`, { recursive: true });
```

```bash
node build.mjs
ogv test dist
ogv publish dist
```

No HTML, use `<script src="./main.js"></script>`. No Vite, `base: './'` e um único arquivo de saída. A estrutura e o que o console embute estão em [estrutura-do-projeto.md](references/estrutura-do-projeto.md).

### Por código

```js
import { readFile } from 'node:fs/promises';
import { inspectOgvPackage } from '@brnalemusic/ogv-sdk/format';

const report = await inspectOgvPackage(await readFile('meu-jogo.ogv'));
if (!report.valid) throw new Error(JSON.stringify(report.errors));
console.log(report.manifest.version, report.sha256);
```

### Versão

`ogv bump` para correção, `minor` para novidade, `major` quando saves antigos deixam de abrir. Só **uma versão já submetida** exige um número novo; rascunho pode ser substituído.

## Erros comuns

- **Empacotar a raiz de um projeto com bundler.** Vai código-fonte, e o HTML aponta para um arquivo que não existe.
- **`ogv build` com `--out` em uma pasta com trabalho.** O comando **recria** a pasta de saída.
- **Confiar no `.gitignore`.** Não é usado.
- **Comparar hashes de dois empacotamentos** e estranhar. Data gravada pelo bundler ou quebra de linha já mudam o resultado.
- **Mudar o `id` para "resolver" um conflito.** Cria outro jogo, sem os saves.
- **Trocar `minRuntimeVersion` pela versão da CLI.** O console recusa o jogo por incompatibilidade.
- **Renomear `.jpg` para `.png`.** O conteúdo é conferido.
- **Esquecer de rodar o bundler** antes de `ogv pack`.

## Aceite

- [ ] `ogv test` termina com `OK` na pasta que será empacotada.
- [ ] `ogv inspect` mostra `"valid": true`, sem alertas.
- [ ] A lista de arquivos não tem testes, fontes de arte nem segredos.
- [ ] A versão é maior que a publicada, e o `id` é o mesmo.
- [ ] O relato informa o caminho do arquivo, o tamanho e o SHA-256.
