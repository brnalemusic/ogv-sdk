---
name: ogv-publishing
version: "0.2.0-beta"
description: Ciclo de vida completo de publicação, atualização, assinatura Ed25519, canais, staged rollout, rollback e CI/CD na OGV Store.
triggers: [publicar, store, submissao, revisao, aprovacao, desenvolvedor, versao, release, rollout, canal, rollback, ci]
---

# Skill: `ogv-publishing`

## Objetivo
Orientar o envio e manutenção segura de jogos e aplicativos durante todo o ciclo de vida na OGV Store, incluindo Developer Portal, OGV Studio e CLI `ogv release`.

## Condições de utilização
Use ao preparar metadados, gerar chaves Ed25519, atualizar versões, comparar diffs, gerenciar canais (`stable`/`beta`/`alpha`), configurar rollout progressivo ou automatizar submissões em CI/CD.

## Instruções
1. Preserve a identidade permanente do aplicativo (`internalId` e `id`/`packageId`). Atualizações incrementam `manifest.version` segundo SemVer 2.0.0 estrito.
2. Valide e compare com a versão publicada anterior:
   `ogv release validate ./dist/meu-app-0.2.0.ogv --base ./dist/meu-app-0.1.0.ogv`
3. Gere seu par de chaves localmente (`ogv release keygen`), cadastre a chave pública em `/ogv/developer/security` e assine o artefato com `ogv release sign`.
4. Envie para quarentena via Developer Center (`/ogv/developer/apps/<appId>`) ou CLI (`ogv release create --upload --channel stable|beta|alpha --signature ...`). Uma nova submissão **nunca** derruba a versão publicada.
5. Confirme o envio para análise ciente do prazo estimado:
   **"Seu jogo ou aplicativo será analisado pela equipe administrativa do Vespera. O prazo estimado de análise é de aproximadamente 10 dias úteis."**
6. Acompanhe estados (`draft` → `pending_review` → `in_review` → `approved`/`scheduled` → `published` → `suspended`/`archived`/`revoked`).
   Consulte `ogv release status --app <appId> --version-id <versionId>` para ler feedback e histórico. Com `--json`, leia `reviewByVersion[versionId].reviewerNote` e verifique `reviewLookup`; se indisponível, não presuma ausência de feedback.
7. Promova versões aprovadas de `alpha`/`beta` para `stable` sem reconstruir (hash SHA-256 idêntico) com `ogv release promote --to stable`.
8. Distribua progressivamente via `ogv release rollout` (`1%`, `5%`, `10%`, `25%`, `50%`, `100%`, `pause`, `resume`, `halt`).

## APIs disponíveis
- Developer Center: `/ogv/developer`, `/ogv/developer/projects`, `/ogv/developer/apps/[appId]`, `/ogv/developer/security`.
- CLI: `ogv release <keygen|create|validate|sign|submit|status|history|cancel|promote|rollout>`.

## Exemplos executáveis
```bash
export OGV_TOKEN="ogv_ci_..."
ogv release keygen --out .ogv-key.json
ogv release validate ./dist/meu-app-0.2.0.ogv --base ./dist/meu-app-0.1.0.ogv
ogv release sign ./dist/meu-app-0.2.0.ogv --key .ogv-key.json
ogv release create ./dist/meu-app-0.2.0.ogv --upload --app meu-app --channel beta --signature ./dist/meu-app-0.2.0.ogv.sig.json
ogv release submit --app meu-app --version-id <versionId> --channel beta --confirm-review-terms
```

## Restrições
- Nenhuma aprovação é automática (nem após 10 dias úteis, nem para projetos gerados por IA, nem via tokens CI/CD).
- O OGV Studio e a API de upload recusam automaticamente qualquer `.ogv` sem `assets/icon.png` (`1:1`), `assets/cover.png` (`16:9`) e `assets/banner.png` (`21:9`) em PNG real.
- Versões publicadas são imutáveis e permanentemente vinculadas ao hash SHA-256 e à contrassinatura da OGV Trust Authority.
- Rollbacks e classificações de segurança crítica obrigatórias exigem autorização do OGV Security Center.

## Erros comuns
- Reutilizar uma versão já publicada ou tentar downgrade sem autorização.
- Esquecer `--confirm-review-terms` em `ogv release submit`.
- Commitar a chave privada Ed25519 ou `OGV_TOKEN` no repositório.

## Critérios de validação
- Pacote validado com `ogv release validate`, assinado com Ed25519, submetido em quarentena e rastreável por `Idempotency-Key`.

## Referências
- `docs/ogv/RELEASE_MANAGEMENT.md`
- `docs/ogv/VERSIONING_SPEC.md`
- `docs/ogv/SECURE_PUBLISHING.md`
