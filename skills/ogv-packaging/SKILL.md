---
name: ogv-packaging
description: Valide, empacote e inspecione ZIPs .ogv com a CLI oficial ou a API de formato.
---

## Objetivo

Gerar o artefato instalado e revisado a partir de uma árvore de distribuição limpa.

1. Empacote a pasta com `manifest.json` na raiz, HTML, assets locais e os PNGs declarados. Remova segredos, temporários e saídas de outros builds da entrada.
2. Bundling/transpilação vêm antes de `ogv pack`. Use caminhos relativos seguros; evite depender de resolução de módulos via servidor.
3. Rode `ogv validate <dir>`, `ogv test <dir>`, `ogv pack <dir> --out <arquivo.ogv>` e `ogv inspect <arquivo.ogv>`. No Studio, use as ferramentas equivalentes.
4. Registre versão e SHA-256 do arquivo final e preserve seus bytes entre teste, assinatura e entrega.

Guarde chaves e tokens fora da pasta do projeto. `PRIVATE_KEY_EMBEDDED` e `CI_TOKEN_EMBEDDED` bloqueiam o pacote: mova a credencial, sem contornar a verificação, e avise o usuário para revogá-la se o pacote já saiu da máquina. Exclua arquivos de trabalho com `.ogvignore`.

## Critérios de validação

Inspeção válida, tamanho/compatibilidade corretos, mídia completa e alertas críticos tratados.

Consulte [Formato](https://chatvespera.vercel.app/ogv/docs?doc=formato-ogv) e [CLI](https://chatvespera.vercel.app/ogv/docs?doc=referencia-da-cli).
