<p align="left">
  <img src="site/ogv-logo.svg" alt="Open Gaming Vespera" width="56" height="56" />
</p>

# OGV SDK — <!-- VERSION:START -->v2.1.0<!-- VERSION:END -->

> **SDK estável (linha 2.x).** O console Open Gaming Vespera permanece em beta. A versão do SDK/CLI não é a versão do Runtime do console, nem a versão do formato de manifesto.

SDK oficial em TypeScript/JavaScript, especificação do formato `.ogv` e CLI global (`ogv`) para criar, validar, compilar, testar e empacotar jogos e aplicativos do **Open Gaming Vespera**.

- **Documentação oficial:** https://chatvespera.vercel.app/ogv/docs
- **Site & downloads:** https://brnalemusic.github.io/ogv-sdk/
- **Releases:** https://github.com/brnalemusic/ogv-sdk/releases

---

## Instalação Global (CLI `ogv`)

Requer **Node.js >= 20.0.0** (zero dependências de runtime).

```bash
npm install -g https://github.com/brnalemusic/ogv-sdk/releases/latest/download/ogv-sdk.tgz
```

Para instalar uma tag específica:

```bash
npm install -g https://github.com/brnalemusic/ogv-sdk/releases/download/v2.1.0/brnalemusic-ogv-sdk-2.1.0.tgz
```

Também disponível via **GitHub Packages** como `@brnalemusic/ogv-sdk`. Configure a autenticação do registro quando necessária:

```bash
npm config set @brnalemusic:registry https://npm.pkg.github.com
npm install -g @brnalemusic/ogv-sdk
```

---

## Comandos da CLI

| Comando | Descrição |
|---------|-----------|
| `ogv init <dir> [--template canvas\|platformer\|puzzle\|webgl\|app] [--name <nome>]` | Cria um projeto; os modelos são jogos completos. |
| `ogv dev [dir]` | Abre o jogo no sandbox real do console, com recarga e simulação do jogador. |
| `ogv login` · `logout` · `whoami` | Conecta este computador à sua conta pelo navegador. |
| `ogv keys <new\|import\|list\|register\|...>` | Gerencia as chaves de assinatura Ed25519. |
| `ogv publish [dir] [--channel ...] [--dry-run] [--submit --confirm-review-terms]` | Testa, empacota, assina, envia e confere em um só comando. |
| `ogv doctor [dir]` · `ogv explain <código>` | Encontra problemas e explica códigos de erro. |
| `ogv bump` · `ogv media` · `ogv skills install` | Versão, artes da loja e skills para agentes. |
| `ogv validate <dir>` | Valida o manifesto v1, caminhos seguros, permissões e alertas de segurança. |
| `ogv build <dir> [--out <pasta>]` | Executa o build validado do projeto para `.ogv-build/` (ou `--out`). |
| `ogv test <dir>` | Roda checks de manifesto, imagens PNG obrigatórias (`1:1`, `16:9`, `21:9`), build, referências locais/externas, scan contra `eval()`/`new Function()`, `OGV.lifecycle.ready()` e round-trip `.ogv`. |
| `ogv pack <dir> [--out <arquivo.ogv>]` | Empacota em `.ogv` (ZIP determinístico) e retorna SHA-256 e tamanhos. |
| `ogv inspect <arquivo.ogv>` | Inspeciona um pacote `.ogv` (manifesto, entradas, CRC-32, SHA-256, compatibilidade e alertas). |
| `ogv release keygen [--out <chave.json>]` | Gera par de chaves Ed25519 em `~/.ogv/keys` (ou `--out`), sem sobrescrever arquivos; `--public-out publica.json` exporta somente a parte pública. |
| `ogv release create <dir\|.ogv> [--upload] [--channel ...] [--key <chave.json>]` | Prepara uma release local ou envia para quarentena; com `--key` ou `--sign`, confirma a assinatura Ed25519 usando os metadados do servidor. |
| `ogv release validate <dir\|.ogv> [--base <anterior.ogv>]` | Valida SemVer 2.0.0, compatibilidade, segurança e gera diff diferencial contra a versão anterior. |
| `ogv release sign <arquivo.ogv> --key <chave.json> [--upload]` | Assina o artefato com Ed25519 e opcionalmente anexa a assinatura à release no portal. |
| `ogv release verify <arquivo.ogv> --app <id> --version-id <vid> [--fingerprint <sha256>]` | Verifica a assinatura persistida e o hash do pacote, sem chave privada. |
| `ogv release submit --app <id> --version-id <vid> --confirm-review-terms` | Envia uma release em quarentena para revisão administrativa (~10 dias úteis estimados). |
| `ogv release status --app <id> [--version-id <vid>]` | Consulta status, feedback e histórico de revisão da release; use `--json` para automação. |
| `ogv release history --app <id> [--limit <n>]` | Lista o histórico ordenado por SemVer 2.0.0. |
| `ogv release cancel --app <id> --version-id <vid>` | Cancela uma submissão ainda não publicada. |
| `ogv release promote --app <id> --version-id <vid> --to <canal>` | Promove uma release aprovada/contrassinada sem reconstrução (hash idêntico). |
| `ogv release rollout --app <id> --channel <canal> --action <...>` | Controla staged rollout determinístico (`start`, `increase`, `pause`, `resume`, `halt`). |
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

