---
name: ogv-security
description: Mantenha sandbox, CSP, permissões e cadeia de confiança do OGV durante desenvolvimento e revisão.
---

## Objetivo

Manter o título funcional dentro do sandbox e a distribuição vinculada ao artefato aprovado.

1. Empacote dependências locais. Use `window.OGV` e o VFS, sem depender de rede, DOM do Shell, tokens, cookies ou caminhos do host.
2. Evite `eval`, `new Function` e HTML não sanitizado. Solicite a menor lista de permissões e trate recusa.
3. Revise alertas e diffs de `entry`, permissões, dependências e schema de saves. Para distribuição assinada, use as APIs/CLI existentes e mantenha a chave privada fora do artefato, logs e prompts.
4. Não reduza o isolamento para corrigir integração. No teste real, verifique comportamento previsto dentro da política.

## Critérios de validação

Artefato e referências locais validados; alertas críticos resolvidos, negação de permissões tratada e cadeia de revisão preservada.

Consulte [Segurança do Runtime](https://chatvespera.vercel.app/ogv/docs?doc=seguranca-e-isolamento).
