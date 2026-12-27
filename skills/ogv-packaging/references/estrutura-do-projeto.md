# Estrutura do projeto

```text
meu-jogo/
├── manifest.json      quem é o jogo e do que ele precisa
├── index.html         a página que o console abre
├── main.js
├── styles.css
├── vendor/            bibliotecas, como o kit
└── assets/            imagens da Loja e arquivos do jogo
```

Só `manifest.json` e o HTML indicado em `entry` são obrigatórios, além das [imagens da Loja](https://chatvespera.vercel.app/ogv/docs/publicar/imagens-da-loja). O resto da organização é sua.

## Como o console abre a página

O console não é um servidor de arquivos. Ele lê o HTML de entrada e **embute** nele os scripts e estilos locais que encontrar. Os outros arquivos ficam disponíveis pela API.

| No HTML | Funciona? |
| --- | --- |
| `<script src="./main.js"></script>` | Sim |
| `<link rel="stylesheet" href="./styles.css">` | Sim |
| `<script type="module" src="./main.js">` sem imports relativos | Sim |
| `import './outro.js'` dentro de um módulo | **Não** |
| `<img src="./assets/foto.png">` ou `url(./fundo.png)` no CSS | **Não** |
| `<script src="https://…">` | **Não** |

## Sem bundler

Use vários scripts comuns, na ordem em que dependem uns dos outros. Eles dividem o mesmo escopo global.

```html
<script src="./vendor/ogv-kit.js"></script>
<script src="./levels.js"></script>
<script src="./main.js"></script>
```

## Com bundler

Para TypeScript, npm ou módulos, gere um único arquivo e empacote a pasta de saída. Com esbuild:

```bash
npm install --save-dev esbuild github:brnalemusic/ogv-sdk
npx esbuild src/main.ts --bundle --format=iife --minify --outfile=dist/main.js
```

A pasta `dist/` precisa ter também `manifest.json`, `index.html` e `assets/`. Aponte os comandos para ela:

```bash
ogv dev dist
ogv publish dist
```

No Vite, use `base: './'`, desative a divisão em pedaços (`build.rollupOptions.output.inlineDynamicImports`) e confira que o HTML final aponta para caminhos relativos.

Os tipos de `window.OGV` vêm do pacote:

```ts
import type { OgvSdk } from '@brnalemusic/ogv-sdk/sdk';

declare global {
  interface Window {
    OGV?: OgvSdk;
  }
}
```

## Bibliotecas

Baixe a versão para navegador, em um arquivo só, e coloque em `vendor/`. Three.js, Phaser e PixiJS funcionam assim ou pelo bundler. Três cuidados:

- carregadores que recebem uma URL precisam de [`getAssetUrl`](https://chatvespera.vercel.app/ogv/docs/construir/arquivos-e-audio);
- recursos que usam `eval` ou `new Function` são bloqueados;
- decodificadores em Web Worker ou WebAssembly costumam buscar arquivos por URL. Prefira a versão embutida.

Engines que exportam para a web, como Godot e Unity, geram vários arquivos carregados por URL e normalmente precisam de adaptação. Teste com `ogv dev` antes de planejar em torno delas.

## O que entra no pacote

Tudo na pasta, menos `node_modules`, pastas de ferramentas (`.git`, `.github`, `.vscode`, `.claude`, `.agents`, `.cursor`), arquivos `.env`, pacotes `.ogv` e saídas da CLI.

Exclua o que é seu com um `.ogvignore` na raiz:

```text
*.psd
/rascunhos/
docs/**/*.md
!docs/LEIA.md
```

O `.gitignore` não é usado, porque muitas vezes ele ignora justamente a pasta gerada pelo bundler.

> [!WARNING]
> Chaves privadas e tokens dentro da pasta interrompem o empacotamento. Mova o arquivo para fora em vez de ignorá-lo.
