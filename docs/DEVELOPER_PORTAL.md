# OGV — Developer Portal, Chaves, Equipes e Studio

> **Rotas:** `/ogv/developer`, `/ogv/developer/projects`, `/ogv/developer/apps/[appId]`, `/ogv/developer/security`, `/ogv/studio/[projectId]`.

## Primeiro acesso e rotina de equipe

1. Entre com uma conta Vespera. Em **Projetos**, crie ou abra o app com o mesmo ID do `manifest.json`. Use o campo de metadados para apresentar o título, e a seção de releases para alterar o pacote.
2. Convide colaboradores por UID e escolha o menor papel que permite a tarefa. Organize quem pode subir rascunhos, quem revisa o changelog internamente e quem aciona a distribuição.
3. Em **Segurança**, gere a chave de assinatura e guarde o JSON baixado no cofre da equipe; o Portal não recupera a chave privada. Crie tokens distintos por pipeline e evite compartilhar o mesmo token entre publicação e leitura.
4. Ao subir um `.ogv`, confirme o `versionId` e o hash no Portal. Acompanhe a aprovação em **Submissões** e os ponteiros em **Canais & Rollout**. Siga [publicação e revisão](SECURE_PUBLISHING.md) para entender o que já chegou à Loja.

## 1. Console de Release Management (`/ogv/developer/apps/[appId]`)

Três abas integradas a dados reais do backend (sem aprovações simuladas):
- **Releases:** exibe `internalId`/`packageId` imutáveis, ponteiros de canal ativos, upload `.ogv` com progresso real XHR para quarentena (não derruba versão publicada), badges de assinatura/autoridade/rollout/agendamento, smoke test, `OgvVersionDiffViewer`, envio para revisão (~10 dias úteis), cancelamento, agendamento com fuso IANA, promoção para `stable`, suspensão voluntária, solicitação de rollback e arquivamento.
- **Canais & Rollout:** estado e controle de rollout (`1%`, `5%`, `10%`, `25%`, `50%`, `100%`, pausar, retomar e interrupção emergencial) por canal.
- **Equipe & Transferência:** gestão RBAC de colaboradores, transferência de propriedade e solicitação de retirada da loja.

## 2. Chaves Ed25519 e Tokens CI/CD (`/ogv/developer/security`)

- **Chaves de assinatura Ed25519:** geradas client-side (WebCrypto) — a chave privada **nunca** é enviada ao servidor. Apenas a chave pública SPKI e o fingerprint SHA-256 são registrados em `ogv_developer_keys`. Suporta revogação imediata.
- **Tokens CI/CD (`ogv_ci_...`):** armazenados apenas como hash SHA-256 em `ogv_ci_tokens`. Possuem 7 escopos granulares:
  `release:create`, `release:validate`, `release:submit`, `release:status`, `release:cancel`, `release:promote`, `release:rollout`.
  - Podem ser restritos a um único aplicativo (`appInternalId`).
  - **Nunca** escalam para privilégios administrativos (`isAdmin: false`).
  - **Nunca** ignoram revisão administrativa, contrassinatura oficial ou políticas de segurança.
  - O token em texto só aparece na criação. Registre label, validade e finalidade, sem copiar o segredo em tickets ou logs. Para rotação, emita o novo token, valide o pipeline e revogue o antigo.

## 3. Matriz RBAC de Colaboradores

Validação exclusivamente server-side (`lib/server/ogv/repository.ts`):

| Ação | `owner` | `maintainer` | `release_manager` | `developer` | `viewer` |
|------|---------|--------------|-------------------|-------------|----------|
| `view` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `upload_draft` | ✓ | ✓ | ✓ | ✓ | — |
| `edit_metadata` | ✓ | ✓ | — | — | — |
| `submit_review` / `cancel_submission` / `archive_version` | ✓ | ✓ | ✓ | — | — |
| `promote_channel` / `schedule_release` / `manage_rollout` | ✓ | ✓ | ✓ | — | — |
| `voluntary_suspend` / `request_rollback` / `request_critical_security` | ✓ | ✓ | ✓ | — | — |
| `manage_collaborators` | ✓ | ✓* | — | — | — |
| `transfer_ownership` / `request_delist` | ✓ | — | — | — | — |

*\*`maintainer` não pode atribuir `owner` nem promover para `maintainer` (`USE_TRANSFER_FLOW` / `PRIVILEGE_ESCALATION_BLOCKED`).*

## 4. Transferência Segura de Propriedade

Fluxo implementado em `initiateOwnershipTransfer` / `acceptOwnershipTransfer` (`/api/ogv/developer/apps/[appId]/transfer`):
1. Requer **reautenticação recente** (`OGV_REAUTH_MAX_AGE_SECONDS = 900s`) do proprietário atual **e** do novo proprietário.
2. Exige consentimento mútuo (solicitação com expiração de `72h` + aceitação explícita).
3. Preserva `internalId`, `packageId`, `ownershipHistory` e **não** reatribui retroativamente assinaturas de versões antigas.
4. Revoga automaticamente tokens CI/CD vinculados ao proprietário anterior naquele aplicativo e registra auditoria completa.

## 5. Integração com OGV Studio

No drawer *Release & Publicação* de `/ogv/studio/[projectId]` (`/api/ogv/studio/projects/[projectId]/release-prep`):
- Vincula o projeto a um aplicativo para o qual o desenvolvedor pode enviar rascunhos (`linkedAppId` / `linkedAppInternalId`).
- **`IDENTITY_LOCKED` guardrail** (`lib/server/ogv/studio/tools.ts`): impede que ferramentas de IA alterem `manifest.id` em projetos vinculados.
- Sugere próxima versão SemVer e rascunho de changelog editável a partir do diff.
- O código-fonte permanece privado. O harness de IA **não** possui acesso a chaves privadas, não aprova, não assina e não publica autonomamente — artefatos vão sempre para quarentena.

## Onde investigar

| Problema | Onde conferir |
| --- | --- |
| Botão de ação não aparece ou devolve 403 | Papel em **Equipe & Transferência**, escopo do token e estado atual. |
| Novo membro precisa só enviar builds | `developer` pode enviar rascunho; `release_manager` controla a submissão e a distribuição. |
| Revisão pediu alteração | Abra a submissão e leia a nota. Revalide artefato, notas, versão e assinatura após corrigir. |
| Repositório/publisher mudou de responsável | Use transferência explícita; confira novos agentes de CI e chaves registradas antes do próximo envio. |

Para integração automatizada, consulte [Release Management](RELEASE_MANAGEMENT.md) e [API HTTP](HTTP_API.md).
