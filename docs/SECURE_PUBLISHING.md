# Publicação e revisão na OGV Store

Prepare, teste e envie o título pelo [Developer Center](https://chatvespera.vercel.app/ogv/developer), pelo [Studio](STUDIO.md) ou pela [CLI pública](RELEASE_MANAGEMENT.md). As três superfícies convergem na quarentena e na revisão da mesma plataforma. Um upload bem-sucedido não torna o arquivo visível na Loja.

## Antes de enviar

- Confirme `manifest.id`, `version` e o canal (padrão `stable`). Use uma versão superior à ativa no canal para atualizar; mantenha o ID do título. Consulte [versionamento](VERSIONING_SPEC.md).
- Valide as três imagens PNG, execute os testes do pacote, inspecione alertas e teste no Runtime. Para atualização, compare com a versão anterior e anote permissões novas ou mudanças de saves.
- Prepare notas de release com mudanças observáveis, ações do usuário, compatibilidade e suporte a controles. Tenha o SHA-256 e o arquivo exato que passou nos testes.
- Se assinar, use uma chave Ed25519 ativa, registrada e sob controle do desenvolvedor. O rascunho atual aceita upload sem assinatura; assinar e obter a contrassinatura da plataforma são etapas distintas. Nunca entregue a chave privada ao Studio, ao Portal ou à equipe de revisão.

## Passo a passo no Portal

1. Crie ou selecione o app com o mesmo ID do manifesto.
2. Em **Releases**, envie o `.ogv`; o Portal permite anexar `.sig.json` quando preparado para a identidade exata da release. Se ainda não souber o `releaseNumber`, faça o upload primeiro e anexe a assinatura pela CLI. Use [o procedimento de assinatura](RELEASE_MANAGEMENT.md).
3. Verifique o rascunho: `versionId`, tamanho, hash, manifesto, mídia, mudanças de permissões, análise diferencial e smoke disponível. Se o resultado pede correção, atualize os arquivos e valide novamente.
4. Envie para revisão com os termos confirmados. Prazo informado: **aproximadamente 10 dias úteis**. É uma estimativa; o tempo transcorrido não dispara aprovação.
5. Acompanhe a resposta na fila de submissões. Se houver solicitação de alterações, leia a nota, gere novo artefato e use o fluxo autorizado de substituição/novo envio; valide e assine os novos bytes.
6. Após aprovação, acompanhe a publicação, o agendamento ou a promoção e confira o título na Loja e no canal esperado.

## O que acontece no backend

| Etapa | Resultado |
| --- | --- |
| Upload | Autentica e autoriza o ator, inspeciona ZIP/manifesto/PNG, bloqueia alertas críticos, verifica assinatura se enviada, compara com a base disponível, roda análise comportamental quando habilitada e guarda o pacote de forma privada. |
| Submissão | Valida termos e transição de estado, grava registro e histórico da revisão. Um pedido de prioridade do desenvolvedor não classifica a versão como obrigatória. |
| Revisão | A equipe avalia artefato, diffs, mídia, permissões e diagnósticos. Os relatórios automáticos são evidência de apoio. |
| Aprovação | Registra `approvedSha256` para o arquivo exato e emite a contrassinatura da OGV Trust Authority. |
| Distribuição | Revalida integridade, promove os bytes para a chave de publicação e atualiza ponteiros, catálogo e metadados assinados. O armazenamento de objetos continua privado; o acesso público passa pelas rotas da Loja. |

O diff cobre arquivos adicionados, removidos ou alterados, `entry`, permissões, dependências, APIs, versão mínima do Runtime, saves e alertas de segurança. Uma mudança pequena exige a mesma revisão; compare o relatório com o changelog e investigue campos sensíveis que não estavam no escopo.

## Estados e ações

`draft` → `pending_review` → `in_review` → `approved` → `published`. A revisão também pode entrar em `changes_requested` ou `rejected`. Uma versão aprovada pode transitar por `scheduled`. Operações posteriores incluem cancelamento nos estados elegíveis, suspensão, arquivamento, remoção ou revogação conforme o papel e a ação. Uma nova submissão não substitui a release que está publicada.

### Agendamento e segurança pós-publicação

Agende a partir de uma release aprovada, com timestamp válido e fuso IANA (por exemplo `America/Sao_Paulo`). O processamento verifica novamente aprovação, app, chaves e integridade no momento de publicar. No Vespera, a rota de cron do OGV não está no `vercel.json`; há execução sob demanda, gatilho lazy em leituras da Loja e opção de agendador externo. Sem acionamento no horário, a publicação pode atrasar.

Para incidentes, consulte [rollout](ROLLOUT_POLICY.md) e [rollback/revogação](ROLLBACK_POLICY.md). As ações de bloquear execução, autorizar downgrade ou tornar uma atualização crítica obrigatória são do Security Center, com registro em auditoria.
