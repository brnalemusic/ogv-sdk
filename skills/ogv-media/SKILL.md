---
name: ogv-media
description: Crie, recorte e valide ícone, capa, banner e capturas PNG da OGV Store, e também os sprites e sons que o jogo carrega. Use para trocar as imagens provisórias do modelo, corrigir erros MEDIA_* ou preparar a página da Loja.
---

# Imagens e sons

## Quando usar

- Trocar as imagens que `ogv init` gerou, antes de publicar.
- Erros `MEDIA_*` ou `FAIL` em `store-media`.
- Acrescentar sprites, sons ou capturas.

## Contrato

As imagens da Loja são **PNG de verdade**, em `assets/`, declaradas no manifesto:

| Campo | Obrigatória | Proporção | Ideal | `--slot` |
| --- | --- | --- | --- | --- |
| `icons.default` | Sim | 1:1 | 512 × 512 | `icon` |
| `covers.landscape` | Sim | 16:9 | 1280 × 720 | `cover` |
| `covers.banner` | Sim | 21:9 | 1680 × 720 | `banner` |
| `covers.portrait` | Não | 3:4 | 720 × 960 | |
| `icons.maskable` | Não | 1:1 | 512 × 512 | |
| `screenshots` | Não, até 10 | 16:9 | 1280 × 720 | |

Arquivos **usados pelo jogo** são livres: WebP, PNG, MP3. Eles entram por `assets` do kit, nunca por `<img src>` relativo.

## Fluxo

### 1. Veja o que há

```bash
ogv media check meu-jogo
```

### 2. Escolha a origem

| Você tem | Faça |
| --- | --- |
| Uma arte com 1680 × 720 ou mais | `ogv media resize arte.png meu-jogo --force` |
| Só o jogo | Capture a tela ou desenhe com código (abaixo) |
| Nada, e é só um teste | `ogv media generate meu-jogo` |

`resize` corta pelo centro, gera os três tamanhos e atualiza o manifesto. O ícone quase sempre precisa de outro enquadramento:

```bash
ogv media resize icone.png meu-jogo --slot icon --force
```

`--force` substitui as imagens atuais. Se elas não forem as do modelo, pergunte antes.

### 3. Desenhe com o próprio jogo

Sem gerador de imagens, reaproveite as funções de desenho. Abra `ogv dev`, ou uma página à parte **fora** da pasta do jogo, e desenhe em um canvas do tamanho certo:

```js
function drawStoreArt(width, height, drawScene) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  // Preenche a arte inteira: escala pelo maior lado e centraliza.
  const scale = Math.max(width / 640, height / 360);
  ctx.translate((width - 640 * scale) / 2, (height - 360 * scale) / 2);
  ctx.scale(scale, scale);
  drawScene(ctx);
  return canvas.toDataURL('image/png');
}
```

Sem navegador, use a ferramenta de imagem que houver no computador, como Pillow ou ImageMagick, para compor um PNG de 1680 × 720 e passe por `ogv media resize`.

Monte uma cena de propósito: personagem grande, uma ameaça, um objetivo. Uma captura qualquer da partida costuma ficar vazia.

### 4. Componha

- **Ícone:** um único símbolo, reconhecível com 64 px, longe das bordas. Sem o nome do jogo.
- **Capa:** o momento que explica o jogo em um segundo.
- **Banner:** assunto à direita, lado esquerdo calmo. O console põe o nome e os botões ali.
- **Capturas:** o jogo real, em situações diferentes, sem painel de depuração.
- Sem texto dentro das artes. As três precisam parecer do mesmo jogo.

### 5. Confira olhando

```bash
ogv media check meu-jogo
ogv test meu-jogo
```

Abra as três imagens e olhe de verdade: assunto cortado e fundo vazio passam em qualquer validação. Se você não consegue ver imagens, diga isso e peça à pessoa.

### 6. Sprites e sons do jogo

```js
const assets = {
  images: { hero: 'assets/hero.webp' },
  sounds: { coin: 'assets/coin.mp3' },
};
```

- Desenhe em 2 vezes o tamanho em que aparece; mais que isso é peso.
- Com `pixelArt: true`, use a imagem no tamanho original, sem suavizar.
- Folha de sprites: `ctx.drawImage(image, sx, sy, sw, sh, x, y, w, h)`, com 1 px livre entre quadros.
- Som: MP3, efeitos em mono, sem silêncio no começo. Para efeitos simples, `game.audio.tone` dispensa arquivos.

Mais regras em [imagens-da-loja.md](references/imagens-da-loja.md).

## Erros comuns

- **Publicar com a imagem do modelo.** Passa na validação e reprova na revisão.
- **Renomear `.jpg` ou `.webp` para `.png`.** O conteúdo é conferido. Converta.
- **Esticar a capa para virar banner.** Recorte com `resize`.
- **Colocar o arquivo e esquecer o manifesto.** O caminho precisa coincidir, com maiúsculas.
- **Usar arte encontrada na internet.** Só com licença que permita distribuir. Guarde a origem.
- **Imitar personagem ou marca conhecida.** Reprova.
- **Imagem de 4.000 px para algo de 64.** Reduza antes de empacotar.
- **Trocar a imagem de uma versão publicada.** Exige uma versão nova: a imagem faz parte do pacote.

## Aceite

- [ ] `ogv media check` aprova todas as imagens.
- [ ] `ogv test` mostra `PASS` em `store-media`.
- [ ] Nenhuma das três é a provisória, ou a pessoa foi avisada.
- [ ] O ícone é reconhecível reduzido a 64 px, e o lado esquerdo do banner está livre.
- [ ] Alguém olhou as imagens finais.
- [ ] A origem e a licença de cada arte, som e fonte são conhecidas.
