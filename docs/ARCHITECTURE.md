# Arquitetura do Open Gaming Vespera

O OGV é um subsistema Next.js integrado ao Vespera. O plano do cliente executa a biblioteca e os títulos; o plano do servidor controla identidade, catálogo, revisão, publicação e Studio. O SDK público é distribuído separadamente em `@brnalemusic/ogv-sdk`.

## Componentes e responsabilidades

| Área | Fontes no Vespera | Responsabilidade |
| --- | --- | --- |
| Shell | `app/ogv/`, `components/ogv/shell/` | Home, Loja, Biblioteca, downloads, sessões, entrada e preferências. |
| Execução | `components/ogv/runtime/OgvRuntimeHost.tsx`, `lib/ogv/runtime/` | Iframe, bootstrap, VFS, `MessageChannel`, logs e ciclo de vida. |
| Formato e SDK | `lib/ogv/format/`, `lib/ogv/sdk/`, `lib/ogv/security/` | Manifesto, ZIP, mídia, contrato do SDK e verificação de RPC. |
| Plataforma web | `lib/ogv/platform/`, `lib/ogv/input/`, `lib/ogv/packages/` | Adaptadores de arquivos, rede, input, janela e armazenamento; gerenciador de instalação e atualização. |
| Loja e Portal | `app/api/ogv/{store,developer,trust}/`, `lib/server/ogv/repository.ts` | Autorização, rascunho, upload, catálogo, grants de publicação e registros. |
| Releases e segurança | `lib/server/ogv/{release-service,trust-authority,storage}.ts`, `app/api/admin/ogv/` | Versionamento no servidor, revisão, chaves, rollout, agendamento, rollback e armazenamento de artefatos. |
| Studio | `app/ogv/studio/`, `app/api/ogv/studio/`, `lib/server/ogv/studio/` | Projetos, ferramentas de edição, roteamento de modelo, créditos, checkpoints, smoke e artefatos. |
| Documentação | `docs/ogv/`, `lib/ogv/docs/corpus.ts`, `lib/ogv/skills/` | Markdown único consultado pela página de docs e pelo Studio; índice de skills carregadas por nome. |

## Fluxos

```text
Importação local / Loja → Package Manager → inspeção / extração → armazenamento local
Biblioteca → Shell → Session Manager → iframe + VFS → window.OGV → RPC → host
CLI / Portal / Studio → upload privado → rascunho → submissão → revisão
    → aprovação vinculada ao hash → publicação → canal e metadados → Loja
Studio → modelo → ferramentas restritas → workspace/checkpoint → build + smoke
    → artefato privado → preview ou quarentena
```

O host é responsável por consentimento, SDK e estado da sessão. O app responde a pausa, resize e retomada e sinaliza `ready()`; ele não controla transições administrativas. `OgvPackageManager` coordena bytes, instalação e atualização, e usa adaptadores web em vez de acessar Firestore. Veja [Runtime](RUNTIME_SECURITY.md) e [atualizações](UPDATE_PROTOCOL.md).

## Persistência e autoridade

| Dado | Onde | Observação |
| --- | --- | --- |
| Instalações e arquivos extraídos | OPFS/IndexedDB, com fallback em memória onde não há persistência | Separados por app e versão. Cota e duração dependem do navegador. |
| Preferências, saves e histórico local | Adaptadores do console no navegador | Saves são por app, sem sincronização remota garantida. |
| App, versão, revisão | Firestore: `ogv_apps`, `ogv_versions`, `ogv_submissions` | Apenas servidor/service account; o navegador usa rotas autenticadas ou projeções públicas. |
| Auditoria e idempotência | `ogv_audit_logs`, `ogv_idempotency` | Identidade, ação e histórico de operação; registre IDs, não segredos. |
| Chaves de dev, tokens e transferências | `ogv_developer_keys`, `ogv_ci_tokens`, `ogv_ownership_transfers` | Material público de chave e hashes de tokens; a chave privada do desenvolvedor não fica no servidor. |
| Workspace e execuções do Studio | `ogv_studio_projects`, `ogv_studio_runs` | Workspace serializado, checkpoints e uso; artefato `.ogv` em storage. |
| Pacotes e mídia | Vercel Blob privado ou filesystem no ambiente de desenvolvimento | Quarentena, publicação, mídia e artefatos do Studio têm chaves distintas. Nunca trate um caminho de Blob como URL pública. |

Sem service account o repositório oferece fallback local em memória, sem durabilidade entre processos. Travas por app e cache do catálogo são por processo; não são uma transação Firestore distribuída. Em manutenção, preserve validações server-side, evite adicionar listeners ou leituras redundantes e trate divergências de storage/metadados por fluxos oficiais.

## Atualização de contratos

1. Ao mudar manifesto/ZIP/mídia, verifique paridade com `/format` e a CLI do SDK, e rode round-trip com exemplos existentes e novos.
2. Ao mudar SDK, confira tipos, cliente TS, bootstrap inline, helper standalone e `OgvSessionManager`. Rode testes de canal real e confirme no preview do console.
3. Ao mudar uma rota de publicação, confira papéis, token, estado do artefato, digest, auditoria, metadados e o cliente de atualização.
4. Ao mudar docs, edite o Markdown no Vespera, mantenha o catálogo de slugs, sincronize a versão distribuída no SDK e use referências aos guias em vez de repetir contratos dentro das skills.

Veja [API HTTP](HTTP_API.md), [testes](TESTING.md) e [solução de problemas](TROUBLESHOOTING.md).
