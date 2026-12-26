# Equipe, tokens e transferência

## Papéis

Adicione pessoas na página do app, em **Equipe & Transferência**, pelo UID da conta Vespera de cada uma.

| Pode | Owner | Maintainer | Release manager | Developer | Viewer |
| --- | --- | --- | --- | --- | --- |
| Ver releases | Sim | Sim | Sim | Sim | Sim |
| Enviar rascunhos | Sim | Sim | Sim | Sim | Não |
| Submeter, cancelar e arquivar | Sim | Sim | Sim | Não | Não |
| Promover, agendar e controlar a distribuição | Sim | Sim | Sim | Não | Não |
| Suspender e pedir rollback | Sim | Sim | Sim | Não | Não |
| Editar os dados do app | Sim | Sim | Não | Não | Não |
| Gerenciar pessoas | Sim | Em parte | Não | Não | Não |
| Transferir e pedir retirada da Loja | Sim | Não | Não | Não | Não |

Um maintainer não pode criar outro maintainer nem mudar o dono. Dê sempre o menor papel que resolve.

## Dois tipos de acesso

| | `ogv login` | Token de CI |
| --- | --- | --- |
| Para | O seu computador | Pipelines |
| Vale por | 30 dias | O prazo que você escolher |
| Alcance | Releases e chaves da sua conta | Só os escopos marcados, e um app, se quiser |
| Como criar | Confirmação no navegador | [Chaves e tokens](https://chatvespera.vercel.app/ogv/developer/security) |

Nenhum dos dois transfere apps, muda a equipe, cria tokens ou aprova releases.

Se perder o computador, revogue o acesso dele em **Chaves e tokens**.

### Escopos

| Escopo | Permite |
| --- | --- |
| `release:create` | Enviar rascunhos e assinaturas |
| `release:validate` | Validar releases |
| `release:submit` | Submeter à revisão |
| `release:status` | Ler releases e submissões |
| `release:cancel` | Cancelar uma submissão |
| `release:promote` | Promover entre canais |
| `release:rollout` | Controlar a distribuição |
| `keys:read` | Conferir se uma chave é aceita |
| `keys:write` | Registrar, aposentar e revogar chaves |

O token só aparece ao ser criado; o servidor guarda apenas o hash. Para trocar, crie o novo, atualize o pipeline, confira se funciona e revogue o antigo.

## Transferir um app

1. O dono inicia a transferência na página do app, informando o UID do novo dono.
2. O novo dono aceita em até 72 horas.

Os dois precisam ter entrado na conta há menos de 15 minutos; se aparecer `REAUTH_REQUIRED`, saia e entre de novo.

O `id`, o histórico, os jogadores e os saves não mudam. Depois da troca, confira os tokens de CI e assine as próximas releases com a chave do novo dono.
