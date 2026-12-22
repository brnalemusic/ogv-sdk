# Referência da API HTTP do OGV

Base hospedada: `https://chatvespera.vercel.app`. Nos caminhos, `{id}`/`{appId}` é o ID público do manifesto; `{versionId}`, `{submissionId}`, `{projectId}` e `{runId}` são identificadores retornados pelo servidor.

## Autenticação e respostas

Rotas públicas da Loja não exigem uma sessão. Para rotas interativas, use `Authorization: Bearer <Firebase ID token>` da conta Vespera. Contas anônimas não podem enviar pacotes, criar projetos autenticados ou executar o agente. O bearer CI `ogv_ci_…` é aceito apenas em operações com escopo explícito e não substitui autorização no app. Para chamadas JSON com corpo, use `Content-Type: application/json`; upload usa `multipart/form-data`.

Erros JSON geralmente têm `error` e, quando aplicável, `code` e `inspection`. Verifique o status HTTP antes do corpo: autenticação/escopo pode resultar em `401`, proibição em `403`, recurso indisponível em `404` ou `410`, e validação em `400`. Rotas administrativas podem responder `404` ao ator sem acesso. Não logue headers de credenciais.

## Loja e distribuição

| Método e rota | Parâmetros e resposta |
| --- | --- |
| `GET /api/ogv/store` | `q`, `type=game\|application`, `category`; `{ items }`. |
| `GET /api/ogv/store/{id}` | `{ item }` ou `404`. |
| `GET /api/ogv/store/status` | `ids` separados por vírgulas; `{ statuses }`. |
| `GET /api/ogv/store/{id}/metadata` | `channel`, `cohortId` opcionais; `{ metadata, authorityPublicKeys, rolloutEligibility? }`. |
| `GET /api/ogv/store/{id}/download` | `channel`, `versionId`; responde bytes com `X-OGV-SHA256`, `X-OGV-Version`, `X-OGV-Version-Id`, `X-OGV-Release-Number`, `X-OGV-Channel`. Aceita `Range: bytes=<início>-<fim opcional>`. |
| `GET /api/ogv/store/{id}/media/{slot}` | `icon`, `cover`, `banner` ou `screenshot-0` a `screenshot-9`; aceita versão `v` (ID da release). Use as URLs de mídia retornadas pela listagem. |
| `GET /api/ogv/trust/keys` | Chaves públicas de confiança e versão da política; veja [protocolo de atualização](UPDATE_PROTOCOL.md). |

## Developer Center

Prefixo `/api/ogv/developer`. “CI” indica o escopo exigido quando a operação aceita bearer de automação. As verificações de papel e estado continuam aplicáveis.

| Método e rota | Contrato | CI |
| --- | --- | --- |
| `GET /apps`, `POST /apps` | Listagem da conta ou cadastro com `id`, `name`, `description`, `type`, e categorias/tags opcionais. | — |
| `GET /apps/{appId}`, `PATCH /apps/{appId}` | Detalhe, canais e metadados; PATCH de metadados editáveis. | GET `release:status` |
| `POST /upload` | Multipart `file`, `appId?`, `channel?`, `releaseNotes?`, `developerSignature?` (JSON como string). Responde `{ ok, app, version, inspection, diffReport, idempotentReplay }`. | `release:create` |
| `GET /submissions`, `POST /submissions` | Lista da conta ou envio de `{ appId, versionId, confirmedReviewTerms, channel?, initialRolloutPercentage?, requestCriticalSecurity? }`. | `release:status` / `release:submit` |
| `GET /apps/{appId}/releases` | Lista `versions` ordenada por SemVer, canais e sugestões. | `release:status` |
| `GET /apps/{appId}/releases/{versionId}` | `{ version }`. | `release:status` |
| `POST /apps/{appId}/releases/{versionId}` | Ações abaixo. | Depende da ação |
| `GET /apps/{appId}/rollout`, `POST /apps/{appId}/rollout` | Lê canais ou aplica `{ channel, type, percentage?, reason? }`. | `release:status` / `release:rollout` |
| `GET /apps/{appId}/collaborators`, `POST …`, `DELETE …` | Lista, edita `{ targetUid, role }`, remove por `uid`. | — |
| `GET /apps/{appId}/transfer`, `POST …` | Consulta e ações `initiate`, `accept`, `cancel`, `request_delist`. | — |
| `GET /versions/{versionId}/package` | Download do artefato privado mediante autorização. | — |
| `GET /keys`, `POST /keys`, `DELETE /keys` | Lista, registra `{ label?, publicKeySpkiBase64 }` ou revoga por `keyId`. | — |
| `GET /tokens`, `POST /tokens`, `DELETE /tokens` | Lista, cria `{ label?, appInternalId?, scopes, expiresInDays? }` ou revoga por `tokenId`. `plainToken` é retornado somente na criação. | — |

