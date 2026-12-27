# Voltar uma versão ou revogar

Algo quebrou depois de publicar. Primeiro pare de espalhar, depois escolha a saída.

## Pare a distribuição

```bash
ogv release rollout --app seu-estudio.farol --channel stable --action pause
```

Quem ainda não atualizou fica na versão anterior.

## Escolha a saída

| Situação | Caminho |
| --- | --- |
| Você sabe corrigir logo | **Publique uma versão nova.** É quase sempre o melhor |
| A correção vai demorar | Peça o **rollback** |
| O jogo é perigoso ou expõe dados | Peça a **revogação** |

### Publicar uma correção

```bash
ogv bump meu-jogo --notes "Corrige a perda de progresso na fase 3"
ogv publish meu-jogo --submit --confirm-review-terms
```

Se for uma falha de segurança, envie sem `--submit` e submeta com a justificativa. A equipe decide se a atualização será obrigatória:

```bash
ogv release submit --app seu-estudio.farol --version-id ver_0123456789abcdef --critical-justification "Expõe o texto do jogador" --confirm-review-terms
```

### Rollback

O rollback devolve o canal a uma versão já aprovada. Peça no Portal, na página do app, com o motivo. O pedido **não** muda nada sozinho: a equipe do OGV precisa autorizar.

A versão de destino precisa ter sido aprovada, não estar revogada, funcionar no Runtime atual e **ler os saves de hoje**. Se a versão nova mudou o formato dos saves e a antiga não consegue abri-los, o rollback é bloqueado. Nesse caso, publique uma correção.

### Revogação

Revogar bloqueia o download de uma versão e pode impedir que ela abra. Só a equipe do OGV faz isso. Quem está sem internet só recebe o bloqueio ao reconectar.

Revogar uma **versão** é diferente de revogar uma **chave**. Se a sua chave vazou, siga [este guia](https://chatvespera.vercel.app/ogv/docs/assinar/guardar-e-trocar#a-chave-vazou).

## Depois

1. Anote a versão, o `versionId`, o SHA-256, o que aconteceu e desde quando.
2. Escreva um [teste automático](https://chatvespera.vercel.app/ogv/docs/testar/testes-automaticos) que falha com o defeito.
3. Na próxima, use a [distribuição gradual](canais-e-distribuicao.md#distribuição-gradual) e comece por 5%.
