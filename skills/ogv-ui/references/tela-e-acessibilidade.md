# Tela e acessibilidade

O mesmo jogo abre em um celular em pé e em uma TV a três metros de distância.

## Tamanho

Escolha um tamanho lógico para o jogo e amplie o desenho. O kit faz isso com `width` e `height`. Sem ele:

```js
function resize(canvas) {
  const density = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(canvas.clientWidth * density);
  canvas.height = Math.round(canvas.clientHeight * density);
}

const canvas = document.querySelector('canvas');
new ResizeObserver(() => resize(canvas)).observe(canvas);
```

O limite de 2 importa. Com densidade 3, o celular desenha mais que o dobro dos pixels, e quase ninguém percebe a diferença.

## Orientação

`orientations` no manifesto diz para quais posições o jogo foi feito: `any`, `landscape` ou `portrait`. O jogador ainda pode segurar o aparelho de outro jeito, então nunca esconda um botão essencial. Faixas nas bordas são melhores que controles cortados.

## Áreas seguras

Entalhes e barras do sistema cobrem as bordas. No HTML, use CSS:

```css
.hud {
  padding: max(16px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right));
}
```

No canvas, pergunte ao console:

```js
async function hudMargin() {
  const { top, right, bottom, left } = await window.OGV.display.getSafeArea();
  return { top: top + 16, right: right + 16, bottom: bottom + 16, left: left + 16 };
}
```

## Tela cheia

```js
async function goFullscreen() {
  if (!window.OGV?.permissions.has('fullscreen')) return false;
  return window.OGV.display.requestFullscreen().catch(() => false);
}
```

Exige a permissão `fullscreen` e um clique do jogador. O console costuma já estar em tela cheia, então trate como um extra.

## Movimento reduzido

```js
const calm = window.OGV?.display.isReducedMotion() ?? false;
```

Quando for verdadeiro, desligue tremores, flashes, paralaxe e partículas decorativas. Mantenha o movimento que faz parte da jogada.

## Para que mais gente jogue

- **Contraste.** Texto de pelo menos 4,5:1 contra o fundo; 3:1 em textos grandes.
- **Cor não basta.** Diferencie também por forma, ícone ou posição.
- **Tamanho.** Em TV, texto com menos de 24 px, em uma tela de 1080 px de altura, some.
- **Flashes.** Nunca mais de três por segundo.
- **Som.** Tudo o que é avisado por som também precisa aparecer na tela.
- **Tempo.** Se possível, ofereça um modo mais lento ou uma dificuldade menor.

Em aplicativos e menus feitos com HTML, use elementos nativos: `button`, `label`, `input`. Eles já funcionam com leitores de tela.
