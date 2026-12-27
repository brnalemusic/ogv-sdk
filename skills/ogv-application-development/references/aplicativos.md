# Aplicativos

Calculadoras, editores e utilitários usam o mesmo formato, o mesmo sandbox e a mesma API dos jogos. A diferença é `"type": "application"` no manifesto.

```bash
ogv init minhas-notas --template app --name "Minhas Notas"
ogv dev minhas-notas
```

## Interface

- Use HTML nativo: `button`, `label`, `input`, `textarea`. O teclado e os leitores de tela já funcionam com eles.
- **Não use `<form>`.** O sandbox bloqueia o envio, e o evento `submit` não acontece. Trate o clique e a tecla Enter:

```js
const input = document.querySelector('#text');
document.querySelector('#add').addEventListener('click', add);
input.addEventListener('keydown', (event) => {
  // isComposing evita confirmar no meio de um acento ou ideograma.
  if (event.key === 'Enter' && !event.isComposing) add();
});
```

- Mostre os quatro estados: vazio, carregando, salvo e erro.
- Insira texto do usuário com `textContent`, nunca com `innerHTML`.
- Mova o foco com o controle, como em [menus](https://chatvespera.vercel.app/ogv/docs/construir/entrada#menus).

## Salvar enquanto a pessoa escreve

Espere uma pausa na digitação e nunca grave duas versões ao mesmo tempo:

```js
let timer = 0;
let writing = Promise.resolve();

function scheduleSave(getText, setStatus) {
  clearTimeout(timer);
  setStatus('Alterações pendentes');
  timer = setTimeout(() => {
    writing = writing
      .then(() => window.OGV.saves.saveSlot('draft', { text: getText() }))
      .then(() => setStatus('Salvo'))
      .catch(() => setStatus('Não foi possível salvar'));
  }, 400);
}
```

Só mostre "Salvo" depois que a promessa terminar. Se a permissão for recusada, deixe claro que o conteúdo vale até fechar.

## Sem internet, sem nuvem

O aplicativo não acessa a rede nem a conta do Vespera. Ele também não lê arquivos do computador por conta própria. Para importar, ofereça um `<input type="file">`, que depende de a pessoa escolher o arquivo.

## Antes de publicar

1. Abra pela primeira vez, com tudo vazio.
2. Escreva um texto longo, com acentos e emoji, feche e reabra.
3. Recuse `storage` e use até o fim.
4. Faça a tarefa principal só com o teclado e depois só com o controle.
