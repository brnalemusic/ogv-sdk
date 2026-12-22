# Entrada, foco e teclado virtual

O Shell e o título compartilham o dispositivo, mas têm responsabilidades diferentes. O Shell trata navegação espacial, menu e sessão; o título traduz os eventos em ações internas e mantém foco e feedback. `inputMethods` no manifesto descreve compatibilidade, não implementa controles.

## Matriz de ações

| Ação | Teclado/mouse | Controle | Toque |
| --- | --- | --- | --- |
| Navegar | `Tab` em interfaces, setas/WASD em jogos quando apropriado | D-pad ou analógico, ações direcionais do SDK | Alvos tocáveis ou direcional na tela |
| Confirmar | Botão nativo, Enter ou Space | `confirm` | Toque no botão |
| Voltar/pausar | Botão visível e Escape onde couber | `cancel`/`menu`; respeite o menu do Shell | Botão visível |
| Texto | `input`/`textarea`, rótulo e foco nativo | `OGV.keyboard.requestInput()` | Teclado nativo do dispositivo |

O método ativo é a última interação intencional detectada, não a lista de periféricos conectados. Atualize glifos em `onMethodChange`, preserve estado ao alternar de modalidade e mantenha caminhos funcionais por controle mesmo quando nenhum mouse está presente.

## Gamepad

Use eventos normalizados para menus e ações discretas; filtre `pressed` para disparar apenas na pressão. Para movimento contínuo, acompanhe pressão e soltura ou consulte `getGamepads()` numa cadência controlada. Use deadzone ao interpretar eixos crus, limpe estados mantidos em pausa e desconexão, e evite duplicar a mesma ação via eventos e polling. `rumble` é feedback opcional: declare `gamepad` se usá-lo e aceite falha quando o hardware não suportar.

```js
const ogv = window.OGV;
const menu = document.querySelector('#menu');
const off = ogv?.input.onGamepadAction(({ action, pressed }) => {
  if (!pressed || !menu.matches(':focus-within')) return;
  const buttons = [...menu.querySelectorAll('button:not(:disabled)')];
  const index = buttons.indexOf(document.activeElement);
  if (index < 0) return;
  if (action === 'down') buttons[(index + 1) % buttons.length].focus();
  if (action === 'up') buttons[(index + buttons.length - 1) % buttons.length].focus();
  if (action === 'confirm') buttons[index].click();
});
ogv?.lifecycle.onBeforeExit(() => off?.());
```

Use elementos semânticos e foco visível. Ao abrir um modal, posicione o foco numa ação útil e devolva-o ao controle de origem ao fechar. Não intercepte `Tab` em toda a página, e suspenda atalhos de jogo quando o foco estiver em um campo de texto.

## Teclado virtual

Acione-o por ação explícita. Forneça valor inicial, aplique limite e valide a string devolvida da mesma forma que faria no input nativo. Cancelar não substitui o texto atual; concluir com string vazia é outra ação.

```js
async function editName(input) {
  const ogv = window.OGV;
  if (!ogv || ogv.input.getActiveMethod() !== 'gamepad') {
    input.focus();
    return;
  }
  const result = await ogv.keyboard.requestInput({
    initialValue: input.value,
    placeholder: 'Nome do jogador',
    maxLength: 32,
  });
  if (result.submitted) {
    input.value = result.value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }
}
```

## Aceite manual

Conecte, desconecte e reconecte o controle em sessão; teste drift, troca rápida para mouse/teclado, return do menu do Shell, cancelamento do teclado virtual e toque em ambas as orientações suportadas. Simulação no desktop não comprova vibração nem o comportamento do teclado nativo.
