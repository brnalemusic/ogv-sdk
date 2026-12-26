# API HTTP

Endereço: `https://chatvespera.vercel.app`. Para enviar jogos, prefira a [CLI](cli.md), que já cuida de partes, repetição e assinatura. Use a API para integrar outra ferramenta.

## Acesso e respostas

As rotas da Loja são públicas. As outras exigem `Authorization: Bearer <token>`, com um [token de CI](../operar/equipe-e-tokens.md#escopos), o acesso de `ogv login` ou a sessão do Portal. Nas tabelas, **Escopo** é o que o token precisa; um traço significa que só a sessão da conta serve.

Os erros têm sempre um texto e, nas rotas do Developer Center, um código e a correção:

```json
{
  "error": "A conta ainda não conhece esta chave.",
  "code": "KEY_NOT_REGISTERED",
  "action": "Registre a chave com \"ogv keys register\" ou no Developer Center."
}
```

Decida pelo `code`, não pelo texto. Todos estão no [índice de erros](erros.md).

## Loja

| Rota | Resposta |
| --- | --- |
| `GET /api/ogv/store` | `{ items }`. Filtros: `q`, `type`, `category` |
| `GET /api/ogv/store/{id}` | `{ item }` |
| `GET /api/ogv/store/status` | Situação de vários jogos. `ids` separados por vírgula |
| `GET /api/ogv/store/{id}/metadata` | Versão ativa, assinada pelo OGV. `channel`, `cohortId` |
| `GET /api/ogv/store/{id}/download` | O pacote, com `X-OGV-SHA256` e `X-OGV-Version`. Aceita `Range` |
| `GET /api/ogv/store/{id}/media/{slot}` | `icon`, `cover`, `banner` ou `screenshot-0` a `screenshot-9` |
| `GET /api/ogv/trust/keys` | Chaves públicas do OGV |

## Envio de pacotes

Prefixo `/api/ogv/developer`. Escopo: `release:create`.

`GET /capabilities` é pública e informa os formatos de assinatura e os limites aceitos.

Até o tamanho de `singleRequestMaxBytes`, um pedido basta: `POST /upload`, em `multipart/form-data`, com `file` e, se quiser, `appId`, `channel`, `releaseNotes`, `developerSignature` e `replaceVersionId`.

Acima disso, envie em partes:

1. `POST /upload/parts` com `{ "action": "start", "sizeBytes", "sha256" }`. A resposta traz `ticket`, `partSizeBytes`, `partCount` e `receivedParts`.
2. `PUT /upload/parts?part=1` com os bytes, e os cabeçalhos `x-ogv-upload-ticket` e `x-ogv-part-sha256`. As partes começam em 1.
3. `POST /upload/parts` com `{ "action": "complete", "ticket" }` e os mesmos campos opcionais do envio simples.

Para retomar, repita o passo 1 com o mesmo arquivo: `receivedParts` diz quais partes pular. O cabeçalho `Idempotency-Key` evita um rascunho duplicado.

## Apps e releases

Prefixo `/api/ogv/developer`.

| Rota | Uso | Escopo |
| --- | --- | --- |
| `GET /apps` | Lista os apps da conta | — |
| `POST /apps` | Cria um app | — |
| `GET /apps/{appId}` | Dados e canais | `release:status` |
| `PATCH /apps/{appId}` | Edita os dados | — |
| `GET /apps/{appId}/releases` | Lista as versões | `release:status` |
| `GET /apps/{appId}/releases/{versionId}` | `{ version }` | `release:status` |
| `POST /apps/{appId}/releases/{versionId}` | Executa uma ação, abaixo | Depende |
| `GET /apps/{appId}/rollout` | Lê a distribuição | `release:status` |
| `POST /apps/{appId}/rollout` | `{ channel, type, percentage?, reason? }` | `release:rollout` |
| `GET /submissions` | Lista as submissões | `release:status` |
| `POST /submissions` | `{ appId, versionId, confirmedReviewTerms, channel?, initialRolloutPercentage? }` | `release:submit` |
| `GET /apps/{appId}/collaborators` | Equipe. `POST` e `DELETE` alteram | — |
| `GET /apps/{appId}/transfer` | Transferência. `POST` inicia, aceita ou cancela | — |

### Ações de uma versão

| `action` | Outros campos | Escopo |
| --- | --- | --- |
| `attach_signature` | `signature` | `release:create` |
| `cancel` | `reason?` | `release:cancel` |
| `promote` | `targetChannel`, `reason?` | `release:promote` |
| `schedule` | `scheduledAt` em ISO 8601 e `timezone` | — |
| `cancel_schedule`, `archive` | | — |
| `voluntary_suspend` | `reason` | — |
| `request_rollback` | `reason`, `channel` | — |
| `request_critical_security` | `justification` | — |

## Chaves e tokens

Prefixo `/api/ogv/developer`.

| Rota | Uso | Escopo |
| --- | --- | --- |
| `GET /keys` | Lista as chaves | `keys:read` |
| `POST /keys/verify` | `{ publicKey }`. Diz se a conta aceita a chave | `keys:read` |
| `POST /keys/challenge` | `{ publicKey }`. Devolve o desafio | `keys:write` |
| `POST /keys` | `{ publicKey, label, challenge, proof }`. Registra | `keys:write` |
| `PATCH /keys` | `{ keyId, label?, status? }`. `active` ou `retired` | `keys:write` |
| `DELETE /keys?keyId=…&reason=…` | Revoga para sempre | `keys:write` |
| `GET /keys/vault?keyId=…` | Lê a cópia cifrada. `PUT` e `DELETE` alteram | `keys:read` |
| `GET /tokens` | Tokens. `POST` cria, `DELETE` revoga | — |

`publicKey` aceita SPKI em base64, PEM, OpenSSH e JWK. A prova é a assinatura do desafio pela chave privada. **Nunca envie uma chave privada:** o servidor a recusa com `PRIVATE_KEY_NOT_ALLOWED`.

## Studio

Prefixo `/api/ogv/studio`, com a sessão da conta.

| Rota | Uso |
| --- | --- |
| `GET /models` | Modelos disponíveis |
| `GET /projects`, `POST /projects` | Lista e cria |
| `GET /projects/{projectId}` | Lê. `PATCH` e `DELETE` alteram |
| `POST /projects/{projectId}/runs` | Inicia o agente: `prompt`, `modelId`, `maxCreditsBudget` |
| `GET /runs/{runId}/stream` | Acompanha por SSE. `afterSeq` retoma |
| `POST /runs/{runId}/cancel` | Cancela |
| `POST /projects/{projectId}/build` | Empacota e verifica |
| `GET /projects/{projectId}/artifact` | Último pacote |
| `POST /projects/{projectId}/release-prep` | Liga a um app ou cria um rascunho |
