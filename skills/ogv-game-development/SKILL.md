---
name: ogv-game-development
description: Construa um jogo OGV completo, do conceito à partida com começo, desafio, fim e recorde. Use ao criar ou evoluir a jogabilidade, organizar cenas e sistemas, ajustar dificuldade e sensação, ou revisar se um jogo está realmente jogável.
---

# Construir um jogo

## Quando usar

Para decidir **o que** o jogo é e em que ordem construir. Use junto com `ogv-kit`, que é a API, e `ogv-game-recipes`, que traz sistemas prontos.

Não use para aplicativos (`ogv-application-development`) nem para WebGL avançado sem antes partir do modelo `webgl`.

## Contrato

Um jogo pronto tem todos estes itens. Trate a lista como requisito, mesmo que o pedido não os cite:

1. **Tela inicial** com o nome, o objetivo em uma frase e como começar em cada entrada.
2. **Partida** com objetivo claro, desafio e resposta imediata a cada ação. O desafio pode ser perigo, tempo ou raciocínio: um quebra-cabeça não precisa de derrota.
3. **Fim** com resultado, recorde e recomeço em um botão.
4. **Teclado, controle e toque** do começo ao fim, sem trocar de aparelho.
5. **Progresso salvo**, e o jogo continua se `storage` for recusada.
6. **Pausa** do console sem saltos, som preso ou tecla travada. Com `createGame`, já vem pronta.

## Fluxo

### 1. Decida em cinco linhas

Escreva antes de programar: o que o jogador faz a cada segundo, o que o ameaça, o que ele ganha, o que piora com o tempo e como termina. Se a primeira linha não for um verbo (desviar, encaixar, pular), o jogo ainda não existe.

### 2. Comece do modelo

```bash
ogv init meu-jogo --template canvas --name "Meu Jogo"
```

Leia o `main.js` gerado e mantenha a estrutura: cenas `menu`, `play` e `over`, uma única chamada a `createGame`, estado recriado em `enter`.

### 3. Faça a ação principal ficar boa

Só ela, com formas simples, sem pontos nem menu. Se mover ou pular não for agradável aqui, nada depois conserta. Valores que costumam funcionar em um jogo de 640 × 360 unidades; em outro tamanho, multiplique na mesma proporção (o modelo `canvas` usa 960 × 540, ou 1,5 vez):

| O quê | Valor inicial |
| --- | --- |
| Andar | 180 a 260 unidades por segundo |
| Aceleração | Chegar ao máximo em 0,1 s |
| Pulo | 0,35 s até o ponto mais alto, queda mais rápida que a subida |
| Tolerância no pulo | 0,09 s depois da borda, 0,12 s antes do chão |
| Tiro contínuo | Um a cada 0,15 a 0,25 s |
| Invencível após golpe | 1 a 1,5 s |

### 4. Feche o ciclo

Acrescente ameaça, pontos, derrota e recomeço. Agora existe um jogo: teste uma partida inteira antes de seguir.

```js
const over = {
  enter(game, { score }) {
    this.score = score;
    this.record = score > game.saves.data.best;
    if (!this.record) return;
    game.saves.data.best = score;
    game.saves.save();
  },
  update(game) {
    if (game.time > 0.5 && (game.input.pressed('confirm') || game.input.pointer.pressed)) game.go('play');
  },
  render(game, ctx) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 28px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(this.record ? 'Novo recorde!' : 'Fim de jogo', 320, 150);
    ctx.fillText(`Pontos: ${this.score}`, 320, 200);
  },
};
```

### 5. Dificuldade

- Primeiros 10 segundos: impossível perder sem querer.
- Suba uma variável por vez e use uma curva que se estabiliza, como `1 - Math.exp(-seconds / 45)`, com `seconds` somando `dt`.
- Uma primeira partida típica dura de 30 a 90 segundos em arcades.
- Avise antes de ferir: 0,4 s de sinal visual antes de um ataque ou surgimento perto do jogador.
- Em fases feitas à mão, garanta que toda fase tem solução. Calcule o alcance do pulo em vez de supor.

### 6. Resposta

Cada evento importante tem **som, movimento e mudança visual**: `game.audio.tone`, `game.tweens.to`, partículas, `camera.shake`. Respeite `game.reducedMotion`: sem tremor, flash nem partículas decorativas. Nada pode ser informado só por cor ou só por som.

### 7. Prove e entregue

Siga `ogv-testing`. Depois troque as imagens provisórias com `ogv-media`.

O arquivo [primeiro-jogo.md](references/primeiro-jogo.md) mostra um jogo completo construído nessa ordem. [ciclo-de-vida.md](references/ciclo-de-vida.md) explica pausa e saída para quem não usa `createGame`.

## Erros comuns

- **Estado criado fora de `enter`.** A segunda partida começa com inimigos e pontos da primeira. Recrie tudo em `enter`.
- **Mudar o jogo em `render`.** Em telas de 144 Hz ele fica mais rápido. Lógica só em `update`.
- **Esquecer o `dt`.** Velocidade é por segundo: `x += speed * dt`.
- **`setTimeout` para efeitos do jogo.** Continua na pausa. Use `game.tweens.after`.
- **`game.go` não interrompe o `update`.** O resto do passo ainda roda; use `return` logo depois, e evite dois `go` no mesmo passo.
- **O botão que confirma também age na cena seguinte.** Espere `game.time > 0.5` ao recomeçar.
- **Remover itens de um vetor durante o `for`.** Marque e use `filter` no fim.
- **Surgir em cima do jogador.** Garanta uma distância mínima.
- **Toque esquecido.** Um jogo só de setas não anda no celular: passe `touch` ou use `input.pointer`.
- **Texto pequeno.** O mínimo é 1/25 da altura do jogo: 14 unidades em 360, 28 em 720.
- **Entregar o modelo com outras cores.** O pedido define a ação principal; mude a mecânica.

## Aceite

- [ ] Uma pessoa entende o objetivo só com a tela inicial.
- [ ] Uma partida começa, piora, termina e recomeça, em cada entrada anunciada.
- [ ] Duas partidas seguidas começam iguais: sem restos da anterior.
- [ ] O recorde continua depois de fechar, e o jogo funciona sem `storage`.
- [ ] `node --test` passa com o teste de `ogv-testing`, e `ogv test` termina com `OK`.
- [ ] Você jogou ou simulou até pontuar **e** até o fim, e ajustou a dificuldade pelo que viu.
