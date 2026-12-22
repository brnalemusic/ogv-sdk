---
name: ogv-testing
version: "0.1.0-beta"
description: Estratégia de testes unitários, smoke tests, validação de manifesto e verificação no Runtime real.
triggers: [testes, test, smoke, debug, erro, validar, verificacao]
---

# Skill: `ogv-testing`

## Objetivo
Validar deterministicamente pacotes, manifesto, integração com SDK, persistência e ciclo de vida antes de publicar.

## Condições de utilização
Use ao finalizar uma funcionalidade, corrigir falhas ou preparar submissão.

## Instruções
1. Rode `npm run ogv -- validate .` para checar manifesto, arquivos obrigatórios e alertas de segurança.
2. Rode `npm run ogv -- build .` para detectar referências relativas quebradas em `index.html`.
3. Rode `npm run ogv -- pack . --out dist/<id>-<version>.ogv` e `npm run ogv -- inspect dist/<id>-<version>.ogv`.
4. Teste no Runtime real (Preview do Studio, Developer Center ou importação local em `/ogv/library`):
   - Abertura e sinalização `OGV.lifecycle.ready()`.
   - Ausência de erros JavaScript nos logs da sessão.
   - Persistência de dados após fechar e reabrir.
   - Pausa, retomada e encerramento limpo.
   - Teclado, mouse, controle e touch.

## APIs disponíveis
- `OGV.lifecycle.reportError(message, detail)`
- Logs da sessão no OGV Runtime / Studio Preview / Developer Center.

## Exemplos executáveis
```bash
npm run ogv -- validate ./meu-jogo
npm run ogv -- build ./meu-jogo
npm run ogv -- pack ./meu-jogo --out ./dist/meu-jogo.ogv
npm run ogv -- inspect ./dist/meu-jogo.ogv
```

## Restrições
- Nunca declare que um teste passou sem executá-lo.
- Smoke tests automatizados não substituem avaliação manual de diversão ou balanceamento.

## Erros comuns
- Testar apenas abrindo `index.html` diretamente no navegador (sem CSP nem sandbox).

## Critérios de validação
- `inspect` retorna `valid: true` e zero erros.
- Todos os fluxos principais verificados no Runtime isolado.

## Referências
- `docs/ogv/GETTING_STARTED.md`
