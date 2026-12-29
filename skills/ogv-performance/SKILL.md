---
name: ogv-performance
description: Meça e corrija lentidão, travadas, demora para abrir, consumo de memória e tamanho de pacote em jogos e aplicativos OGV. Use quando algo está lento ou antes de publicar um jogo com muitos objetos, mapas grandes, imagens pesadas ou WebGL.
---

# Desempenho

## Quando usar

- Quadros perdidos, travadas, aquecimento, abertura demorada, pacote grande.
- Antes de publicar algo com centenas de objetos, mapas grandes ou WebGL.

Não use para "otimizar por garantia": código mais complicado sem ganho medido é defeito.

## Contrato

| Orçamento | Valor |
| --- | --- |
| Um quadro a 60 Hz | 16,7 ms, somando lógica, desenho e navegador |
| Meta para o seu código | Até 6 ms no computador; um celular comum é cerca de 4 vezes mais lento |
| Primeira imagem na tela | 12 s é o limite do console; mire em 1 s |
| Chamadas a `OGV.*` | 120 por segundo |
| Pacote | 200 MiB compactado, 600 MiB aberto, 100 MiB por arquivo |

O kit já limita a densidade da tela a 2, usa passo fixo e desacelera em vez de acumular atraso.

## Fluxo

### 1. Meça a lógica, sem navegador

Esta parte você consegue sozinho. Leve o jogo ao pior momento e cronometre. Salve em `tests/medir.mjs`:

```js
import { openTestGame } from '@brnalemusic/ogv-sdk/testing';

const game = await openTestGame('.');
game.key('Enter');
await game.run(1);
// Prepare aqui o pior caso, por exemplo com game.read('spawnWave(200)').
const start = performance.now();
await game.run(10);
console.log(`${((performance.now() - start) / 600).toFixed(2)} ms por quadro`);
```

Compare antes e depois **no mesmo computador**, três vezes. O desenho não entra nessa conta.

### 2. Meça o desenho, no navegador

Em `ogv dev`, na aba Performance do navegador, com a CPU reduzida em 4 vezes e a janela visível. Se você não tem navegador, use o `measure` de [tecnicas.md](references/tecnicas.md) e peça os números à pessoa.

### 3. Corrija a causa medida

| Sintoma | Causa | Correção |
| --- | --- | --- |
| Lógica cresce com o quadrado dos objetos | Todos contra todos | Grade espacial |
| Travadas curtas e regulares | Objetos criados a cada quadro | Reaproveitar com um pool |
| Piora com o tempo | Lista que só cresce | `filter` do que saiu, e um limite |
| Mapa ou fundo pesado | Redesenho completo | Camada pronta e `drawImage` |
| Muitos blocos fora da tela | Percorre o mapa inteiro | Só as colunas visíveis |
| Muito texto | `fillText` com fontes diferentes | Texto em uma camada, refeito só quando muda |
| Brilho lento | `shadowBlur`, `filter` | Imagem com o brilho pronto |
| Trava ao surgir algo novo | Imagem decodificada na hora | Declare em `assets` |
| Lento só em tela densa | Pixels demais | Densidade 1,5 em renderização própria |
| Abre devagar | Tudo carregado antes do menu | Carregue a primeira fase; o resto depois |

O código da grade, do pool, da camada e do recorte está em [tecnicas.md](references/tecnicas.md).

### 4. Reduza o pacote

```bash
ogv pack meu-jogo --out meu-jogo.ogv
ogv inspect meu-jogo.ogv
```

- Imagens do jogo em WebP, no tamanho em que aparecem.
- Música em MP3 de 96 a 128 kbps; efeitos em mono, ou `audio.tone`.
- Fontes: só os pesos usados.
- Tire fontes de arte, mapas de código e pastas de trabalho com `.ogvignore`.
- As imagens da Loja continuam em PNG.

### 5. WebGL

- Parta do modelo `webgl`, que já trata a perda de contexto.
- Junte desenhos por material; milhares de `drawArrays` por quadro são o gargalo comum.
- Envie texturas e buffers no carregamento, não na partida.
- Não leia de volta com `readPixels` ou `getError` a cada quadro.

Mais causas e medições em [desempenho.md](references/desempenho.md).

## Erros comuns

- **Otimizar sem número.** Registre o valor antes de tocar no código.
- **Medir em aba oculta.** O navegador reduz os quadros de propósito.
- **Usar a média.** Travada aparece no pior quadro. Olhe o percentil 99.
- **Trocar `for…of` por `for` clássico** e parar aí. Raramente é a causa.
- **Criar a camada dentro de `render`.** Fica mais lento que antes. Crie em `enter`.
- **Pool sem limpar campos.** O objeto reaproveitado traz valores antigos; preencha todos em `spawn`.
- **Reduzir passos por segundo** para ganhar tempo. Muda a física e a sensação.
- **Web Worker com arquivo próprio.** O caminho não resolve no sandbox; divida o trabalho entre quadros.
- **Dizer "agora está em 60 fps"** sem ter medido em um navegador.

## Aceite

- [ ] Há um número antes e um depois, com o mesmo cenário e o mesmo computador.
- [ ] A lógica do pior caso fica abaixo de 6 ms por quadro.
- [ ] Depois de cinco minutos simulados, as listas não crescem: confira com `game.read('particles.length')`.
- [ ] A jogabilidade não mudou: o teste de `ogv-testing` continua passando.
- [ ] O relato diz onde foi medido e que um celular real ainda precisa ser conferido.
