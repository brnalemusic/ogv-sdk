# Release Management e CI/CD

Este guia automatiza a preparação e submissão de um pacote. Para cadastro, papéis e chaves, veja [Developer Center](DEVELOPER_PORTAL.md). Para aprovação e publicação, veja [publicação e revisão](SECURE_PUBLISHING.md).

## Identificadores usados no fluxo

| Identificador | Uso |
| --- | --- |
| `appId` / `packageId` | Identificador do manifesto e da rota do app. Ex.: `meu-app`. |
| `internalId` / `appInternalId` | ID interno permanente atribuído pelo servidor. Usado na assinatura, associação de tokens e distribuição. |
| `version` | SemVer público declarado no arquivo. Ex.: `0.2.0`. |
| `versionId` | ID retornado pelo servidor ao subir o rascunho. Usado para anexar assinatura e acompanhar a revisão. |
| `releaseNumber` | Sequência do app, atribuída pelo servidor; use o número daquela resposta para assinar. |
| `packageSha256` / `approvedSha256` | Hash dos bytes enviados e hash aceito pela revisão. |
| `submission.id` | ID do pedido de revisão. Diferente de `versionId`. |

## Configuração única

1. Crie o app no Portal. Use um token dedicado, com validade e escopos mínimos: `release:create`, `release:submit`, `release:status` para o fluxo abaixo. Guarde-o como `OGV_TOKEN` no cofre do CI.
2. Cadastre a **chave pública** Ed25519 em **Chaves de Assinatura**. Pode usar a exportação de chave gerada no Portal ou gerar com `ogv release keygen` e registrar o SPKI pela API autenticada de chaves. Use o `keyId` retornado pelo Portal/API (mantenha o prefixo padrão do `keygen`).
   Exemplo de geração local: `ogv release keygen --out /caminho-seguro/chave.json --public-out /caminho-seguro/publica.json`. Registre apenas o campo `publicKeySpkiBase64` do arquivo público no Portal. A CLI nunca sobrescreve uma chave existente. Guarde o fingerprint retornado em configuração de confiança, separado do artefato.
3. Injete a chave privada só no job que assina, como arquivo isolado fora da árvore do projeto ou `OGV_SIGNING_KEY`. Assine antes da aprovação, para que a contrassinatura registre a assinatura de desenvolvedor usada naquela revisão.

## Pipeline: empacotar → registrar rascunho → assinar → submeter

Exemplo Bash com `jq`, variáveis `OGV_TOKEN` e `SIGNING_KEY_FILE` (caminho do arquivo exportado). Escolha e preserve o mesmo canal em `create` e `submit`. O upload assinado consulta os metadados persistidos, assina localmente e confirma a assinatura antes de retornar sucesso.

```bash
set -euo pipefail
export OGV_NO_UPDATE_CHECK=1

APP_ID=meu-app
CHANNEL=beta
PACKAGE=./dist/meu-app-0.2.0.ogv

ogv validate ./meu-app
ogv test ./meu-app
ogv pack ./meu-app --out "$PACKAGE"
ogv release validate "$PACKAGE" --json

ogv release create "$PACKAGE" --upload --app "$APP_ID" \
  --channel "$CHANNEL" --key "$SIGNING_KEY_FILE" --json > ./dist/release-upload.json

VERSION_ID=$(jq -er 'select(.signed == true) | .version.id' ./dist/release-upload.json)

# FINGERPRINT é o SHA-256 da chave pública registrada, obtido de fonte confiável.
ogv release verify "$PACKAGE" --app "$APP_ID" --version-id "$VERSION_ID" \
  --fingerprint "$FINGERPRINT" --json

ogv release submit --app "$APP_ID" --version-id "$VERSION_ID" \
  --channel "$CHANNEL" --confirm-review-terms --json

ogv release status --app "$APP_ID" --version-id "$VERSION_ID"
```

Para atualização, inclua `--base ./baselines/meu-app-anterior.ogv` em `release validate`. O cadastro do rascunho antes de assinar evita adivinhar identificadores ou contador de releases; os valores padrão do comando de assinatura destinam-se a preparação local e não representam necessariamente os dados do servidor.

