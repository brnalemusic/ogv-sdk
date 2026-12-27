---
name: ogv-game-recipes
description: Sistemas de jogo prontos e testados para o OGVKit - pulo de plataforma, câmera, partículas, inimigos, ondas de tiro, grade de quebra-cabeça com desfazer, cobrinha com deslize, menus, placar, cronômetro, combo, diálogo, dificuldade e sons. Use antes de escrever qualquer um deles do zero.
---

# Receitas de jogo

Código completo, executado nos testes do SDK. Copie, ajuste os números e troque o desenho.

## Quando usar

Sempre que o jogo precisar de um sistema da tabela. Partir da receita evita os erros clássicos: pulo injusto, dano duplo, volta de 180 graus na cobrinha, vetor alterado no meio do laço.

Não use como jogo final: uma receita é um sistema, não uma ideia. A mecânica principal precisa vir do pedido.

## Contrato

Todas seguem o mesmo formato, uma lista de sistemas:

```js
systems.push({
  reset(game) {},      // início de cada partida
  update(game, dt) {}, // lógica
  render(game, ctx) {}, // desenho, na ordem em que foram acrescentados
});
```

| Preciso de | Onde |
| --- | --- |
| Pulo com tolerância, blocos | [receitas.md](references/receitas.md), "Plataforma com pulo justo" |
| Câmera que segue e treme | [receitas.md](references/receitas.md), "Câmera" |
| Explosões e faíscas | [receitas.md](references/receitas.md), "Partículas" |
| Inimigo que patrulha e persegue | [receitas.md](references/receitas.md), "Inimigo" |
| Menu com várias opções | [receitas.md](references/receitas.md), "Menu" |
| Placar animado e recorde | [receitas.md](references/receitas.md), "Placar" |
| Curva de dificuldade | [receitas.md](references/receitas.md), "Dificuldade" |
| Efeitos sonoros sem arquivo | [receitas.md](references/receitas.md), "Sons" |
| Menu, pausa do jogador e fim de jogo | [generos.md](references/generos.md), "Base" |
| Tiro, ondas, vidas, invencibilidade | [generos.md](references/generos.md), "Tiro com ondas" |
| Grade, grupos de cor, gravidade, desfazer | [generos.md](references/generos.md), "Grade" |
| Pulo na parede, inimigo pisado, ponto de retorno, robô de teste | [generos.md](references/generos.md), "Pulo na parede" |
| Fases, empurrar caixas, recorde por fase, prova de solução | [generos.md](references/generos.md), "Empurrar caixas" |
| Movimento em passos e deslize no toque | [generos.md](references/generos.md), "Direção por deslize" |
| Partida com tempo e multiplicador | [generos.md](references/generos.md), "Cronômetro e combo" |
| Falas | [generos.md](references/generos.md), "Diálogo" |

## Fluxo

1. **Escolha uma base, só uma.** A de `generos.md` já tem menu, pausa e fim: é a melhor para um jogo novo. A de `receitas.md` é mínima e serve para experimentar. Se o projeto já tem cenas, não troque a base; leve só os sistemas.
2. **Leia a receita inteira** antes de copiar. Os comentários dizem o que não pode mudar.
3. **Acrescente um sistema por vez** e rode depois de cada um:

   ```bash
   ogv test meu-jogo
   ```

4. **Ligue as partes por funções**, não por cópia: o tiro que acerta chama `burst(x, y, cor)` das partículas e `addPoints(game, 10)` do placar.
5. **Ajuste os números** no contexto do seu jogo, um de cada vez.

### Combinações que funcionam

| Jogo | Receitas |
| --- | --- |
| Tiro lateral | Base de gêneros, tiro com ondas, partículas, sons |
| Plataforma | Modelo `platformer`, inimigo, partículas |
| Quebra-cabeça de cores | Base de gêneros, grade, sons |
| Quebra-cabeça com fases | Base de gêneros, empurrar caixas |
| Contra o tempo | Base de gêneros, cronômetro, a sua mecânica |
| Cobrinha, labirinto | Base de gêneros, deslize, placar |
| História curta | Base de gêneros, diálogo, menu |

### Levar uma receita para uma base diferente

As duas bases têm nomes próprios. Ao misturar, confira:

- a base de `receitas.md` declara `player`, `camera` e `rectsOverlap`; a de `generos.md` não declara `player`;
- a ação `jump` precisa existir em `actions`;
- `finish(points)` só existe na base de gêneros;
- o nome da cena usado em `game.go` precisa existir em `scenes`;
- cada função usada precisa estar na primeira linha, a que lê de `OGVKit`.

### Pulo: calcule o alcance

Antes de desenhar fases, descubra o que o jogador alcança:

```js
const jumpHeight = (speed, gravity) => speed ** 2 / (2 * gravity);
const jumpDistance = (speed, gravity, run) => run * ((2 * speed) / gravity);

console.log(jumpHeight(560, 1500)); // 104 unidades: 3 blocos de 32
console.log(jumpDistance(560, 1500, 210)); // 157 unidades: 4,9 blocos
```

Com queda mais rápida que a subida, como nas receitas, a distância real é menor: meça com `openTestGame`. Use no máximo 80% desses valores nas fases. Vãos no limite parecem injustos.

## Erros comuns

- **Copiar duas bases.** `createGame` roda duas vezes, e as declarações se repetem: `Identifier 'game' has already been declared`.
- **Dois sistemas com `confirm`.** O exemplo de partículas e o de placar reagem à mesma ação só para demonstrar. Remova essas linhas ao integrar.
- **Desenhar o mundo fora de `camera.draw`.** O placar fica fora; todo o resto, dentro.
- **Inimigo com posição fixa da receita.** Coloque a partir do mapa ou da onda.
- **Partículas ligadas com `reducedMotion`.** A receita já verifica; não remova.
- **Deixar textos de exemplo.** "Meu Jogo", "Guarda" e "Opções" precisam sair.
- **Menu com itens que não fazem nada.** Remova o que não foi implementado.

## Aceite

- [ ] Há uma única base e uma única chamada a `createGame`.
- [ ] Nenhuma linha de demonstração ficou no código.
- [ ] Os sistemas recomeçam limpos na segunda partida, porque todo estado está em `reset`.
- [ ] A mecânica principal é a do pedido, e não a da receita.
- [ ] `ogv test` e o teste de `ogv-testing` passam.
