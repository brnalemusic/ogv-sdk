# Sandbox e permissões

O console trata todo pacote como código desconhecido, inclusive o seu.

## O que é bloqueado

| O jogo tenta | Use no lugar |
| --- | --- |
| `fetch`, XHR, WebSocket, CDN | Arquivos dentro do pacote |
| `localStorage`, IndexedDB, cookies | [`OGV.saves`](https://chatvespera.vercel.app/ogv/docs/construir/saves) |
| Acessar o console por `window.parent` ou `window.top` | `window.OGV` |
| Enviar `<form>` | Clique e tecla Enter |
| Abrir janelas, navegar, iframes | |
| `eval`, `new Function` | Código comum |
| `alert`, `confirm`, `prompt` | Uma janela feita pelo jogo |

WebAssembly é permitido; ainda assim, detecte o suporte.

Por baixo, há um iframe com `sandbox`, sem a origem do console, e uma política de conteúdo (CSP) que só aceita recursos embutidos, `blob:` e `data:`. A diretiva `connect-src` bloqueia `fetch`, WebSocket e afins; o WebRTC é removido, e o jogo não pode criar `iframe`, `object` nem `embed`.

## Permissões

O manifesto declara o que o jogo **pode** pedir. O jogador decide.

| Permissão | Necessária para |
| --- | --- |
| `storage` | `OGV.storage` e `OGV.saves` |
| `fullscreen` | Entrar e sair da tela cheia |
| `gamepad` | Vibração |
| `notifications` | Avisos no console |
| `achievements` | Conquistas |
| `microphone` | `OGV.microphone`. Só níveis de volume e voz, nunca áudio |

`audio`, `keyboard` e `clipboard-write` são aceitas no manifesto, mas hoje nenhum método da API depende delas. Receber as ações do controle, abrir o teclado virtual e ler o volume não exigem permissão.

```js
async function enableNotifications() {
  const ogv = window.OGV;
  if (ogv.permissions.has('notifications')) return true;
  return ogv.permissions.request('notifications');
}
```

Peça no momento em que o recurso é usado, e continue sem ele se a resposta for não. Pedir algo que não está no manifesto sempre falha.

## Limites

| Limite | Valor | Ao passar |
| --- | --- | --- |
| Início | 12 s até `ready()` | `BOOT_TIMEOUT` |
| Chamadas à API | 120 por segundo | `RPC_RATE_LIMIT` |
| Uma chamada | 1 MiB | `RPC_PAYLOAD_TOO_LARGE` |
| Notificações | 3 a cada 10 s | `RPC_NOTIFICATION_RATE_LIMIT` |
| Saves | 4 MiB, 20 slots | `RPC_HANDLER_ERROR` |

Não há limite de CPU ou GPU. Um laço infinito trava o jogo.

## O que protege o jogador

- O pacote é conferido pelo SHA-256 no envio, na aprovação e no download.
- Só arquivos com a contrassinatura do OGV chegam pela Loja.
- Cada jogo enxerga só os próprios dados.
- Um pacote aberto à mão, em Modo Dev, não passou por revisão. Abra apenas os de quem você confia.
