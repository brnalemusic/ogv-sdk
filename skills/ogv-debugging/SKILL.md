---
name: ogv-debugging
description: Encontre e corrija a causa de falhas em jogos e aplicativos OGV - tela preta, BOOT_TIMEOUT, imagem ou som que não carrega, controle parado, save que some, FAIL no ogv test ou códigos de erro da CLI e do servidor. Use assim que algo não funcionar, antes de tentar correções.
---

# Encontrar e corrigir falhas

## Quando usar

Há um sintoma, um código de erro ou um teste que falha. Para lentidão, use `ogv-performance`; para chave recusada, `ogv-signing`.

## Contrato

Quatro fontes de verdade, da mais barata para a mais cara:

| Fonte | Responde |
| --- | --- |
| `ogv explain CODIGO` | Causa e correção de qualquer código, sem internet |
| `ogv doctor pasta` | Instalação, conta, projeto e chave |
| `ogv test pasta` | Manifesto, imagens, referências, padrões proibidos |
| `openTestGame` ou `ogv dev` | O erro que acontece enquanto o jogo roda |

Não adivinhe: reproduza, leia o **primeiro** erro, corrija uma coisa, rode de novo.

## Fluxo

### 1. Reproduza com um comando

```bash
ogv test meu-jogo
```

Se passar, o problema está em execução. Com `@brnalemusic/ogv-sdk` instalado na pasta, salve como `tests/reproduz.mjs` e rode com `node`:

```js
import { openTestGame } from '@brnalemusic/ogv-sdk/testing';

const game = await openTestGame('.');
try {
  await game.run(1);
  game.key('Enter');
  await game.run(5);
  console.log(game.read('game.scene'), game.texts);
} catch (error) {
  console.log(error.message);
  console.log(game.runtime.errors);
}
```

`run` interrompe com `O jogo parou: …` e a mensagem original. `runtime.errors` traz o detalhe com arquivo e linha.

### 2. Vá pelo sintoma

| Sintoma | Causa provável | Confirme e corrija |
| --- | --- | --- |
| Tela preta, `BOOT_TIMEOUT` | Erro antes de `ready()`, ou `start()` nunca chamado | Rode o passo 1; corrija o primeiro erro |
| `OGVKit is not defined` | Kit ausente ou depois do `main.js` | Ordem dos `<script>` no HTML |
| `Identifier … has already been declared` | Dois scripts com a mesma `const` | Um nome por arquivo, ou uma função em volta |
| `A cena "x" não existe` | Nome errado em `game.go` | Compare com `scenes` |
| `Arquivo não encontrado no pacote` | Caminho ou maiúsculas | Liste a pasta; o caminho parte da raiz |
| Imagem do HTML não aparece | `<img src>` relativo não funciona | `assets` do kit, ou `getAssetUrl` |
| `getAssetUrl` devolve `null` | Chamado antes da conexão | `await OGV.system.getInfo()` antes |
| Sem som | Falta o primeiro gesto, mudo, ou `play` com nome errado | O nome precisa estar em `assets.sounds` |
| Tudo some depois de um tempo | `NaN` em uma posição | Procure divisão por zero e campos ausentes, como `w` e `h` |
| Jogo acelera em outra tela | Lógica em `render` ou falta de `dt` | Mova para `update` |
| Salta ao voltar da pausa | Relógio próprio | Zere o tempo ao retomar, ou use `createLoop` |
| Tecla presa | `keyup` perdido na troca de janela | Limpe a entrada em `onPause`; o kit já limpa |
| Um toque aciona duas coisas | Duas ações com a mesma tecla, ou duas cenas seguidas | Separe as teclas; espere `game.time > 0.5` |
| Controle não responde | Só há `keydown` no código | Use ações do kit ou `onGamepadAction` |
| Progresso some | Permissão ausente, promessa sem `await`, `id` alterado | Confira `permissions` e `game.saves.persistent` |
| Formulário não envia | `<form>` é bloqueado | Clique e tecla Enter |
| Funciona no navegador, não no console | `localStorage`, `fetch`, CDN, `import` relativo | Rode `ogv test`; veja `ogv-security` |
| `RPC_RATE_LIMIT` | Chamada a `OGV.*` em cada quadro | Leia uma vez e ouça o evento |

### 3. Encolha o problema

Sem causa aparente, corte pela metade: esvazie `render`, depois metade dos sistemas, até o erro sumir. O último trecho removido é o suspeito. Em projetos com Git, compare com a última versão que funcionava.

Para valores estranhos, vigie a cada quadro:

```js
await game.run(20, (frame) => {
  const x = game.read('player.x');
  if (!Number.isFinite(x)) throw new Error(`player.x virou ${x} no quadro ${frame}`);
});
```

### 4. Corrija a causa

Escreva um teste que falha com o defeito, corrija e veja o teste passar. Se a correção foi envolver algo em `try/catch` vazio ou somar uma espera, a causa continua lá.

### 5. Erros de envio

```bash
ogv doctor meu-jogo --json
ogv release status --app seu-estudio.meu-jogo --json
```

Antes de repetir um envio que caiu, veja o estado: ele pode ter chegado. Repetir `ogv publish` com o mesmo pacote é seguro e continua de onde parou. A lista por sintoma está em [solucao-de-problemas.md](references/solucao-de-problemas.md).

## Erros comuns

- **Corrigir o último erro da lista.** Os seguintes costumam ser consequência do primeiro.
- **Trocar várias coisas de uma vez.** Você não saberá qual resolveu.
- **Concluir pelo `ogv test`.** Ele não executa a partida.
- **Afrouxar a segurança.** Não há opção para liberar rede ou `eval`; mude o código.
- **Usar `--force` ou recriar o projeto** para "limpar" um erro. Apaga o trabalho da pessoa.
- **Tratar lentidão em aba oculta como defeito.** Abas ocultas rodam em poucos quadros por segundo.
- **Culpar o kit ou o console** sem reproduzir em um projeto novo do `ogv init`. Se lá também falha, registre uma [issue](https://github.com/brnalemusic/ogv-sdk/issues) com a permissão da pessoa, sem chaves nem tokens.

## Aceite

- [ ] Você sabe dizer a causa em uma frase, e ela explica **todos** os sintomas.
- [ ] Um teste falhava antes e passa agora.
- [ ] `ogv test` termina com `OK`, e o teste de `ogv-testing` continua passando.
- [ ] Nenhum código de diagnóstico ficou no jogo.
