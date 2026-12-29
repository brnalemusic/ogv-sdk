# Desempenho

A 60 quadros por segundo, cada quadro tem 16,7 ms para lógica, desenho e navegador. Meça antes de otimizar.

## Meça

1. Rode `ogv dev` e abra as ferramentas do navegador, na aba **Performance**.
2. Ative a redução de CPU em 4 vezes, para aproximar um celular comum.
3. Grave dez segundos do momento mais pesado do jogo.
4. Olhe os quadros longos: o tempo está em JavaScript, em desenho ou em coleta de lixo?

> [!NOTE]
> Uma aba oculta ou parcialmente coberta roda em poucos quadros por segundo. Meça com a janela visível.

## O que costuma pesar

| Sintoma | Causa comum | Correção |
| --- | --- | --- |
| Lento o tempo todo, em tela densa | Pixels demais | Limite a densidade a 2, ou a 1,5 em cenas pesadas |
| Travadas curtas e regulares | Objetos criados a cada quadro | Reaproveite vetores e partículas |
| Piora com o tempo | Listas que só crescem | Descarte o que saiu da tela |
| Lento com muitos inimigos | Todos comparados com todos | Divida o espaço em uma grade |
| Trava ao aparecer algo novo | Imagem decodificada na hora | Carregue antes, com `image.decode()` |
| Muito texto no canvas | `fillText` repetido | Desenhe o texto uma vez em outro canvas |

## Canvas 2D

- Desenhe o cenário fixo uma vez em um canvas separado e copie com `drawImage`.
- Junte sprites em um atlas: menos arquivos e menos trocas.
- `shadowBlur` e filtros são caros. Use uma imagem já pronta com o brilho.
- Desenhe só o que a câmera vê.

## WebGL e WebGPU

Trate a perda de contexto, comum em celulares, como no modelo `webgl`. Detecte o suporte e ofereça uma alternativa:

```js
const canvas = document.querySelector('canvas');
const gl = canvas.getContext('webgl2');
if (!gl) showMessage('Este dispositivo não oferece WebGL 2.');
```

`graphics` no manifesto descreve o que o jogo usa; não liga nenhum recurso.

## A API do console

Cada chamada a `OGV.*` que devolve uma promessa passa por mensagens. São permitidas 120 por segundo. Leia uma vez e ouça as mudanças:

```js
let volume = window.OGV?.audio.getVolume() ?? 1;
window.OGV?.audio.onVolumeChange((state) => {
  volume = state.muted ? 0 : state.volume;
});
```

## Tamanho do pacote

O limite é 200 MiB, mas pacotes menores são instalados mais vezes. Imagens em WebP e áudio em MP3 costumam ser o maior ganho. As imagens da Loja precisam ser PNG.
