---
name: ogv-publishing
description: Prepare upload, assinatura, submissão, canais, rollout e rollback oficiais na OGV Store.
---

## Objetivo

Enviar uma versão rastreável para revisão e operar sua distribuição pelo fluxo autorizado.

1. Preserve o ID, incremente `manifest.version` e compare com a release anterior. Teste o artefato final e retenha seu SHA-256.
2. Registre o rascunho em quarentena. Para assinar com Ed25519, use `internalId`, `releaseNumber` e canal retornados pelo servidor, chave registrada e bytes intactos. Mantenha chave e token fora do pacote. Após cadastrar a chave pública no Portal, use `ogv release create <arquivo.ogv> --upload --app <appId> --channel stable --key <chave.json> --json` (ou `--sign` com `OGV_SIGNING_KEY`). Sucesso exige `signed: true`; se falhar, o rascunho permanece em quarentena e pode ser assinado via `ogv release sign <arquivo.ogv> --upload --app <appId> --version-id <versionId> --key <chave.json>`. Nunca submeta um rascunho que deveria estar assinado antes de confirmar sua assinatura.
3. Envie à revisão com confirmação explícita dos termos. Aproximadamente 10 dias úteis é estimativa; aprovação e publicação são etapas distintas.
4. Promova o mesmo artefato aprovado sem rebuild. Use rollout para controlar oferta; rollback e revogação seguem o Security Center.

## Critérios de validação

Confirme hash, app, `versionId`, canal, estado real da submissão e, após publicação, o ponteiro ativo.

Consulte [CI/CD](https://chatvespera.vercel.app/ogv/docs?doc=release-management-e-cicd) e [Revisão](https://chatvespera.vercel.app/ogv/docs?doc=publicacao-e-revisao).
