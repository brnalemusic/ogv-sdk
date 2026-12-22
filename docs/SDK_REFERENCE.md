# Referência do OGV SDK (`1.0.0`)

> **Status:** `1.0.0` (estável) · Injetado automaticamente em `window.OGV` dentro do **OGV Runtime** (console em beta).
> Para desenvolvimento standalone fora do Runtime, você pode incluir `<script src="/ogv/sdk/ogv-sdk.js"></script>` (o Runtime ignora/substitui essa tag automaticamente pelo bootstrap autenticado — **não** há conflito com `connect-src 'none'`). Como alternativa, omita a tag e use guards defensivos `window.OGV?.`.

## Tipos de Payload Principais
- `OgvSdkViewport`: `{ width: number; height: number; dpr: number; orientation: 'landscape' | 'portrait' }`
- `OgvSdkGamepadSnapshot`: `{ index: number; id: string; buttons: number[]; axes: number[] }`
- `OgvSdkBindings`: `{ confirm: string[]; cancel: string[]; menu: string[]; up: string[]; down: string[]; left: string[]; right: string[] }`
- `OgvSdkAchievement`: `{ id: string; title: string; description: string; unlockedAt: string }` (retornado por `list()`, que lista apenas conquistas desbloqueadas)

> **Dica de rate limit:** para leitura contínua de analógicos via `OGV.input.getGamepads()`, limite o polling a `15–30Hz` (ou use `onGamepadAction`, que já normaliza eixos com deadzone/histerese sem consumir cota RPC).
> **Permissão `audio`:** `OGV.audio.getVolume()`, `isMuted()` e `onVolumeChange()` são leituras passivas que não exigem RPC protegido; declare `audio` no manifesto para transparência ao usuário quando o app reproduzir som.

Todas as chamadas assíncronas trafegam por um `MessageChannel` autenticado com `sessionId`, `appId`, `nonce`, validação de permissões e rate limit (120 chamadas/s; notificações: 3 a cada 10s; payload máx. 1 MiB).

---

## `OGV.system`
- `getInfo(): Promise<OgvSdkSystemInfo>` — retorna `{ runtimeVersion, sdkVersion, appId, appVersion, appType, platform, offline, reducedMotion }`.
- `getVersion(): { runtime: string; sdk: string }` — versão síncrona.
- `getAssetUrl(assetPath: string): string | null` — retorna a URL `blob:` local do VFS para um arquivo do pacote.
- `readAsset(assetPath: string): Promise<Uint8Array | null>` — lê bytes brutos de um asset do pacote (ex.: `.wasm`, `.json`, `.bin`).
- `isOffline(): boolean` — informa se o dispositivo está offline.

## `OGV.lifecycle`
- `ready(): Promise<{ ok: boolean }>` — **obrigatório** ao terminar a inicialização. Sem essa chamada o Runtime encerra por timeout (12s).
- `onPause(cb: () => void): () => void` — disparado na suspensão cooperativa. Pare loops e áudio.
- `onResume(cb: () => void): () => void` — disparado ao retomar a sessão.
- `onBeforeExit(cb: () => void): () => void` — última chance para salvar progresso.
- `onResize(cb: (viewport) => void): () => void` — notifica alterações de largura/altura/orientação.
- `requestExit(): Promise<{ ok: boolean }>` — solicita fechamento ao Shell.
- `reportError(message: string, detail?: string): Promise<{ ok: boolean }>` — registra erro nos logs da sessão.

## `OGV.input`
- `getActiveMethod(): 'keyboard' | 'mouse' | 'gamepad' | 'touch'`
- `onMethodChange(cb): () => void`
- `getGamepads(): Promise<OgvSdkGamepadSnapshot[]>`
- `onGamepadAction(cb: (ev: { action, pressed, index }) => void): () => void`
  - Ações: `'confirm' | 'cancel' | 'menu' | 'up' | 'down' | 'left' | 'right' | 'shoulder_l' | 'shoulder_r'`.
- `rumble(durationMs: number, intensity?: number, index?: number): Promise<boolean>` — exige permissão **`gamepad`**.
- `getBindings(): Promise<OgvSdkBindings>`

## `OGV.storage` *(exige permissão `storage`)*
Armazenamento chave-valor estritamente isolado por `appId` (cota padrão: **4 MiB**).
- `get(key: string): Promise<string | null>`
- `set(key: string, value: string): Promise<{ ok: boolean }>`
- `remove(key: string): Promise<{ ok: boolean }>`
- `clear(): Promise<{ ok: boolean }>`
- `keys(): Promise<string[]>`
- `getQuota(): Promise<{ usageBytes: number; quotaBytes: number }>`

