# Testes e aceite de release

Valide a estrutura, faça smoke e execute o título no console real. Cada camada responde a uma pergunta diferente.

| Camada | Evidência que produz | Ainda precisa testar |
| --- | --- | --- |
| `ogv validate` / `build` | Manifesto, paths, mídia, arquivos e referências HTML reconhecidas. | Interação e suporte do navegador. |
| `ogv test` | Checks estáticos (inclusive texto de `OGV.lifecycle.ready()`), alertas, e round-trip `.ogv`. | Se o código realmente chama `ready()` em execução; boot, render, áudio e persistência reais. |
| `ogv inspect` | Bytes finais, SHA-256, manifesto, compatibilidade, mídia e alertas. | Autoria, aprovação e jogabilidade. |
| Smoke do Studio | Inspeção, gate de alertas críticos, extração, boot e erros básicos com jsdom e shims. | CSP, VFS completo, GPU, áudio, entradas físicas e temporização do navegador. |
| Modo Dev / preview / Biblioteca | Comportamento no iframe real, input e integração com o Shell. | Distribuição pública, rollout e revisão administrativa. |

Para testar um `.ogv` gerado pela CLI sem distribuição, use o inspetor do Developer Center. O preview concede as permissões declaradas; para testar consentimento e instalação, use o fluxo de instalação do Studio ou da Loja e abra o título na Biblioteca.

Se o `ogv test` não detectar a chamada por ela estar atrás de um alias ou de sintaxe diferente, confira o aviso e prove a prontidão com smoke e teste real. Não adicione código morto para satisfazer uma expressão regular.

## Matriz manual de release

| Cenário | Resultado esperado |
| --- | --- |
| Instalação limpa | Identidade, mídia, permissões, primeiro frame e logs corretos; nenhum erro não tratado. |
| Pausa, retomada e saída | A simulação e o áudio param; retomar não duplica o loop; fechar e reabrir funciona. |
| Teclado, controle, toque | Tarefa principal completa nas entradas anunciadas; navegação sem mouse, troca de modo, reconexão e foco. |
| Celular e TV | Sem perda de controles em portrait/landscape anunciados; safe area, contraste, tamanho de texto e redução de movimento adequados. |
| Rede indisponível | Título já instalado roda conforme `offlineCompatible`, sem depender de CDN. Diferencie este teste de abrir o próprio console sem cache. |
| Cota e permissão negada | Falha visível e recuperável, sem sobrescrever saves; funções opcionais degradam com clareza. |
| Atualização vN → vN+1 | Mesmo ID, nova versão, dados antigos disponíveis, migração validada e novo estado persistido. |
| Integridade e atualização | SHA-256 do testado igual ao enviado; versão anterior disponível durante revisão; cliente respeita canal, rollout e revogação após reconexão. |
| Carga e estabilidade | Tempo até primeiro frame e fluidez no dispositivo alvo; repetir abrir/pausar/fechar sem acumular recursos. |

## Reproduzibilidade para equipes

Anexe ao registro de aceite: commit/revisão de origem, versão da CLI, manifesto, SHA-256, dispositivos/navegadores, casos rodados, resultado e limitações da verificação. Se houver regressão, reporte o primeiro erro, a ação imediatamente anterior e se ocorre em instalação limpa ou atualização.

Para manutenção do Vespera, execute `npm run lint`, `npx tsc --noEmit` e, no PowerShell, `node --test "tests/ogv-*.unit.test.ts"`. No SDK separe `npm run build`, `npm run typecheck`, `npm test` e `npm run pack:check`. Os testes do repositório cobrem formato/ZIP, SDK sobre `MessageChannel`, consumo, isolamento, ciclo de release, Studio e regras de atualização. Testes locais não atestam comportamento de produção nem substituem QA no navegador.
