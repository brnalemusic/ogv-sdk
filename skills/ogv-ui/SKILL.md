---
name: ogv-ui
description: Desenhe menus, placares e telas de jogos e aplicativos OGV legíveis no celular e na TV, com foco visível, áreas seguras, contraste e movimento reduzido. Use ao criar ou revisar qualquer tela, no canvas ou em HTML.
---

# Telas e menus

## Quando usar

Ao criar ou revisar menu, placar, pausa, opções, fim de jogo ou a interface de um aplicativo. O mesmo título abre em um celular em pé e em uma TV a três metros.

Para as imagens da Loja, use `ogv-media`. Para a lógica de entrada, `ogv-input`.

## Contrato

| Regra | Valor |
| --- | --- |
| Texto no canvas, em um jogo de 360 unidades de altura | Mínimo 14; ideal de 18 a 24; título de 36 a 56. Em 720, dobre |
| Texto em HTML | Mínimo 16 px; em TV, 24 px em 1080p |
| Contraste | 4,5:1; em texto grande, 3:1 |
| Alvo de toque | 48 × 48 px, com 8 px entre eles |
| Flashes | Nunca mais de três por segundo |
| Fontes e ícones | Dentro do pacote; sem Google Fonts nem CDN |
| `ctx.font` | Sempre com família de reserva: `600 20px system-ui, sans-serif` |

Todo estado aparece de **duas formas**: cor e forma, cor e texto, cor e posição.

## Fluxo

1. **Escolha onde fica cada tela.** Em um jogo com `createGame`, menus simples ficam no canvas, como cenas. Use HTML sobre o canvas só se precisar de rolagem, campos ou muito texto.
2. **Defina a hierarquia:** uma coisa grande, uma ação principal, o resto discreto. A tela inicial responde o que é, o que fazer e como começar.
3. **Reserve espaço.** Com botões de toque, os cantos de baixo são deles. O placar fica em cima.
4. **Canvas, com uma função única de texto:**

   ```js
   function label(ctx, value, x, y, { size = 20, align = 'center', color = '#ffffff', max } = {}) {
     ctx.font = `600 ${size}px system-ui, sans-serif`;
     ctx.textAlign = align;
     ctx.textBaseline = 'middle';
     // O contorno mantém o texto legível sobre qualquer fundo.
     ctx.lineWidth = size / 6;
     ctx.strokeStyle = '#00000099';
     ctx.strokeText(value, x, y, max);
     ctx.fillStyle = color;
     ctx.fillText(value, x, y, max);
   }
   ```

   `max` encolhe o texto que não cabe: use em nomes e números que crescem.

5. **HTML, com foco visível e áreas seguras:**

   ```css
   .painel {
     padding: max(16px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right))
       max(16px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left));
   }
   button {
     min-height: 48px;
     padding: 0 20px;
     font: 600 1rem system-ui, sans-serif;
   }
   button:focus-visible {
     outline: 3px solid #ffd166;
     outline-offset: 3px;
   }
   @media (prefers-reduced-motion: reduce) {
     * {
       animation: none !important;
       transition: none !important;
     }
   }
   ```

6. **Foco pelo controle**, em qualquer tela HTML:

   ```js
   const focusables = () => [...document.querySelectorAll('button:not(:disabled), input, [tabindex="0"]')].filter((el) => el.offsetParent);

   window.OGV?.input.onGamepadAction(({ action, pressed }) => {
     if (!pressed) return;
     const list = focusables();
     const at = list.indexOf(document.activeElement);
     if (action === 'down' || action === 'right') list[(at + 1) % list.length]?.focus();
     if (action === 'up' || action === 'left') list[(at - 1 + list.length) % list.length]?.focus();
     if (action === 'confirm') document.activeElement?.click();
   });
   ```

   Ao abrir um diálogo, use `dialog.showModal()`, leve o foco para dentro e limite `focusables` a ele. Ao fechar, devolva o foco.

7. **Movimento reduzido:** o kit informa em `game.reducedMotion`; sem ele, `OGV.display.isReducedMotion()`. Desligue tremor, flash, paralaxe e partículas decorativas.
8. **Olhe as telas** em `ogv dev`, nos tamanhos celular em pé, celular deitado e TV. Os detalhes de tela, orientação e tela cheia estão em [tela-e-acessibilidade.md](references/tela-e-acessibilidade.md).

### Combine cores uma vez

Guarde a paleta em um objeto e use só ela: fundo, superfície, texto, texto discreto, destaque, perigo. Um destaque basta. Confira o contraste por código:

```js
const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const value = parseInt(hex.slice(i, i + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};

console.log(contrast('#ffffff', '#101a3a') >= 4.5);
```

## Erros comuns

- **Remover o contorno de foco** sem pôr outro no lugar. Quem usa controle fica perdido.
- **Item selecionado só com outra cor.** Acrescente `›`, moldura ou tamanho.
- **Placar em uma faixa que o jogo cobre.** Desenhe a interface por último e fora da câmera.
- **Instruções fixas de teclado** em um celular. Siga a entrada em uso.
- **Texto que estoura.** Teste com número de sete dígitos e nome de 24 letras.
- **Parágrafos no canvas.** Não há quebra de linha automática. Divida, ou use HTML.
- **Emoji como ícone.** Muda de um sistema para outro. Desenhe a forma ou use SVG no HTML.
- **Texto de 10 a 12 px** porque "coube". Corte palavras, não tamanho.
- **Travar a orientação.** O manifesto só indica a preferência; o layout precisa aguentar as duas.

## Aceite

- [ ] Em 390 × 844 e em 1920 × 1080, nada é cortado nem coberto.
- [ ] O foco ou a seleção é visível em cada tela, sem depender de cor.
- [ ] O contraste do texto principal passa de 4,5:1.
- [ ] Todas as telas têm saída: voltar, continuar ou recomeçar.
- [ ] Com movimento reduzido, nada treme nem pisca.
- [ ] Você olhou capturas das telas, ou disse que não pôde olhar.
