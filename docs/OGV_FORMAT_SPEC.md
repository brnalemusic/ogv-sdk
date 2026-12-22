# Especificação do Formato `.ogv` (Schema v1)

> **Versão:** `0.2.0-beta.1` · **Extensão:** `.ogv` · **Container:** PKZIP (Store / Deflate, UTF-8)

## 1. Visão Geral

Um pacote `.ogv` é um arquivo ZIP determinístico contendo um jogo ou aplicativo web autocontido pronto para execução isolada no **OGV Runtime**. Não há dependência do OGV Studio: qualquer desenvolvedor pode criar um `.ogv` manualmente ou usando a CLI oficial (`npm run ogv`).

## 2. Estrutura Mínima

```text
meu-jogo/
├── manifest.json       # Obrigatório na raiz
├── index.html          # Arquivo de entrada declarado em manifest.entry
├── styles.css
├── main.js
└── assets/
    ├── icon.svg        # Obrigatório (manifest.icons.default)
    └── cover.svg       # Obrigatório (manifest.covers.landscape)
```

Tipos de arquivo suportados: `.html`, `.css`, `.js`, `.mjs`, `.json`, `.wasm`, `.svg`, `.png`, `.jpg`, `.jpeg`, `.webp`, `.gif`, `.wav`, `.mp3`, `.ogg`, `.m4a`, `.webm`, `.mp4`, `.woff2`, `.ttf`, `.glb`, `.gltf`, `.glsl`, `.wgsl`, `.txt`, `.md`.

Extensões proibidas (bloqueadas com erro crítico): `.exe`, `.dll`, `.so`, `.dylib`, `.bat`, `.cmd`, `.ps1`, `.sh`, `.msi`, `.apk`, `.ipa`, `.dmg`, `.pkg`, `.deb`, `.rpm`.

## 3. Especificação do `manifest.json` (`schemaVersion: 1`)

| Campo | Tipo | Obrigatório | Descrição |
|-------|------|-------------|-----------|
| `schemaVersion` | `1` | Sim | Versão do schema do manifesto |
| `id` | `string` | Sim | Identificador único (`3–64`, `[a-z0-9._-]`) |
| `name` | `string` | Sim | Nome de exibição (`2–80` caracteres) |
| `description` | `string` | Sim | Descrição clara (`10–2000` caracteres) |
| `version` | `string` | Sim | Versão SemVer (`X.Y.Z` ou `X.Y.Z-prerelease`) |
| `developer` | `{ id, name, url? }` | Sim | Dados do desenvolvedor (`url` opcional HTTPS) |
| `type` | `'game' \| 'application'` | Sim | Entidade de primeira classe |
| `entry` | `string` | Sim | Caminho relativo `.html` (ex.: `index.html`) |
| `minRuntimeVersion` | `string` | Sim | Versão SemVer mínima do OGV Runtime (`"0.1.0"`) |
| `sdkVersion` | `string` | Sim | Versão SemVer do OGV SDK (`"0.1.0"`) |
| `inputMethods` | `string[]` | Sim | Lista não vazia de `keyboard`, `mouse`, `gamepad`, `touch` |
| `orientations` | `string[]` | Sim | Lista não vazia de `any`, `landscape`, `portrait` |
| `permissions` | `string[]` | Sim | Permissões solicitadas (pode ser `[]`) |
| `icons` | `{ default, maskable? }` | Sim | Caminhos relativos dos ícones |
| `covers` | `{ landscape, portrait? }` | Sim | Caminhos relativos das capas |
| `offlineCompatible` | `boolean` | Sim | Indica suporte completo offline |
| `storageSchemaVersion` | `number` | Não | Inteiro `1–10000` indicando a versão do schema de saves/storage |
| `minCompatibleSaveVersion` | `number` | Não | Inteiro `1..storageSchemaVersion` indicando a menor versão de save compatível |
| `graphics` | `object` | Não | `{ webgl?, webgpu?, canvas2d?, wasm?, minFpsTarget? }` |
| `categories` | `string[]` | Não | Até 5 categorias |
| `screenshots` | `string[]` | Não | Até 10 caminhos relativos de capturas |
| `publish` | `object` | Não | `{ license?, tags?, ageRating?: 'L' \| '10' \| '12' \| '14' \| '16' \| '18', releaseNotes?, pricingTier: 'free' }` |

### Dimensões recomendadas de assets
- `icons.default` (e `icons.maskable`): proporção `1:1` (ex.: `256×256` ou `512×512` em SVG/PNG).
- `covers.landscape`: proporção `16:9` (ex.: `1280×720` em SVG/PNG/WebP).
- `covers.portrait` (opcional): proporção `3:4` (ex.: `720×960`).

### Diretórios ignorados automaticamente pelo CLI (`ogv pack`)
O comando `ogv pack` ignora `node_modules`, `.git`, `.ogv-build` e arquivos `*.ogv` já existentes na raiz.

### Permissões válidas
`storage`, `audio`, `gamepad`, `keyboard`, `notifications`, `fullscreen`, `achievements`, `clipboard-write`.

## 4. Limites de Segurança e Anti-ZIP Bomb

| Limite | Valor |
|--------|-------|
| Tamanho comprimido máximo | `50 MiB` |
| Tamanho total descomprimido máximo | `150 MiB` |
| Tamanho máximo por arquivo | `30 MiB` |
| Máximo de entradas no arquivo | `2000` |
| Razão máxima de compressão | `100:1` |
| Comprimento máximo de caminho | `256` caracteres |

### Regras de integridade
- Caminhos normalizados (proibidos `..`, `/`, `\`, letras de drive `C:`, bytes nulos e caracteres de controle).
- Rejeição automática de links simbólicos UNIX, entradas encriptadas e entradas duplicadas.
- Verificação CRC-32 por entrada.
- Timestamp DOS fixo (`1980-01-01`) e ordenação alfabética das entradas para **hash SHA-256 determinístico**.
- Verificação de compatibilidade SemVer 2.0.0 estrita (`runtimeVersion >= minRuntimeVersion`; sem comparação lexicográfica simples).

## 5. Assinatura Ed25519 e Análise Diferencial

Releases oficiais são vinculadas à identidade permanente do aplicativo (`internalId` + `packageId`) e ao hash SHA-256 imutável do artefato:
- **Assinatura do desenvolvedor (Ed25519)**: gerada localmente com `ogv release keygen` / `ogv release sign` sobre o payload canônico (`type: 'ogv.release.signature.v1'`, `appInternalId`, `packageId`, `version`, `releaseNumber`, `channel`, `packageSha256`, `manifestSha256`, `developerKeyId`).
- **Contrassinatura da OGV Trust Authority**: adicionada apenas após revisão administrativa aprovada.
- **Análise diferencial (`compareOgvPackages`)**: compara arquivos/hashes, manifesto, entrypoint, dependências, APIs, comunicação, schema de storage e alertas de segurança em relação à versão aprovada anterior. Complementa (nunca substitui) a inspeção integral do novo pacote.

## 6. Empacotamento e Release via CLI

```bash
ogv init ./meu-jogo --id meu-jogo --name "Meu Jogo" --type game --developer "Seu Nome"
ogv validate ./meu-jogo
ogv build ./meu-jogo --out ./meu-jogo/.ogv-build
ogv pack ./meu-jogo --out ./dist/meu-jogo-0.2.0.ogv
ogv inspect ./dist/meu-jogo-0.2.0.ogv
ogv release validate ./dist/meu-jogo-0.2.0.ogv --base ./dist/meu-jogo-0.1.0.ogv
```
