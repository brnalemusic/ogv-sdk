# Lista antes de publicar

Cada ferramenta responde a uma pergunta diferente. Nenhuma substitui jogar.

| Ferramenta | Responde |
| --- | --- |
| `ogv test` | O pacote está correto e sem os erros conhecidos? |
| `ogv dev` | O jogo abre e reage no sandbox? |
| Testes automáticos | As regras continuam certas depois da mudança? |
| Modo Dev, em outro aparelho | Funciona em um celular ou TV de verdade? |

## O essencial

- [ ] `ogv test` termina com `OK`, e você entendeu cada `WARN`.
- [ ] Uma partida inteira, do menu ao fim, só com o controle.
- [ ] Outra, só com toque, em um celular.
- [ ] Pausar, esperar um minuto e retomar. Nada salta, e o som volta.
- [ ] Fechar e abrir. O progresso continua lá.
- [ ] Abrir com os dados apagados. A primeira vez faz sentido?
- [ ] Recusar `storage`. O jogo avisa e continua.

## Se for uma atualização

- [ ] O `id` do manifesto é o mesmo.
- [ ] A versão é maior que a publicada.
- [ ] Um save da versão anterior abre na nova.
- [ ] Toda permissão nova está explicada nas notas.

Compare os dois pacotes. O relatório é parecido com o que a revisão recebe:

```bash
ogv release validate meu-jogo --base meu-jogo-1.0.0.ogv
```

## A página da Loja

- [ ] Ícone, capa e banner são seus, e não os do modelo.
- [ ] A descrição conta o que o jogador faz.
- [ ] As capturas mostram o jogo atual.
- [ ] Você tem direito de distribuir cada imagem, som e fonte.

## Confira tudo de uma vez

```bash
ogv publish meu-jogo --dry-run
```

O comando testa, empacota, verifica a conta e a chave e assina, sem enviar nada.
