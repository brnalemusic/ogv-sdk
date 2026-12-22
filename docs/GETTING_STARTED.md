# Do zero ao primeiro pacote `.ogv`

Este tutorial cria um jogo com a CLI pública, verifica o pacote e o abre em Modo Dev no console. Para um aplicativo, use `--type application` e siga exatamente o mesmo fluxo.

## 1. Instalar e criar

Use Node.js 20 ou superior. Para projetos em equipe, fixe uma tag publicada no CI e confirme o executável com `ogv version`.

```bash
npm install -g github:brnalemusic/ogv-sdk
ogv version
ogv init ./meu-jogo --id meu-jogo --name "Meu Jogo" --type game --developer "Meu Estúdio"
```

Escolha uma pasta nova: `init` grava os arquivos do template. Em um checkout do Vespera existe também `npm run ogv -- ...`, uma CLI interna. Este guia usa `ogv`, pois inclui os comandos `test` e `release` do SDK público.

```text
meu-jogo/
├── manifest.json
├── index.html
├── main.js
├── styles.css
└── assets/
    ├── icon.png
    ├── cover.png
    └── banner.png
```

Mantenha o `id` estável e use caminhos relativos. O scaffold gera imagens PNG de partida; substitua-as por arte do título quando preparar a página da Loja. Consulte o [formato](OGV_FORMAT_SPEC.md) e os [requisitos de mídia](STORE_MEDIA.md).

## 2. Renderizar e sinalizar prontidão

O Runtime injeta `window.OGV` antes do código do título. Para testar um primeiro frame, mantenha o link relativo para `main.js` após o conteúdo do `body`. Por exemplo:

```html
<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <title>Meu Jogo</title>
    <link rel="stylesheet" href="./styles.css">
  </head>
  <body>
    <main><h1>Meu Jogo</h1><p id="status">Preparando…</p></main>
    <script src="./main.js"></script>
  </body>
</html>
```

```js
const status = document.querySelector('#status');
status.textContent = 'Pronto para jogar';

if (window.OGV) {
  window.OGV.lifecycle.ready().catch((error) => {
    status.textContent = `Não foi possível inicializar: ${error.message}`;
  });
}
```

O exemplo não precisa de permissões. Ao adicionar recursos como saves, declare a permissão usada no manifesto e trate sua recusa. Dentro do pacote, prefira um bundle JavaScript autocontido a imports de módulos que dependam de um servidor. Empacote fontes, imagens e som; o sandbox bloqueia CDNs.

## 3. Validar, testar e inspecionar

Na pasta que contém `meu-jogo/`:

```bash
ogv validate ./meu-jogo
ogv build ./meu-jogo
ogv test ./meu-jogo
ogv pack ./meu-jogo --out ./dist/meu-jogo-0.1.0.ogv
ogv inspect ./dist/meu-jogo-0.1.0.ogv
```

`build` prepara `.ogv-build/`; `pack` também executa a etapa de build. Mantenha a saída final e os arquivos de CI fora da árvore de entrada. No relatório de `inspect`, confira `valid`, `manifest.id`, `manifest.version`, `mediaReport`, `compatibility`, `securityAlerts` e `sha256`. Registre o SHA-256 do arquivo que realmente será testado e distribuído.

## 4. Abrir e verificar no console

1. No [Developer Center](https://chatvespera.vercel.app/ogv/developer), encontre **Inspetor & Execução em Modo Dev** e use **Selecionar .ogv / .zip** para abrir `meu-jogo-0.1.0.ogv`.
2. Confira a inspeção, escolha **Executar em Modo Dev** e verifique se o título atinge o primeiro frame sem timeout.
3. Pause pelo console, retome, feche e abra novamente. Se houver persistência, confira a recuperação dos dados.
4. Teste teclado, controle e toque conforme declarado; teste também os formatos de tela que você anunciou.
5. Se alterar arquivos, gere e selecione o novo artefato. Use IDs distintos para protótipos independentes; não mude o ID para “limpar” um erro de atualização em título já publicado.

O Modo Dev executa o pacote sem publicá-lo ou instalá-lo na Biblioteca e concede as permissões declaradas para a sessão de preview. Para testar confirmação de permissões e instalação, use **Instalar** no Studio para o projeto em edição ou o fluxo da Loja para uma versão distribuída.

Na abertura direta de `index.html`, a API real de console não existe. Use este modo para iterar na interface, e o Runtime para validar permissões, saves, sandbox e integração com o controle.

## Acompanhar revisão
Após submeter, use `ogv release status --app meu-jogo --version-id <versionId>` para consultar o feedback administrativo. Com `--json` (ou saída redirecionada), os campos originais da release permanecem e `reviewByVersion` contém um resumo por ID: `id`, `status`, `reviewerNote`, `updatedAt`, `history` (eventos at/from/to/note), ou null. A submissão mais recente por updatedAt vence. A API atual lista as submissões da conta; o CLI filtra app e versão e omite identificadores pessoais. `reviewLookup: "unavailable"` indica falha na consulta do feedback, não ausência de revisão. Use token com `release:status`.

## Próximos passos

- [Criar o loop e os estados de um jogo](GAME_DEVELOPMENT.md) ou [montar um aplicativo persistente](APPLICATION_DEVELOPMENT.md).
- [Ver a referência do SDK](SDK_REFERENCE.md), [todos os comandos](CLI_REFERENCE.md) ou os [exemplos oficiais](https://github.com/brnalemusic/ogv-sdk/tree/main/examples).
- [Preparar uma submissão à Loja](SECURE_PUBLISHING.md).
