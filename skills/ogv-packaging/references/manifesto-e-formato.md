# Manifesto e formato .ogv

Um `.ogv` é um ZIP com `manifest.json` na raiz. `ogv init` cria um manifesto pronto, e `ogv pack` cuida do formato.

## Exemplo completo

```json
{
  "schemaVersion": 1,
  "id": "seu-estudio.farol",
  "name": "Farol",
  "description": "Proteja o farol de uma chuva de meteoros que não para de acelerar.",
  "version": "0.1.0",
  "developer": { "id": "seu-estudio", "name": "Seu Estúdio" },
  "type": "game",
  "entry": "index.html",
  "minRuntimeVersion": "0.1.0",
  "sdkVersion": "2.0.0",
  "inputMethods": ["keyboard", "mouse", "gamepad", "touch"],
  "orientations": ["any"],
  "permissions": ["storage"],
  "icons": { "default": "assets/icon.png" },
  "covers": { "landscape": "assets/cover.png", "banner": "assets/banner.png" },
  "offlineCompatible": true,
  "categories": ["Arcade"],
  "publish": { "releaseNotes": "Primeira versão.", "tags": ["meteoros"], "ageRating": "L" }
}
```

## Campos obrigatórios

| Campo | Regra |
| --- | --- |
| `schemaVersion` | Sempre `1` |
| `id` | 3 a 64 caracteres: `a-z`, `0-9`, ponto, hífen e `_`. Começa com letra ou número. **Não muda depois** |
| `name` | 2 a 80 caracteres |
| `description` | 10 a 2.000 caracteres |
| `version` | [SemVer](https://chatvespera.vercel.app/ogv/docs/operar/versoes), sem `v` |
| `developer` | `id` (2 a 64) e `name` (2 a 80). `url` HTTPS é opcional |
| `type` | `game` ou `application` |
| `entry` | O arquivo `.html` que abre o jogo |
| `minRuntimeVersion` | Runtime mínimo do console. Não é a versão da CLI |
| `sdkVersion` | Versão do SDK usada para criar o jogo. Só informa; `ogv init` preenche |
| `inputMethods` | Um ou mais: `keyboard`, `mouse`, `gamepad`, `touch` |
| `orientations` | Um ou mais: `any`, `landscape`, `portrait`. `any` já inclui as outras |
| `permissions` | Lista de [permissões](https://chatvespera.vercel.app/ogv/docs/referencia/seguranca#permissões), ou `[]` |
| `icons.default` | [PNG 1:1](https://chatvespera.vercel.app/ogv/docs/publicar/imagens-da-loja) |
| `covers.landscape`, `covers.banner` | [PNG 16:9 e 21:9](https://chatvespera.vercel.app/ogv/docs/publicar/imagens-da-loja) |
| `offlineCompatible` | `true` ou `false`. Não libera a internet |

## Campos opcionais

| Campo | Regra |
| --- | --- |
| `icons.maskable`, `covers.portrait` | PNG 1:1 e 3:4 |
| `screenshots` | Até 10 PNG |
| `categories` | Até 5, com 32 caracteres cada |
| `graphics` | `canvas2d`, `webgl`, `webgpu`, `wasm` e `minFpsTarget` (15 a 240). Só informa |
| `storageSchemaVersion` | [Formato dos saves](https://chatvespera.vercel.app/ogv/docs/construir/saves#mudar-o-formato): 1 a 10.000 |
| `minCompatibleSaveVersion` | Formato mais antigo que o jogo ainda lê |
| `publish.releaseNotes` | Até 2.000 caracteres |
| `publish.tags` | Até 12, com 24 caracteres cada |
| `publish.ageRating` | `L`, `10`, `12`, `14`, `16` ou `18` |
| `publish.license` | Até 64 caracteres |
| `publish.pricingTier` | Só `free` |

Campos desconhecidos são ignorados.

## Limites do pacote

| Limite | Valor |
| --- | --- |
| Compactado | 200 MiB |
| Descompactado | 600 MiB |
| Um arquivo | 100 MiB |
| Arquivos | 2.000 |
| Compressão | 100 para 1 |
| Caminho | 256 caracteres |

Caminhos usam `/` e não podem ser absolutos nem conter `..`. Executáveis, links simbólicos e entradas cifradas são recusados.

## Integridade

O SHA-256 do arquivo inteiro identifica o pacote. É ele que a assinatura, a revisão e o download conferem. Mudar um byte cria outro pacote.

A assinatura também inclui o hash do manifesto: o SHA-256 do JSON normalizado, com as chaves em ordem alfabética. A CLI calcula os dois.

## Ler um pacote por código

```js
import { readFile } from 'node:fs/promises';
import { inspectOgvPackage } from '@brnalemusic/ogv-sdk/format';

const report = await inspectOgvPackage(await readFile('farol-0.1.0.ogv'));
if (!report.valid) throw new Error(JSON.stringify(report.errors));
console.log(report.manifest.id, report.sha256, report.securityAlerts);
```

O mesmo módulo exporta `validateOgvManifest`, `buildProject`, `packProject` e as funções de imagem e ZIP. `valid: true` não dispensa olhar `securityAlerts`.
