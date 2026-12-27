# Salvar progresso

O console guarda os dados do jogo no navegador do jogador, separados por `id` do manifesto. Declare a permissão:

```json
{ "permissions": ["storage"] }
```

Com o kit, [quatro linhas bastam](https://chatvespera.vercel.app/ogv/docs/kit/entrada-e-recursos#saves). Esta página cobre a API direta e os casos difíceis.

## Slots ou chaves

| Use | Para |
| --- | --- |
| `OGV.saves` | Progresso: objetos JSON em até 20 slots, com data e descrição |
| `OGV.storage` | Preferências simples: textos por chave |

```js
async function saveGame(state) {
  await window.OGV.saves.saveSlot('slot-1', state, { label: `Fase ${state.level}` });
}

async function loadGame() {
  const record = await window.OGV.saves.loadSlot('slot-1');
  return record?.data ?? { level: 1, coins: 0 };
}
```

Nomes de slot aceitam letras, números, `_` e `-`, com até 48 caracteres. Outros caracteres são trocados, e dois nomes diferentes podem acabar no mesmo slot.

## Limites

| Limite | Valor |
| --- | --- |
| Total por jogo | 4 MiB |
| Uma gravação | 1 MiB |
| Slots | 20 |
| Backups | 5 |

Guarde estado, não o que dá para recalcular. Um mapa gerado por semente cabe em um número.

## Quando gravar

No fim da fase, ao comprar, ao pausar. Nunca a cada quadro. Espere a promessa antes de mostrar "Salvo", e trate a falha:

```js
async function autosave(state) {
  try {
    await saveGame(state);
    showStatus('Salvo');
  } catch {
    showStatus('Não foi possível salvar. O progresso vale até fechar o jogo.');
  }
}
```

A permissão pode ser recusada. O jogo deve continuar, avisando que nada será guardado.

## Mudar o formato

Quando uma atualização muda a estrutura dos dados, os saves antigos continuam lá. Há duas formas de lidar com isso.

**Versão dentro do save.** É o que o kit faz, e resolve quase tudo: cada save diz a própria versão, e o jogo converte ao ler.

**Migração do console.** Útil quando muitos slots mudam juntos. O console cria um backup antes e tenta restaurá-lo se um passo falhar.

```js
async function upgradeSaves() {
  const result = await window.OGV.saves.migrate({
    targetVersion: 2,
    steps: [
      {
        fromVersion: 1,
        toVersion: 2,
        name: 'recorde-para-perfil',
        async migrate({ storage, saves }) {
          const best = Number(await storage.get('best')) || 0;
          if (!(await saves.loadSlot('profile'))) await saves.saveSlot('profile', { best });
        },
      },
    ],
  });
  if (result.error) throw new Error(`Os saves não foram atualizados: ${result.error}`);
}
```

Declare o formato no manifesto, para o console bloquear trocas de versão que quebrariam os saves:

```json
{ "storageSchemaVersion": 2, "minCompatibleSaveVersion": 1 }
```

Mude o número só quando o formato mudar, e termine a migração antes de permitir novas gravações.

## Backup

```js
async function resetWithBackup() {
  const backup = await window.OGV.saves.createBackup('Antes de recomeçar');
  await window.OGV.saves.deleteSlot('slot-1');
  return () => window.OGV.saves.restoreBackup(backup.backupId);
}
```

`restoreBackup` substitui os dados atuais; não junta. Peça confirmação.

## O que não existe

- **Nuvem.** Os dados ficam naquele navegador. Se o jogador limpar os dados do site, eles somem, e os backups também.
- **Troca de `id`.** Outro `id` é outro jogo, com saves vazios.

## Teste

1. Jogue, feche e abra de novo.
2. Recuse a permissão no `ogv dev` e jogue até o fim.
3. Abra a versão nova com um save da antiga.

O segundo e o terceiro também podem ser [testes automáticos](https://chatvespera.vercel.app/ogv/docs/testar/testes-automaticos).