### Ações JSON de uma versão

| `action` | Campos adicionais | Escopo CI |
| --- | --- | --- |
| `attach_signature` | `signature` (objeto `.sig.json`) | `release:create` |
| `cancel` | `reason?` | `release:cancel` |
| `promote` | `targetChannel`, `reason?` | `release:promote` |
| `schedule`, `cancel_schedule` | Para agendar: `scheduledAt` ISO-8601 e `timezone` IANA. | — |
| `archive` | Nenhum | — |
| `voluntary_suspend`, `request_rollback`, `request_critical_security` | `reason`; para rollback, `channel`; para prioridade, `justification`. | — |

Upload e submissão aceitam `Idempotency-Key`. Upload novo retorna `201` e replay de upload pode retornar `200`. Consulte [CLI de release](RELEASE_MANAGEMENT.md) para a sequência real de autorização, assinatura e revisão.

## Studio

Prefixo `/api/ogv/studio`. O projeto e a execução são acessados no contexto da conta proprietária.

| Método e rota | Contrato |
| --- | --- |
| `GET /models` | Modelos disponíveis à conta. |
| `GET /projects`, `POST /projects` | Lista/cria projetos. |
| `GET /projects/{projectId}` | Projeto e histórico de execuções acessíveis. |
| `PATCH /projects/{projectId}`, `DELETE …` | Atualiza `files` e configurações aceitas ou remove o projeto. |
| `POST /projects/{projectId}/runs` | `prompt`, `modelId`, `maxCreditsBudget`, `executorModelId?`, `reasoningEffort?`, `resumeRunId?`; aguarda execução e retorna `{ runId, run }`. |
| `GET /runs/{runId}`, `GET /runs/{runId}/stream` | `afterSeq`; snapshot JSON ou SSE com `studio_event`, `studio_state`, `studio_done`. Reabra o stream com a última sequência recebida se necessário. |
| `POST /runs/{runId}/cancel` | Solicita cancelamento. |
| `POST /projects/{projectId}/build` | Empacota e roda smoke; confira `ok` e `smokeTest`, além do status HTTP. |
| `GET /projects/{projectId}/artifact` | Último artefato do projeto. |
| `GET /projects/{projectId}/release-prep` | Contexto de vínculo e preparo da próxima versão. |
| `POST /projects/{projectId}/release-prep` | `action: "link"` com `appId` ou `null`; `action: "create_release"` cria rascunho com o último artefato. |
| `POST /projects/{projectId}/publish` | Rota de envio do último artefato para rascunho. Apesar do nome, ainda requer submissão, revisão e publicação. |

## Administração e agendamento

- `/api/admin/ogv/overview` (`GET`), `/submissions/{submissionId}` (`GET`), `/submissions/{submissionId}/action` (`POST`) e `/versions/{versionId}/download` (`GET`) sob o mesmo prefixo `/api/admin/ogv`: fila, detalhe, ação de revisão e artefato.
- `/api/admin/ogv/security` (`POST`): promoção, autorização de rollback, classificação crítica, revogação de versão/chave, interrupção e processamento de agendados. `/api/admin/ogv/sponsorship` (`GET`, `POST`): patrocínio editorial da Loja.
- `/api/cron/ogv-scheduled-releases` (`GET`): processa releases devidas; envie `Authorization: Bearer <CRON_SECRET>` a partir de infraestrutura autorizada. A resposta inclui `processed`, `published` e `blocked`.

Os `route.ts` são a fonte dos campos específicos de administração. Para integrações estáveis, prefira a CLI pública e registre a versão contra a qual o seu fluxo foi testado.
