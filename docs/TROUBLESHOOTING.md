# Solução de problemas

Antes de corrigir, registre `appId`, `version`, SHA-256, versão da CLI e Runtime, origem do pacote, navegador e o primeiro diagnóstico. Para release, acrescente `versionId`, canal, estado e horário. Remova tokens, dados pessoais e caminhos de chaves privadas dos logs compartilhados.

| Sintoma | Verifique | Ação |
| --- | --- | --- |
| `ogv` não reconhecido | Node e instalação no PATH; `ogv version`. | Instale a CLI pública; não confunda `npm run ogv` no Vespera com a CLI distribuída. |
| Manifesto/asset ausente | `ogv validate` e `ogv inspect` no arquivo certo. | Empacote a pasta que contém o manifesto e preserve a grafia dos caminhos. |
| PNG rejeitado | Campo, extensão, proporção, assinatura/formato e peso no `mediaReport`. | Exporte em PNG real no tamanho do slot. Banner é 21:9; não use a capa 16:9 para ele. |
| `inspect` válido, mas upload recusado | Alertas críticos, identidade, versão, tamanho HTTP e autorização. | Execute `ogv release validate`; corrija a causa indicada no erro. Validação estrutural não aprova a versão. |
| Boot fica carregando | Primeiro erro JS, referência local e `lifecycle.ready()`. | Renderize logo e chame `ready()` uma vez. Evite carregar assets por rede ou iniciar migração lenta sem UI. |
| Asset `null` via SDK | Caminho relativo à raiz do pacote e timing do handshake. | Aguarde `system.getInfo()`, confira o arquivo no ZIP e trate a ausência. |
| Erro de CSP | CDN, fonte remota, scripts, imports/chunks ou fetch externo. | Remova a dependência externa e inclua os arquivos permitidos no `.ogv`. |
| `RPC_PERMISSION_DENIED` ou retorno `false` | Permissão declarada e concedida; limitações do dispositivo. | Trate a recusa, use fallback, e solicite a permissão no contexto de uso. |
| Controle conectado sem ação | Método ativo, foco do iframe e concessões; compare com testes no Shell. | Dê foco ao app, teste `onGamepadAction`, pressione/solte e valide o controle físico. |
| Save não persiste | ID do título, conta/perfil do navegador e cota; confirme o retorno assíncrono da escrita. | Grave durante o uso; preserve o ID; não dependa de fechamento ou do modo standalone. |
| Migração falhou | Idade do save, resultado `rolledBack`, backups e passos faltantes. | Corrija o caminho da migração com cópia dos dados. Evite escrever por cima antes da recuperação. |
| `APP_ID_MISMATCH`, `DUPLICATE_VERSION`, `VERSION_NOT_MONOTONIC` | Registro de destino e versão ativa no canal. | Preserve o ID e incremente a versão do manifesto quando necessário. |
| `PRIVATE_KEY_EMBEDDED` ou `CI_TOKEN_EMBEDDED` | Arquivo indicado na mensagem. | Mova a credencial para fora do projeto e empacote de novo. Se o pacote já foi enviado ou compartilhado, revogue a credencial. |
| `UV_HANDLE_CLOSING` no Windows após assinar ou enviar | `ogv version`; afeta versões até a 1.1.3. | Execute `ogv update`. A operação pode ter sido concluída: confira com `ogv release verify` antes de repetir. |
| Chave/assinatura não aceita | `keyId`, status da chave, `internalId`, `releaseNumber`, canal e SHA-256. | Use dados do rascunho e do registro da chave; assine o `.ogv` intacto. |
| 401/403 com CI | Expiração, escopo, vínculo com app e papel da conta. | Verifique autorização da operação, regenere credencial quando necessário e trate escopo como parte do contrato. |
| Submissão não aparece na Loja | Rascunho, fila, aprovação, canal e publicação. | Confirme que submeteu os termos, verifique a nota de revisão e o ponteiro ativo. |
| Release agendada atrasada | Timestamp normalizado, fuso e processamento das releases devidas. | Confira o agendador ou o Security Center; salvar um horário não executa a publicação por si só. |
| Download 410 ou erro de hash | Estado da Loja, release publicada, bytes aprovados e cache. | Consulte os metadados atuais; não instale bytes divergentes nem reutilize link de versão revogada. |
| Atualização não oferecida | Canal, coorte, revogação, compatibilidade, validade e sequência de metadados. | Consulte a Central de Atualizações; mantenha a versão atual se inelegível. Para regressão, siga o fluxo de rollback. |
| Studio sem artefato atualizado | Status de execução, erros de build, smoke e edições após a geração. | Corrija o primeiro erro, repita build/smoke e baixe o artefato novo. |

Para investigar um incidente de distribuição, colete a sequência de metadados e a identidade do artefato antes de modificar a release. Consulte [rollback](ROLLBACK_POLICY.md), [atualização](UPDATE_PROTOCOL.md) e [publicação](SECURE_PUBLISHING.md).
