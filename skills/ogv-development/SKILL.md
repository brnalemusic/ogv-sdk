---
name: ogv-development
version: "0.1.0-beta"
description: Visão geral obrigatória para criar jogos e aplicativos compatíveis com o OGV (Open Gaming Vespera).
triggers: [ogv, iniciar projeto, arquitetura, criar, desenvolver, manifesto]
---

# Skill: `ogv-development`

## Objetivo
Guiar o desenvolvimento de ponta a ponta de jogos e aplicativos empacotados no formato `.ogv` (`0.1.0-beta`) para execução isolada no OGV Runtime.

## Condições de utilização
Use ao iniciar qualquer projeto OGV ou planejar arquitetura, arquivos, permissões e ciclo de vida.

## Instruções
1. Inicialize o projeto com `npm run ogv -- init <dir> --id <id> --name "<nome>" --type game|application`.
2. Mantenha `manifest.json` na raiz do pacote com `schemaVersion: 1`, `minRuntimeVersion: "0.1.0"` e `sdkVersion: "0.1.0"`.
3. Use apenas caminhos relativos normalizados (`./styles.css`, `./main.js`, `./assets/icon.png`, `./assets/cover.png`, `./assets/banner.png`).
4. Inclua obrigatoriamente as 3 imagens PNG em `assets/`: ícone `1:1` (rec. `512×512`), capa `16:9` (rec. `1280×720`) e banner `21:9` (rec. `1680×720`).
4. Aguarde inicialização e chame `window.OGV.lifecycle.ready()` assim que o primeiro frame estiver utilizável.
5. Solicite somente as permissões realmente necessárias em `manifest.json`.
6. Valide, faça build e empacote via CLI: `validate` → `build` → `pack` → `inspect`.

## APIs disponíveis
- `OGV.system.getInfo()`, `getVersion()`, `getAssetUrl(path)`, `readAsset(path)`, `isOffline()`
- `OGV.lifecycle.ready()`, `onPause()`, `onResume()`, `onBeforeExit()`, `onResize()`, `requestExit()`, `reportError()`
- Módulos especializados: `input`, `storage`, `saves`, `display`, `audio`, `keyboard`, `notifications`, `achievements`, `permissions`.

## Exemplos executáveis
```js
(async () => {
  const ogv = window.OGV;
  if (ogv) {
    const info = await ogv.system.getInfo();
    console.log('App:', info.appId, 'Runtime:', info.runtimeVersion);
    ogv.lifecycle.ready();
  }
})();
```

## Restrições
- Não acesse `window.top`, `window.parent`, cookies ou APIs privadas do Vespera.
- Não carregue scripts/fontes/imagens externas HTTP(S) — a CSP usa `connect-src 'none'`.
- Não inclua binários nativos (`.exe`, `.dll`, `.sh`, `.apk`).

## Erros comuns
- Esquecer `OGV.lifecycle.ready()` → timeout de inicialização (12s).
- Omitir `assets/icon.png` (1:1), `assets/cover.png` (16:9) ou `assets/banner.png` (21:9) em formato PNG real.
- Referenciar caminhos com `../` ou barra invertida `\`.

## Critérios de validação
- `npm run ogv -- validate .` retorna código 0.
- `npm run ogv -- pack .` gera `.ogv` com SHA-256 válido.
- `npm run ogv -- inspect <arquivo.ogv>` confirma `valid: true`.

## Referências
- `docs/ogv/GETTING_STARTED.md`
- `docs/ogv/OGV_FORMAT_SPEC.md`
- `docs/ogv/SDK_REFERENCE.md`
