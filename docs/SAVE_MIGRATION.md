# Saves, backups e migração de schema

Os dados são locais ao armazenamento do console e associados ao ID do pacote. Manter `manifest.id` preserva o namespace durante atualizações; não use mudança de ID para forçar migração. `storage` guarda strings; `saves` guarda até 20 slots estruturados e até 5 snapshots locais. Nenhuma dessas APIs sincroniza dados entre dispositivos.

## Contrato de versão

- `storageSchemaVersion`: formato de dados que o título escreve, inteiro de 1 a 10000.
- `minCompatibleSaveVersion`: menor formato que o título aceita como entrada, entre 1 e `storageSchemaVersion` (ou 1 quando o schema não foi declarado).
- `OGV.saves.getSchemaVersion()` é o schema registrado no dispositivo (padrão 1). Mudar o manifesto não atualiza este valor nem executa JavaScript de migração.
- Use IDs de slots estáveis dentro de `[a-zA-Z0-9_-]`, até 48 caracteres. O Runtime normaliza outros caracteres, o que pode fazer dois nomes convergirem para o mesmo slot.

## Migração recomendada em etapas

1. Liste versões reais existentes dos dados; cubra todos os formatos prometidos, incluindo instalação nova e dados incompletos.
2. Use etapas completas sem lacunas. Leia e valide entradas antes de escrever, preserve chaves antigas enquanto for útil, e evite efeitos externos ao armazenamento do aplicativo.
3. Mantenha `backupBeforeDestructive` habilitado. Reserve espaço e execute uma vez antes de permitir que a UI grave; migração e autosave concorrentes podem sobrescrever dados.
4. Teste falha no meio da migração, backup indisponível e retomada após fechar a sessão.

```js
const ogv = window.OGV;
const result = await ogv.saves.migrate({
  targetVersion: 2,
  backupBeforeDestructive: true,
  steps: [{
    fromVersion: 1,
    toVersion: 2,
    name: 'recorde-para-perfil',
    async migrate({ storage, saves }) {
      const raw = await storage.get('best');
      const best = Number(raw ?? '0');
      const current = await saves.loadSlot('profile');
      if (!current) {
        await saves.saveSlot('profile', { best: Number.isFinite(best) ? best : 0 });
      }
    },
  }],
});
if (result.error) {
  await ogv.lifecycle.reportError('Falha na migração de saves', result.error);
  // Exiba diagnóstico e opção de recuperação antes de habilitar gravações.
}
```

`migrate` lê o schema atual, retorna sem migrar se já atingiu o alvo, cria o backup (padrão), executa os passos e grava o schema no fim. No erro durante os passos, tenta restaurar o backup; verifique `rolledBack` e `error`. A criação do backup ou uma falha de RPC pode rejeitar a chamada: envolva o fluxo real em `try/catch`. `throwOnError` permite propagar falhas das etapas em vez de usar o resultado. Um navegador fechado durante a migração pode interromper o processo; não presuma atomicidade.

Uma migração volumosa não deve consumir todo o orçamento de boot. Renderize uma tela de recuperação utilizável e proteja as ações de gravação até a preparação terminar.

## Backup e recuperação

| Operação | Consequência |
| --- | --- |
| `createBackup(label?)` | Snapshot local das chaves do app, incluindo slots e schema; backups mais antigos são podados quando ultrapassam o limite. Pode falhar por cota. |
| `restoreBackup(backupId)` | Substitui os dados atuais pelo snapshot e restaura seu schema. Peça confirmação e só então reabra os dados na interface. |
| `storage.clear()` | Apaga dados correntes do app, incluindo saves, conquistas e schema; preserva backups internos. |
| Desinstalar / apagar dados do navegador | A preservação depende da opção escolhida no console e da política do navegador. Backups não protegem contra limpeza total do armazenamento local. |

### Atualização e rollback

O Package Manager usa os campos de schema para bloquear caminhos incompatíveis; a verificação varia conforme o fluxo (instalação, troca de canal ou rollback). Um rollback de distribuição precisa ser autorizado e não converte saves. Em QA, teste v1 → v2 no mesmo app e perfil, reabra v2, confirme duplicação/ordenação e exercite um rollback autorizado em ambiente controlado. Veja [protocolo de atualização](UPDATE_PROTOCOL.md) e [política de rollback](ROLLBACK_POLICY.md).
