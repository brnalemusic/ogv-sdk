# window.OGV

O console coloca `window.OGV` na página antes dos seus scripts. Em uma aba comum, ele não existe: use `window.OGV?.` se o jogo também precisa abrir fora do console.

## Regras gerais

- Métodos com `Promise` podem falhar. Trate a falha onde o jogador pode fazer algo a respeito.
- Métodos `on…` devolvem uma função que cancela a inscrição e não informam o valor atual.
- Métodos com permissão falham se ela não foi concedida. Veja [permissões](https://chatvespera.vercel.app/ogv/docs/referencia/seguranca#permissões).
- São aceitas 120 chamadas por segundo, com até 1 MiB cada.

## lifecycle

[Guia: início, pausa e saída](https://chatvespera.vercel.app/ogv/docs/construir/ciclo-de-vida)

| Método | Retorno e uso |
| --- | --- |
| `ready()` | `Promise<{ ok }>`. Avisa que há algo na tela. Limite: 12 s |
| `onPause(cb)`, `onResume(cb)` | Pare e retome loop, som e tempo |
| `onBeforeExit(cb)` | A sessão vai fechar. O console não espera |
| `onResize(cb)` | `{ width, height, dpr, orientation }` |
| `requestExit()` | `Promise<{ ok }>`. Pede para fechar o jogo |
| `reportError(mensagem, detalhe?)` | `Promise<{ ok }>`. Escreve no log da sessão |

## input

[Guia: teclado, controle e toque](https://chatvespera.vercel.app/ogv/docs/construir/entrada)

| Método | Retorno e uso |
| --- | --- |
| `getActiveMethod()` | `keyboard`, `mouse`, `gamepad` ou `touch` |
| `onMethodChange(cb)` | O novo método |
| `onGamepadAction(cb)` | `{ action, pressed, index }` |
| `getGamepads()` | `Promise` com `{ index, id, buttons, axes }` de cada controle |
| `getBindings()` | `Promise` com os botões de cada ação |
| `rumble(ms, intensidade?, index?)` | `Promise<boolean>`. Exige `gamepad` |

## saves

Exige `storage`. [Guia: salvar progresso](saves.md)

| Método | Retorno (`Promise`) |
| --- | --- |
| `saveSlot(slot, dados, meta?)` | `{ ok, slot }`. `meta` é um objeto ou `null` |
| `loadSlot(slot)` | `{ slot, data, meta, savedAt }` ou `null` |
| `listSlots()` | Lista de `{ slot, meta, savedAt }`, sem os dados |
| `deleteSlot(slot)` | `{ ok }` |
| `getSchemaVersion()` | Número. Padrão: 1 |
| `setSchemaVersion(versão)` | `{ ok, schemaVersion }` |
| `createBackup(nome?)` | `{ backupId, label, schemaVersion, entryCount, createdAt }` |
| `listBackups()` | Lista de backups |
| `restoreBackup(backupId)` | `{ ok, restoredEntries, schemaVersion }`. Substitui tudo |
| `migrate(opções)` | `{ migrated, fromVersion, toVersion, stepsRun, backupId?, rolledBack?, error? }` |

`migrate` recebe `targetVersion`, `steps`, `backupBeforeDestructive?` e `throwOnError?`.

## storage

Textos simples por chave. Exige `storage`.

| Método | Retorno (`Promise`) |
| --- | --- |
| `get(chave)` | Texto ou `null` |
| `set(chave, valor)` | `{ ok }`. O valor é sempre texto |
| `remove(chave)` | `{ ok }` |
| `clear()` | `{ ok }`. Apaga os dados do jogo, inclusive conquistas, e mantém os backups |
| `keys()` | Lista de chaves |
| `getQuota()` | `{ usageBytes, quotaBytes }` |

Uma chave tem até 128 caracteres.

## system

| Método | Retorno e uso |
| --- | --- |
| `getInfo()` | `Promise` com `appId`, `appVersion`, `appType`, `runtimeVersion`, `sdkVersion`, `platform`, `offline`, `reducedMotion` |
| `getVersion()` | `{ runtime, sdk }` |
| `isOffline()` | `boolean`. Mesmo com internet, o jogo não acessa a rede |
| `getAssetUrl(caminho)` | URL do arquivo, ou `null`. Aguarde `getInfo()` antes |
| `readAsset(caminho)` | `Promise` com os bytes, ou `null` |

[Guia: imagens, dados e áudio](arquivos-e-audio.md)

## display

| Método | Retorno e uso |
| --- | --- |
| `getViewport()` | `Promise<{ width, height, dpr, orientation }>` |
| `getSafeArea()` | `Promise<{ top, right, bottom, left }>`, em pixels |
| `isReducedMotion()` | `boolean` |
| `requestFullscreen()`, `exitFullscreen()` | `Promise<boolean>`. Exigem `fullscreen` |

[Guia: tela e acessibilidade](https://chatvespera.vercel.app/ogv/docs/construir/tela-e-acessibilidade)

## audio

| Método | Retorno e uso |
| --- | --- |
| `getVolume()` | Número de 0 a 1 |
| `isMuted()` | `boolean` |
| `onVolumeChange(cb)` | `{ volume, muted }` |

O console não toca o som por você: aplique estes valores ao seu áudio.

## keyboard

| Método | Retorno e uso |
| --- | --- |
| `requestInput(opções?)` | `Promise<{ submitted, value }>`. Opções: `initialValue`, `placeholder`, `maxLength`, `multiline` |
| `dismiss()` | `Promise<{ ok }>`. Fecha o teclado virtual |

## microphone

O console escuta, o jogo recebe só três números. Áudio, palavras e gravação nunca chegam ao jogo.

| Método | Retorno e uso |
| --- | --- |
| `start({ sensitivity? })` | `Promise<estado>`. O console pergunta ao jogador na primeira vez de cada sessão |
| `stop()` | `Promise<{ ok }>` |
| `getState()` | `off`, `requesting`, `active`, `denied` ou `unavailable` |
| `onLevel(cb)` | `{ level, voice, peak }`, de 0 a 1, cerca de 30 vezes por segundo |
| `onStateChange(cb)` | Recebe o novo estado |

`voice` a partir de 0.5 é fala ou sussurro perto do microfone; `peak` a partir de 0.72 é um grito. Exige `microphone` no manifesto. O microfone desliga na pausa: chame `start()` de novo em `onResume`. Todo jogo precisa funcionar sem ele.

```js
async function listen(onVoice) {
  const mic = window.OGV?.microphone;
  if (!mic) return false;
  mic.onLevel(({ voice, peak }) => voice >= 0.5 && onVoice(peak >= 0.72));
  return (await mic.start().catch(() => 'unavailable')) === 'active';
}
```

## notifications

`show({ title, body?, level? })` mostra um aviso dentro do console e devolve `Promise<{ ok }>`. `level` é `info`, `success` ou `warning`. Exige `notifications`, com limite de 3 a cada 10 segundos.

```js
async function notifyRecord(score) {
  const ogv = window.OGV;
  if (!ogv?.permissions.has('notifications')) return;
  await ogv.notifications.show({ title: 'Novo recorde', body: `${score} pontos`, level: 'success' }).catch(() => {});
}
```

## achievements

Conquistas guardadas neste navegador. Exige `achievements`.

| Método | Retorno (`Promise`) |
| --- | --- |
| `unlock(id, título?, descrição?)` | `{ unlocked, newlyUnlocked, achievement }` |
| `list()` | Lista de `{ id, title, description, unlockedAt }` |
| `isUnlocked(id)` | `boolean` |

Comemore só quando `newlyUnlocked` for verdadeiro.

## permissions

| Método | Retorno e uso |
| --- | --- |
| `list()` | Permissões concedidas |
| `has(permissão)` | `boolean` |
| `request(permissão)` | `Promise<boolean>`. Só funciona com o que está no manifesto |

## Tipos

```ts
import type { OgvSdk } from '@brnalemusic/ogv-sdk/sdk';
```
