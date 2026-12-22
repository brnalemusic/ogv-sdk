# Open Gaming Vespera: documentação

O **Open Gaming Vespera (OGV)** é um console web para criar, instalar e executar jogos e utilitários web empacotados como arquivos `.ogv`. O console, a [Loja](https://chatvespera.vercel.app/ogv/store), a [Biblioteca](https://chatvespera.vercel.app/ogv/library), o [Studio](https://chatvespera.vercel.app/ogv/studio) e o [Developer Center](https://chatvespera.vercel.app/ogv/developer) fazem parte do Vespera. Cada pacote roda num Runtime isolado, com acesso às funções do console pela API `window.OGV`.

## Escolha seu caminho

| Quero… | Comece por | Continue com |
| --- | --- | --- |
| Criar e rodar meu primeiro título | [Primeiro pacote](GETTING_STARTED.md) | [Jogos](GAME_DEVELOPMENT.md) ou [aplicativos](APPLICATION_DEVELOPMENT.md), [entrada](INPUT.md) |
| Criar a partir de um prompt | [Studio](STUDIO.md) | [Testes](TESTING.md), [publicação](SECURE_PUBLISHING.md) |
| Integrar uma API do console | [SDK](SDK_REFERENCE.md) | [Saves e migração](SAVE_MIGRATION.md), [segurança do Runtime](RUNTIME_SECURITY.md) |
| Gerar um pacote reproduzível | [CLI](CLI_REFERENCE.md) | [Formato](OGV_FORMAT_SPEC.md), [imagens da Loja](STORE_MEDIA.md) |
| Publicar, colaborar ou automatizar releases | [Publicação](SECURE_PUBLISHING.md) | [Developer Center](DEVELOPER_PORTAL.md), [Release Management e CI/CD](RELEASE_MANAGEMENT.md) |
| Gerenciar distribuição | [Canais](RELEASE_CHANNELS.md) | [Rollout](ROLLOUT_POLICY.md), [rollback](ROLLBACK_POLICY.md), [atualização](UPDATE_PROTOCOL.md) |
| Manter o OGV ou integrar serviços | [Arquitetura](ARCHITECTURE.md) | [API HTTP](HTTP_API.md), [versionamento](VERSIONING_SPEC.md) |
| Resolver um erro | [Solução de problemas](TROUBLESHOOTING.md) | [Matriz de testes](TESTING.md) |

## Três versões que não são a mesma coisa

| Identificador | Significado |
| --- | --- |
| `ogv version` / `@brnalemusic/ogv-sdk` | Versão da distribuição pública do SDK e da CLI (linha estável `1.x`). |
| Runtime hospedado `0.1.0` | Versão usada para comparar `minRuntimeVersion`. O console permanece em beta; o SDK injetado anuncia a versão do host, que pode diferir da CLI instalada. |
| `schemaVersion: 1` / `version` | `schemaVersion` é a versão do formato de manifesto. `version` é a versão SemVer do seu título. |

## Desenvolvimento local, Studio e Loja

- **Modo Dev:** abra um `.ogv` local pelo inspetor do Developer Center para testá-lo no Runtime sem envio à Loja.
- **Studio:** edite um projeto privado, rode o agente com um orçamento de créditos e verifique no preview. Use **Instalar** no Studio para testar a instalação na Biblioteca.
- **Loja:** o upload cria um rascunho em quarentena. A revisão administrativa é uma etapa separada; a distribuição só ocorre depois da aprovação e da publicação/promoção.

## Recursos oficiais

- [SDK, código de exemplo e skills para agentes](https://github.com/brnalemusic/ogv-sdk)
- [SDK e pacotes de exemplo para download](https://brnalemusic.github.io/ogv-sdk/)
- [Releases do SDK](https://github.com/brnalemusic/ogv-sdk/releases)

Para agentes, use o índice de skills para localizar a especialidade relevante e leia apenas o `SKILL.md` correspondente. A skill é um checklist; os contratos completos, exemplos e exceções ficam nos guias.
