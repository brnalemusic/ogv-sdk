# Como o OGV funciona

O Open Gaming Vespera (OGV) é um console que roda no navegador. Ele tem início, biblioteca, loja e controle de sessão. Os jogos são pacotes feitos com HTML, CSS e JavaScript.

## As peças

| Peça | O que faz |
| --- | --- |
| **Pacote `.ogv`** | Um ZIP com o seu jogo e um `manifest.json` que o descreve |
| **Runtime** | Abre o pacote em um iframe isolado e entrega a API `window.OGV` |
| **Console** | Biblioteca, loja, menu rápido, teclado virtual e entrada por controle |
| **SDK** | A CLI `ogv`, o kit de jogo e as ferramentas de teste |
| **Developer Center** | O Portal onde você gerencia apps, releases, chaves e equipe |

## O caminho de um jogo

1. Você escreve o jogo e testa com `ogv dev`.
2. `ogv publish` gera o pacote, assina com a sua chave e envia um **rascunho**. Ninguém além da sua equipe vê o rascunho.
3. Você submete o rascunho. A equipe do OGV revisa o arquivo exato que você enviou.
4. Depois de aprovado, o jogo aparece na Loja. Cada jogador instala o pacote e pode jogar sem internet.

O arquivo aprovado nunca muda. Para corrigir algo, você envia uma versão nova.

## O que muda em relação a um site

O jogo roda isolado, para que ninguém precise confiar em quem o escreveu:

- **Sem internet.** O jogo não acessa servidores, CDNs nem fontes externas. Tudo vai dentro do pacote.
- **Sem armazenamento do navegador.** `localStorage` e cookies não existem. Use [`OGV.saves`](../construir/saves.md).
- **Sem arquivos por URL.** `<img src="./foto.png">` não funciona. Use o [carregador do kit ou `getAssetUrl`](../construir/arquivos-e-audio.md).
- **Sem envio de formulários.** Trate o clique do botão e a tecla Enter.

`ogv test` aponta esses casos antes de você perder tempo com eles. A lista completa está em [sandbox e permissões](../referencia/seguranca.md).

## O que você pode usar

Canvas 2D, WebGL, WebGL 2, WebGPU, WebAssembly, Web Audio, DOM e CSS. WebGPU e WebAssembly dependem do navegador do jogador: detecte o suporte e tenha uma alternativa.

Bibliotecas como Three.js, Phaser e PixiJS funcionam se forem [incluídas no pacote](../construir/estrutura-do-projeto.md#bibliotecas).

## Versões que você vai encontrar

| Versão | De quem é |
| --- | --- |
| `version` no manifesto | Do seu jogo |
| `ogv version` | Da CLI instalada |
| `minRuntimeVersion` no manifesto | Do Runtime mínimo que o jogo exige |

São independentes. Atualizar a CLI não exige publicar o jogo de novo.
