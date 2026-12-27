---
name: ogv-testing
description: Prove que um jogo ou aplicativo OGV funciona - jogue o jogo inteiro em Node com openTestGame, simule controle, toque, pausa e permissão recusada, rode ogv test e ogv dev. Use depois de cada mudança e sempre antes de dizer que algo está pronto.
---

# Testar

## Quando usar

Depois de cada parte construída e antes de entregar. Um agente não vê a tela, mas pode **jogar**: `openTestGame` abre o jogo na sessão real do console, sem navegador, e avança 60 segundos em menos de um segundo.

| Ferramenta | Prova | Não prova |
| --- | --- | --- |
| `ogv test` | O pacote é válido e sem padrões proibidos | Que dá para jogar |
| `openTestGame` | Regras, cenas, entrada, pausa, saves | Aparência, som, WebGL, HTML |
| `ogv dev` | Aparência e sandbox real | Toque e desempenho de um celular |

## Contrato

```js
import { createTestStorage, openTestGame } from '@brnalemusic/ogv-sdk/testing';

const game = await openTestGame('.', { seed: 1, granted: ['storage'], storage: createTestStorage() });
game.key('Enter');
await game.run(2);
console.log(game.read('game.scene'), game.texts);
game.close();
```

| Membro | Efeito |
| --- | --- |
| `await run(segundos, cadaQuadro?)` | Avança. **Falha com a mensagem do erro se o jogo parar** |
| `key(code, pressed?)` | Teclado, com `KeyboardEvent.code`. Sem `pressed`, aperta e solta |
| `pointer(x, y, pressed?)` | Mouse ou dedo, em unidades do jogo. Para arrastar, repita com `true` e solte com `false` |
| `runtime.gamepad(ação, pressed?)` | Controle |
| `read("game.input.press('jump')")`, `release` | Botões na tela do kit, que `pointer` não alcança |
| `runtime.pause()`, `runtime.resume()` | Pausa do console |
| `runtime.setVolume`, `runtime.resize`, `runtime.notifications`, `runtime.logs` | Resto da sessão |
| `read('expressão')` | Lê variáveis dos scripts: `player.x`, `game.scene` |
| `texts` | Textos desenhados no último quadro |

`granted: []` recusa todas as permissões. A mesma `seed` repete a mesma partida, porque `Math.random` fica fixo. Só há Canvas 2D: jogos WebGL e aplicativos com HTML são testados com `createTestRuntime` e `ogv dev`. Veja [testes-automaticos.md](references/testes-automaticos.md).

## Fluxo

1. **Prepare**, uma vez, na pasta do jogo:

   ```bash
   npm install --save-dev github:brnalemusic/ogv-sdk
   ```

   Antes, confira se há um `package.json` **nesta pasta**; os modelos já trazem. Sem ele, o npm instala na pasta de cima, talvez em outro projeto: rode `npm init -y` primeiro.

   O `.ogvignore` dos modelos tira `tests/` e `package.json` do pacote. Em outros projetos, crie um igual.

2. **Copie** [assets/jogo.test.mjs](assets/jogo.test.mjs) para `tests/jogo.test.mjs`. Ele já cobre abertura, um minuto de botões ao acaso, toque, pausa, permissão recusada e reabertura. Ajuste `TOUCH` e `ACTIONS`.

3. **Rode:**

   ```bash
   node --test
   ```

4. **Acrescente as regras do jogo.** Teste o que o pedido promete: pontuar, perder, vencer, recomeçar. Leve o estado até perto do caso em vez de jogar por acaso:

   ```js
   test('encostar no perigo termina a partida', async () => {
     const game = await openTestGame(folder);
     game.key('Enter');
     await game.run(0.2);
     game.read('dangers.push({ x: player.x, y: player.y, r: 20, vx: 0 })');
     await game.run(0.2);
     assert.equal(game.read('game.scene'), 'over');
     game.close();
   });
   ```

5. **Jogue com um robô simples** para medir a dificuldade: a cada quadro, leia a posição da ameaça e fuja. Se o robô nunca perde, está fácil; se nunca passa de 10 segundos, está injusto.

   ```js
   await game.run(60, () => {
     const [x, target] = game.read('[player.x, gem.x]');
     game.key('ArrowLeft', target < x - 4);
     game.key('ArrowRight', target > x + 4);
   });
   ```

6. **Fases têm solução?** Prove por código: um robô que termina a fase (em `generos.md`, "Um robô que termina a fase"), ou uma busca que resolve o quebra-cabeça. A busca pronta está na skill `ogv-game-recipes`, em `generos.md`, "Prove que toda fase tem solução".

7. **Olhe o resultado.** Se você tem um navegador, rode `ogv dev meu-jogo --no-open` em segundo plano, abra `http://localhost:4321` e veja menu, partida e fim, em tela de celular também. Sem navegador, peça à pessoa e diga exatamente o que olhar.

8. **Feche** com `ogv test meu-jogo` e guarde a saída para o relato.

O painel do `ogv dev` está descrito em [ogv-dev.md](references/ogv-dev.md).

## Erros comuns

- **Relatar sem rodar.** Só escreva "testado" para o que tem saída.
- **Teste que não pode falhar.** Quebre a regra de propósito uma vez e confira se o teste acusa.
- **`read` não encontra a variável.** Ela está dentro de uma função ou cena. Deixe o estado que importa no topo do arquivo, ou use `game.texts`. O jogo precisa ter `const game = createGame(...)` para `read('game.scene')` funcionar.
- **Apertar na hora errada.** `key` vale no próximo passo: chame `await game.run(0.1)` depois.
- **Tecla presa.** `key('Space', true)` segura até `key('Space', false)` ou uma pausa.
- **Mexer no jogo para o teste passar.** Descubra primeiro qual dos dois está errado.
- **Testar o projeto e enviar outro pacote.** Depois da última edição, repita tudo.
- **`Cannot find package`.** Falta a instalação do passo 1.

## Aceite

- [ ] `node --test` passa, com pelo menos um teste para ganhar pontos e um para terminar, seja vitória ou derrota.
- [ ] `ogv test` termina com `OK`.
- [ ] Teclado, controle, toque, pausa, `storage` recusada e reabertura foram exercitados.
- [ ] O relato separa o que foi testado, o que foi visto na tela e o que falta em aparelho real.
