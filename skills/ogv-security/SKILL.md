---
name: ogv-security
description: Mantenha jogos e aplicativos OGV dentro do sandbox, com permissões mínimas, sem segredos no pacote e sem código de terceiros perigoso. Use ao integrar bibliotecas, tratar texto do jogador, escolher permissões, interpretar alertas de segurança ou revisar um pacote antes do envio.
---

# Segurança

## Quando usar

- Alerta em `ogv test`, `ogv validate` ou `ogv inspect`.
- Biblioteca nova, texto digitado pela pessoa, permissão nova.
- Revisão final de um pacote.

Chaves e assinatura ficam em `ogv-signing`.

## Contrato

O pacote roda em um iframe isolado, com uma política que só aceita recursos embutidos, `blob:` e `data:`. **Não existe opção para afrouxar isso.** Se algo é bloqueado, o código muda.

| Bloqueado | Use |
| --- | --- |
| `fetch`, XHR, WebSocket, CDN, análises | Arquivos no pacote. Sem alternativa para rede |
| `localStorage`, `sessionStorage`, IndexedDB, cookies | `OGV.saves`, `OGV.storage` |
| `window.parent`, `window.top`, `postMessage` | `window.OGV` |
| `eval`, `new Function`, `setTimeout('texto')` | Funções normais |
| `<form>`, iframes, janelas, navegação | Clique; telas dentro da página |
| `alert`, `confirm`, `prompt` | `<dialog>` ou uma cena |

| Permissão | Peça só se o código usa |
| --- | --- |
| `storage` | `saves`, `storage` ou `save` do kit |
| `gamepad` | `rumble`. Receber o controle não exige |
| `fullscreen` | `requestFullscreen` |
| `notifications` | `notifications.show` |
| `achievements` | `achievements` |

## Fluxo

1. **Verifique o projeto e o pacote.** Os dois, porque o bundler pode acrescentar código:

   ```bash
   ogv test meu-jogo
   ogv pack meu-jogo --out meu-jogo.ogv
   ogv inspect meu-jogo.ogv
   ```

   Leia `securityAlerts` mesmo com `"valid": true`. Para cada código, `ogv explain CODIGO`.

2. **Compare permissões e uso.** Procure cada uma no código. Sem uso, remova do manifesto: permissão sobrando atrasa a revisão.

3. **Bibliotecas:**
   - baixe a versão de navegador em um arquivo só, de fonte oficial, com a versão no nome;
   - guarde em `vendor/`, com a licença;
   - procure antes por `eval(`, `new Function`, `fetch(`, `localStorage` e `import(`;
   - prefira o kit ou poucas linhas próprias a uma dependência grande.

   Não baixe nem execute arquivos sem avisar a pessoa de onde vêm.

4. **Texto do jogador** é dado, nunca código:

   ```js
   function showName(element, name) {
     element.textContent = name; // nunca innerHTML
   }

   function readSave(data) {
     // Um save pode ser antigo ou ter sido alterado: confira antes de usar.
     const level = Number.isInteger(data?.level) ? Math.min(Math.max(data.level, 1), 20) : 1;
     const name = typeof data?.name === 'string' ? data.name.slice(0, 24) : 'Jogador';
     return { level, name };
   }
   ```

   O mesmo vale para arquivos importados com `<input type="file">`: limite o tamanho, use `try` em volta de `JSON.parse` e confira cada campo.

5. **Dados pessoais:** não peça e-mail, documento nem senha. Não ponha o texto da pessoa em `reportError` nem em notificações.

6. **Segredos:** nada de chave, token ou senha na pasta. Se aparecer um alerta abaixo, pare:

   | Código | Faça |
   | --- | --- |
   | `PRIVATE_KEY_EMBEDDED` | Mova o arquivo para fora. O pacote já saiu do computador? A chave vazou: siga `ogv-signing` |
   | `CI_TOKEN_EMBEDDED` | Mova, e peça à pessoa que revogue o token no Portal |

   Não mostre o conteúdo do arquivo na conversa.

7. **Atualizações:** compare com a versão publicada e explique nas notas toda permissão ou dependência nova:

   ```bash
   ogv release validate meu-jogo --base meu-jogo-1.0.0.ogv
   ```

A tabela completa de limites e o que protege o jogador estão em [seguranca.md](references/seguranca.md).

## Erros comuns

- **Esconder um alerta em vez de corrigir.** Dividir `ev` + `al` ou codificar em base64 parece ataque e reprova a revisão.
- **Pedir todas as permissões "para garantir".**
- **Pedir permissão ao abrir.** Peça quando o recurso for usado, e continue sem ele.
- **Tratar `isOffline() === false` como acesso à rede.** O jogo nunca tem rede.
- **Achar que `offlineCompatible` libera algo.** Só informa.
- **Confiar no save.** Um valor inesperado não pode quebrar o jogo para sempre.
- **Deixar código de depuração:** trapaças por tecla, `console.log` com dados, painéis.
- **Pôr credenciais no `.ogvignore`.** O verificador procura no projeto inteiro; o lugar delas é fora da pasta.
- **Copiar arte, música ou fonte sem licença.** Guarde a origem e a licença de cada arquivo.

## Aceite

- [ ] `ogv test` mostra `PASS` em `external-refs`, `local-refs` e `security-scan`.
- [ ] `securityAlerts` está vazio, ou cada item foi explicado à pessoa.
- [ ] Cada permissão do manifesto tem um uso no código, e o jogo segue sem ela.
- [ ] Nenhum texto do jogador passa por `innerHTML`.
- [ ] Um save inválido não impede o jogo de abrir.
- [ ] Cada arquivo de terceiros tem origem e licença conhecidas.
