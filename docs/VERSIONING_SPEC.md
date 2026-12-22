# OGV — Especificação de Versionamento e Imutabilidade

> **Implementação:** `lib/ogv/semver.ts` (espelhado em `@brnalemusic/ogv-sdk/semver`) e `lib/ogv/format/manifest.ts`.

## 1. Semantic Versioning 2.0.0 Estrito

O OGV adota **SemVer 2.0.0** para todas as versões públicas de jogos e aplicativos, validado pela regex estrita:

```text
^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)
  (?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?
  (?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$
```

Exemplos aceitos:
- `1.0.0`, `1.1.0`, `2.0.0`
- `2.0.0-alpha.1`, `2.0.0-beta.2`, `2.0.0-beta.10`, `2.0.0-rc.1`
- `1.0.0+build.20261222` (metadados de build são ignorados na precedência)

Exemplos rejeitados:
- Zeros à esquerda em core numérico ou pré-release numérico (`01.0.0`, `1.0.0-beta.01`)
- Prefixos não-SemVer (`v1.0.0`, `1.0`, `latest`)

## 2. Regras de Precedência (sem ordenação lexicográfica)

`compareSemverStrict(a, b)` segue integralmente SemVer 2.0.0 §11:
1. Compara `major`, `minor`, `patch` como inteiros seguros.
2. Versão normal tem precedência maior que pré-release (`1.0.0 > 1.0.0-rc.1`).
3. Identificadores de pré-release são comparados da esquerda para a direita:
   - Dois numéricos → comparação numérica (`beta.2 < beta.10`).
   - Numérico vs. alfanumérico → numérico tem precedência menor (`1.0.0-1 < 1.0.0-alpha`).
   - Dois alfanuméricos → ordem ASCII (`alpha < beta < rc`).
4. Prefixo igual → mais identificadores tem precedência maior (`1.0.0-alpha < 1.0.0-alpha.1`).
5. Metadados de build (`+...`) nunca alteram precedência.

Ordem esperada:
```text
2.0.0-alpha.1 < 2.0.0-beta.2 < 2.0.0-beta.10 < 2.0.0-rc.1 < 2.0.0
```

## 3. Identificadores Monotônicos e Revisões Internas

- **`releaseNumber`**: inteiro positivo estritamente crescente por aplicativo (`1, 2, 3, ...`), atribuído sob lock (`withAppLock`) no upload.
- **`revisionNumber`**: revisão interna de tentativas pré-publicação. Caso um artefato em rascunho/`changes_requested` seja substituído antes da publicação, `revisionNumber` é incrementado e **qualquer aprovação anterior é invalidada**.
- **Sugestão de próxima versão (`suggestNextVersion`)**: calcula automaticamente o próximo `patch`, `minor`, `major`, `alpha`, `beta` ou `rc`.

## 4. Imutabilidade de Versões Publicadas

- Uma versão `published` (ou `archived`/`revoked`) fica vinculada permanentemente ao seu `approvedSha256` / `packageSha256`.
- No upload, coincidência com versão já aprovada, agendada, publicada ou revogada gera `DUPLICATE_VERSION`. Use o fluxo de revisão de rascunhos para correções antes da aprovação.
- Uma versão inferior ou de mesma precedência que a versão ativa **no canal de destino** gera `VERSION_NOT_MONOTONIC`. Sufixos `+build` diferentes não aumentam precedência.
- Qualquer alteração de conteúdo exige uma nova release com nova versão SemVer e nova revisão completa.
- O download público e a promoção de canal sempre revalidam o SHA-256 do artefato armazenado (`HASH_MISMATCH` bloqueia entrega).

## 5. Verificação Automatizada

- `tests/ogv-release-core.unit.test.ts` — precedência SemVer 2.0.0, rejeições e build metadata.
- `tests/ogv-release-lifecycle.unit.test.ts` — bloqueio de `DUPLICATE_VERSION`, `VERSION_NOT_MONOTONIC`, imutabilidade e concorrência sob `withAppLock`.
- No SDK público: `tests/release-cli.test.mjs` — `ogv release validate --base` e `@brnalemusic/ogv-sdk/semver`.

## 6. Decisões antes de empacotar

| Mudança | Escolha recomendada |
| --- | --- |
| Ajuste compatível de bug/mídia | Próximo `patch`, mesmo `id`; rerode QA nos bytes novos. |
| Recurso compatível | Próximo `minor`; anote novos requisitos de permissões ou Runtime. |
| Mudança incompatível de interface ou dados | Considere `major`, declare o schema de storage e forneça migração ou recuperação. |
| Mesmo artefato em outro canal | Promoção da release aprovada; não reconstrua nem mude o manifesto. |

Rode `ogv release validate <candidato.ogv> --base <anterior.ogv>` como verificação local; o servidor é a fonte do canal e do contador reais. Veja [Release Management](RELEASE_MANAGEMENT.md).
