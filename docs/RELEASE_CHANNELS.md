# OGV — Política de Canais de Distribuição

> **Constante:** `OGV_RELEASE_CHANNELS = ['stable', 'beta', 'alpha']` (`lib/ogv/constants.ts`).

## 1. Canais Independentes

| Canal | Uso | Padrão para usuários | Opt-in explícito |
|-------|-----|----------------------|------------------|
| `stable` | Releases finais prontas para público geral | **Sim** | Não |
| `beta` | Pré-lançamentos para validação ampla (ex.: `2.0.0-beta.2`) | Não | **Sim** |
| `alpha` | Testes iniciais e validação de recursos experimentais (ex.: `2.0.0-alpha.1`) | Não | **Sim** |

Cada canal mantém seu próprio ponteiro independente (`OgvChannelReleasePointer`: `activeVersionId`, `activeVersion`, `activeReleaseNumber`, `activeSha256`, `previousVersionId`, `previousVersion`, `rollout`).

## 2. Mesmas Garantias de Segurança em Todos os Canais

- Todos os canais passam por autorização, validação, quarentena e revisão administrativa. Se houver assinatura do desenvolvedor, ela é verificada. A aprovação registra o hash e a contrassinatura da plataforma.
- Canais experimentais **nunca** podem ser usados para distribuir software não aprovado.

## 3. Promoção sem Reconstrução (Hash-Idêntica)

Uma release aprovada em `alpha` ou `beta` pode ser promovida para `beta` ou `stable` **sem rebuild** via `promoteReleaseToChannel` (Admin `/api/admin/ogv/security`, Developer Portal ou `ogv release promote --to stable`), desde que:
1. O ator possua permissão (`admin`, `owner`, `maintainer` ou `release_manager` — ação `promote_channel`).
2. A versão esteja `approved` ou `published` e **não** esteja revogada.
3. O artefato armazenado tenha SHA-256 **exatamente idêntico** ao `approvedSha256`.
4. Quando houver assinatura do desenvolvedor, a chave não esteja revogada.
5. Para atores não-admin: exista contrassinatura na política vigente e zero alertas de severidade `critical`.
6. Novos metadados do canal de destino sejam contrassinados pela OGV Trust Authority e publicados com incremento de `metadataSequence` e auditoria em `ogv_audit_logs`.

## 4. Troca de Canal pelo Usuário e Saves

- Mudanças para `beta` ou `alpha` exigem confirmação explícita no Package Manager (`/ogv/library`), registrando `experimentalOptInAt`.
- Saves são preservados sempre que `storageSchemaVersion` for compatível.
- Downgrades silenciosos entre canais com schema incompatível são bloqueados com aviso claro ao usuário (`SAVE_SCHEMA_INCOMPATIBLE`).

## Exemplo: validar em `beta`, depois promover

1. Envie `0.3.0` para revisão no canal `beta` e espere a distribuição desse pacote aprovado.
2. Em um perfil de QA com opt-in em `beta`, teste instalação, permissões, migração e funcionamento.
3. Promova o `versionId` para `stable` pelo Portal ou pela CLI. A promoção usa o mesmo SHA-256 e cria o rollout de destino em 100% na implementação atual.
4. Se a próxima entrega precisar de um novo código ou versão pública, empacote outra release. Promover `0.3.0-beta.1` não renomeia o artefato para `0.3.0`.

Canal e SemVer têm finalidades diferentes: o canal seleciona a distribuição; o sufixo SemVer faz parte da identidade e da ordenação. Coordenar os dois evita que uma troca de canal seja interpretada como downgrade.
