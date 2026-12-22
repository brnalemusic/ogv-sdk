# OGV SDK — <!-- VERSION:START -->v0.1.0-beta.1<!-- VERSION:END -->

> **Beta inicial em produção.** O Open Gaming Vespera (OGV) está em evolução ativa antes da versão `1.0`. APIs, CLI e formato `.ogv` já são funcionais e prontos para uso real.

SDK oficial em TypeScript/JavaScript, especificação do formato `.ogv` e CLI global (`ogv`) para criar, validar, compilar, testar e empacotar jogos e aplicativos do **Open Gaming Vespera**.

- **Documentação oficial:** https://chatvespera.vercel.app/ogv/docs
- **Site & downloads:** https://brnalemusic.github.io/ogv-sdk/
- **Releases:** https://github.com/brnalemusic/ogv-sdk/releases

---

## Instalação Global (CLI `ogv`)

Requer **Node.js >= 20.0.0** (zero dependências de runtime).

```bash
npm install -g github:brnalemusic/ogv-sdk
```

Para instalar uma tag específica:

```bash
npm install -g github:brnalemusic/ogv-sdk#v0.1.0-beta.1
```

Também disponível via **GitHub Packages** como `@brnalemusic/ogv-sdk`:

```bash
npm config set @brnalemusic:registry https://npm.pkg.github.com
npm install -g @brnalemusic/ogv-sdk
```

---

## Comandos da CLI

| Comando | Descrição |
|---------|-----------|
| `ogv init <dir> [--id <id>] [--name <nome>] [--type game\|application] [--developer <nome>]` | Cria a estrutura inicial de um projeto OGV (`manifest.json`, HTML, assets). |
| `ogv validate <dir>` | Valida o manifesto v1, caminhos seguros, permissões e alertas de segurança. |
| `ogv build <dir> [--out <pasta>]` | Executa o build validado do projeto para `.ogv-build/` (ou `--out`). |
| `ogv test <dir>` | Roda checks de manifesto, build, referências locais/externas, scan contra `eval()`/`new Function()`, `OGV.lifecycle.ready()` e round-trip `.ogv`. |
| `ogv pack <dir> [--out <arquivo.ogv>]` | Empacota em `.ogv` (ZIP determinístico) e retorna SHA-256 e tamanhos. |
| `ogv inspect <arquivo.ogv>` | Inspeciona um pacote `.ogv` (manifesto, entradas, CRC-32, SHA-256, compatibilidade e alertas). |
| `ogv version` | Exibe a versão instalada da CLI (`--version` / `-v`). |
| `ogv update [--check] [--force]` | Verifica ou instala automaticamente a versão mais recente publicada no GitHub. |
| `ogv help` | Mostra o guia de uso rápido (`--help` / `-h`). |

> Para desativar a verificação silenciosa de atualização ao fim dos comandos: `OGV_NO_UPDATE_CHECK=1`.

---

## Quickstart

```bash
ogv init meu-jogo --type game --name "Meu Jogo"
ogv validate meu-jogo
ogv test meu-jogo
ogv pack meu-jogo --out meu-jogo.ogv
ogv inspect meu-jogo.ogv
```

---

## Uso Programático (ESM / TypeScript)

```ts
import {
  OGV_PACKAGE_VERSION,
  packProject,
  inspectOgvPackage,
  createOgvSdkClient,
} from '@brnalemusic/ogv-sdk';
```

Subpath exports disponíveis:
- `@brnalemusic/ogv-sdk`
- `@brnalemusic/ogv-sdk/sdk`
- `@brnalemusic/ogv-sdk/format`
- `@brnalemusic/ogv-sdk/browser`

No navegador (standalone dev guard):

```html
<script src="ogv-sdk.js"></script>
```

Download direto: https://brnalemusic.github.io/ogv-sdk/downloads/ogv-sdk.js

---

## Documentação, Skills e Exemplos

- [`docs/GETTING_STARTED.md`](docs/GETTING_STARTED.md)
- [`docs/SDK_REFERENCE.md`](docs/SDK_REFERENCE.md)
- [`docs/OGV_FORMAT_SPEC.md`](docs/OGV_FORMAT_SPEC.md)
- [`skills/`](skills/) — 11 skills `SKILL.md` para agentes de IA
- [`examples/`](examples/) — 2 jogos (`ogv-snake`, `ogv-dodge`) e 3 apps (`ogv-calculator`, `ogv-notes`, `ogv-diagnostics`) com `.ogv` compilados em `examples/dist/`

---

## Controle de Versionamento (1 linha)

A versão do repositório inteiro é controlada pelo arquivo [`VERSION`](VERSION).

1. Edite apenas a linha em `VERSION` (ex.: `0.1.0-beta.2`).
2. Faça push na `main` (ou rode `npm run build` localmente).
3. O script `scripts/sync-version.mjs` sincroniza `package.json`, `src/version.ts`, `browser/ogv-sdk.js`, `site/version.json`, `site/index.html`, `site/downloads/ogv-sdk.js` e `README.md`.
4. O workflow `.github/workflows/release.yml` cria a tag/Release no GitHub (com artefatos) e publica `@brnalemusic/ogv-sdk` no GitHub Packages.
5. Quem estiver em versão inferior recebe o aviso e pode rodar `ogv update`.

---

## Contribuir

Leia [`CONTRIBUTING.md`](CONTRIBUTING.md). Issues e Pull Requests são bem-vindos em https://github.com/brnalemusic/ogv-sdk.

## Licença

MIT — veja [`LICENSE`](LICENSE).
