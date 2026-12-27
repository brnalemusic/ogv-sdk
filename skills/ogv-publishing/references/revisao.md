# Revisão

Uma pessoa da equipe do OGV confere cada release antes de ela chegar à Loja. O prazo estimado é de **10 dias úteis**. É uma estimativa: não existe aprovação automática quando ele passa.

## O que é conferido

- O jogo abre, pode ser jogado e corresponde à descrição.
- As permissões pedidas fazem sentido.
- O código não tenta sair do sandbox nem esconde o que faz.
- Imagens, sons e textos são adequados à classificação indicada.
- Em atualizações, o que mudou desde a versão anterior.

Verificações automáticas também rodam no envio, para ajudar quem revisa.

## Os estados

| Estado | Significa | Você pode |
| --- | --- | --- |
| `draft` | Rascunho | Substituir, assinar, submeter |
| `pending_review` | Na fila | Cancelar |
| `in_review` | Alguém está olhando | Esperar |
| `changes_requested` | Há um ajuste a fazer | Substituir e submeter de novo |
| `rejected` | Não será publicado como está | Ler o motivo e enviar uma versão nova |
| `approved` | Aprovado, aguardando publicação | Agendar |
| `scheduled` | Tem data para sair | Cancelar o agendamento |
| `published` | Está na Loja | Promover, controlar a distribuição |

A versão que já está publicada continua no ar durante a revisão da próxima.

## Acompanhe

```bash
ogv release status --app seu-estudio.farol --version-id ver_0123456789abcdef
```

A nota de quem revisou também aparece em [Submissões](https://chatvespera.vercel.app/ogv/developer/submissions).

## Responder a um pedido de ajuste

1. Leia a nota inteira.
2. Corrija e teste.
3. Envie de novo, com a mesma versão. O rascunho é substituído, e a assinatura é refeita:

```bash
ogv publish meu-jogo --replace --notes "Corrige a pausa" --submit --confirm-review-terms
```

## Escreva boas notas

Diga o que o jogador vai notar, e explique para quem revisa tudo o que parece estranho:

> Novo modo para dois jogadores no mesmo teclado. Agora pedimos `notifications` para avisar quando o cronômetro termina; o jogo funciona igual sem ela.

## Agendar

Depois da aprovação, defina a data no Portal, com o fuso, por exemplo `America/Sao_Paulo`. O horário pode atrasar: a publicação acontece na primeira verificação do sistema depois da hora marcada.

## Antes de submeter

Tenha o jogo completo, as imagens finais, uma descrição honesta e nenhuma permissão sobrando. É o que evita uma segunda rodada.
