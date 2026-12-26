# Referência da CLI `ogv`

Requer Node.js 20+ e o [SDK público](https://github.com/brnalemusic/ogv-sdk). Instale de uma tag Git publicada ou pelo registro GitHub Packages de `@brnalemusic`. Em repositório Vespera, `npm run ogv -- ...` executa um script próprio; use o executável público para `test`, `release`, `update` e `version`.

## Projeto e artefato

| Comando | Entradas e resultado |
| --- | --- |
| `ogv init <dir>` | `--template canvas\|platformer\|puzzle\|webgl\|app`, `--id`, `--name`, `--type game\|application`, `--developer`. Sem `--template`, cria um projeto mínimo. Se algum arquivo já existe, nada é gravado; `--force` substitui. |
| `ogv dev [dir]` | `--port <n>` (padrão 4321), `--no-open`. Abre o jogo no sandbox real do console e recarrega quando um arquivo muda. Simula pausa, controle, som, permissões, movimento reduzido, falta de rede e tamanhos de tela. Só responde neste computador. |
| `ogv media check\|generate\|resize` | `check [dir]` confere ícone, capa e banner; `generate [dir]` cria artes provisórias; `resize <arte.png> [dir]` corta e redimensiona. `--slot icon\|cover\|banner`, `--force`. |
| `ogv bump [dir] [alvo]` | Alvo: `patch` (padrão), `minor`, `major`, `alpha`, `beta`, `rc` ou uma versão exata. `--notes` muda as notas da versão. |
| `ogv doctor [dir]` | Confere Node, CLI, servidor, relógio, conta, projeto e chave, e diz como corrigir. `--json`. |
| `ogv explain [código]` | Causa e correção de um código de erro, sem internet. Sem código, lista todos. |
| `ogv skills list\|install [dir]` | `--agent claude\|codex\|cursor\|all`, `--global`. Mantém arquivos que você alterou, a menos que use `--force`. |
| `ogv validate <dir>` | Retorna diagnósticos da estrutura, manifesto, mídia e alertas de segurança. |
| `ogv build <dir>` | `--out <pasta>`; padrão `.ogv-build/` dentro do projeto. Recria a pasta de saída; nunca aponte para a raiz do projeto ou para uma pasta com arquivos que deseja preservar. |
| `ogv test <dir>` | Verificações estáticas e round-trip do pacote. Leia `PASS`, `WARN`, `FAIL`; não executa o jogo no navegador. |
| `ogv pack <dir>` | `--out <arquivo.ogv>`; padrão `<id>-<version>.ogv` dentro de `<dir>`. Executa build, empacota e imprime identidade, tamanho e SHA-256. |
| `ogv inspect <arquivo.ogv>` | Relatório JSON de validação, mídia, integridade, alertas e compatibilidade. Retorna código diferente de zero quando a inspeção é inválida. |
| `ogv version` | Versão da CLI instalada. Também `--version` ou `-v`. |
| `ogv update` | `--check` apenas consulta; `--force` força instalação. Em CI, fixe uma versão em vez de atualizar o executável durante o job. |
| `ogv help`, `ogv release help` | Ajuda instalada, com as flags daquela versão. |

### O que entra no pacote

Todos os comandos leem o projeto com as mesmas regras. Ficam sempre de fora: `node_modules`, `.git`, `.ogv-build`, `.env` e `.env.*`, `.DS_Store`, `Thumbs.db`, arquivos `.ogv` e os `.ogv.release.json` e `.ogv.sig.json` gerados pela CLI. O `.gitignore` não é usado.

Para excluir outros arquivos, crie um `.ogvignore` na raiz do projeto. Ele aceita comentários com `#`, `*`, `**`, `?`, `/` no início ou no fim e `!` para manter um arquivo:

```text
*.psd
/rascunhos/
docs/**/*.md
!docs/LEIA.md
```

Chaves privadas e tokens de CI no pacote geram `PRIVATE_KEY_EMBEDDED` ou `CI_TOKEN_EMBEDDED` e interrompem `validate`, `build`, `test`, `pack` e `release create`. `ogv inspect` também acusa pacotes antigos. Mova a chave para fora do projeto; se o pacote já foi enviado ou compartilhado, revogue a chave.

### Opções

Opções desconhecidas ou sem o valor exigido encerram o comando com erro. Use `--opção=valor` se o valor começar com `--`.

## Conta, chaves e publicação

O caminho normal, do zero à revisão:

```bash
ogv login
ogv keys new --register
ogv publish meu-jogo --notes "Primeira versão"
```

| Comando | Entradas e resultado |
| --- | --- |
| `ogv login` | Abre o navegador para você confirmar o acesso, válido por 30 dias. `--no-open` só mostra o link. |
| `ogv logout`, `ogv whoami` | Apaga o acesso deste computador; mostra a conexão atual. Para encerrar o acesso no servidor, revogue-o no Developer Center. |
| `ogv keys new` | `--label`, `--no-passphrase`, `--register`. A primeira chave vira a padrão. |
| `ogv keys import <arquivo>` | JSON do OGV, PEM PKCS#8, JWK ou OpenSSH sem senha. Só Ed25519. |
| `ogv keys list`, `use <chave> [--app <id>]` | Mostra as chaves daqui e da conta; escolhe a padrão, geral ou de um jogo. |
| `ogv keys verify [chave]` | Confere o par e se a conta aceita a chave. |
| `ogv keys register`, `push`, `pull` | Registra com prova de posse; guarda e recupera a cópia cifrada da conta. **Sem a senha, a cópia não pode ser recuperada.** |
| `ogv keys rotate`, `retire`, `reactivate`, `revoke` | `rotate` cria outra chave e aposenta a atual. Aposentar mantém as releases antigas válidas. `revoke --reason <motivo>` é definitivo e invalida o que ela assinou. |
| `ogv keys export <chave> --out <arquivo>` | Exporta sem senha; `--public` exporta só a parte pública. |
| `ogv publish [dir]` | `--channel`, `--notes`, `--key`, `--out`, `--register`, `--replace`, `--submit --confirm-review-terms`, `--dry-run`, `--json`. Sem `--submit`, para no rascunho. `--dry-run` confere tudo e não envia. |

A chave de assinatura é escolhida nesta ordem: `--key`, `OGV_SIGNING_KEY`, a chave do jogo, a chave padrão e, por fim, a única chave do computador. `OGV_HOME` muda a pasta `~/.ogv`. Sem terminal, a senha vem de `OGV_KEY_PASSPHRASE`.

## Etapas separadas da release

`ogv publish` cobre o uso normal. Use estes comandos em pipelines ou quando precisar de uma etapa só.

| Comando | Campos principais |
| --- | --- |
| `ogv release keygen` | `--out <chave.json>`; sem `--out`, salva em `~/.ogv/keys/<keyId>.json`. `--public-out <publica.json>` opcional; `--prefix` muda só o nome no arquivo: assinatura e conta usam sempre `ogvkey_<fingerprint>`. Não sobrescreve arquivos. Proteja o arquivo privado. |
| `ogv release validate <dir-ou-ogv>` | `--base <anterior.ogv>` para diff/precedência, `--runtime <versão>`, `--json`. |
| `ogv release create <dir-ou-ogv>` | `--local` cria `.release.json`; `--upload` envia a quarentena. Aceita `--app`, `--channel`, `--notes`, `--signature`, `--key <chave.json>` ou `--sign` (com `OGV_SIGNING_KEY`; upload assinado), `--out` (para entrada diretório), `--idempotency-key`, `--json`. Com token presente, envie `--local` para evitar upload implícito. |
| `ogv release sign <arquivo.ogv>` | `--key <chave.json>` ou `OGV_SIGNING_KEY`. Informe `--app-internal-id`, `--release-number`, `--channel`, `--uid` para a release real. `--out` muda o arquivo `.sig.json`. Com `--upload`, informe `--app` e `--version-id`: o CLI consulta metadados reais e verifica o SHA-256 antes de anexar. Os parâmetros explícitos de identidade/canal, se fornecidos, devem corresponder ao servidor. |
| `ogv release verify <arquivo.ogv>` | `--app`, `--version-id` e token com `release:status`; `--fingerprint <sha256>` confere a chave esperada. Falha se pacote, identidade ou assinatura divergem. Não consulta revogação da chave. |
| `ogv release submit` | `--app`, `--version-id`, `--confirm-review-terms`; `--channel`, `--rollout`, `--critical-justification`, `--idempotency-key`, `--json` opcionais. Sem `--channel`, mantém o canal do rascunho. Mudar o canal de um rascunho assinado invalida a assinatura. |
| `ogv release status` | `--app`, `--version-id` opcional. Exibe JSON. |
| `ogv release history` | `--app`, `--limit`, `--json`; histórico em ordem SemVer. |
| `ogv release cancel` | `--app`, `--version-id`, `--reason` opcional; sujeita ao estado do rascunho/submissão. |
| `ogv release promote` | `--app`, `--version-id`, `--to stable\|beta\|alpha`, `--reason` opcional. Exige aprovação e verificação. |
| `ogv release rollout` | `--app`, `--channel`, `--action start\|increase\|pause\|resume\|halt`; `--percentage` e `--reason` conforme a ação. |

Operações remotas usam `--server` ou `OGV_API_URL` (padrão: `https://chatvespera.vercel.app`) e `--token` ou `OGV_TOKEN`. Prefira injetar o token como segredo de CI a passá-lo na linha de comando. `OGV_SIGNING_KEY` recebe o conteúdo JSON da chave, não o caminho. Para pipelines, use `OGV_NO_UPDATE_CHECK=1` ou `CI=true` e o `--json` dos subcomandos `release` que o suportam; não interprete saída humana como contrato.

## Artefato local com CI

```bash
ogv validate ./jogo
ogv test ./jogo
ogv pack ./jogo --out ./dist/jogo-0.2.0.ogv
ogv inspect ./dist/jogo-0.2.0.ogv
ogv release validate ./dist/jogo-0.2.0.ogv --base ./baselines/jogo-0.1.0.ogv --json
```

Em primeira publicação, omita `--base`. Transporte o `.ogv` gerado como artefato entre jobs e assine esse arquivo, sem reconstruí-lo. Veja [pipeline completo de CI/CD](RELEASE_MANAGEMENT.md) para obter IDs do servidor e acompanhar a revisão.
