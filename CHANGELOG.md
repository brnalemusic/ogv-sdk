# Changelog

Todas as mudanças relevantes deste pacote são documentadas aqui.

## [Não lançado]

## [2.2.0] — 2026-12-29

### Adicionado
- Módulo `OGV.microphone` e permissão `microphone`: o console escuta e entrega ao jogo só `{ level, voice, peak }`. O áudio nunca sai da página do console.

### Segurança
- O sandbox não oferece mais WebRTC nem aceita `iframe`, `object` e `embed` criados pelo jogo. `connect-src` não cobria o WebRTC, e um jogo conseguia mandar dados para fora por ele.

## [2.1.0] — 2026-12-28

### Alterado
- Limite máximo de pacotes `.ogv` aumentado para **200 MiB compactados** (600 MiB descompactados e 100 MiB por arquivo) para suportar jogos grandes.

## [2.0.1] — 2026-12-26

### Corrigido
- Instalação global: o comando documentado, `npm install -g github:…`, deixa a CLI quebrada em versões recentes do npm. O manual, o site e as skills agora usam o arquivo da release, com endereço fixo em `releases/latest/download/ogv-sdk.tgz`.
- `npm test` roda no Windows com Node 20.

## [2.0.0] — 2026-12-26

### Adicionado
- `ogv login`, `logout` e `whoami`: conecta o computador à conta pelo navegador, sem copiar tokens.
- `ogv keys`: cria, importa (JSON do OGV, PEM, JWK, OpenSSH sem senha), escolhe, verifica, registra, troca, aposenta e revoga chaves. No computador, a chave pode ter senha; na conta, a cópia é sempre cifrada antes do envio.
- `ogv publish`: testa, empacota, assina, envia, confere e, com confirmação, submete. Repetir o comando continua do ponto em que parou.
- `ogv dev`: abre o jogo no mesmo sandbox do console, com recarga e simulação de pausa, controle, som, permissões e tamanhos de tela.
- `ogv doctor`, `explain`, `bump`, `media` e `skills install`.
- `ogv init --template canvas|platformer|puzzle|webgl|app`.
- Kit de jogo em `@brnalemusic/ogv-sdk/kit` e no arquivo único `browser/ogv-kit.js`.
- `@brnalemusic/ogv-sdk/testing`: roda a sessão real do console em Node, para testes automáticos.
- `ogv test` aponta imports relativos, mídias por caminho relativo e formulários, que não funcionam dentro do console.
- Manual novo em `docs/`, dividido em trilhas: tutorial completo, guia do kit com receitas, chaves, publicação, FAQ, solução de problemas e índice de erros gerado do catálogo. Os exemplos são executados nos testes.
- `openTestGame`, em `@brnalemusic/ogv-sdk/testing`: abre a pasta de um jogo em Canvas 2D e joga em Node, com teclado, controle, toque, pausa e permissão recusada. Um minuto de partida leva menos de um segundo.
- As 12 skills foram reescritas, e há quatro novas: `ogv-kit`, `ogv-game-recipes`, `ogv-signing` e `ogv-debugging`. Cada uma traz contrato, fluxo, erros comuns, aceite e os arquivos de apoio que cita. Todo o código delas roda nos testes.
- Os modelos trazem um `package.json`, para o npm nunca instalar na pasta de cima, e um `.ogvignore` que o deixa fora do pacote, com `tests/`.

### Alterado
- Assinatura v2: pode ser feita antes do envio e continua válida se o canal mudar. As assinaturas v1 seguem aceitas.
- Pacotes de até 50 MB são enviados em partes, com retomada. Servidores antigos continuam no envio único.
- **Pode exigir mudanças:** `ogv init` não substitui mais arquivos existentes. Use `--force`.
- **Pode exigir mudanças:** `ogv test` falha se um módulo da entrada importar outro arquivo por caminho relativo.
- **Pode exigir mudanças:** `ogv release sign` sem identidade de release gera assinatura v2. O `keyId` é sempre `ogvkey_` mais o início do fingerprint, mesmo em chaves criadas com `--prefix`.
- `.claude`, `.agents`, `.cursor`, `.github` e `.vscode` não entram no pacote.

## [1.1.4] — 2026-12-26

### Segurança
- Chaves privadas e tokens de CI dentro do projeto bloqueiam `validate`, `build`, `test`, `pack` e `release create`. Antes, uma chave criada na pasta do jogo podia ser incluída no `.ogv`. **Se você executou `ogv release keygen` dentro de um projeto, confira seus pacotes com `ogv inspect` e revogue a chave se ela aparecer.**
- `ogv release keygen` sem `--out` salva a chave em `~/.ogv/keys`, e não mais na pasta atual.

