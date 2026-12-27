# Teclado, controle e toque

Um jogo do console precisa funcionar do começo ao fim em cada entrada que o manifesto anuncia. `inputMethods` só descreve o suporte; quem implementa é o jogo.

O kit reúne tudo em [ações com nome](https://chatvespera.vercel.app/ogv/docs/kit/entrada-e-recursos). Esta página mostra a API por baixo.

## Uma intenção, várias entradas

| Intenção | Teclado | Controle | Toque |
| --- | --- | --- | --- |
| Mover | Setas ou WASD | Direcional ou analógico | Botões na tela |
| Confirmar | Enter ou Espaço | `confirm` | Toque |
| Voltar | Escape | `cancel` | Botão visível |
| Escrever | Campo de texto | Teclado virtual | Teclado do aparelho |

As teclas F1 a F4 pertencem ao console. No controle, um toque curto em Menu vai para o jogo, e segurar abre o menu do console. Escape chega ao jogo, mas em alguns navegadores também sai da tela cheia: ofereça outra tecla para pausar.

## Controle

O console normaliza o controle e envia ações. Não é preciso saber a marca nem o número do botão.

```js
const held = new Set();

window.OGV?.input.onGamepadAction(({ action, pressed, index }) => {
  if (pressed) held.add(action);
  else held.delete(action);
  if (action === 'confirm' && pressed) startGame(index);
});
```

As ações são `confirm`, `cancel`, `menu`, `up`, `down`, `left`, `right`, `shoulder_l` e `shoulder_r`. Em um controle comum, `confirm` é A, `cancel` é B, e os dois últimos são LB e RB. Cada uma chega ao apertar (`pressed: true`) e ao soltar. Esvazie `held` na pausa.

### Analógico

Para movimento gradual, leia os eixos dentro do loop, sem esperar a resposta a cada quadro:

```js
let stick = { x: 0, y: 0 };
let reading = false;

async function readStick() {
  if (reading) return;
  reading = true;
  try {
    const [pad] = (await window.OGV?.input.getGamepads()) ?? [];
    const [x = 0, y = 0] = pad?.axes ?? [];
    // Perto do centro, o analógico nunca para em zero.
    stick = Math.hypot(x, y) < 0.18 ? { x: 0, y: 0 } : { x, y };
  } finally {
    reading = false;
  }
}
```

A API aceita 120 chamadas por segundo ao todo. Uma leitura por quadro, em 60 Hz, já usa metade.

### Vibração

```js
function hit() {
  window.OGV?.input.rumble(120, 0.6).catch(() => {});
}
```

Exige a permissão `gamepad`. Muitos controles e navegadores não vibram, então nunca dependa disso para informar algo.

## Qual entrada está em uso

```js
const showHints = (method) => {
  document.body.dataset.input = method; // keyboard, mouse, gamepad ou touch
};

if (window.OGV) {
  showHints(window.OGV.input.getActiveMethod());
  window.OGV.input.onMethodChange(showHints);
}
```

Troque as dicas da tela ("Aperte A" ou "Toque") sem reiniciar nada: o jogador pode largar o controle e pegar o mouse no meio da partida.

## Menus

Em menus feitos com HTML, use `<button>` de verdade e mova o foco:

```js
window.OGV?.input.onGamepadAction(({ action, pressed }) => {
  if (!pressed) return;
  const buttons = [...document.querySelectorAll('#menu button:not(:disabled)')];
  const at = buttons.indexOf(document.activeElement);
  if (action === 'down') buttons[(at + 1) % buttons.length]?.focus();
  if (action === 'up') buttons[(at - 1 + buttons.length) % buttons.length]?.focus();
  if (action === 'confirm') document.activeElement?.click();
});
```

Deixe o foco sempre visível. Ao abrir uma janela, leve o foco para dentro dela; ao fechar, devolva.

## Teclado virtual

Com um controle na mão, não há como digitar. Peça o texto ao console:

```js
async function askName(input) {
  const ogv = window.OGV;
  if (ogv?.input.getActiveMethod() !== 'gamepad') return input.focus();
  const { submitted, value } = await ogv.keyboard.requestInput({
    initialValue: input.value,
    placeholder: 'Nome do jogador',
    maxLength: 24,
  });
  if (submitted) input.value = value;
}
```

Abra o teclado só quando o jogador pedir. `submitted: false` quer dizer que ele cancelou: mantenha o texto anterior.

## Toque

- Dê aos botões pelo menos 48 × 48 px e afaste-os das bordas.
- Use eventos `pointer*`, que servem para mouse e toque.
- Coloque `touch-action: none` no canvas, para a página não rolar.
- Trate `pointercancel` como soltar o botão.

`ogv dev` simula o controle e os tamanhos de tela. A sensação do toque e a vibração só um aparelho real mostra.