Se a chave estiver no segredo de ambiente `OGV_SIGNING_KEY`, use `--sign` em vez de `--key`. Cadastre a chave pública previamente usando uma sessão autenticada do Developer Portal; o token CI/CD não registra uma chave de assinatura.

Caso o upload já tenha ocorrido, anexe a assinatura ao rascunho existente com:

```bash
ogv release sign "$PACKAGE" --key "$SIGNING_KEY_FILE" \
  --upload --app "$APP_ID" --version-id "$VERSION_ID" --json
```

O comando usa o ID interno, número da release e canal obtidos do servidor, verifica a equivalência semântica com o manifesto normalizado do pacote local e usa o SHA-256 da sua serialização JSON canônica. Divergências no SHA-256, metadados ou assinatura não confirmada retornam erro. Se a assinatura falhar após o upload, o rascunho fica em quarentena: recupere o `versionId` indicado e corrija a chave antes de submeter; não há fallback para declarar um upload sem assinatura como assinado.

`release verify` é somente leitura: valida o hash e a assinatura Ed25519 retornada pela API em relação ao manifesto normalizado do exato pacote local, após confirmar que é semanticamente idêntico ao manifesto persistido. Não precisa da chave privada. Sem `--fingerprint` valida integridade criptográfica, mas não identifica a chave de forma independente. Essa consulta não verifica revogação da chave, aprovação ou contrassinatura; continue respeitando o Security Center. Use HTTPS para o servidor real; a CLI rejeita redirecionamentos e HTTP externo.

### Digest canônico do manifesto

Nas novas assinaturas, o campo `manifestSha256` é o SHA-256 em UTF-8 de `canonicalizeJson(manifest)`, para o manifesto normalizado produzido por `inspectOgvPackage`. Chaves de objetos são ordenadas recursivamente; a ordem dos arrays é preservada. Use `sha256CanonicalManifest(manifest)` para calcular esse digest no SDK. Alterações na ordem das chaves do banco de dados não alteram o hash.

Para verificar assinaturas antigas, a CLI tenta o digest canônico e, apenas se a verificação criptográfica falhar, o digest legado SHA-256 de `JSON.stringify(manifest)` do mesmo manifesto **inspecionado no pacote local**. Isso não aceita hashes de representações arbitrárias vindas do banco de dados; o hash exato do pacote, a assinatura, chave e metadados continuam sendo verificados. O JSON de `release verify` informa `manifestDigestMode` (`canonical` ou `legacy-local`). A mesma regra protege a retentativa de uma assinatura previamente persistida. Novas assinaturas nunca usam o digest legado.

## Retentativas e auditoria

- Preserve pacote, resposta de upload e IDs entre jobs. Use a mesma `Idempotency-Key` para retry daquela operação e uma nova para outra intenção. A CLI usa chaves padrão derivadas do hash no upload e de app/versão na submissão.
- Um timeout na CLI não comprova que o servidor descartou o upload. Consulte o histórico antes de criar outro rascunho. Evite uploads concorrentes para o mesmo app.
- Registre SHA-256, versão, canal, `versionId`, resultado da análise e `submission.id` sem gravar token ou chave privada. Remova segredos transitórios do runner.
- O escopo `release:validate` existe no cadastro de tokens, mas `ogv release validate` é local e não requer token.
- Separe a espera pela revisão do job de upload. Nenhum token autoriza revisão administrativa; promova apenas depois de a release estar aprovada e elegível.

```bash
ogv release history --app "$APP_ID" --limit 10 --json
ogv release promote --app "$APP_ID" --version-id "$VERSION_ID" --to stable
```

Confira [canais](RELEASE_CHANNELS.md) e [rollout](ROLLOUT_POLICY.md) antes de promover: a promoção atual inicia com 100% no destino. Use o [guia de diagnóstico](TROUBLESHOOTING.md) para falhas de assinatura, permissão ou integridade.
