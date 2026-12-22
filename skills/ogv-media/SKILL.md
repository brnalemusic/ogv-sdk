---
name: ogv-media
description: Crie e valide PNGs de ícone, capa, banner e capturas para a OGV Store.
---

## Objetivo

Entregar mídia coerente e válida dentro do `.ogv`.

1. Exporte PNG real em `assets/`: `icons.default` 1:1 (512×512), `covers.landscape` 16:9 (1280×720) e `covers.banner` 21:9 (1680×720), nas dimensões recomendadas.
2. Mantenha composição legível em cards e respiro no banner para o texto do console. Para capturas, use o título real em execução; não estique imagens para ajustar o aspecto.
3. Para placeholder, use `generate_procedural_asset` no Studio ou `createProceduralOgvPng({ kind, seed })` do SDK. O caminho final deve coincidir com o manifesto.

## Critérios de validação

`ogv test` passa em `store-media` e `ogv inspect` mostra os três slots no `mediaReport`. Confira a mídia no console.

Consulte [Imagens da Loja](https://chatvespera.vercel.app/ogv/docs?doc=imagens-e-assets-da-loja) para tolerâncias, pesos e slots opcionais.
