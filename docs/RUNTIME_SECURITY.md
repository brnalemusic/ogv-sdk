# Segurança, sandbox, rede e permissões

Um pacote pode vir de um desenvolvedor externo, do Studio ou de um arquivo local. O navegador executa o conteúdo em iframe de origem opaca. Para autoria, a fronteira suportada é a API `window.OGV` e os arquivos do próprio `.ogv`.

## Isolamento de execução

| Controle | Comportamento suportado |
| --- | --- |
| Iframe | `sandbox="allow-scripts allow-pointer-lock"`. Sem `allow-same-origin`, formulários, popups ou navegação da janela superior. |
| CSP | `default-src 'none'`, `connect-src 'none'`, e bloqueio de frames, objetos, formulários e `base-uri`. Scripts/estilos injetados e mídia local usam mecanismos permitidos, como inline, `blob:` e `data:`. WASM depende da política e do navegador. |
| Permissions Policy | O host configura `fullscreen` e `gamepad` conforme concessões e restringe APIs sensíveis como câmera, microfone e geolocalização. |
| SDK/RPC | `MessageChannel` da sessão, whitelist de métodos, validações de sessão e parâmetros, permissões concedidas e rate limit. |
| Persistência | O host guarda dados por app. Não há API pública de filesystem arbitrário, tokens, cookies, créditos, DOM do Shell ou gravação em dados de outro título. |

Não use serviços externos, CDNs, telemetria de terceiros, `eval` ou `new Function`. Ao exibir entradas do usuário, use APIs de DOM que preservem o texto como dado. A validação de pacote complementa, mas não substitui, o isolamento em execução nem a revisão administrativa.

## Recursos locais no Runtime

O host prepara a página de entrada e incorpora o CSS/JS local reconhecido pelo bootstrap. Durante o handshake, envia os arquivos ao VFS da sessão. Para imagens, áudio ou dados carregados dinamicamente, use `OGV.system.getAssetUrl()` ou `readAsset()` após o handshake e trate `null`. Uma chamada RPC aguardada, como `system.getInfo()`, permite esperar o canal no Runtime:

```js
const ogv = window.OGV;
await ogv.system.getInfo();
const url = ogv.system.getAssetUrl('assets/sprite.png');
if (url) document.querySelector('#sprite').src = url;
```

Use caminhos relativos, preferencialmente a partir da raiz do pacote para o VFS. O bootstrap reconhece certas referências estáticas e chamadas de leitura locais; não é um servidor HTTP completo. Evite imports dinâmicos de chunks, rotas dependentes de servidor e fetches de rede. Teste o bundle no Modo Dev, no preview do Studio ou após instalação pela Loja.

## Limites operacionais

- Inicialização: 12 s no Runtime do console. O smoke do Studio tem janela mais curta e outra cobertura.
- RPC: 1 MiB por payload, 120 chamadas por segundo e limite específico de 3 notificações em 10 s. Use operações pontuais, não transporte frames ou buffers grandes por RPC.
- O navegador pode restringir fullscreen, vibração e áudio. Trate negação e retorno `false`; a permissão no manifesto é apenas o primeiro passo.
- Pausa é cooperativa. O Runtime não fornece limites rígidos de CPU/GPU ou snapshot de heap. Não bloqueie a thread de execução.
- O teste comportamental do servidor usa jsdom com shims; não comprova a CSP do navegador, recursos gráficos nem isolamento em produção.

Guias relacionados: [SDK e permissões por método](SDK_REFERENCE.md), [formato do pacote](OGV_FORMAT_SPEC.md), [publicação e revisão](SECURE_PUBLISHING.md).
