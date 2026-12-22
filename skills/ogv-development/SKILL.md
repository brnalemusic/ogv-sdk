---
name: ogv-development
description: Inicie ou estruture um jogo ou aplicativo Open Gaming Vespera, do manifesto ao primeiro pacote.
---

## Objetivo

Entregar um `.ogv` executável. Use ao criar um projeto ou definir a arquitetura.

1. Use `ogv init <dir> --id <id> --type game|application` em pasta nova. Preserve `manifest.id` em atualizações.
2. Mantenha `schemaVersion: 1`, `entry` HTML e recursos locais. `minRuntimeVersion` não é a versão npm do SDK.
3. Declare entradas, orientações e permissões que o título realmente suporta. Inclua os três PNGs obrigatórios em `assets/`.
4. Renderize uma interface utilizável e chame `window.OGV.lifecycle.ready()` no Runtime. Trate pausa, retomada e ausência de permissão.

## Critérios de validação

`validate`, `test`, `pack` e `inspect` aprovados; abra o arquivo final no console. No Studio, rode `build_and_pack` e `run_smoke_tests` depois da última edição.

Consulte [Primeiro pacote](https://chatvespera.vercel.app/ogv/docs?doc=quickstart) ou carregue `ogv-game-development` / `ogv-application-development` conforme o tipo.
