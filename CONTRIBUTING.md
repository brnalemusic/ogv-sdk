# Contribuindo com o OGV SDK

Obrigado por ajudar a evoluir o **Open Gaming Vespera (OGV) SDK**!

## Ambiente local

Requer Node.js >= 20.0.0.

```bash
git clone https://github.com/brnalemusic/ogv-sdk.git
cd ogv-sdk
npm install
npm run build
npm run typecheck
npm test
npm run pack:check
```

## O que você pode contribuir

- Correções e melhorias no SDK (`src/sdk/` e `browser/ogv-sdk.js`).
- Ferramentas da CLI (`src/cli/`), validações (`src/format/`) e testes (`tests/`).
- Documentação em `docs/` e skills em `skills/`.
- Novos exemplos em `examples/`.

## Regras rápidas de Pull Request

1. Não adicione dependências de runtime em `package.json` sem justificativa clara.
2. Mantenha imports relativos em `src/**/*.ts` com extensão `.js` explícita (ESM `NodeNext`).
3. Execute `npm run build && npm run typecheck && npm test` antes de abrir o PR.
4. Não altere o arquivo `VERSION` em PRs comuns — o bump de release é feito pelos mantenedores na `main`.
5. Descreva claramente o que mudou e como testar.
