# Desenvolver um aplicativo OGV

Use `type: "application"` para calculadoras, editores, dashboards locais e utilitários. Apps usam o mesmo [formato](OGV_FORMAT_SPEC.md), [sandbox](RUNTIME_SECURITY.md) e [SDK](SDK_REFERENCE.md) dos jogos. Projete a funcionalidade principal para dados locais: o pacote não tem acesso à rede ou à conta do Vespera.

## Interface e operação

- Faça a tarefa principal funcionar com elementos HTML semânticos e teclado. Teste `Tab`, foco ao abrir e fechar diálogos, labels e a indicação de erros.
- Ofereça alvos de toque confortáveis e leia safe area pelo SDK quando ela for relevante; suporte janela estreita e paisagem. Em telas de TV, confira legibilidade e distância de leitura com controle.
- Use `textContent` ou renderização segura para texto digitado. Use o teclado virtual apenas por uma ação explícita, e respeite cancelamento.
- Inclua estados vazio, carregando, salvo e erro. Mostre “salvo” somente depois da confirmação do SDK.

## Modelo de persistência

Use `storage` para preferências simples e `saves` para documentos estruturados. Não dependa de `localStorage` da página opaca nem trate o namespace do app como backup em nuvem. Inclua a permissão `storage`; se ela for recusada, ofereça modo temporário ou explique como obter a funcionalidade.

O exemplo mostra uma fila de autosave de um único documento. O trabalho pendente pode ser coalescido pelo debounce; a fila impede que uma gravação antiga termine depois de uma nova. Adapte as funções ao seu editor.

```js
const editor = document.querySelector('textarea');
const status = document.querySelector('[role="status"]');
const ogv = window.OGV;
let timer;
let revision = 0;
let writes = Promise.resolve();

function scheduleSave() {
  clearTimeout(timer);
  const currentRevision = ++revision;
  status.textContent = 'Alterações pendentes';
  timer = setTimeout(() => {
    const text = editor.value;
    writes = writes.then(async () => {
      if (!ogv?.permissions.has('storage')) {
        if (currentRevision === revision) status.textContent = 'Modo temporário';
        return;
      }
      const result = await ogv.saves.saveSlot('draft', { text });
      if (!result.ok) throw new Error('Save recusado');
      if (currentRevision === revision) status.textContent = 'Salvo';
    }).catch(() => {
      if (currentRevision === revision) status.textContent = 'Falha ao salvar. Tente novamente.';
    });
  }, 250);
}

editor.addEventListener('input', scheduleSave);
```

Carregue o slot existente antes de liberar edição, trate JSON legado e preserve o rascunho visível após um erro de escrita. Em ações explícitas como “Salvar e sair”, aguarde a escrita antes de `requestExit()`. `onBeforeExit` não bloqueia fechamento; não use o evento como único momento de gravação. Para documentos em evolução, siga [saves e migração](SAVE_MIGRATION.md).

## Teste antes da entrega

1. Abra pela primeira vez e confirme o estado vazio.
2. Crie, edite, recarregue e reabra dados reais; tente um conteúdo longo e entrada Unicode.
3. Recuse `storage` e valide seu fallback; simule um erro de gravação sem perder o conteúdo em memória.
4. Use teclado, controle e toque para completar a tarefa sem depender de outro dispositivo.
5. Se for atualização, instale sobre a versão anterior e confira a preservação dos documentos.

Referências: [Notas e Calculadora](https://github.com/brnalemusic/ogv-sdk/tree/main/examples), [entrada](INPUT.md), [testes](TESTING.md).
