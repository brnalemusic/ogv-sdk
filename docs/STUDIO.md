# OGV Studio: criação, preview e entrega

O [Studio](https://chatvespera.vercel.app/ogv/studio) cria e edita projetos privados vinculados à conta Vespera. A execução do agente usa modelos do catálogo e créditos Vespera; o build manual e o preview são etapas separadas da publicação na Loja.

## Fluxo do projeto

1. Entre com uma conta Vespera e crie um projeto `game` ou `application`. Preserve o ID se o projeto já representa um app publicado.
2. Defina a tarefa com resultado verificável. Exemplo: “Crie um jogo de desviar de obstáculos, jogável por teclado, controle e toque; preserve o melhor tempo ao fechar e reabrir; entregue um pacote válido com três PNGs da Loja.”
3. Selecione o modelo, o orçamento e, se disponível, um modelo executor. Acompanhe os arquivos, as tarefas, o uso, os erros e a tentativa de correção.
4. No fim, revise o pacote e abra o preview real. Se editar código ou mídia depois da execução, faça novo build e teste o novo artefato; um download anterior representa a versão construída, não o workspace atual.
5. Exporte `.ogv` para teste local ou use **Release & Publicação** para vincular o app do Portal, revisar versão/changelog e criar um rascunho em quarentena.

## Limites e estados do agente

| Situação | O que esperar |
| --- | --- |
| Execução normal | Fases de planejamento, desenvolvimento, build, testes e correção; o harness exige um artefato empacotado e smoke aprovado para aceitar conclusão. |
| Consumo | Débito por rodada de modelo, calculado a partir das tarifas configuradas e tokens de entrada, cache, saída e raciocínio. O orçamento é verificado entre rodadas e não é garantia de teto exato por requisição ao provedor. |
| `budget_reached` | Confira saldo, orçamento e uso antes de retomar da execução anterior. |
| `cancelled` | Cancelamento é cooperativo. O workspace de checkpoints já salvos continua disponível. |
| `failed` | Leia o primeiro diagnóstico de build/teste ou erro do provedor. Corrija o arquivo ou retome em escopo menor. |
| `completed` | Artefato gerado com SHA-256 e validação registrada. Valide manualmente as interações e a aparência no Runtime. |

Por padrão o harness trabalha com até 14 rodadas, 200 mil tokens somados, 4 tentativas finais de correção e janela de 180 s, verificada entre etapas. Um timeout da plataforma ou do provedor é independente desses controles.

## Ferramentas e contexto

| Família | Ferramentas disponíveis |
| --- | --- |
| Workspace | `list_files`, `read_file`, `write_file`, `edit_file` (trecho exato), `delete_file`, `search_files` |
| Planejamento e consulta | `update_plan`, `discover_skills`, `load_skill`, `search_docs`, `read_doc` |
| Mídia | `generate_procedural_asset` com `kind`, `title`, `path`, e cor opcional |
| Validação | `validate_manifest`, `build_and_pack`, `run_smoke_tests`, `inspect_package` |

Skills são carregadas por nome apenas quando relevantes; `search_docs` devolve resultados curtos para o agente escolher o artigo por slug. `read_doc` aceita `heading` para ler só uma subseção, por exemplo `{ "slug": "sdk-referencia", "heading": "saves" }`. As ferramentas editam o workspace do projeto e não recebem terminal geral, credenciais do desenvolvedor ou permissão de publicação. O checkpoint registra eventos, tarefas, uso e uma janela das últimas mensagens; retomar não equivale a restaurar toda a memória do modelo.

## Preview e publicação

O smoke server-side confere boot e erros básicos; o preview usa a integração real do Runtime. Se um jogo exigir GPU, áudio, assets carregados depois do handshake, ou controle, exercite esses fluxos na Biblioteca ou no preview. Em projeto vinculado, a ferramenta de edição do manifesto protege `id`; confira também o ID e a versão no artefato final.

**Preview**, **Instalar** e **.ogv** têm propósitos diferentes. Preview empacota os arquivos em edição e abre Modo Dev; Instalar empacota os mesmos arquivos para a Biblioteca com confirmação de permissões; `.ogv` baixa o último artefato gerado no servidor. Se a validação precisa cobrir exatamente os bytes exportados, abra o arquivo pelo inspetor do Developer Center e compare o hash.

O fluxo de Release & Publicação usa o último pacote gerado e entrega ao Developer Center. Nenhum projeto do Studio é aprovado automaticamente. O código-fonte do workspace é privado; os arquivos dentro do `.ogv` efetivamente publicado são distribuídos aos usuários e não devem conter segredos.

Consulte [API HTTP](HTTP_API.md) para projeto, execução, eventos, cancelamento e artefato; siga [publicação e revisão](SECURE_PUBLISHING.md) para disponibilizar o título.
