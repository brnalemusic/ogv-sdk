# Entrada, arquivos e saves no kit

## Ações

Uma ação junta teclas e botões do controle sob um nome:

```js
const actions = {
  jump: { keys: ['Space', 'KeyW'], gamepad: ['confirm'] },
  dash: { keys: ['ShiftLeft'], gamepad: ['shoulder_r'] },
};
```

Passe o objeto em `createGame({ actions })`. Redefinir uma ação padrão, como `cancel`, **substitui** as teclas dela. As teclas usam [`KeyboardEvent.code`](https://developer.mozilla.org/docs/Web/API/KeyboardEvent/code), que é a posição física e não muda com o layout do teclado.

| Pergunta | Resposta |
| --- | --- |
| `input.held('jump')` | A ação está sendo segurada |
| `input.pressed('jump')` | A ação começou neste passo |
| `input.axis('left', 'right')` | -1, 0 ou 1 |
| `input.pointer` | `{ x, y, down, pressed }`, em unidades do jogo |

O controle envia `confirm`, `cancel`, `menu`, `up`, `down`, `left`, `right`, `shoulder_l` e `shoulder_r`. O analógico vira direção automaticamente. Para eixos crus, use [`OGV.input.getGamepads()`](https://chatvespera.vercel.app/ogv/docs/construir/entrada#analógico).

## Botões na tela

```js
const touch = [
  { action: 'left', label: '←', side: 'left' },
  { action: 'right', label: '→', side: 'left' },
  { action: 'jump', label: 'Pular', side: 'right' },
];
```

Passe em `createGame({ touch })`. Os botões só aparecem para quem está usando toque e aceitam vários dedos. Eles têm 64 px de altura e ficam nos dois cantos de baixo, por cima do jogo: deixe essa faixa sem nada importante.

## Carregar arquivos

```js
const assets = {
  images: { hero: 'assets/hero.png' },
  sounds: { coin: 'assets/coin.mp3' },
  json: { level: 'assets/level-1.json' },
};
```

Passe em `createGame({ assets })`. Quando a primeira cena entra, tudo está pronto:

- `game.assets.images.hero` vai direto para `ctx.drawImage`;
- `game.audio.play('coin')` toca o som;
- `game.assets.json.level` é o objeto já lido.

Os caminhos partem da raiz do projeto. Um arquivo que falta interrompe o carregamento e mostra o nome dele.

## Som

```js
function playMusic(game) {
  const music = game.audio.play('theme', { loop: true, volume: 0.4 });
  return () => music.stop();
}
```

`play` aceita `volume`, `rate` e `loop`. `tone({ frequency, slideTo, seconds, type, volume })` sintetiza um efeito sem arquivo. O volume, o mudo e a pausa do console já são respeitados.

> [!NOTE]
> Navegadores só liberam o som depois da primeira tecla, clique ou toque. Comece a música quando o jogador sair do menu.

## Saves

```js
const save = {
  version: 2,
  defaults: { coins: 0, level: 1 },
  migrate(data, fromVersion) {
    // Na versão 1, "coins" se chamava "gold".
    return fromVersion === 1 ? { coins: data.gold, level: data.level } : data;
  },
};
```

Passe em `createGame({ save })`, mude `game.saves.data` e chame `game.saves.save()`. Aumente `version` só quando o formato mudar.

O kit protege o jogador em dois casos: um save ilegível ou de uma versão **mais nova** nunca é sobrescrito, e a partida segue em memória. Nesse caso `game.saves.persistent` é `false`; avise na tela.

O manifesto precisa da permissão `storage`.
