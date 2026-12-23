# Formato `.ogv` e manifesto v1

Um `.ogv` é um ZIP de arquivos web autocontidos, com `manifest.json` UTF-8 na raiz. O MIME usado na distribuição é `application/vnd.vespera.ogv+zip`. O formato define o conteúdo do artefato; registros de revisão, assinatura do desenvolvedor e metadados de distribuição são contratos separados.

## Manifesto mínimo executável

Os caminhos abaixo são relativos à raiz do ZIP e os arquivos precisam existir. `minRuntimeVersion` indica o Runtime exigido; não copie para ele a versão npm do SDK.

```json
{
  "schemaVersion": 1,
  "id": "meu-estudio.meu-jogo",
  "name": "Meu Jogo",
  "description": "Um jogo de exploração com três fases.",
  "version": "0.1.0",
  "developer": { "id": "meu-estudio", "name": "Meu Estúdio" },
  "type": "game",
  "entry": "index.html",
  "minRuntimeVersion": "0.1.0",
  "sdkVersion": "0.1.0",
  "inputMethods": ["keyboard", "mouse", "gamepad", "touch"],
  "orientations": ["any"],
  "permissions": [],
  "icons": { "default": "assets/icon.png" },
  "covers": {
    "landscape": "assets/cover.png",
    "banner": "assets/banner.png"
  },
  "offlineCompatible": true
}
```

## Contrato dos campos

| Campo | Validação e impacto |
| --- | --- |
| `schemaVersion` | Número `1`. Outros valores são rejeitados. |
| `id` | 3–64 caracteres de `[a-z0-9._-]`, começando por letra minúscula ou dígito. Deve coincidir com o `packageId` do app de destino. |
| `name`, `description` | Respectivamente 2–80 e 10–2000 caracteres após trim. |
| `developer` | Objeto com `id` de 2–64 e `name` de 2–80 caracteres; `url` HTTPS opcional. Descreve autoria, sem conceder acesso no Portal. |
| `version` | SemVer estrito sem prefixo `v`; observe a [precedência e a imutabilidade](VERSIONING_SPEC.md). |
| `type` | `game` ou `application`. |
| `entry` | Caminho seguro para um arquivo `.html`; mantenha-o na raiz para um modelo de resolução simples. |
| `minRuntimeVersion`, `sdkVersion` | Strings SemVer. A compatibilidade do pacote compara o Runtime atual com `minRuntimeVersion`; `sdkVersion` descreve o SDK alvo. |
| `inputMethods` | Lista não vazia: `keyboard`, `mouse`, `gamepad`, `touch`. Declare e teste as modalidades que o título usa. |
| `orientations` | Lista não vazia: `any`, `landscape`, `portrait`. É declaração de suporte, não garantia de bloqueio da orientação pelo navegador. |
| `permissions` | Lista, inclusive `[]`. Valores: `storage`, `audio`, `gamepad`, `keyboard`, `notifications`, `fullscreen`, `achievements`, `clipboard-write`. Veja quais métodos são protegidos na [referência do SDK](SDK_REFERENCE.md). |
| `icons`, `covers` | `icons.default`, `covers.landscape` e `covers.banner` obrigatórios; `icons.maskable`, `covers.portrait` opcionais. Todos referenciam PNG em `assets/`. |
| `offlineCompatible` | Booleano obrigatório. Não habilita rede quando `false` e não instala o console como PWA. |
| `screenshots` | Lista opcional de caminhos PNG; os primeiros 10 entram no manifesto validado. |
| `categories` | Opcional; até 5 strings não vazias, de até 32 caracteres após normalização. |
| `graphics` | Opcional: `canvas2d`, `webgl`, `webgpu`, `wasm` booleanos, `minFpsTarget` numérico arredondado à faixa 15–240. Descrever uma capacidade não garante suporte de hardware. |
| `storageSchemaVersion`, `minCompatibleSaveVersion` | Opcionais: inteiro de 1–10000 para o schema, e mínimo entre 1 e o schema declarado (ou 1 quando omitido). Veja [migração de saves](SAVE_MIGRATION.md). |
| `publish` | Opcional: `pricingTier: "free"` é o único aceito; `license` até 64 caracteres; `releaseNotes` até 2000; `tags` até 12 de até 24 caracteres; `ageRating`: `"L"`, `"10"`, `"12"`, `"14"`, `"16"`, `"18"`. |

