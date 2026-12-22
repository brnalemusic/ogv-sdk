# Changelog

Todas as mudanças relevantes deste pacote são documentadas aqui.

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
