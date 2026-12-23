---
name: ogv-publishing
description: Prepare upload, assinatura, submissão, canais, rollout e rollback oficiais na OGV Store.
---

## Objetivo

Enviar uma versão rastreável para revisão e operar sua distribuição pelo fluxo autorizado.

1. Preserve o ID, incremente `manifest.version` e compare com a release anterior. Teste o artefato final e retenha seu SHA-256.
2. Registre o rascunho em quarentena. Para assinar com Ed25519, use `internalId`, `releaseNumber` e canal retornados pelo servidor, chave registrada e bytes intactos. Mantenha chave e token fora do pacote. Após cadastrar a chave pública no Portal, use `ogv release create <arquivo.ogv> --upload --app <appId> --channel stable --key <chave.json> --json` (ou `--sign` com `OGV_SIGNING_KEY`). Sucesso exige `signed: true`; se falhar, o rascunho permanece em quarentena e pode ser assinado via `ogv release sign <arquivo.ogv> --upload --app <appId> --version-id <versionId> --key <chave.json>`. Nunca submeta um rascunho que deveria estar assinado antes de confirmar sua assinatura.
   Configuração única: `ogv release keygen --out <caminho-seguro>/chave.json --public-out <caminho-seguro>/publica.json`. Registre apenas o SPKI público no Portal e guarde seu fingerprint em configuração confiável. O token CI/CD não registra chaves; use escopos create/status/submit. Nunca peça a chave privada em chat.
   Antes da submissão, use `ogv release verify <arquivo.ogv> --app <appId> --version-id <versionId> --fingerprint <sha256-da-chave-registrada> --json`. Exija `ok: true` e `fingerprintMatched: true`. Verificação criptográfica não é aprovação ou consulta de revogação da chave.
3. Envie à revisão com confirmação explícita dos termos. Aproximadamente 10 dias úteis é estimativa; aprovação e publicação são etapas distintas.
   Consulte `ogv release status --app <appId> --version-id <versionId>` para ler o feedback e histórico mais recentes. Com `--json`, confira `reviewLookup` e `reviewByVersion[versionId].reviewerNote`. Não presuma ausência de feedback quando a consulta estiver indisponível.
4. Promova o mesmo artefato aprovado sem rebuild. Use rollout para controlar oferta; rollback e revogação seguem o Security Center.

## Critérios de validação

Confirme hash, app, `versionId`, canal, estado real da submissão e, após publicação, o ponteiro ativo.

Consulte [CI/CD](https://chatvespera.vercel.app/ogv/docs?doc=release-management-e-cicd) e [Revisão](https://chatvespera.vercel.app/ogv/docs?doc=publicacao-e-revisao).

- Novas assinaturas usam `sha256CanonicalManifest` sobre o manifesto normalizado inspecionado do pacote. Não calcule o hash com a ordem das chaves retornada pelo banco de dados. O CLI confirma a equivalência de manifestos e o hash dos bytes do pacote; assinaturas legadas só são verificadas usando o digest legado do manifesto local inspecionado, nunca de representações remotas arbitrárias.
