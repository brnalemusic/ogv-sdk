# Instalação, atualização e recuperação

O Package Manager do navegador (`lib/ogv/packages/manager.ts`) recebe pacotes importados ou baixados, inspeciona o artefato e grava arquivos e metadados localmente. O download da Loja e a descoberta de atualização são pontos distintos. A instalação de arquivo local usa a validação do pacote e permissões; não equivale a receber uma release aprovada.

## Verificação de uma atualização da Loja

1. Selecione o canal (`stable` por padrão), obtenha ID de coorte local e consulte `GET /api/ogv/store/{id}/metadata?channel=stable&cohortId=…`. A resposta contém `metadata`, `authorityPublicKeys` e, quando solicitado, `rolloutEligibility`.
2. Valide os metadados assinados com a lista de chaves públicas confiáveis da plataforma. `verifySignedDistributionMetadata` confere assinatura e hash, validade temporal e `metadataSequence >= lastSeenSequence` quando existe sequência local. O serviço assina payloads com validade de sete dias desde sua emissão; leitura de um payload existente não estende por si só o prazo.
3. Use a release do ponteiro ativo e examine revogação, compatibilidade de Runtime, rollout, permissões adicionadas/removidas, notas, espaço e eventual classificação de segurança. Um pacote mais antigo requer autorização de rollback quando o fluxo é de atualização gerenciada.
4. Baixe a versão exata selecionada (`versionId` e `channel`) e compare os bytes finais com o `packageSha256` esperado. Valide ZIP, manifesto e CRC-32 das entradas.

`OgvSignedDistributionMetadata` contém payload com identidade, sequência, emissão/expiração, `channels`, `releases`, `authorizedRollbacks`, `revokedReleases` e `revokedKeyIds`, além do material de verificação da autoridade. Uma resposta `200` não elimina a verificação no cliente.

## Transporte e retomada

- `GET /api/ogv/store/{id}/download` entrega bytes de uma versão publicada que ainda está disponível. A resposta indica hash, versão e tamanho.
- `Range: bytes=<início>-` retoma a partir do offset. `206` traz `Content-Range`; um intervalo válido na sintaxe mas fora dos bytes disponíveis pode retornar `416`.
- A retomada oferecida pelo manager usa os chunks parciais mantidos em memória. Fechar a aba ou recarregar o console pode exigir baixar novamente. Não confunda chunk de download com journal de instalação.

## Troca de versão e recuperação

O manager pede encerramento antes de substituir uma sessão ativa, apresenta as permissões quando o fluxo exige confirmação, extrai os arquivos e grava um journal local. A sequência `staging` → `swapping` registra a troca e permite restaurar consistência em uma interrupção. O histórico local registra instalações, updates, rollbacks e recuperações.

Saves têm namespace distinto dos arquivos da versão. Uma atualização normalmente preserva saves; atualizar a versão do aplicativo não executa automaticamente um script de migração. Planeje [migração de dados](SAVE_MIGRATION.md) antes de liberar o título.

## Preferências, offline e revogação

O usuário gerencia canal, histórico e atualização manual/automática pela Biblioteca e Downloads. Mudar para `alpha`/`beta` exige opt-in no fluxo normal do console. Rollout decide se o cliente recebe a atualização; dispositivos fora da coorte mantêm sua versão instalada.

Ao reconectar, o console consulta metadados e aplica novas sinalizações de revogação. Um cliente totalmente offline não conhece uma revogação nova e não pode receber um comando remoto de remoção. Expirar metadados impede confiar naquele payload para atualizar, mas não implica que todo app instalado seja encerrado automaticamente.

Veja [canais](RELEASE_CHANNELS.md), [rollout](ROLLOUT_POLICY.md), [rollback](ROLLBACK_POLICY.md) e [API HTTP](HTTP_API.md).
