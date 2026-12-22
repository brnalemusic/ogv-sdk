# Changelog

Todas as mudanças relevantes deste pacote são documentadas aqui.

## [0.2.0-beta.1] — 2026-12-22

### Adicionado
- **Release Management completo**: suporte a canais independentes (`stable`, `beta`, `alpha`), promoção hash-idêntica, staged rollout determinístico via SHA-256 (`1%`–`100%`), metadados de distribuição assinados, RBAC e transferência segura de propriedade.
- **SemVer 2.0.0 estrito** (`@brnalemusic/ogv-sdk/semver`): `parseSemver`, `compareSemverStrict`, `sortSemverAsc/Desc`, `assertVersionStrictlyGreater` e `suggestNextVersion`.
- **Infraestrutura criptográfica Ed25519 zero-dep** (`@brnalemusic/ogv-sdk/trust`): `generateEd25519KeyPair`, `signReleaseArtifact`, `verifyReleaseDeveloperSignature`, `countersignReleaseArtifact`, `verifyAuthorityCountersignature`, `signDistributionMetadata`, `verifySignedDistributionMetadata` e `validateRollbackEligibility`.
- **Analisador diferencial** (`@brnalemusic/ogv-sdk/diff`): `compareOgvPackages` detectando alterações de arquivos/hashes, manifesto, entrypoint, dependências, APIs, comunicação, schema de storage e alertas de segurança.
- **Motor de staged rollout** (`@brnalemusic/ogv-sdk/rollout`): atribuição determinística de coortes sem fingerprinting invasivo.
- **Contratos de migração de saves no SDK (`OGV.saves.*`)**: `getSchemaVersion`, `setSchemaVersion`, `createBackup`, `listBackups`, `restoreBackup` e `migrate` com backup automático e rollback em falha (também no `browser/ogv-sdk.js`).
- **Novos campos opcionais no manifesto v1**: `storageSchemaVersion` e `minCompatibleSaveVersion`.
- **CLI `ogv release *`**: `keygen`, `create`, `validate [--base]`, `sign [--upload]`, `submit`, `status`, `history`, `cancel`, `promote` e `rollout` com tokens CI/CD de escopo restrito (`OGV_TOKEN`), `Idempotency-Key` e suporte a `--flag=value`.
- **Exemplos de referência v0.2.0**: `ogv-snake-v2` (`ogv-snake-0.2.0.ogv`) e `ogv-notes-v2` (`ogv-notes-0.2.0.ogv`) com migração real de schema v1 → v2.

## [0.1.0-beta.1] — 2026-12-22

### Adicionado
- Primeira release pública do **OGV SDK** (`@brnalemusic/ogv-sdk`) fora do monorepo do Vespera.
- CLI global `ogv` sem dependências de runtime: `init`, `validate`, `build`, `test`, `pack`, `inspect`, `version`, `update`, `help`.
- Controle centralizado de versão via arquivo único `VERSION` + `scripts/sync-version.mjs`.
- Verificação e auto-update via GitHub Releases (`ogv update [--check] [--force]`).
- Validador e tester estático (`ogv test`) checando referências locais/externas, padrões inseguros e round-trip `.ogv`.
- Documentação pública (`docs/`), 11 skills oficiais (`skills/`) e 5 pacotes `.ogv` de referência (`examples/`).
- Landing page minimalista para desenvolvedores publicada no GitHub Pages (`site/`).
- Workflows de GitHub Actions: CI, Pages e Release + publicação no GitHub Packages.
