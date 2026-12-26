# Criar com agentes e no Studio

Há dois caminhos: usar o seu agente de código, no seu computador, ou o OGV Studio, no navegador.

## No seu agente de código

O SDK traz skills: instruções que ensinam o agente a usar o kit, a API do console e a CLI sem inventar funções.

```bash
ogv init meu-jogo --template canvas
ogv skills install meu-jogo --agent claude
```

| Agente | Opção | Pasta |
| --- | --- | --- |
| Claude Code | `--agent claude` | `.claude/skills` |
| Codex | `--agent codex` | `.agents/skills` |
| Cursor | `--agent cursor` | `.cursor/skills` |
| Os três | `--agent all` | |

Com `--global`, as skills valem para todos os projetos. As pastas de agentes nunca entram no pacote do jogo.

### Peça algo que dê para conferir

> Crie um jogo de desviar de obstáculos, jogável com teclado, controle e toque. Salve o melhor tempo. Termine quando `ogv test` passar sem avisos e explique como você testou a pausa.

Pedidos assim funcionam porque o agente consegue verificar o próprio trabalho com `ogv test`, `ogv explain` e os [testes automáticos](../testar/testes-automaticos.md). Você ainda precisa jogar: nenhum teste diz se o jogo é divertido.

> [!WARNING]
> Não entregue chaves nem senhas ao agente. `ogv publish` usa a chave guardada no computador, sem que o agente precise lê-la.

## No OGV Studio

O [Studio](https://chatvespera.vercel.app/ogv/studio) cria e edita projetos na sua conta Vespera, com um modelo de IA que consome créditos.

1. Crie um projeto do tipo jogo ou aplicativo.
2. Descreva o resultado, escolha o modelo e defina o orçamento de créditos.
3. Acompanhe os arquivos, as tarefas e os erros. No fim, abra o preview e jogue.
4. Use **Release & Publicação** para ligar o projeto a um app do Portal e criar um rascunho.

### O que cada botão faz

| Ação | Resultado |
| --- | --- |
| Preview | Empacota os arquivos em edição e abre no console, sem instalar |
| Instalar | Instala na sua Biblioteca, com o pedido de permissões real |
| `.ogv` | Baixa o último pacote **gerado**, que pode ser anterior à sua edição |

### Quando a execução para

| Estado | O que fazer |
| --- | --- |
| `budget_reached` | Confira o saldo e o uso, aumente o orçamento e retome |
| `cancelled` | Os arquivos já salvos continuam no projeto |
| `failed` | Leia o primeiro erro, corrija ou peça um escopo menor |
| `completed` | Jogue o resultado antes de publicar |

O orçamento é conferido entre rodadas, então o gasto final pode passar um pouco do valor definido. O Studio não aprova, não assina e não publica sozinho.
