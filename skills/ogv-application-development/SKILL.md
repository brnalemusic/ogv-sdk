---
name: ogv-application-development
description: Construa aplicativos OGV com HTML - editores, listas, calculadoras, utilitários - com salvamento seguro, estados claros e uso por teclado, controle e toque. Use quando o título é uma ferramenta, e não um jogo.
---

# Construir um aplicativo

## Quando usar

O resultado é uma ferramenta feita com HTML. O manifesto leva `"type": "application"`.

Para jogos, use `ogv-game-development`. Para o visual e o foco, combine com `ogv-ui`.

## Contrato

| No navegador comum | No console |
| --- | --- |
| `<form>` e `submit` | Bloqueados. Clique e tecla Enter |
| `localStorage` | `OGV.saves`, com a permissão `storage` |
| `alert`, `confirm`, `prompt` | `<dialog>` próprio |
| `fetch`, login, nuvem | Não existem. O aplicativo é local |
| `<img src="./icone.png">` | SVG no HTML, ou `OGV.system.getAssetUrl` |
| Importar arquivo | `<input type="file">`, escolhido pela pessoa |

O modelo `app` já traz uma lista de tarefas com foco, controle, salvamento e estados. Leia o `main.js` dele antes de escrever.

## Fluxo

1. **Crie:**

   ```bash
   ogv init minhas-notas --template app --name "Minhas Notas"
   ```

2. **Defina a tarefa principal** em uma frase e o menor conjunto de telas para ela.
3. **Modele os dados** como um objeto único com versão e separe as regras do DOM. Funções puras são testáveis em Node:

   ```js
   const defaults = { version: 1, items: [] };
   const addItem = (state, text) => ({ ...state, items: [...state.items, { id: Date.now(), text, done: false }] });
   const toggleItem = (state, id) => ({
     ...state,
     items: state.items.map((item) => (item.id === id ? { ...item, done: !item.done } : item)),
   });
   ```

4. **Abra os dados** e avise que está pronto, nesta ordem:

   ```js
   let state = defaults;
   let canSave = false;

   async function start() {
     render('Carregando…');
     await window.OGV?.lifecycle.ready();
     try {
       const record = await window.OGV.saves.loadSlot('main');
       if (record) state = { ...defaults, ...record.data };
       canSave = true;
       render('');
     } catch {
       render('Sem permissão para salvar. O conteúdo vale até fechar.');
     }
   }
   ```

5. **Salve enquanto a pessoa usa**, com uma fila. Duas gravações ao mesmo tempo podem terminar fora de ordem:

   ```js
   let timer = 0;
   let writing = Promise.resolve();

   function scheduleSave() {
     if (!canSave) return;
     setStatus('Alterações pendentes');
     clearTimeout(timer);
     timer = setTimeout(() => {
       writing = writing
         .then(() => window.OGV.saves.saveSlot('main', state))
         .then(() => setStatus('Salvo'))
         .catch(() => setStatus('Não foi possível salvar'));
     }, 400);
   }
   ```

6. **Desenhe com segurança.** Texto da pessoa entra com `textContent`:

   ```js
   function itemRow(item) {
     const row = document.createElement('li');
     const button = document.createElement('button');
     button.textContent = item.text;
     button.setAttribute('aria-pressed', String(item.done));
     button.addEventListener('click', () => {
       state = toggleItem(state, item.id);
       scheduleSave();
       render('');
     });
     row.append(button);
     return row;
   }
   ```

7. **Controle:** mova o foco com `onGamepadAction` e escreva com `OGV.keyboard.requestInput`. Veja `ogv-input`.
8. **Ações destrutivas** pedem confirmação em um `<dialog>` ou oferecem desfazer.
9. **Teste** as funções puras com `node --test` e a tela com `ogv dev minhas-notas`. `openTestGame` não serve: ele não tem HTML.

Mais exemplos em [aplicativos.md](references/aplicativos.md). Mudança no formato dos dados: skill `ogv-sdk`, arquivo `saves.md`.

## Erros comuns

- **Mostrar "Salvo" antes da promessa terminar.** Se falhar, a pessoa perde o trabalho sem saber.
- **Gravar por cima quando a leitura falhou.** Só grave se a leitura terminou bem, como em `canSave`.
- **Redesenhar tudo e perder o foco.** Depois de `replaceChildren`, devolva o foco ao item equivalente. Nunca redesenhe o campo em que a pessoa digita.
- **Enter no meio de um acento.** Ignore quando `event.isComposing`.
- **Botão feito com `<div>`.** O teclado e o controle não chegam nele.
- **Um slot para cada item.** São 20 no total. Guarde a lista em um só, com até 1 MiB.
- **`Date.now()` como `id` em um laço.** Repete. Some um contador.
- **`onBeforeExit` para salvar.** O console não espera. Grave antes.
- **Prometer sincronização, conta ou backup em nuvem.** Não existem.
- **Contas com ponto flutuante em dinheiro.** Trabalhe em centavos inteiros.

## Aceite

- [ ] A tarefa principal funciona só com teclado, só com controle e só com toque.
- [ ] Vazio, carregando, salvo, erro e sem permissão têm mensagens próprias.
- [ ] Um texto longo com acentos, emoji e `<b>` aparece exatamente como foi escrito.
- [ ] Fechar e abrir mantém os dados; com `storage` recusada, o aplicativo avisa e continua.
- [ ] Os testes das regras passam, e `ogv test` termina com `OK`.
