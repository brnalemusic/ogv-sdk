---
name: ogv-publishing
description: Envie um jogo ou aplicativo à OGV Store com ogv publish, acompanhe a revisão, responda a ajustes e opere canais, distribuição gradual, promoção, rollback e CI. Use quando a pessoa pedir para publicar, atualizar, submeter, agendar ou parar uma versão.
---

# Publicar

## Quando usar

O título já funciona e a pessoa quer enviar, atualizar ou controlar uma versão. Se ainda há defeitos, volte a `ogv-testing`. Chave recusada: `ogv-signing`.

## Contrato

**Enviar, submeter e publicar são coisas diferentes:**

| Etapa | Quem faz | Tem volta |
| --- | --- | --- |
| Rascunho (`draft`) | `ogv publish` | Sim, substitua quantas vezes quiser |
| Submissão (`pending_review`) | `--submit`, com os termos | Dá para cancelar enquanto está na fila |
| Aprovação (`approved`) | Uma pessoa da equipe do OGV, em cerca de 10 dias úteis | |
| Na Loja (`published`) | A plataforma | A versão não muda mais |

**Precisa de um pedido claro da pessoa, a cada vez:** enviar, submeter (`--submit --confirm-review-terms` aceita os termos em nome dela), promover, aumentar ou encerrar a distribuição, cancelar. Consultar e `--dry-run` são livres.

`ogv login` e senhas são da pessoa. O `id` nunca muda, e a versão enviada precisa ser maior que a ativa no canal.

## Fluxo

1. **Prepare e confira, sem enviar nada:**

   ```bash
   ogv doctor meu-jogo
   ogv publish meu-jogo --dry-run
   ```

   O segundo testa, empacota, confere conta e chave e assina.

2. **Apresente à pessoa** antes de enviar: nome, `id`, versão, canal, permissões, SHA-256 e as notas. Pergunte se envia só como rascunho ou se já submete.

3. **Envie o rascunho:**

   ```bash
   ogv publish meu-jogo --notes "Primeira versão" --json
   ```

   Com `--json`, `ok` diz se deu certo; em erro, `code` e `action` trazem a correção. Guarde `versionId`.

4. **Confira** se o hash do servidor é o mesmo:

   ```bash
   ogv release status --app seu-estudio.meu-jogo --json
   ```

5. **Submeta**, com autorização:

   ```bash
   ogv release submit --app seu-estudio.meu-jogo --version-id ver_0123456789abcdef --confirm-review-terms
   ```

### Atualização

```bash
ogv bump meu-jogo minor --notes "Modo para dois jogadores"
ogv release validate meu-jogo --base meu-jogo-1.2.1.ogv
ogv publish meu-jogo
```

`validate --base` mostra o que a revisão verá: permissões, dependências e formato de saves. Abra um save da versão anterior na nova antes de enviar.

### A revisão pediu ajustes

Leia a nota com `ogv release status`, corrija, teste e reenvie a mesma versão:

```bash
ogv publish meu-jogo --replace --notes "Corrige a pausa"
```

### Notas da versão

Escreva o que o jogador percebe e explique toda permissão nova. Não invente recursos nem correções.

### Canais e distribuição

- `beta` e `alpha` só chegam a quem escolheu participar, e também passam por revisão.
- `ogv release promote --app ID --version-id VER --to stable` leva o **mesmo arquivo** ao canal estável.
- `--rollout 10` na submissão começa por 10% dos jogadores. As etapas são 1, 5, 10, 25, 50 e 100; nunca diminuem.

### Algo quebrou depois de publicar

1. Com autorização, pare: `ogv release rollout --app seu-estudio.meu-jogo --channel stable --action pause`.
2. Prefira uma versão nova com a correção.
3. Se a correção demora, a pessoa pede o rollback no Portal; a equipe do OGV autoriza.

`pause` não desinstala nada de quem já atualizou.

### CI

O arquivo de GitHub Actions pronto está em [ci-cd.md](references/ci-cd.md): um token restrito em `OGV_TOKEN`, uma chave própria em `OGV_SIGNING_KEY` e a versão da CLI fixada.

Leia sob demanda: [enviar.md](references/enviar.md), [revisao.md](references/revisao.md), [canais-e-distribuicao.md](references/canais-e-distribuicao.md), [versoes.md](references/versoes.md) e [voltar-e-revogar.md](references/voltar-e-revogar.md).

| Código | Faça |
| --- | --- |
| `LOGIN_REQUIRED`, `TOKEN_EXPIRED` | A pessoa roda `ogv login` |
| `KEY_NOT_REGISTERED` | `ogv keys register`, com autorização |
| `DUPLICATE_VERSION` | Rascunho: `--replace`. Já submetida: `ogv bump` |
| `VERSION_NOT_MONOTONIC` | `ogv bump` até passar da versão ativa |
| `APP_ID_TAKEN` | O `id` é de outra conta. Em um jogo novo, escolha outro |

## Erros comuns

- **Dizer "publicado" depois do envio.** É um rascunho. Só está na Loja em `published`.
- **Submeter porque a pessoa pediu para "subir".** Pergunte.
- **Prometer data de aprovação.** Dez dias úteis é estimativa.
- **Enviar com as imagens do modelo** ou descrição genérica.
- **Refazer o pacote** entre a assinatura e o envio.
- **Criar outra versão porque o envio caiu.** Repita o mesmo comando; ele continua.
- **Usar `--replace` sem ver o que está lá.** Outra pessoa da equipe pode ter enviado.
- **Pôr o token na linha de comando.** Use `OGV_TOKEN`.

## Aceite

- [ ] `ogv publish --dry-run` passou com o mesmo conteúdo que foi enviado.
- [ ] `ogv release status` mostra a versão, o canal e o SHA-256 esperados.
- [ ] A pessoa autorizou cada etapa que mudou algo no servidor.
- [ ] O relato informa `id`, versão, `versionId`, SHA-256, estado real e o próximo passo.
- [ ] O `.ogv` enviado foi guardado para comparar com a próxima versão.
