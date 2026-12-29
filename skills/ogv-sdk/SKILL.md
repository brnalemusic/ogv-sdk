---
name: ogv-sdk
description: Contrato exato de window.OGV, a API do console Open Gaming Vespera - lifecycle, input, saves, storage, system, display, audio, keyboard, notifications, achievements e permissions. Use antes de chamar qualquer método de window.OGV, para não inventar nomes, retornos ou permissões.
---

# window.OGV

O console coloca `window.OGV` na página antes dos scripts do jogo. Não há nada para importar nem inicializar.

## Quando usar

- Ao usar conquistas, notificações, tela cheia, arquivos, saves diretos ou teclado virtual.
- Em jogos sem `createGame`, e em todos os aplicativos.

Com o kit, boa parte já está feita: `ready`, pausa, volume, saves e carregamento. Não repita essas chamadas; use `game.ogv` para o resto.

## Contrato

**Só existem estes 12 módulos e estes métodos.** Parâmetros e retornos estão em [api.md](references/api.md).

| Módulo | Métodos |
| --- | --- |
| `lifecycle` | `ready`, `onPause`, `onResume`, `onBeforeExit`, `onResize`, `requestExit`, `reportError` |
| `input` | `getActiveMethod`, `onMethodChange`, `onGamepadAction`, `getGamepads`, `getBindings`, `rumble` |
| `saves` | `saveSlot`, `loadSlot`, `listSlots`, `deleteSlot`, `getSchemaVersion`, `setSchemaVersion`, `createBackup`, `listBackups`, `restoreBackup`, `migrate` |
| `storage` | `get`, `set`, `remove`, `clear`, `keys`, `getQuota` |
| `system` | `getInfo`, `getVersion`, `isOffline`, `getAssetUrl`, `readAsset` |
| `display` | `getViewport`, `getSafeArea`, `isReducedMotion`, `requestFullscreen`, `exitFullscreen` |
| `audio` | `getVolume`, `isMuted`, `onVolumeChange` |
| `keyboard` | `requestInput`, `dismiss` |
| `microphone` | `start`, `stop`, `getState`, `onLevel`, `onStateChange` |
| `notifications` | `show` |
| `achievements` | `unlock`, `list`, `isUnlocked` |
| `permissions` | `list`, `has`, `request` |

**Síncronos:** `getActiveMethod`, `getVersion`, `isOffline`, `getAssetUrl`, `isReducedMotion`, `getVolume`, `isMuted`, `permissions.list`, `permissions.has` e todos os `on…`. O resto devolve `Promise` e pode falhar.

**Eventos `on…`** devolvem uma função que cancela a inscrição e não informam o valor atual.

| Permissão no manifesto | Necessária para |
| --- | --- |
| `storage` | `saves` e `storage` |
| `gamepad` | `rumble` |
| `fullscreen` | `requestFullscreen`, `exitFullscreen` |
| `notifications` | `notifications.show` |
| `achievements` | `achievements` |
| `microphone` | `microphone.start` |

**Limites:** `ready()` em até 12 s; 120 chamadas por segundo; 1 MiB por chamada; 4 MiB e 20 slots de save; 3 notificações a cada 10 s.

## Fluxo

1. **Fora do console a API não existe.** Use `window.OGV?.` se o jogo também abre em uma aba comum.
2. **Sem o kit, comece assim:**

   ```js
   async function start() {
     drawLoading();
     await window.OGV?.lifecycle.ready();
     await loadEverything();
     showMenu();
   }
   ```

   `ready()` vem assim que houver algo na tela, antes do carregamento pesado.
3. **Declare a permissão no manifesto e trate a recusa.** Peça quando o recurso for usado, não ao abrir:

   ```js
   async function celebrate(id, title) {
     const ogv = window.OGV;
     if (!ogv?.permissions.has('achievements')) return;
     const { newlyUnlocked } = await ogv.achievements.unlock(id, title).catch(() => ({}));
     if (newlyUnlocked) showBadge(title);
   }
   ```

4. **Salve durante o uso.** `onBeforeExit` não espera promessas.

   ```js
   async function saveGame(state) {
     try {
       await window.OGV.saves.saveSlot('slot-1', state, { label: `Fase ${state.level}` });
       return true;
     } catch {
       return false; // avise na tela que o progresso vale até fechar
     }
   }

   async function loadGame(defaults) {
     const record = await window.OGV?.saves.loadSlot('slot-1').catch(() => null);
     return { ...defaults, ...record?.data };
   }
   ```

5. **Arquivos do pacote:** espere a conexão e use o caminho a partir da raiz.

   ```js
   async function loadLevel(path) {
     await window.OGV.system.getInfo();
     const bytes = await window.OGV.system.readAsset(path);
     if (!bytes) throw new Error(`Arquivo não encontrado: ${path}`);
     return JSON.parse(new TextDecoder().decode(bytes));
   }
   ```

6. **Teste** com `createTestRuntime` ou `openTestGame`, da skill `ogv-testing`: com permissão, sem permissão e depois da pausa.

Mudou o formato dos saves? Leia [saves.md](references/saves.md) antes. Imagens, fontes e áudio sem o kit estão em [arquivos-e-audio.md](references/arquivos-e-audio.md).

## Erros comuns

- **Métodos que não existem:** `OGV.init`, `OGV.saves.save`, `OGV.saves.load`, `OGV.storage.setItem`, `OGV.user`, `OGV.leaderboard`, `OGV.audio.play`, `OGV.network`. Não há placar online, conta, nuvem nem rede.
- **Usar o registro como se fossem os dados.** `loadSlot` devolve `{ slot, data, meta, savedAt }` ou `null`. O progresso está em `data`.
- **Guardar objetos em `storage`.** Só textos. Para objetos, `saves`.
- **`migrate` como retorno booleano.** Confira `error` e `rolledBack`.
- **Comemorar a cada `unlock`.** Só quando `newlyUnlocked` for verdadeiro.
- **`permissions.request` para algo fora do manifesto.** Sempre falha.
- **Esperar que o console toque ou abaixe o som.** Ele informa o volume; o jogo aplica.
- **Chamar a API a cada quadro.** Leia uma vez e ouça o evento.
- **Guardar a URL de `getAssetUrl`.** Vale só nesta sessão.
- **`clear()` para recomeçar a partida.** Apaga também as conquistas. Use `deleteSlot`.

## Aceite

- [ ] Toda chamada a `OGV` usa um método da tabela acima.
- [ ] Toda permissão usada está no manifesto, e nenhuma está sobrando.
- [ ] O jogo continua quando cada permissão é recusada.
- [ ] `ready()` acontece mesmo quando o carregamento falha.
- [ ] `ogv test` mostra `PASS` em `sdk-lifecycle`.
