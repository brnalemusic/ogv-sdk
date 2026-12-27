# Comandos da CLI

`ogv help` mostra a ajuda da versão instalada. Uma opção desconhecida encerra o comando com erro. Se o valor começar com `--`, use `--opção=valor`.

## Criar e testar

| Comando | O que faz e opções |
| --- | --- |
| `ogv init <pasta>` | Cria um projeto. `--template canvas\|platformer\|puzzle\|webgl\|app`, `--id`, `--name`, `--type game\|application`, `--developer`, `--force` |
| `ogv dev [pasta]` | Abre o jogo no sandbox e recarrega ao salvar. `--port`, `--no-open` |
| `ogv test <pasta>` | Confere o projeto e o pacote: `PASS`, `WARN` ou `FAIL` |
| `ogv validate <pasta>` | Diagnóstico do manifesto, das imagens e da segurança |
| `ogv doctor [pasta]` | Confere instalação, conta, projeto e chave. `--json` |
| `ogv explain [código]` | Causa e correção de um erro. Sem código, lista todos |
| `ogv skills list\|install [pasta]` | Skills para agentes. `--agent claude\|codex\|cursor\|all`, `--global`, `--force` |

## Preparar o pacote

| Comando | O que faz e opções |
| --- | --- |
| `ogv media check [pasta]` | Confere ícone, capa e banner |
| `ogv media generate [pasta]` | Cria imagens provisórias. `--slot icon\|cover\|banner`, `--force` |
| `ogv media resize <arte.png> [pasta]` | Corta e redimensiona. `--slot`, `--force` |
| `ogv bump [pasta] [alvo]` | Sobe a versão: `patch`, `minor`, `major`, `alpha`, `beta`, `rc` ou um número. `--notes` |
| `ogv pack <pasta>` | Gera o `.ogv`. `--out` |
| `ogv inspect <arquivo.ogv>` | Relatório do pacote em JSON |
| `ogv build <pasta>` | Gera a pasta final sem compactar. `--out` |

> [!WARNING]
> `ogv build` recria a pasta de `--out`. Nunca aponte para uma pasta com arquivos que você quer manter.

## Conta e chaves

| Comando | O que faz e opções |
| --- | --- |
| `ogv login` | Conecta pelo navegador, por 30 dias. `--no-open` só mostra o link |
| `ogv logout`, `ogv whoami` | Apaga ou mostra o acesso deste computador |
| `ogv keys new` | Cria uma chave. `--label`, `--no-passphrase`, `--register` |
| `ogv keys import <arquivo>` | JSON do OGV, PEM, JWK ou OpenSSH. `--label`, `--no-passphrase` |
| `ogv keys list` | Chaves deste computador e da conta |
| `ogv keys use <chave>` | Define a padrão. `--app` define a de um jogo |
| `ogv keys verify [chave]` | Diz se a chave pode assinar, e por que não |
| `ogv keys export <chave>` | `--out` obrigatório. `--public` exporta só a parte pública |
| `ogv keys register [chave]` | Registra na conta. `--label` |
| `ogv keys push [chave]`, `pull <keyId>` | Guarda e traz a cópia cifrada |
| `ogv keys rotate [chave]` | Cria outra e aposenta a atual |
| `ogv keys retire <chave>`, `reactivate <chave>` | Aposenta ou reativa |
| `ogv keys revoke <chave>` | Definitivo. `--reason` obrigatório, `--yes` |

`<chave>` é o `keyId`, o nome ou o início do fingerprint. Veja [chaves](https://chatvespera.vercel.app/ogv/docs/assinar/chaves).

## Publicar

| Comando | O que faz e opções |
| --- | --- |
| `ogv publish [pasta]` | Testa, empacota, assina, envia e confere. `--channel`, `--notes`, `--key`, `--out`, `--register`, `--replace`, `--submit`, `--confirm-review-terms`, `--dry-run`, `--json` |

Sem `--submit`, o comando para no rascunho. Os comandos abaixo fazem uma etapa por vez, para pipelines:

| Comando | O que faz e opções |
| --- | --- |
| `ogv release validate <pasta-ou-ogv>` | Confere e compara. `--base <anterior.ogv>`, `--runtime`, `--json` |
| `ogv release create <pasta-ou-ogv>` | `--upload` envia, `--local` só gera arquivos. `--app`, `--channel`, `--notes`, `--signature`, `--key`, `--sign`, `--out`, `--idempotency-key`, `--json` |
| `ogv release sign <arquivo.ogv>` | Assina. `--key`, `--out`, `--json`. Para anexar a um rascunho: `--upload --app --version-id` |
| `ogv release verify <arquivo.ogv>` | Compara com o servidor. `--app`, `--version-id`, `--fingerprint`, `--json` |
| `ogv release submit` | `--app`, `--version-id`, `--channel`, `--rollout`, `--confirm-review-terms`, `--critical-justification`, `--idempotency-key`, `--json` |
| `ogv release status` | `--app`, `--version-id`, `--json` |
| `ogv release history` | `--app`, `--limit`, `--json` |
| `ogv release cancel` | `--app`, `--version-id`, `--reason`, `--json` |
| `ogv release promote` | `--app`, `--version-id`, `--to`, `--reason`, `--json` |
| `ogv release rollout` | `--app`, `--channel`, `--action`, `--percentage`, `--reason`, `--json` |
| `ogv release keygen` | Cria um arquivo de chave. `--out`, `--public-out`. Prefira `ogv keys new` |

Todos aceitam `--server` e `--token`. Prefira a variável `OGV_TOKEN`: o que vai na linha de comando pode ficar em logs.

## A própria CLI

| Comando | O que faz e opções |
| --- | --- |
| `ogv version` | Versão instalada |
| `ogv update` | Atualiza. `--check` só consulta; `--force` reinstala |
| `ogv help` | Ajuda |

## Variáveis de ambiente

| Variável | Para |
| --- | --- |
| `OGV_TOKEN` | Token de CI |
| `OGV_SIGNING_KEY` | **Conteúdo** da chave de assinatura, não o caminho |
| `OGV_KEY_PASSPHRASE` | Senha da chave, quando não há terminal |
| `OGV_HOME` | Pasta no lugar de `~/.ogv` |
| `OGV_API_URL` | Outro servidor |
| `OGV_NO_UPDATE_CHECK` | `1` desativa o aviso de versão nova |