### Corrigido
- No Windows, a CLI podia encerrar com `UV_HANDLE_CLOSING` depois de concluir uma operação remota, como `release sign --upload`.
- `release submit` sem `--channel` mantém o canal do rascunho. Antes, enviava `stable` e invalidava a assinatura de releases beta e alpha.
- Arquivos `.ogv.release.json`, `.ogv.sig.json` e `.env` não entram mais no pacote; repetir `release create` gera o mesmo SHA-256.
- Opções como `--local` e `--upload` não consomem mais o argumento seguinte.
- `ogv test` reconhece `lifecycle.ready()` no template e com encadeamento opcional; o README do template usa os comandos da CLI pública.

### Adicionado
- `.ogvignore` para excluir arquivos do pacote.

### Alterado
- Opções desconhecidas ou sem valor agora geram erro, com sugestão, em vez de serem ignoradas.
- `ogv <comando> --help` mostra a ajuda sem executar o comando.

## [1.1.3] — 2026-12-22

### Corrigido
- Assinaturas Ed25519 de release usam o SHA-256 do manifesto JSON canônico, evitando divergências quando o Firestore reordena campos.
- Verificação e retentativas preservam assinaturas legadas válidas do pacote original sem aceitar metadados ou chaves divergentes.
- Documentação/skill de publicação atualizadas em conjunto com o backend do Vespera.

## [1.1.0] — 2026-12-22

### Adicionado
- Upload de releases assinado com Ed25519 via `ogv release create --key` ou `--sign` com `OGV_SIGNING_KEY`, usando os metadados atribuídos pelo servidor.
- `ogv release verify`: verificação do pacote, assinatura persistida e fingerprint esperado, sem acesso à chave privada.
- `ogv release status`: feedback administrativo, status legível e histórico de revisão; suporte a JSON para automação.

### Segurança e documentação
- Confirmação da assinatura persistida, rejeição de divergências e credenciais no pacote, proteção contra sobrescrita de chaves e redirecionamentos HTTP.
- Skills de publicação, segurança e testes atualizadas; mantém revisão administrativa e registro da chave pública no Portal.

## [1.0.2] — 2026-12-22

### Documentação

- 24 guias para criação, formato `.ogv`, SDK, controles, mídia, Studio, API HTTP, revisão, distribuição e diagnóstico.
- Fluxo de CI/CD atualizado: registre o rascunho, use a identidade atribuída ao assinar, anexe a assinatura e submeta separadamente.
- 12 skills objetivas para agentes, com critérios de aceite e links para a documentação detalhada.

## [1.0.1] — 2026-12-22

### Adicionado
- **Logo oficial do Open Gaming Vespera (`site/ogv-logo.svg` e `site/ogv-logo.png`):** adicionada ao favicon, barra superior, hero e rodapé do site do SDK e ao topo do `README.md`.

## [1.0.0] — 2026-12-22

### Estável (saída de beta)
- **@brnalemusic/ogv-sdk agora é estável (`1.0.0`).** O console Open Gaming Vespera permanece em fase beta.
- APIs do SDK (`window.OGV`), CLI global (`ogv`), formato `.ogv` v1, validação obrigatória de PNGs (`1:1`, `16:9`, `21:9`), Release Management, assinatura Ed25519 e skills (incluindo `ogv-media`) promovidos para versão estável.
- Documentação (`README.md`, `GETTING_STARTED.md`, `OGV_FORMAT_SPEC.md`, `SDK_REFERENCE.md`) e site atualizados para refletir o status estável do SDK e beta do console.

## [0.3.1-beta.1] — 2026-12-22

### Adicionado
- **Nova skill `ogv-media` (`skills/ogv-media/SKILL.md`):** guia completo para IAs e criadores gerarem, dimensionarem, validarem e empacotarem automaticamente imagens PNG obrigatórias da Loja (`icon.png` `1:1`, `cover.png` `16:9`, `banner.png` `21:9` e `screenshots[]` `16:9`), cobrindo **IA de geração de imagens**, **capturas programáticas** (Playwright) e **geração procedural** (`createProceduralOgvPng` / Pillow).

### Corrigido
- `examples/ogv-dodge/manifest.json`: `ageRating` atualizado de `"E"` para `"L"` (valor válido na especificação OGV).

## [0.3.0-beta.1] — 2026-12-22

