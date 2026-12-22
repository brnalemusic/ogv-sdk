---
name: ogv-sdk
version: "0.1.0-beta"
description: Referência rápida da API pública window.OGV (v0.1.0) e permissões obrigatórias.
triggers: [sdk, api, window.OGV, storage, saves, notifications, achievements, permissions]
---

# Skill: `ogv-sdk`

## Objetivo
Garantir uso correto e exato das APIs reais do OGV SDK `0.1.0` sem inventar métodos inexistentes.

## Condições de utilização
Use sempre que integrar qualquer módulo `OGV.*`.

## Instruções
Verifique a lista de permissões em `manifest.json` antes de chamar métodos protegidos:
- `storage` → `OGV.storage.*`, `OGV.saves.*`
- `gamepad` → `OGV.input.rumble()`
- `fullscreen` → `OGV.display.requestFullscreen()`, `exitFullscreen()`
- `notifications` → `OGV.notifications.show()`
- `achievements` → `OGV.achievements.*`

## APIs disponíveis
- `system`: `getInfo`, `getVersion`, `getAssetUrl`, `readAsset`, `isOffline`
- `lifecycle`: `ready`, `onPause`, `onResume`, `onBeforeExit`, `onResize`, `requestExit`, `reportError`
- `input`: `getActiveMethod`, `onMethodChange`, `getGamepads`, `onGamepadAction`, `rumble`, `getBindings`
- `storage`: `get`, `set`, `remove`, `clear`, `keys`, `getQuota`
- `saves`: `saveSlot`, `loadSlot`, `listSlots`, `deleteSlot`
- `display`: `getViewport`, `requestFullscreen`, `exitFullscreen`, `getSafeArea`, `isReducedMotion`
- `audio`: `getVolume`, `isMuted`, `onVolumeChange`
- `keyboard`: `requestInput`, `dismiss`
- `notifications`: `show`
- `achievements`: `unlock`, `list`, `isUnlocked`
- `permissions`: `list`, `has`, `request`

## Exemplos executáveis
```js
const quota = await window.OGV.storage.getQuota();
if (quota.usageBytes < quota.quotaBytes - 1024) {
  await window.OGV.saves.saveSlot('autosave', { level: 3, score: 1200 }, { label: 'Fase 3' });
}
```

## Restrições
- Não invente APIs como `OGV.net.fetch`, `OGV.fs.readHost` ou `OGV.credits`.
- Todas as chamadas RPC têm limite de 1 MiB de payload e 120 chamadas/segundo.

## Erros comuns
- Chamar `OGV.storage.set()` sem `"storage"` em `permissions`.
- Disparar `notifications.show()` em loop (limite: 3 a cada 10s).

## Critérios de validação
- Todas as chamadas usam assinaturas presentes em `lib/ogv/sdk/types.ts`.

## Referências
- `docs/ogv/SDK_REFERENCE.md`
