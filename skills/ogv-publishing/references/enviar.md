# Enviar um jogo

Enviar cria um **rascunho**: o pacote fica guardado, visível só para você e sua equipe. Submeter o rascunho é o que inicia a [revisão](revisao.md).

## Antes do primeiro envio

- O `id` do manifesto é definitivo. Ele identifica o jogo e os saves dos jogadores. Use algo seu, como `seu-estudio.farol`.
- As [três imagens da Loja](https://chatvespera.vercel.app/ogv/docs/publicar/imagens-da-loja) estão no pacote. Dá para trocá-las enquanto for rascunho.
- Você tem uma [chave de assinatura](https://chatvespera.vercel.app/ogv/docs/assinar/chaves) registrada.

<!-- abas -->

#### CLI

```bash
ogv login
ogv publish meu-jogo --notes "Primeira versão"
```

A CLI testa o projeto, gera o `.ogv`, assina, envia e confere no servidor se tudo chegou igual. No terminal, ela pergunta se você quer submeter à revisão.

| Opção | Efeito |
| --- | --- |
| `--dry-run` | Faz tudo, menos enviar |
| `--channel beta` | Envia para outro [canal](canais-e-distribuicao.md) |
| `--key Estúdio` | Escolhe a chave |
| `--replace` | Substitui o rascunho da mesma versão |
| `--submit --confirm-review-terms` | Submete sem perguntar |

#### Portal

1. Gere o arquivo com `ogv pack meu-jogo`, ou baixe-o do Studio.
2. Em [Projetos](https://chatvespera.vercel.app/ogv/developer/projects), crie o app ou abra um existente.
3. Escolha a chave: um arquivo ou a cópia guardada na conta.
4. Selecione o `.ogv`. O navegador confere o pacote antes de enviar.
5. Revise a lista de pendências do rascunho e envie para análise.

A chave privada é usada só no navegador.

#### CI

Use um token restrito e a chave no cofre do pipeline. O [guia do CI](ci-cd.md) traz o arquivo pronto.

<!-- /abas -->

## Pacotes grandes

O limite é 200 MiB. O envio é feito em partes: se a internet cair, repita o comando, e ele continua das partes que já chegaram.

## Repetir é seguro

Rodar `ogv publish` de novo sem mudar nada encontra o mesmo rascunho; não cria outro. Se você mudou o jogo, mas não a versão, a CLI avisa e pede para substituir o rascunho ou subir a versão:

```bash
ogv bump meu-jogo
ogv publish meu-jogo
```

Depois de submetido, o arquivo daquela versão não muda mais, a menos que a revisão peça ajustes.

## Confira o que foi enviado

```bash
ogv release status --app seu-estudio.farol
```

O SHA-256 do rascunho deve ser igual ao que a CLI mostrou.
