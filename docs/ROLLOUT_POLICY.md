# OGV — Política de Staged Rollout

> **Implementação:** `lib/ogv/rollout.ts` (espelhado em `@brnalemusic/ogv-sdk/rollout`), `lib/server/ogv/release-service.ts`, `app/api/ogv/developer/apps/[appId]/rollout/route.ts`.

## 1. Porcentagens Suportadas

`OGV_ROLLOUT_PERCENTAGES = [1, 5, 10, 25, 50, 100]`

O controle atua sobre a release ativa, publicada e não revogada do canal. Para definir a porcentagem inicial antes da distribuição, use a configuração durante a submissão.

## 2. Atribuição Determinística de Coortes (Sem Fingerprinting)

```text
bucket = parseInt(SHA-256(`${appInternalId}:${versionId}:${cohortSalt}:${cohortIdentity}`).slice(0, 8), 16) % 100
eligible = bucket < rollout.percentage
```

- O `cohortIdentity` do cliente (`getOrCreateCohortId()` em `lib/ogv/packages/manager.ts`) é um identificador aleatório local persistido sem coleta de dados pessoais ou *device fingerprinting* invasivo.
- O mesmo `(app, versão, salt, coorte)` sempre cai no mesmo bucket `[0, 99]`, evitando alternância aleatória entre versões.
- Um rollout **não** permite entregar artefatos diferentes sob a mesma identidade de release (o SHA-256 do artefato é único e imutável).

## 3. Operações e Regras de Monotonicidade

| Ação | Comportamento |
|------|---------------|
| `start` | Inicializa um novo rollout e um novo salt para o ponteiro ativo (`100%` entra como `completed`). Não use para retomar um rollout existente. |
| `increase` | Só permite **aumentar** a porcentagem (`>= atual`). Reduções silenciosas são bloqueadas (`ROLLOUT_DECREASE_FORBIDDEN`). |
| `pause` | Interrompe temporariamente novas entregas (`paused`); pode ser retomado. |
| `resume` | Retoma um rollout `paused` mantendo o mesmo `cohortSalt` e porcentagem. |
| `halt` | Interrompe emergencialmente (`halted`) e registra justificativa (mín. 3 caracteres). `resume` e `increase` não se aplicam ao rollout interrompido; coordene uma nova release ou rollback autorizado. |

## 4. Acompanhamento operacional

`OgvRolloutState` define `eligibleChecksCount`, `deliveredCount` e `failureReportsCount`. Esses campos não devem ser tratados como um painel completo de adoção; confirme se existem métricas coletadas no ambiente antes de usá-los como gatilho de promoção.

Desenvolvedores (`owner`, `maintainer`, `release_manager`) e o OGV Security Center podem pausar ou interromper emergencialmente via Portal, Admin ou CLI (`ogv release rollout`).

1. Defina critério de aceite antes de liberar (abertura, migração, erros de download, regressões).
2. Valide que perfis dentro e fora da coorte recebem a indicação esperada no cliente padrão. Quem já instalou os bytes não volta a uma versão anterior apenas por `pause` ou `halt`.
3. Aumente em etapas mantendo o salt. Se houver falha, pause a oferta e use [rollback/revogação](ROLLBACK_POLICY.md) quando necessário.

Rollout é política de oferta em clientes da Loja. A rota de download de um artefato publicado não é um controle privado de acesso baseado em coorte. Trate uma release publicada em qualquer canal como distribuível.
