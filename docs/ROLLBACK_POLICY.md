# OGV — Política de Rollback Seguro e Anti-Downgrade

> **Implementação:** `validateRollbackEligibility` em `lib/ogv/trust.ts`, `requestChannelRollback` / `authorizeChannelRollback` em `lib/server/ogv/release-service.ts`, `executeAuthorizedRollback` em `lib/ogv/packages/manager.ts`.

## 1. Distinção Obrigatória de Cenários

| Cenário | Iniciado por | Descrição |
|---------|-------------|-----------|
| **Recuperação local de instalação interrompida** | Package Manager (`recoverInterruptedInstalls`) | Restaura o estado consistente após falha de escrita/fechamento de aba antes da confirmação da nova versão. |
| **Rollback de release em distribuição** | Solicitação do dev → autorização do OGV Security Center | Reverte o ponteiro do canal (`stable`/`beta`/`alpha`) para uma versão anterior aprovada com `authorizedRollbacks`. |
| **Downgrade solicitado pelo usuário** | Usuário | Permitido apenas quando autorizado por metadados oficiais atualizados e compatível com o schema de saves. |
| **Revogação emergencial de versão** | OGV Security Center (`revokeReleaseVersion`) | Bloqueia downloads imediatamente, registra em `revokedReleases` e pode bloquear execução (`blockExecution: true`). |

## 2. Requisitos para Restaurar uma Versão Anterior

`validateRollbackEligibility` aprova a restauração **somente** quando todos os critérios forem satisfeitos:
1. A versão alvo consta em `metadata.payload.releases`.
2. O hash SHA-256 do artefato confere exatamente com os metadados oficiais assinados (`ROLLBACK_HASH_MISMATCH`).
3. A versão alvo é compatível com o OGV Runtime atual (`runtimeVersion >= minRuntimeVersion`).
4. Existe uma entrada explícita em `metadata.payload.authorizedRollbacks[channel]` emitida pela **OGV Trust Authority** apontando para aquele `targetVersionId` e `targetSha256` (`ROLLBACK_NOT_AUTHORIZED`).
5. A versão alvo **não** está revogada — salvo se `allowVulnerableOverride: true` for explicitamente definido por decisão administrativa auditada (`ROLLBACK_TARGET_REVOKED`).
6. O schema de saves local (`currentSaveSchemaVersion`) é menor ou igual ao `storageSchemaVersion` da versão alvo (`SAVE_SCHEMA_INCOMPATIBLE`).

## 3. Proteção Contra Ataques de Downgrade / Replay

- Todo `OgvSignedDistributionMetadata` carrega um `metadataSequence` estritamente monotônico e `expiresAt`.
- A verificação rejeita metadados com sequência menor que a já registrada localmente (`METADATA_REPLAY_OR_DOWNGRADE`). Ela também verifica assinatura e expiração; a sequência protege dentro da história conhecida pelo cliente.
- Rollback legítimo sempre **incrementa** `metadataSequence` ao adicionar `authorizedRollbacks[channel]`, mantendo total compatibilidade com a proteção anti-downgrade.

## 4. Procedimento durante uma regressão

1. Registre `appId`, canal, `versionId`, versão, SHA-256, alcance e sintomas. Pause o rollout se precisar limitar novas atualizações pelo cliente.
2. Identifique o último artefato aprovado e valide a abertura com saves da versão regressiva. Se o schema anterior não ler dados migrados, prefira publicar uma correção que preserve o schema atual.
3. Solicite rollback no Portal com o alvo e a justificativa. Uma solicitação só registra o pedido; o Security Center precisa autorizar e atualizar o ponteiro.
4. Verifique o ponteiro, a sequência dos metadados e a instalação no perfil afetado. Teste usuários que já atualizaram e usuários que ainda estão no alvo. Não renomeie ou reempacote o artefato.
5. Se o incidente exigir bloquear execução ou download, trate revogação como ação separada. Dispositivos offline só recebem a decisão quando reconectarem.

Veja [atualizações](UPDATE_PROTOCOL.md) e [saves](SAVE_MIGRATION.md).
