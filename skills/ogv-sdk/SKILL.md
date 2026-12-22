---
name: ogv-sdk
version: "0.2.0-beta"
description: Referência rápida da API pública window.OGV (v0.2.0) incluindo migrações de saves, backups e exports do SDK.
triggers: [sdk, api, window.OGV, storage, saves, migrate, backup, notifications, achievements, permissions]
---

# Skill: `ogv-sdk`

## Objetivo
Garantir uso correto e exato das APIs reais do OGV SDK `0.2.0` sem inventar métodos inexistentes.

## Condições de utilização
Use sempre que integrar qualquer módulo `OGV.*` ou contratos de migração de saves entre versões.

## Instruções
Verifique a lista de permissões em `manifest.json` antes de chamar métodos protegidos:
- `storage` → `OGV.storage.*`, `OGV.saves.*` (incluindo `migrate`, `createBackup`, `restoreBackup`)
- `gamepad` → `OGV.input.rumble()`
- `fullscreen` → `OGV.display.requestFullscreen()`, `exitFullscreen()`
- `notifications` → `OGV.notifications.show()`
- `achievements` → `OGV.achievements.*`

Declare `storageSchemaVersion` e `minCompatibleSaveVersion` em `manifest.json` quando alterar o formato dos dados salvos.

## APIs disponíveis
- `system`: `getInfo`, `getVersion`, `getAssetUrl`, `readAsset`, `isOffline`
- `lifecycle`: `ready`, `onPause`, `onResume`, `onBeforeExit`, `onResize`, `requestExit`, `reportError`
- `input`: `getActiveMethod`, `onMethodChange`, `getGamepads`, `onGamepadAction`, `rumble`, `getBindings`
- `storage`: `get`, `set`, `remove`, `clear`, `keys`, `getQuota`
- `saves`: `saveSlot`, `loadSlot`, `listSlots`, `deleteSlot`, `getSchemaVersion`, `setSchemaVersion`, `createBackup`, `listBackups`, `restoreBackup`, `migrate`
- `display`: `getViewport`, `requestFullscreen`, `exitFullscreen`, `getSafeArea`, `isReducedMotion`
- `audio`: `getVolume`, `isMuted`, `onVolumeChange`
- `keyboard`: `requestInput`, `dismiss`
- `notifications`: `show`
- `achievements`: `unlock`, `list`, `isUnlocked`
- `permissions`: `list`, `has`, `request`

## Exemplos executáveis
```js
await window.OGV.saves.migrate({
  targetVersion: 2,
  backupBeforeDestructive: true,
  steps: [
    {
      fromVersion: 1,
      toVersion: 2,
      name: 'migrar-recorde-para-perfil',
      async migrate({ storage, saves }) {
        const best = Number((await storage.get('best')) || '0');
        await saves.saveSlot('profile', { bestScore: best, speedMode: 'normal' });
      },
    },
  ],
});
```

## Restrições
- Não invente APIs como `OGV.net.fetch`, `OGV.fs.readHost` ou `OGV.credits`.
- Todas as chamadas RPC têm limite de 1 MiB de payload e 120 chamadas/segundo.
- Migrações executam dentro do mesmo sandbox isolado do app, sem acesso privilegiado ao host.

## Erros comuns
- Chamar `OGV.saves.migrate()` sem `"storage"` em `permissions`.
- Esquecer de chamar `OGV.lifecycle.ready()` após concluir a migração no boot.
- Disparar `notifications.show()` em loop (limite: 3 a cada 10s).

## Critérios de validação
- Todas as chamadas usam assinaturas presentes em `src/sdk/types.ts` (`lib/ogv/sdk/types.ts`).

## Referências
- `docs/SDK_REFERENCE.md`
- `docs/ogv/SAVE_MIGRATION.md`