### Alterado (quebra compatibilidade de assets em pacotes `.ogv`)
- **Imagens obrigatórias da Loja em PNG (`assets/`):** todo pacote `.ogv` agora exige `icons.default` (`1:1`, mín. `256×256`, rec. `512×512`), `covers.landscape` (`16:9`, mín. `640×360`, rec. `1280×720`) e `covers.banner` (`21:9`, mín. `1050×450`, rec. `1680×720`) em **PNG real** dentro da pasta `assets/`. Capturas opcionais (`screenshots[]`), `icons.maskable` e `covers.portrait` também exigem PNG em `assets/`.
- **Validação binária e de aspect-ratio (`src/format/media.ts`):** validação de assinatura PNG, chunks `IHDR`/`IDAT`/`IEND`, resolução mínima/máxima e tolerância de proporção. Pacotes sem imagens válidas são recusados por `ogv validate`, `ogv build`, `ogv test`, `ogv pack`, `ogv inspect`, OGV Studio e API de upload.
- **Gerador procedural PNG zero-dep:** `createProceduralOgvPng` gera PNGs reais (`icon`, `cover`, `banner`) compatíveis com Node.js e Browser, usado por `ogv init` (`createProjectTemplate`).
- **Relatório de mídia (`mediaReport`)** adicionado a `OgvPackageInspection` e check `store-media` adicionado ao `ogv test`.
- **Exemplos de referência atualizados:** todos os 7 exemplos em `examples/` e `examples/dist/` (`site/downloads/examples/`) agora incluem `icon.png`, `cover.png` e `banner.png` reais.
- **Documentação e skills atualizadas:** `docs/OGV_FORMAT_SPEC.md`, `docs/GETTING_STARTED.md`, `README.md` e skills `ogv-development`, `ogv-packaging` e `ogv-publishing`.

## [0.2.0-beta.1] — 2026-12-22

### Adicionado
- **Release Management completo**: suporte a canais independentes (`stable`, `beta`, `alpha`), promoção hash-idêntica, staged rollout determinístico via SHA-256 (`1%`–`100%`), metadados de distribuição assinados, RBAC e transferência segura de propriedade.
- **SemVer 2.0.0 estrito** (`@brnalemusic/ogv-sdk/semver`): `parseSemver`, `compareSemverStrict`, `sortSemverAsc/Desc`, `assertVersionStrictlyGreater` e `suggestNextVersion`.
- **Infraestrutura criptográfica Ed25519 zero-dep** (`@brnalemusic/ogv-sdk/trust`): `generateEd25519KeyPair`, `signReleaseArtifact`, `verifyReleaseDeveloperSignature`, `countersignReleaseArtifact`, `verifyAuthorityCountersignature`, `signDistributionMetadata`, `verifySignedDistributionMetadata` e `validateRollbackEligibility`.
- **Analisador diferencial** (`@brnalemusic/ogv-sdk/diff`): `compareOgvPackages` detectando alterações de arquivos/hashes, manifesto, entrypoint, dependências, APIs, comunicação, schema de storage e alertas de segurança.
- **Motor de staged rollout** (`@brnalemusic/ogv-sdk/rollout`): atribuição determinística de coortes sem fingerprinting invasivo.
- **Contratos de migração de saves no SDK (`OGV.saves.*`)**: `getSchemaVersion`, `setSchemaVersion`, `createBackup`, `listBackups`, `restoreBackup` e `migrate` com backup automático e rollback em falha (também no `browser/ogv-sdk.js`).
- **Novos campos opcionais no manifesto v1**: `storageSchemaVersion` e `minCompatibleSaveVersion`.
- **CLI `ogv release *`**: `keygen`, `create`, `validate [--base]`, `sign [--upload]`, `submit`, `status`, `history`, `cancel`, `promote` e `rollout` com tokens CI/CD de escopo restrito (`OGV_TOKEN`), `Idempotency-Key` e suporte a `--flag=value`.
- **Exemplos de referência v0.2.0**: `ogv-snake-v2` (`ogv-snake-0.2.0.ogv`) e `ogv-notes-v2` (`ogv-notes-0.2.0.ogv`) com migração real de schema v1 → v2.

## [0.1.0-beta.1] — 2026-12-22

### Adicionado
- Primeira release pública do **OGV SDK** (`@brnalemusic/ogv-sdk`) fora do monorepo do Vespera.
- CLI global `ogv` sem dependências de runtime: `init`, `validate`, `build`, `test`, `pack`, `inspect`, `version`, `update`, `help`.
- Controle centralizado de versão via arquivo único `VERSION` + `scripts/sync-version.mjs`.
- Verificação e auto-update via GitHub Releases (`ogv update [--check] [--force]`).
- Validador e tester estático (`ogv test`) checando referências locais/externas, padrões inseguros e round-trip `.ogv`.
- Documentação pública (`docs/`), 11 skills oficiais (`skills/`) e 5 pacotes `.ogv` de referência (`examples/`).
- Landing page minimalista para desenvolvedores publicada no GitHub Pages (`site/`).
- Workflows de GitHub Actions: CI, Pages e Release + publicação no GitHub Packages.
