# Canais e distribuição gradual

Um canal é uma linha de lançamento separada. Cada um tem a própria versão ativa.

| Canal | Quem recebe | Para |
| --- | --- | --- |
| `stable` | Todos | Versões prontas |
| `beta` | Quem escolheu participar | Testar com mais gente |
| `alpha` | Quem escolheu participar | Ideias no começo |

O jogador entra em `beta` ou `alpha` pela Biblioteca, depois de um aviso. **Todos os canais passam pela mesma revisão.**

```bash
ogv publish meu-jogo --channel beta
```

## Promover

Depois de testar no `beta`, leve **o mesmo arquivo** ao `stable`, sem gerar outro nem passar por nova revisão:

```bash
ogv release promote --app seu-estudio.farol --version-id ver_0123456789abcdef --to stable
```

O número não muda: promover `1.3.0-beta.1` deixa `1.3.0-beta.1` no `stable`. Se você quer que os jogadores vejam `1.3.0`, envie outra versão, ou use `1.3.0` desde o `beta`.

## Distribuição gradual

Comece com poucos jogadores e aumente se nada quebrar. As etapas são 1, 5, 10, 25, 50 e 100%.

```bash
ogv release submit --app seu-estudio.farol --version-id ver_0123456789abcdef --rollout 10 --confirm-review-terms
ogv release rollout --app seu-estudio.farol --channel stable --action increase --percentage 50
```

| Ação | Efeito |
| --- | --- |
| `start` | Começa uma distribuição nova, com outro sorteio |
| `increase` | Aumenta. Diminuir não é permitido |
| `pause` | Ninguém novo recebe, por enquanto |
| `resume` | Continua de onde parou |
| `halt` | Encerra de vez. Exige `--reason` |

O sorteio é estável: quem recebeu a 10% continua recebendo a 50%.

> [!WARNING]
> `pause` e `halt` não desinstalam nada. Quem já atualizou continua com a versão nova. Para isso, veja [voltar uma versão](voltar-e-revogar.md).

A distribuição gradual controla a oferta, não o sigilo. Trate qualquer versão publicada como pública.

## Como a atualização chega

1. O console consulta os dados do canal, assinados pelo OGV, e confere a assinatura e a validade.
2. Se há uma versão nova, compatível e liberada para aquele jogador, ele a oferece.
3. O download é conferido com o SHA-256 aprovado.
4. O jogo é trocado. Se algo falhar no meio, a versão anterior é restaurada.

Os saves ficam em outro lugar e não são tocados. Sem internet, o jogador continua com a versão que tem.

## Se uma atualização não aparece

- O canal do jogador é o mesmo da release?
- A distribuição está em 100% ou pausada?
- `minRuntimeVersion` pede um Runtime mais novo?
- A release está `published`, e não só `approved`?