Campos desconhecidos não fazem parte do manifesto normalizado. A validação pode emitir avisos (por exemplo, jogo sem `gamepad` ou título sem `touch`); separar avisos de erros ajuda a corrigir o artefato certo.

## ZIP, integridade e limites

| Limite | Valor |
| --- | ---: |
| Arquivo comprimido | 50 MiB |
| Total descomprimido | 150 MiB |
| Entrada individual | 30 MiB |
| Entradas | 2.000 |
| Taxa de compressão | 100:1 |
| Caminho | 256 caracteres |

- Caminhos com `/` como separador; sem caminho absoluto, drive Windows, `\`, segmentos vazios, `.` no meio do caminho, `..` ou caracteres de controle. Um `./` inicial é normalizado.
- O leitor aceita entradas armazenadas ou Deflate; rejeita entradas duplicadas, symlinks, criptografia e executáveis/extensões nativas bloqueadas.
- CRC-32 verifica cada entrada; SHA-256 identifica os bytes do arquivo inteiro. Um SHA-256 de arquivo inspecionado não implica aprovação nem autoria. Preserve os bytes exatos entre teste, assinatura e entrega.
- O empacotador ordena entradas, fixa timestamps e pode optar por armazenar sem compressão. Reproduza builds com a mesma versão da ferramenta, os mesmos arquivos e o mesmo ambiente; não conte com um ZIP recriado por outra ferramenta ter o mesmo hash.
- Os limites acima são do formato. O proxy, o host ou a cota do navegador podem impor limites menores em uploads e instalações.

## Compatibilidade com o Runtime

`buildProject()` valida o mapa de arquivos e referências HTML reconhecidas. Não transpila TypeScript, não resolve imports npm e não executa o app. Se usar um bundler, produza uma pasta de distribuição estática antes de `ogv pack` e inclua nela o manifesto e a mídia. Consulte [segurança do Runtime](RUNTIME_SECURITY.md) para resolução de assets, CSP e permissões.

`inspectOgvPackage()` retorna manifesto normalizado, SHA-256, lista de arquivos, diagnósticos, alertas, compatibilidade e `mediaReport`. `valid: true` não substitui a análise de `securityAlerts`, o teste no console ou a revisão.

## Uso programático

```js
import { readFile } from 'node:fs/promises';
import { inspectOgvPackage } from '@brnalemusic/ogv-sdk/format';

const report = await inspectOgvPackage(await readFile('./dist/meu-jogo-0.1.0.ogv'));
if (!report.valid || report.securityAlerts.some((alert) => alert.severity === 'critical')) {
  throw new Error(JSON.stringify(report.errors.length ? report.errors : report.securityAlerts));
}
console.log(report.manifest.id, report.manifest.version, report.sha256);
```

O ponto de entrada `@brnalemusic/ogv-sdk/format` também exporta `validateOgvManifest`, `validateProjectFiles`, `buildProject`, `packProject`, `createZipArchive`, `extractZipArchive` e as funções de mídia.

### Hash do manifesto em assinaturas

Para novas assinaturas, `manifestSha256` é o SHA-256 da representação JSON canônica, em UTF-8, do manifesto normalizado obtido pela inspeção do pacote (chaves de objetos ordenadas recursivamente; arrays preservam sua ordem). O digest do manifesto não substitui `packageSha256`, que identifica os bytes exatos do .ogv. Consulte [Release Management](RELEASE_MANAGEMENT.md) para a verificação de assinaturas antigas.
