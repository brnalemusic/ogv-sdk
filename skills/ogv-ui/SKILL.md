---
name: ogv-ui
description: Projete menus, HUDs e telas de aplicativos OGV legíveis com controle, toque e teclado.
---

## Objetivo

Entregar UI navegável no console, em telas pequenas e à distância.

1. Dê foco visível a elementos semânticos, associe labels e indique ações de confirmar/voltar. Preserve posição do foco ao trocar método de entrada.
2. Trate viewports estreitas, safe area e orientações anunciadas. Use alvos confortáveis para toque e glifos coerentes com entrada ativa.
3. Torne estados vazio, carregando, erro e pausa distinguíveis. Respeite redução de movimento via CSS e SDK.
4. Empacote fontes e ícones de UI localmente. Para mídia da Loja, siga `ogv-media`: os campos obrigatórios exigem PNG.

## Critérios de validação

Fluxo legível e completável em viewport móvel e desktop/TV, inclusive com teclado e controle sem mouse.

Consulte [Entrada](https://chatvespera.vercel.app/ogv/docs?doc=entrada-e-teclado-virtual) e [Aplicativos](https://chatvespera.vercel.app/ogv/docs?doc=primeiro-app).
