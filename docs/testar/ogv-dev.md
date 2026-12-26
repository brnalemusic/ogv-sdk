# Testar com ogv dev

```bash
ogv dev meu-jogo
```

O jogo abre em uma página local que usa o mesmo sandbox, as mesmas regras de segurança e o mesmo gerenciador de sessão do console. Se funciona aqui, o console vai abrir. Se é bloqueado aqui, seria lá também.

| Opção | Efeito |
| --- | --- |
| `--port 5000` | Troca a porta. A padrão é 4321 |
| `--no-open` | Não abre o navegador |

O servidor só responde neste computador. Encerre com Ctrl+C.

## Recarga

Salvar um arquivo recarrega o jogo do início. Se o projeto tiver um erro, a página mostra o código e a mensagem no lugar do jogo e volta sozinha quando você corrigir.

## O jogador simulado

| Controle | O que testar com ele |
| --- | --- |
| **Pausar / Retomar** | O loop para, o som para e nada salta ao voltar |
| **Direcional, A e B** | Menus e jogo funcionam sem teclado nem mouse |
| **Entrada ativa** | As dicas na tela mudam |
| **Volume e Mudo** | O jogo acompanha na hora |
| **Permissões** | O jogo continua se `storage` for recusada |
| **Movimento reduzido** | Tremores e flashes somem |
| **Sem internet** | `OGV.system.isOffline()` muda |
| **Tamanho da tela** | Celular em pé, deitado, tablet e TV |
| **Apagar** | O jogo abre bem pela primeira vez |

Um controle real conectado ao computador também funciona: aperte um botão com a página em foco.

O **Registro** mostra as mensagens da sessão, as permissões negadas e o que o jogo enviar com `reportError`. Os `console.log` do jogo ficam nas ferramentas do navegador.

## O que ele não simula

- toque com vários dedos e a vibração do controle;
- a velocidade de um celular;
- instalação, atualização e revisão.

Para testar no celular antes de publicar, gere o pacote e abra pelo [Developer Center](https://chatvespera.vercel.app/ogv/developer) nesse aparelho, em **Modo Dev**.

```bash
ogv pack meu-jogo --out meu-jogo.ogv
```

## Problemas

- **A porta está em uso:** rode com `--port` e outro número.
- **O jogo está lento só aqui:** a aba precisa estar visível. Abas ocultas rodam em poucos quadros por segundo.
- **A tela fica preta:** veja o Registro e as ferramentas do navegador. Quase sempre é um erro antes de `ready()`.