Abra `meu-jogo.ogv` no inspetor do [Developer Center](https://chatvespera.vercel.app/ogv/developer) e execute em Modo Dev. Para automatizar upload, assinatura com o `releaseNumber` atribuído e submissão, consulte [Release Management e CI/CD](docs/RELEASE_MANAGEMENT.md).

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
- `@brnalemusic/ogv-sdk/semver`
- `@brnalemusic/ogv-sdk/trust`
- `@brnalemusic/ogv-sdk/diff`
- `@brnalemusic/ogv-sdk/rollout`
- `@brnalemusic/ogv-sdk/browser`

No navegador (standalone dev guard):

```html
<script src="ogv-sdk.js"></script>
```

Download direto: https://brnalemusic.github.io/ogv-sdk/downloads/ogv-sdk.js

---

## Documentação, Skills e Exemplos

- [Um jogo rodando em cinco minutos](docs/comecar/cinco-minutos.md) e o [tutorial completo](docs/comecar/primeiro-jogo.md).
- [Kit de jogo](docs/kit/primeiros-passos.md), com [receitas prontas](docs/kit/receitas.md).
- [Comandos da CLI](docs/referencia/cli.md), [window.OGV](docs/referencia/sdk.md) e [índice de erros](docs/referencia/erros.md).
- [Perguntas frequentes](docs/referencia/perguntas-frequentes.md) e [todas as páginas](docs/README.md).
- [`skills/`](skills/): 16 skills para agentes de IA, com o contrato exato da API, receitas completas e uma lista de aceite. Instale no projeto com `ogv skills install`.
- [`examples/`](examples/) — jogos (`ogv-snake`, `ogv-snake-v2`, `ogv-dodge`) e apps (`ogv-calculator`, `ogv-notes`, `ogv-notes-v2`, `ogv-diagnostics`) com 7 pacotes `.ogv` compilados em `examples/dist/`

---

## Controle de Versionamento (1 linha)

A versão do repositório inteiro é controlada pelo arquivo [`VERSION`](VERSION).

1. Edite apenas a linha em `VERSION`.
2. Faça push na `main` (ou rode `npm run build` localmente).
3. O script `scripts/sync-version.mjs` sincroniza `package.json`, `src/version.ts`, `browser/ogv-sdk.js`, `site/version.json`, `site/index.html`, `site/downloads/ogv-sdk.js` e `README.md`.
4. O workflow `.github/workflows/release.yml` cria a tag/Release no GitHub (com artefatos) e publica `@brnalemusic/ogv-sdk` no GitHub Packages.
5. Quem estiver em versão inferior recebe o aviso e pode rodar `ogv update`.

---

## Contribuir

Leia [`CONTRIBUTING.md`](CONTRIBUTING.md). Issues e Pull Requests são bem-vindos em https://github.com/brnalemusic/ogv-sdk.

## Licença

MIT — veja [`LICENSE`](LICENSE).