## `OGV.saves` *(exige permissão `storage`)*
Saves estruturados com até **20 slots** por aplicativo, versionamento de schema e backups locais (até 5 por app, preservados em `OGV.storage.clear()`).
- `saveSlot<T>(slot: string, data: T, meta?: Record<string, unknown> | null): Promise<{ ok: boolean; slot: string }>`
- `loadSlot<T>(slot: string): Promise<{ slot, data: T, meta, savedAt } | null>`
- `listSlots(): Promise<Array<{ slot, savedAt, meta }>>`
- `deleteSlot(slot: string): Promise<{ ok: boolean }>`
- `getSchemaVersion(): Promise<number>` — retorna a versão atual do schema local (padrão `1`).
- `setSchemaVersion(version: number): Promise<{ ok: boolean; schemaVersion: number }>` — atualiza o marcador de schema após migração bem-sucedida.
- `createBackup(label?: string): Promise<OgvSdkSaveBackupMeta>` — cria snapshot local de storage + saves antes de alterações destrutivas.
- `listBackups(): Promise<OgvSdkSaveBackupMeta[]>` — lista os backups disponíveis para este app.
- `restoreBackup(backupId: string): Promise<{ ok: boolean; restoredEntries: number; schemaVersion: number }>` — restaura integralmente um backup.
- `migrate(options: OgvSdkSaveMigrationOptions): Promise<OgvSdkSaveMigrationResult>` — executa etapas ordenadas `fromVersion → toVersion`, gera backup automático (`backupBeforeDestructive !== false`) e realiza rollback automático em caso de erro.

## Exports Programáticos (`@brnalemusic/ogv-sdk/*`)
- `@brnalemusic/ogv-sdk/semver` — `parseSemver`, `isValidSemver`, `compareSemverStrict`, `sortSemverAsc`, `sortSemverDesc`, `assertVersionStrictlyGreater`, `suggestNextVersion`.
- `@brnalemusic/ogv-sdk/trust` — `generateEd25519KeyPair`, `signReleaseArtifact`, `verifyReleaseDeveloperSignature`, `countersignReleaseArtifact`, `verifyAuthorityCountersignature`, `signDistributionMetadata`, `verifySignedDistributionMetadata`, `validateRollbackEligibility`.
- `@brnalemusic/ogv-sdk/diff` — `comparePackageSnapshots`, `compareOgvPackages`, `extractCodeSignals`.
- `@brnalemusic/ogv-sdk/rollout` — `isValidRolloutPercentage`, `computeDeterministicCohortBucket`, `isCohortEligibleForRollout`, `createInitialRolloutState`, `validateRolloutUpdate`.

## `OGV.display`
- `getViewport(): Promise<{ width, height, dpr, orientation }>`
- `requestFullscreen(): Promise<boolean>` — exige permissão **`fullscreen`**.
- `exitFullscreen(): Promise<boolean>` — exige permissão **`fullscreen`**.
- `getSafeArea(): Promise<{ top, right, bottom, left }>`
- `isReducedMotion(): boolean`

## `OGV.audio`
- `getVolume(): number` (`0.0` a `1.0`)
- `isMuted(): boolean`
- `onVolumeChange(cb: ({ volume, muted }) => void): () => void`

## `OGV.keyboard`
Integração segura com o teclado virtual do OGV (ideal para controle de videogame).
- `requestInput(options?: { initialValue?, placeholder?, maxLength?, multiline? }): Promise<{ submitted: boolean; value: string }>`
- `dismiss(): Promise<{ ok: boolean }>`

## `OGV.notifications` *(exige permissão `notifications`)*
- `show(options: { title: string; body?: string; level?: 'info' | 'success' | 'warning' }): Promise<{ ok: boolean }>`

## `OGV.achievements` *(exige permissão `achievements`)*
- `unlock(id: string, title?: string, description?: string): Promise<{ unlocked, newlyUnlocked, achievement }>`
- `list(): Promise<OgvSdkAchievement[]>`
- `isUnlocked(id: string): Promise<boolean>`

## `OGV.permissions`
- `list(): OgvSdkPermission[]`
- `has(permission: OgvSdkPermission): boolean`
- `request(permission: OgvSdkPermission): Promise<boolean>` — somente concede se estiver declarada em `manifest.permissions`.

## Códigos de erro RPC comuns
- `RPC_PERMISSION_DENIED` — permissão não concedida no manifesto/sessão.
- `RPC_RATE_LIMIT` / `RPC_NOTIFICATION_RATE_LIMIT` — excesso de chamadas.
- `RPC_PAYLOAD_TOO_LARGE` — payload acima de 1 MiB.
- `RPC_UNKNOWN_METHOD` — método inexistente ou não autorizado.
- `RPC_HANDLER_ERROR` — erro interno (ex.: cota de 4 MiB excedida).
