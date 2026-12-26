# Referência da CLI `ogv`

Requer Node.js 20+ e o [SDK público](https://github.com/brnalemusic/ogv-sdk). Instale de uma tag Git publicada ou pelo registro GitHub Packages de `@brnalemusic`. Em repositório Vespera, `npm run ogv -- ...` executa um script próprio; use o executável público para `test`, `release`, `update` e `version`.

## Projeto e artefato

| Comando | Entradas e resultado |
| --- | --- |
| `ogv init <dir>` | `--id`, `--name`, `--type game\|application`, `--developer`. Cria manifesto, HTML, JS, CSS e PNGs. Use diretório novo. |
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

## Release Management

| Comando | Campos principais |
| --- | --- |
| `ogv release keygen` | `--out <chave.json>`; sem `--out`, salva em `~/.ogv/keys/<keyId>.json`. `--prefix` e `--public-out <publica.json>` opcionais. Não sobrescreve arquivos. Proteja o arquivo privado. |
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
