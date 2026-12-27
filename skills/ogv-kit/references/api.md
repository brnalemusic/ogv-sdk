# API do kit

Tudo existe em `OGVKit`, no arquivo `vendor/ogv-kit.js`, e como exportação de `@brnalemusic/ogv-sdk/kit`. Um retângulo é sempre `{ x, y, w, h }`, com `x` e `y` no canto superior esquerdo. Um círculo é `{ x, y, r }`, com `x` e `y` no centro.

## Jogo

### createGame(opções)

| Opção | Padrão | Para |
| --- | --- | --- |
| `canvas` | obrigatória | O elemento onde desenhar |
| `width`, `height` | obrigatórias | Tamanho em unidades do jogo |
| `scenes` | obrigatória | Objeto com as [cenas](https://chatvespera.vercel.app/ogv/docs/kit/primeiros-passos#cenas) |
| `first` | A primeira da lista | Cena inicial |
| `background` | `#07070a` | Cor de fundo |
| `pixelArt` | `false` | Ampliação por múltiplos inteiros, sem suavizar |
| `actions` | | Ações novas ou no lugar das padrão |
| `touch` | | Botões na tela |
| `assets` | | Arquivos a carregar |
| `save` | | `{ version, defaults, migrate, slot }` |
| `ogv` | `window.OGV` | API do console, útil em testes |

Devolve o jogo:

| Membro | O que é |
| --- | --- |
| `start()` | Carrega tudo e começa |
| `go(cena, dados)` | Troca de cena no fim do passo |
| `scene`, `time` | Cena atual e segundos nela |
| `input`, `audio`, `saves`, `tweens`, `screen`, `loop` | As partes descritas abaixo |
| `assets` | `{ images, json }` já carregados |
| `reducedMotion` | O jogador pediu menos movimento |
| `ogv` | A API do console, ou `null` fora dele |
| `destroy()` | Para o jogo e remove os ouvintes |

## Tempo

### createLoop({ update, render, stepsPerSecond, onError })

Loop de passo fixo, a 60 passos por segundo por padrão. Tem `start`, `stop`, `pause`, `resume`, `running` e `paused`. `advance(ms)` avança sem tela, para testes. Depois de uma travada, o jogo desacelera em vez de simular todo o tempo perdido.

### createTweens()

| Método | Efeito |
| --- | --- |
| `to(objeto, valores, segundos, easing)` | Anima números. A promessa devolve `false` se for interrompida |
| `after(segundos, fn)` | Executa depois. Devolve uma função que cancela |
| `update(dt)` | Avança. `createGame` já chama |
| `clear()` | Cancela tudo |

### easings

`linear`, `easeIn`, `easeOut` (padrão), `easeInOut` e `backOut`, que passa um pouco do alvo e volta.

## Tela

### createScreen(canvas, { width, height, pixelArt })

`begin(fundo)` limpa e devolve o contexto já em unidades do jogo; `end()` termina. `toWorld(clientX, clientY)` converte a posição do ponteiro. Há também `resize()` e `destroy()`.

### createCamera({ width, height }, { reducedMotion })

| Método | Efeito |
| --- | --- |
| `follow(alvo, dt, { level, speed })` | Segue um retângulo, sem sair de `level`: `{ w, h }` |
| `shake(força, segundos)` | Treme. Não faz nada com `reducedMotion` |
| `draw(ctx, fn)` | Executa `fn` com a câmera aplicada |

`x` e `y` podem ser lidos e alterados.

## Entrada

### createInput({ ogv, actions, screen })

`held`, `pressed`, `axis` e `pointer` estão em [ações](entrada-e-recursos.md#ações). `press(ação)` e `release(ação)` servem para botões próprios. Fora de `createGame`, chame `endStep()` no fim de cada passo. `clear()` solta tudo, e `destroy()` remove os ouvintes.

### defaultActions

| Ação | Teclado | Controle |
| --- | --- | --- |
| `left`, `right`, `up`, `down` | Setas e WASD | Direções |
| `confirm` | Enter e Espaço | `confirm` |
| `cancel` | Escape e Backspace | `cancel` |

### createTouchControls(input, botões, ogv)

Cria os [botões na tela](entrada-e-recursos.md#botões-na-tela). `destroy()` os remove.

## Arquivos e som

### loadAssets(lista, { ogv, audio, onProgress })

Carrega `images`, `sounds` e `json`. Devolve `{ images, json }`; os sons ficam em `audio`.

### createAudio(ogv)

| Método | Efeito |
| --- | --- |
| `load(nome, caminho)` | Carrega um som |
| `play(nome, { volume, rate, loop })` | Toca. Devolve `{ stop }` |
| `tone({ frequency, seconds, type, volume, slideTo })` | Sintetiza um som |
| `destroy()` | Encerra |

`play` com um nome desconhecido não toca nada e não falha.

## Progresso

### createSaves({ ogv, slot, version, defaults, migrate })

`load()`, `save()` e `reset()` são assíncronos. `data` é o progresso, e `persistent` diz se ele está sendo gravado. `save()` devolve `false` quando não consegue gravar. Veja [saves](entrada-e-recursos.md#saves).

## Matemática e colisão

| Função | Resultado |
| --- | --- |
| `clamp(valor, min, max)` | Mantém o valor no intervalo |
| `lerp(a, b, t)` | Ponto entre `a` e `b` |
| `approach(valor, alvo, passo)` | Aproxima sem passar do alvo |
| `distance(a, b)` | Distância entre dois pontos |
| `rectsOverlap(a, b)` | Dois retângulos se tocam |
| `circlesOverlap(a, b)` | Dois círculos se tocam |
| `pointInRect(ponto, retângulo)` | O ponto está dentro |

### createRandom(semente)

`next()`, `range(min, max)`, `int(min, max)` com as duas pontas, `pick(lista)` e `shuffle(lista)`. A mesma semente gera sempre a mesma sequência: útil para fases diárias e testes.

### createTileMap(linhas, { tileSize, solid })

Um mapa escrito em texto, com um caractere por bloco. `solid` lista os caracteres sólidos.

| Membro | Resultado |
| --- | --- |
| `at(coluna, linha)` | O caractere, ou espaço fora do mapa |
| `set(coluna, linha, caractere)` | Troca um bloco |
| `isSolid(coluna, linha)` | O bloco é sólido |
| `touching(retângulo)` | Blocos tocados: `{ column, row, tile }` |
| `columns`, `rows`, `tileSize` | Tamanho |

### moveAndCollide(corpo, dx, dy, mapa)

Move o retângulo e para nos blocos sólidos. Devolve os lados tocados: `{ left, right, up, down }`.

## Console

### getOgv()

Devolve `window.OGV`, ou `null` em uma aba comum. Todas as partes do kit aceitam `null`.
