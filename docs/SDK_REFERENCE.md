# Referência do SDK do Runtime (`window.OGV`)

O console injeta o cliente de `window.OGV` na página de entrada. O [SDK npm](https://github.com/brnalemusic/ogv-sdk) fornece tipos TypeScript, a fábrica de cliente/transport para integrações e CLI; instalar o pacote npm não muda o Runtime hospedado. `OGV.system.getVersion()` informa as versões vistas pela sessão.

## Regras de chamada

- A tabela usa `→` para indicar o tipo de retorno. `Promise<T>` é assíncrono e pode rejeitar: trate a falha onde o usuário pode recuperar a operação.
- Métodos `on*` inscrevem callbacks e retornam uma função para cancelar a inscrição. Eles não retornam um snapshot inicial; combine com o getter correspondente.
- Permissões do manifesto precisam ser concedidas. Verifique `permissions.has()` ou solicite uma permissão declarada com `permissions.request()`, quando necessária, e aceite a recusa. Uma permissão do OGV não garante disponibilidade de hardware ou política permissiva no navegador.
- O [helper standalone](https://brnalemusic.github.io/ogv-sdk/downloads/ogv-sdk.js) é um fallback para debug local. Prévia com helper ou `window.OGV?.` não valida o RPC real, o isolamento ou a persistência de produção.

## `system`: identidade, versões e recursos

| Método | Retorno e uso |
| --- | --- |
| `getInfo()` | `Promise<SystemInfo>`: `appId`, `appVersion`, `appType`, `runtimeVersion`, `sdkVersion`, `platform`, `offline`, `reducedMotion`. |
| `getVersion()` | `{ runtime, sdk }`, síncrono. |
| `isOffline()` | `boolean`, snapshot do host. O sandbox não ganha rede quando retorna `false`. |
| `getAssetUrl(assetPath)` | URL local ou `null`. Use após o handshake e trate a ausência do recurso. Não persista URLs `blob:` entre sessões. |
| `readAsset(assetPath)` | `Promise<Uint8Array \| null>`, cópia do arquivo no VFS. Também depende do VFS carregado. |

## `lifecycle`: preparação, suspensão e encerramento

| Método | Retorno e uso |
| --- | --- |
| `ready()` | `Promise<{ ok: boolean }>`; sinalize o primeiro frame utilizável. Timeout do Runtime web: 12 s. |
| `onPause(cb)`, `onResume(cb)` | Para parar/retomar o loop, áudio, timers e entradas mantidas. |
| `onBeforeExit(cb)` | Oportunidade de iniciar limpeza durante o encerramento; o host não aguarda uma Promise do callback. Persista durante o uso. |
| `onResize(cb)` | Callback com `{ width, height, dpr, orientation }`; orientação é `portrait` ou `landscape`. |
| `requestExit()` | `Promise<{ ok: boolean }>`; pede encerramento ao host. |
| `reportError(message, detail?)` | `Promise<{ ok: boolean }>`; reporte no log da sessão. Não inclua credenciais ou dados privados. |

## `input`: método ativo, ações e hardware

| Método | Retorno e uso |
| --- | --- |
| `getActiveMethod()` | `keyboard`, `mouse`, `gamepad` ou `touch`. |
| `onMethodChange(cb)` | Callback com o novo método ativo. |
| `getGamepads()` | `Promise<Array<{ index, id, buttons, axes }>>`; snapshots, com `buttons` e `axes` como `number[]`. |
| `onGamepadAction(cb)` | Callback com `{ action, pressed, index }`. Ações: `confirm`, `cancel`, `menu`, `up`, `down`, `left`, `right`, `shoulder_l`, `shoulder_r`. |
| `getBindings()` | `Promise` com listas de strings para `confirm`, `cancel`, `menu`, `up`, `down`, `left`, `right`. |
| `rumble(durationMs, intensity?, index?)` | `Promise<boolean>`; requer `gamepad`, o controle pode não vibrar. |

Veja [entrada e teclado virtual](INPUT.md) para código e comportamento do Shell.

## `storage`: strings por aplicativo

Todos os métodos requerem `storage`. A cota apresentada por `getQuota()` é de 4 MiB. O RPC tem limite de payload de 1 MiB, portanto não use essa cota como limite de uma única escrita. O armazenamento é local ao navegador e distinto por ID de app. Use chaves não vazias, com até 128 caracteres, e reserve prefixos internos do OGV para o host.

| Método | Retorno |
| --- | --- |
| `get(key)` | `Promise<string \| null>` |
| `set(key, value)` | `Promise<{ ok: boolean }>`; `value` é string. |
| `remove(key)`, `clear()` | `Promise<{ ok: boolean }>`; `clear()` limpa dados do app, conquistas e schema corrente, preservando backups de saves. |
| `keys()` | `Promise<string[]>`; chaves de usuário. |
| `getQuota()` | `Promise<{ usageBytes: number; quotaBytes: number }>` |

## `saves`: slots, esquema e snapshots

Todos os métodos requerem `storage`. Use valores serializáveis como JSON. O Runtime limita a 20 slots por app e mantém até 5 backups locais. Veja [procedimento e exemplo de migração](SAVE_MIGRATION.md).

| Método | Retorno (`Promise`) |
| --- | --- |
| `saveSlot(slot, data, meta?)` | `{ ok, slot }`; `meta` é objeto ou `null`. |
| `loadSlot<T>(slot)` | `{ slot, data: T, meta, savedAt }` ou `null`. |
| `listSlots()` | Array de `{ slot, meta, savedAt }`, sem o conteúdo de cada save. |
| `deleteSlot(slot)` | `{ ok }` |
| `getSchemaVersion()` | `number`; padrão `1`. |
| `setSchemaVersion(version)` | `{ ok, schemaVersion }`; reserve para conclusão de migrações controladas. |
| `createBackup(label?)`, `listBackups()` | Um backup, ou lista de backups, com `{ backupId, label, schemaVersion, entryCount, createdAt }`. |
| `restoreBackup(backupId)` | `{ ok, restoredEntries, schemaVersion }`; substitui o conjunto atual capturado, não faz merge. |
| `migrate(options)` | `{ migrated, fromVersion, toVersion, stepsRun, backupId?, rolledBack?, error? }`. `options` recebe `targetVersion`, `steps`, `backupBeforeDestructive?`, `throwOnError?`. |

## `display`: viewport, safe area e fullscreen

| Método | Retorno e uso |
| --- | --- |
| `getViewport()` | `Promise<{ width, height, dpr, orientation }>` |
| `getSafeArea()` | `Promise<{ top, right, bottom, left }>`; espaçamento em pixels. |
| `isReducedMotion()` | `boolean`; adapte animações de acordo com a preferência do host. |
| `requestFullscreen()`, `exitFullscreen()` | `Promise<boolean>`; requerem `fullscreen`. Trate a recusa mesmo com permissão concedida. |

## `audio`: preferências do console

`getVolume() → number`, `isMuted() → boolean`, `onVolumeChange(cb) → unsubscribe`, sendo `cb({ volume, muted })`. A configuração do console é um sinal para ajustar o ganho do próprio áudio do título. Considere política de autoplay, gesto do usuário e pausa.

## `keyboard`: entrada de texto pelo host

- `requestInput(options?) → Promise<{ submitted: boolean; value: string }>`. `options` aceita `initialValue`, `placeholder`, `maxLength`, `multiline`. Confirme `submitted` antes de gravar.
- `dismiss() → Promise<{ ok: boolean }>` pede encerramento do teclado virtual.
- Mantenha um input HTML utilizável para teclado, toque e recursos nativos de acessibilidade.

## `notifications`: mensagens no console

`show({ title, body?, level? }) → Promise<{ ok: boolean }>`. Requer `notifications`; `level` é `info`, `success` ou `warning`. Use para eventos significativos; o Runtime limita a três chamadas em 10 segundos. Não é push notification do sistema operacional.

## `achievements`: conquistas locais

Requer `achievements`. `unlock(id, title?, description?) → Promise<{ unlocked, newlyUnlocked, achievement }>`; `list() → Promise<Achievement[]>`; `isUnlocked(id) → Promise<boolean>`. `Achievement` contém `id`, `title`, `description` e `unlockedAt`. Use IDs estáveis e mostre feedback de desbloqueio somente se `newlyUnlocked` for verdadeiro.

## `permissions`: consultar e solicitar

`list() → Permission[]`, `has(permission) → boolean`, `request(permission) → Promise<boolean>`. `list()` e `has()` refletem as concessões conhecidas do cliente. `request` não concede uma permissão ausente do manifesto.

```js
async function notifyRecord(score) {
  const ogv = window.OGV;
  if (!ogv?.permissions.has('notifications')) return;
  try {
    await ogv.notifications.show({ title: 'Novo recorde', body: `${score} pontos`, level: 'success' });
  } catch {
    // A pontuação já foi registrada; a notificação é opcional.
  }
}
```

No SDK ESM, importe os tipos por `@brnalemusic/ogv-sdk/sdk`. No Vespera, as fontes do contrato são `lib/ogv/sdk/types.ts`, `lib/ogv/security/rpc.ts`, `lib/ogv/runtime/sandbox-bootstrap.ts` e `lib/ogv/runtime/session-manager.ts`.
