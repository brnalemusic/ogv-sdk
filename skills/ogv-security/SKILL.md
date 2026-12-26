---
name: ogv-security
description: Mantenha sandbox, CSP, permissões e cadeia de confiança do OGV durante desenvolvimento e revisão.
---

## Objetivo

Manter o título funcional dentro do sandbox e a distribuição vinculada ao artefato aprovado.

1. Empacote dependências locais. Use `window.OGV` e o VFS, sem depender de rede, DOM do Shell, tokens, cookies ou caminhos do host.
2. Evite `eval`, `new Function` e HTML não sanitizado. Solicite a menor lista de permissões e trate recusa.
3. Revise alertas e diffs de `entry`, permissões, dependências e schema de saves. Para distribuição assinada, use as APIs/CLI existentes e mantenha a chave privada fora do artefato, logs e prompts.
   Gere a chave em pasta isolada com `release keygen --public-out`, registre apenas a parte pública no Portal e não reutilize arquivos de chave fora de seu escopo. Forneça segredos por `OGV_TOKEN` / `OGV_SIGNING_KEY` no cofre do CI, use HTTPS, não redirecione credenciais e nunca faça commit do arquivo privado. Se o CLI identificar conteúdo da chave/token no pacote, descarte o artefato e reempacote; não force upload.
   Verifique a assinatura com `ogv release verify <arquivo.ogv> --app <appId> --version-id <versionId> --fingerprint <sha256-confiável> --json` sem a chave privada. Um resultado válido confirma integridade e chave esperada, não aprovação ou revogação da chave. Não confie apenas no fingerprint informado pelo próprio artefato.
4. Não reduza o isolamento para corrigir integração. No teste real, verifique comportamento previsto dentro da política.

Guarde chaves e tokens fora da pasta do projeto. `PRIVATE_KEY_EMBEDDED` e `CI_TOKEN_EMBEDDED` bloqueiam o pacote: mova a credencial, sem contornar a verificação, e avise o usuário para revogá-la se o pacote já saiu da máquina. Exclua arquivos de trabalho com `.ogvignore`.

## Critérios de validação

Artefato e referências locais validados; alertas críticos resolvidos, negação de permissões tratada e cadeia de revisão preservada.

Consulte [Segurança do Runtime](https://chatvespera.vercel.app/ogv/docs?doc=seguranca-e-isolamento).
