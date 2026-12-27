---
name: ogv-input
description: Faça um jogo ou aplicativo OGV funcionar inteiro com teclado, mouse, controle e toque, incluindo menus, analógico, vibração, dicas na tela e teclado virtual. Use ao criar ações, adaptar um jogo só de teclado ou corrigir entrada que falha ou fica presa.
---

# Teclado, controle e toque

## Quando usar

- Qualquer jogo: as três entradas precisam ir do menu ao fim.
- Botão que não responde, tecla presa, menu que o controle não alcança.

Para o desenho de menus e foco em HTML, combine com `ogv-ui`.

## Contrato

**Com o kit** (prefira): uma ação junta todas as origens.

```js
const actions = {
  jump: { keys: ['Space', 'ArrowUp'], gamepad: ['confirm'] },
  dash: { keys: ['ShiftLeft', 'KeyX'], gamepad: ['shoulder_r'] },
};
const touch = [
  { action: 'left', label: '←', side: 'left' },
  { action: 'right', label: '→', side: 'left' },
  { action: 'jump', label: 'Pular', side: 'right' },
];
```

Passe os dois a `createGame`. No `update`: `input.held('jump')`, `input.pressed('jump')`, `input.axis('left', 'right')` e `input.pointer`.

**Sem o kit:**

```js
const held = new Set();

window.OGV?.input.onGamepadAction(({ action, pressed }) => {
  if (pressed) held.add(action);
  else held.delete(action);
});
window.OGV?.lifecycle.onPause(() => held.clear());
```

| Dado | Valor |
| --- | --- |
| Ações do controle | `confirm`, `cancel`, `menu`, `up`, `down`, `left`, `right`, `shoulder_l`, `shoulder_r` |
| Métodos ativos | `keyboard`, `mouse`, `gamepad`, `touch` |
| Nomes na tela | `confirm` é A, `cancel` é B, `shoulder_l` é LB, `shoulder_r` é RB |
| Do console | F1 a F4, e **segurar** Menu. Um toque curto em `menu` chega ao jogo |
| Escape | Chega ao jogo, mas pode sair da tela cheia. Para pausar, ofereça também P |
| Vibração | `OGV.input.rumble(ms, intensidade)`, exige a permissão `gamepad` |
| Limite | 120 chamadas de `OGV.*` por segundo |

O analógico já vira direção em `onGamepadAction` e no kit. Receber ações do controle **não** exige permissão.

## Fluxo

1. **Liste as intenções** do jogo: mover, agir, confirmar, voltar. Dê a cada uma teclado, controle e toque. Se faltar uma célula, falta suporte.
2. **Escolha o toque pelo tipo de jogo:**

   | Jogo | Toque |
   | --- | --- |
   | Mover e agir | `touch`, com botões na tela |
   | Seguir o dedo, arrastar | `input.pointer.down` e a posição |
   | Tabuleiro, menu | `input.pointer.pressed` com `pointInRect` |
   | Um passo por gesto | Deslize, na skill `ogv-game-recipes` |

3. **Menus do canvas** precisam dos três: mover com `pressed('up')`, escolher com `pressed('confirm')` e tocar no item. A receita "Menu" está pronta.
4. **Mostre a dica da entrada em uso** e troque sem reiniciar:

   ```js
   let method = window.OGV?.input.getActiveMethod() ?? 'keyboard';
   window.OGV?.input.onMethodChange((next) => (method = next));
   const hint = () => ({ gamepad: 'A para pular', touch: 'Toque em Pular' })[method] ?? 'Espaço para pular';
   ```

5. **Texto com controle:** abra o teclado do console só quando a pessoa pedir.

   ```js
   async function askName(current) {
     const { submitted, value } = await window.OGV.keyboard.requestInput({ initialValue: current, maxLength: 24 });
     return submitted ? value : current;
   }
   ```

6. **Atualize `inputMethods`** no manifesto com o que foi testado.
7. **Teste cada entrada** do menu ao fim:

   ```js
   game.runtime.gamepad('confirm');
   await game.run(0.2);
   game.runtime.gamepad('right', true);
   await game.run(1);
   game.runtime.pause();
   assert.equal(game.read("game.input.held('right')"), false);
   ```

Movimento gradual com o analógico, foco em menus HTML e tamanhos de toque estão em [entrada.md](references/entrada.md).

## Erros comuns

- **`event.key` em vez de `event.code`.** `key` muda com o idioma e com Shift. O kit usa `code`: `KeyW`, `Space`, `Digit1`.
- **Nomes de botão inventados.** `a`, `start`, `rt` e `lstick` não existem; use só os nove da tabela.
- **A mesma tecla em duas ações.** Espaço já é `confirm`. Em uma cena onde Espaço pula, não trate `confirm`.
- **`cancel` para a ação principal.** O jogador espera que B volte ou desfaça. Se as duas coisas existem, B desfaz na partida e volta nos menus; dê ao retorno um botão próprio, como `shoulder_l`.
- **Pausa sem botão no celular.** Desenhe um no alto do canvas e confira com `pointInRect`.
- **Redefinir `cancel` ou `confirm` sem repetir as teclas.** A nova definição substitui a padrão inteira.
- **Botões do jogo cobertos.** Os botões do kit ficam nos cantos de baixo: não ponha placar nem perigo ali. Têm 64 px, por cima do desenho, em todas as cenas.
- **`getGamepads()` a cada quadro sem trava.** Espere a leitura anterior terminar.
- **Tratar controle conectado como controle em uso.** Pergunte a `getActiveMethod()`.
- **Vibração como única resposta.** Muitos aparelhos não vibram.
- **`touchstart` e `mousedown` juntos.** O toque conta duas vezes. Use `pointerdown`.
- **Canvas sem `touch-action: none`.** A página rola no meio do jogo. Os modelos já trazem.
- **`onGamepadAction` registrado em cada `enter`.** Os ouvintes se acumulam. Registre uma vez.

## Aceite

- [ ] Menu, partida, fim e recomeço funcionam só com teclado, só com controle e só com toque.
- [ ] Pausar com um botão segurado não deixa nada preso.
- [ ] As dicas na tela correspondem à entrada em uso.
- [ ] `inputMethods` lista exatamente o que foi testado.
- [ ] O relato avisa que vibração e toque real dependem de um aparelho.
