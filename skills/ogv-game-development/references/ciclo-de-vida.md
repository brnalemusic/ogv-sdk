# Início, pausa e saída

O console abre, pausa, retoma e fecha o jogo. O jogo só precisa reagir. Se você usa `createGame`, do [kit](https://chatvespera.vercel.app/ogv/docs/kit/primeiros-passos), tudo nesta página já está feito.

## Avise quando estiver pronto

O jogo tem **12 segundos** para chamar `OGV.lifecycle.ready()`. Sem isso, o console encerra a sessão com `BOOT_TIMEOUT`.

```js
async function start() {
  drawLoadingScreen();
  await window.OGV?.lifecycle.ready();
  await loadEverything();
  showMenu();
}
```

Chame assim que houver **algo na tela**, mesmo que seja o carregamento. O limite é para a primeira imagem, não para o jogo inteiro.

Se a inicialização falhar, mostre a mensagem e chame `ready()` do mesmo jeito. Caso contrário, o jogador vê um tempo esgotado em vez do motivo.

## Pare de verdade na pausa

O menu rápido e a troca de janela pausam o jogo. A pausa é cooperativa: o console avisa, e o jogo para.

```js
const ogv = window.OGV;
let frame = 0;
let last = 0;
let pausedByConsole = false;
let pausedByPlayer = false;

function tick(now) {
  frame = requestAnimationFrame(tick);
  const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
  last = now;
  update(dt);
  draw();
}

function sync() {
  cancelAnimationFrame(frame);
  last = 0; // evita um salto ao voltar
  if (!pausedByConsole && !pausedByPlayer) frame = requestAnimationFrame(tick);
}

ogv?.lifecycle.onPause(() => {
  pausedByConsole = true;
  releaseHeldKeys();
  sync();
});
ogv?.lifecycle.onResume(() => {
  pausedByConsole = false;
  sync();
});
sync();
```

Mantenha as duas pausas separadas. Se o jogador pausou pelo menu do jogo, voltar do console não deve despausar.

Na pausa, pare também o som, solte as teclas seguradas e suspenda `setInterval` e `setTimeout`.

## Salve antes, não na saída

`onBeforeExit` avisa que a sessão vai fechar, mas o console **não espera** por uma promessa. O navegador também pode fechar sem aviso. Grave no fim da fase, ao pausar e quando algo importante mudar.

Para oferecer um botão de sair:

```js
async function quit() {
  await saveProgress();
  await window.OGV?.lifecycle.requestExit();
}
```

## Registre erros

```js
window.addEventListener('error', (event) => {
  window.OGV?.lifecycle.reportError(event.message, event.error?.stack);
});
```

A mensagem aparece no log da sessão e no painel do `ogv dev`. Não inclua dados do jogador.
