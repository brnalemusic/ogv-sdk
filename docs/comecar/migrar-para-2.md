# Migrar da versão 1 para a 2

A versão 2 é uma soma. Jogos publicados continuam funcionando, o formato `.ogv` é o mesmo e os comandos `ogv release` permanecem.

```bash
ogv update
ogv doctor meu-jogo
```

## O que pode exigir uma mudança

### `ogv init` não substitui arquivos

Se algum arquivo já existe, o comando para sem gravar nada. Um script que recria o projeto precisa de `--force`.

### `ogv test` reprova imports relativos em módulos

`import { x } from './x.js'` nunca resolveu dentro do console; agora o teste avisa. [Junte os arquivos com um bundler](../construir/estrutura-do-projeto.md#com-bundler) ou use scripts comuns.

### O nome da chave é sempre o mesmo

O `keyId` agora vem da própria chave: `ogvkey_` e o início do fingerprint. Uma chave criada com `--prefix` na versão 1 continua valendo, mas aparece com o nome novo. Se o CI compara o `keyId`, atualize o valor ou compare o fingerprint.

### `ogv release sign` gera assinatura v2

Sem `--release-number` nem `--app-internal-id`, a assinatura nova não depende do servidor: pode ser feita antes do envio e continua valendo se o canal mudar. As assinaturas v1 seguem aceitas.

### Opções erradas encerram o comando

Desde a 1.1.4, uma opção digitada errado gera erro em vez de ser ignorada.

## Traga a sua chave

Se você usava `--key arquivo.json`, isso continua funcionando. Para não repetir o caminho, importe a chave uma vez:

```bash
ogv keys import chave.json --label "Estúdio"
ogv keys register
```

Depois de importar, apague o arquivo antigo se ele estiver em uma pasta de projeto.

## Troque a sequência por um comando

| Antes | Agora |
| --- | --- |
| `test`, `pack`, `release create --upload`, `release sign --upload`, `release submit` | `ogv publish --submit --confirm-review-terms` |
| Copiar um token do Portal | `ogv login` |
| Abrir o `.ogv` no Modo Dev a cada mudança | `ogv dev` |
| Procurar um código de erro na documentação | `ogv explain CODIGO` |

## Confira seus pacotes antigos

Antes da 1.1.4, uma chave criada dentro da pasta do jogo podia ir junto no pacote.

```bash
ogv inspect meu-jogo-1.0.0.ogv
```

Se aparecer `PRIVATE_KEY_EMBEDDED`, [revogue a chave](../assinar/guardar-e-trocar.md#a-chave-vazou).
