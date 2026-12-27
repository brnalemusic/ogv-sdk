# Solução de problemas

Comece por aqui. O comando confere a instalação, a conta, o projeto e a chave, e diz como corrigir cada item:

```bash
ogv doctor meu-jogo
```

Tem um código, como `KEY_REVOKED`? Ele está no [índice de erros](https://chatvespera.vercel.app/ogv/docs/referencia/erros), ou no terminal:

```bash
ogv explain KEY_REVOKED
```

## Instalação

### "Cannot find module" ao rodar `ogv`

A CLI foi instalada com `npm install -g github:…`. Versões recentes do npm criam um atalho para uma pasta temporária e depois a apagam. Instale pelo arquivo da release:

```bash
npm install -g https://github.com/brnalemusic/ogv-sdk/releases/latest/download/ogv-sdk.tgz
```

### "ogv não é reconhecido como um comando"

A pasta global do npm não está no `PATH`. Feche e abra o terminal. Se continuar, rode `npm prefix -g` e acrescente esse caminho ao `PATH` (no Linux e no macOS, a subpasta `bin`).

### O PowerShell bloqueia o script

A política de execução impede arquivos `.ps1`. Use `ogv.cmd` no lugar de `ogv`.

### Erro `UV_HANDLE_CLOSING` depois de assinar ou enviar

Era um defeito da CLI até a 1.1.3, no Windows. A operação normalmente terminava. Rode `ogv update` e confira com `ogv release status` antes de repetir.

## O jogo não abre

### Tela preta ou tempo esgotado

O jogo não chamou `ready()` em 12 segundos, quase sempre por um erro antes disso. Rode `ogv dev`, olhe o Registro e as ferramentas do navegador e corrija o **primeiro** erro. Veja [início, pausa e saída](https://chatvespera.vercel.app/ogv/docs/construir/ciclo-de-vida).

### Funciona no navegador, mas não no console

| Você usa | No console |
| --- | --- |
| `import './arquivo.js'` | [Junte com um bundler](https://chatvespera.vercel.app/ogv/docs/construir/estrutura-do-projeto#com-bundler) |
| `<img src>` ou `url()` no CSS | [Carregue pela API](https://chatvespera.vercel.app/ogv/docs/construir/arquivos-e-audio) |
| `localStorage` | [Use saves](https://chatvespera.vercel.app/ogv/docs/construir/saves) |
| Biblioteca por CDN | Baixe para `vendor/` |
| `<form>` | Trate o clique e a tecla Enter |

Rode `ogv test`: ele procura esses padrões.

### `getAssetUrl` devolve `null`

A conexão ainda não terminou, ou o caminho está errado. Aguarde `OGV.system.getInfo()` e compare maiúsculas e minúsculas com o nome real do arquivo.

### Não sai som

O navegador espera um gesto do jogador. Confira também o volume e o mudo do console, e se o áudio foi retomado depois da pausa.

### O jogo salta ao voltar da pausa

O tempo parado entrou no cálculo. Zere o relógio ao retomar, como em [este exemplo](https://chatvespera.vercel.app/ogv/docs/construir/ciclo-de-vida#pare-de-verdade-na-pausa).

## Entrada e saves

### O controle não responde

Clique no jogo para dar foco, aperte um botão (o navegador só revela o controle depois disso) e confira se o código trata `onGamepadAction`. Teste com o controle simulado do `ogv dev`: se ele funciona, o problema está no controle ou no navegador.

### O progresso some

- O `id` do manifesto mudou.
- A gravação falhou, e o erro não foi tratado. Aguarde a promessa.
- O jogador usa uma janela anônima ou limpou os dados do site.
- O jogo só grava ao fechar. [Grave antes](https://chatvespera.vercel.app/ogv/docs/construir/saves#quando-gravar).

## Pacote

### `ogv test` acusa uma imagem que parece certa

Pode ser um JPEG renomeado, ou a proporção está fora. Rode `ogv media check` e gere de novo com `ogv media resize`.

### `PRIVATE_KEY_EMBEDDED` ou `CI_TOKEN_EMBEDDED`

Há um segredo na pasta do jogo. Tire-o de lá. Se algum pacote com ele já foi enviado ou compartilhado, [revogue a chave](https://chatvespera.vercel.app/ogv/docs/assinar/guardar-e-trocar#a-chave-vazou).

### O mesmo projeto gera hashes diferentes

Algum arquivo mudou: data gravada pelo bundler, quebra de linha convertida pelo Git ou outra versão da CLI. Assine e envie sempre o mesmo arquivo, sem gerar de novo.

## Chaves e assinatura

### Minha chave é verdadeira, mas é recusada

```bash
ogv keys verify
```

Se aparecer `KEY_NOT_REGISTERED`, a chave está certa, e só falta a conta conhecê-la. Rode `ogv keys register`. Os outros motivos estão em [chaves](https://chatvespera.vercel.app/ogv/docs/assinar/chaves#a-chave-está-certa).

### `INVALID_SIGNATURE`

O pacote mudou depois de assinado. Assine o arquivo exato que vai enviar, ou use `ogv publish`, que faz as duas coisas com o mesmo arquivo.

### A assinatura quebrou quando troquei o canal

É uma assinatura v1, que inclui o canal. Assine de novo com a CLI 2, e ela valerá em qualquer canal.

### Esqueci a senha da chave

Não há recuperação. [Crie outra e aposente a antiga](https://chatvespera.vercel.app/ogv/docs/assinar/guardar-e-trocar#perdi-a-chave).

## Envio

### Erro 413 ou falha com arquivos grandes

Versões anteriores à 2 enviavam tudo de uma vez, e o servidor recusa pedidos acima de 4,5 MB. Atualize a CLI ou use o Portal: ambos enviam em partes.

### O envio caiu no meio

Repita o mesmo comando. Ele continua de onde parou e não cria outro rascunho.

### `TOKEN_EXPIRED` ou `LOGIN_REQUIRED`

O acesso dura 30 dias. Rode `ogv login`. Se `OGV_TOKEN` estiver definido, confira se ele ainda vale.

### `ogv login` não abre o navegador

Copie o link mostrado no terminal e abra **no mesmo computador**. A resposta volta para um endereço local; em um servidor remoto, use um token com `OGV_TOKEN`.

### `DUPLICATE_VERSION`

A versão já foi enviada com outro conteúdo. Se ainda é rascunho, use `--replace`. Se já foi submetida, rode `ogv bump`.

## Loja

### Enviei, mas não aparece na Loja

Rascunho não vai para a Loja. Submeta, espere a aprovação e confira se o estado chegou a `published`.

## Pedir ajuda

Abra uma [issue](https://github.com/brnalemusic/ogv-sdk/issues) com a saída de `ogv doctor --json`, o código do erro, o `id`, a versão e o que você esperava. Nunca cole chaves nem tokens.
