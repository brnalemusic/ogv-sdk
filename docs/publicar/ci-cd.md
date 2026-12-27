# Publicar pelo CI

O pipeline testa, empacota, assina e envia. A revisão continua sendo feita por uma pessoa.

## Prepare uma vez

**1. Um token só para isso.** Em [Chaves e tokens](https://chatvespera.vercel.app/ogv/developer/security), crie um token com `release:create`, `release:submit`, `release:status` e `keys:read`, restrito ao app, se ele já existir. Ele aparece uma única vez.

**2. Uma chave só para isso.** Se o CI vazar, você revoga essa chave sem afetar a sua.

```bash
ogv keys new --label "CI" --no-passphrase --register
ogv keys export CI --out chave-ci.json
```

**3. Dois segredos no CI.** `OGV_TOKEN` recebe o token. `OGV_SIGNING_KEY` recebe o **conteúdo** de `chave-ci.json`, não o caminho. Depois, apague o arquivo.

## GitHub Actions

```yaml
name: Publicar no OGV
on:
  push:
    tags: ['v*']

jobs:
  publicar:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm install -g https://github.com/brnalemusic/ogv-sdk/releases/download/v2.0.1/brnalemusic-ogv-sdk-2.0.1.tgz
      - run: ogv publish . --submit --confirm-review-terms --json > release.json
        env:
          OGV_TOKEN: ${{ secrets.OGV_TOKEN }}
          OGV_SIGNING_KEY: ${{ secrets.OGV_SIGNING_KEY }}
          OGV_NO_UPDATE_CHECK: '1'
```

Fixe a versão da CLI, como acima. Assim o pipeline não muda de comportamento sozinho.

A mesma tag pode rodar duas vezes: o segundo envio reconhece o primeiro. Suba a versão antes de criar cada tag:

```bash
ogv bump . minor --notes "Modo para dois jogadores"
```

O texto normal da CLI pode mudar entre versões. Em scripts, use `--json`: `ok` diz se deu certo e, em caso de erro, `code` e `action` trazem o código e a correção.

## Em etapas separadas

Quando a assinatura precisa acontecer em outra máquina:

```bash
ogv pack . --out jogo.ogv
ogv release sign jogo.ogv --out jogo.sig.json
ogv release create jogo.ogv --upload --signature jogo.sig.json --json
ogv release submit --app seu-estudio.farol --version-id ver_0123456789abcdef --confirm-review-terms
```

Mova o `.ogv` entre as máquinas sem gerá-lo de novo.

## Cuidados

- Não rode a publicação em pull requests de terceiros: o código deles teria acesso aos segredos.
- Nunca passe o token na linha de comando; ele pode ficar no log.
- Prefira `OGV_SIGNING_KEY` a um arquivo no repositório. Uma chave na pasta do jogo interrompe o empacotamento.
- Um token não aprova, não transfere apps e não cria outros tokens.
