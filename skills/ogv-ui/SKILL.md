---
name: ogv-ui
version: "0.1.0-beta"
description: Direção visual minimalista e responsiva coerente com a estética Vespera e OGV.
triggers: [ui, css, visual, tema, layout, responsivo, animacao, minimalista]
---

# Skill: `ogv-ui`

## Objetivo
Projetar interfaces OGV minimalistas, escuras/neutras, legíveis e responsivas em desktop e mobile.

## Condições de utilização
Use ao desenhar HUDs, menus de jogos, telas de aplicativos, ícones e capas.

## Instruções
1. Prefira fundo profundo `#09090B`, texto principal `#F4F4F6`, secundário `#A1A1AA` e acento sutil `#38BDF8` / `#0A5598`.
2. Mantenha espaçamento generoso, hierarquia tipográfica clara e poucas bordas.
3. Respeite `viewport-fit=cover` e `OGV.display.getSafeArea()` em mobile.
4. Anime apenas `transform` e `opacity`, respeitando `OGV.display.isReducedMotion()`.
5. Ícone SVG em `1:1` (`256x256`) e capa `16:9` (`1280x720`) com ótima legibilidade.

## APIs disponíveis
- `OGV.display.getViewport()`
- `OGV.display.getSafeArea()`
- `OGV.display.isReducedMotion()`

## Exemplos executáveis
```css
:root { --bg: #09090b; --fg: #f4f4f6; --muted: #a1a1aa; --accent: #38bdf8; }
body { background: var(--bg); color: var(--fg); margin: 0; font-family: ui-monospace, monospace; }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }
```

## Restrições
- Não carregue Google Fonts externas (bloqueadas por `default-src 'none'`).
- Evite glassmorphism exagerado, excesso de sombras ou caixas aninhadas.

## Erros comuns
- Texto pequeno demais para uso em TV/controle.
- Overflow horizontal em telas de 360px.

## Critérios de validação
- Legível em 360×640 e 1280×720 sem scroll indesejado.

## Referências
- `docs/ogv/GETTING_STARTED.md`
