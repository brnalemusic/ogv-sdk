---
name: ogv-media
version: "0.3.1-beta"
description: Como gerar, dimensionar, validar e empacotar automaticamente imagens PNG obrigatórias da Loja (ícone 1:1, capa 16:9, banner 21:9 e screenshots 16:9) usando IA generativa ou geração/captura programática.
triggers: [imagem, imagens, png, icone, icon, capa, cover, banner, screenshot, screenshots, aspect-ratio, arte, midia, media, assets, gerar-imagem, ia, playwright, pillow, canvas]
---

# Skill: `ogv-media`

## Objetivo
Produzir e validar automaticamente os ativos visuais PNG obrigatórios de qualquer jogo ou aplicativo `.ogv` — **com qualidade de loja**, nas proporções exatas exigidas pelo OGV Studio, pela CLI `ogv` e pela API de upload da OGV Store.

## Condições de utilização
Use sempre que:
- Criar um novo jogo ou aplicativo `.ogv` (antes de `ogv pack` ou envio à loja).
- Atualizar um jogo existente que ainda não possui `assets/icon.png`, `assets/cover.png` ou `assets/banner.png`.
- Um upload ou `ogv validate` / `ogv test` falhar por imagem ausente, corrompida ou fora do aspect-ratio.

## Especificação obrigatória (PNG real em `assets/`)

| Slot | Campo no `manifest.json` | Caminho padrão | Obrigatório | Aspect-ratio (tol.) | Mínimo | Recomendado | Máximo / Peso |
|------|----------------------------|----------------|-------------|---------------------|--------|-------------|---------------|
| Ícone | `icons.default` | `assets/icon.png` | **Sim** | `1:1` (±2%) | `256×256` | **`512×512`** | `2048×2048` · 2 MiB |
| Capa horizontal | `covers.landscape` | `assets/cover.png` | **Sim** | `16:9` (±3%) | `640×360` | **`1280×720`** | `3840×2160` · 5 MiB |
| Banner panorâmico | `covers.banner` | `assets/banner.png` | **Sim** | `21:9` (±3%) | `1050×450` | **`1680×720`** | `3840×1646` · 5 MiB |
| Ícone maskable | `icons.maskable` | `assets/icon-maskable.png` | Não | `1:1` (±2%) | `256×256` | `512×512` | `2048×2048` · 2 MiB |
| Capa vertical | `covers.portrait` | `assets/cover-portrait.png` | Não | `3:4` (±3%) | `480×640` | `900×1200` | `2160×2880` · 5 MiB |
| Capturas (até 10) | `screenshots[i]` | `assets/screenshot-1.png` | Não | `16:9` (±3%) | `640×360` | `1280×720` | `3840×2160` · 5 MiB |

```json
{
  "icons": { "default": "assets/icon.png" },
  "covers": {
    "landscape": "assets/cover.png",
    "banner": "assets/banner.png"
  },
  "screenshots": ["assets/screenshot-1.png"]
}
```

## Instruções (escolha a melhor estratégia)

### Estratégia A — IA de geração de imagens (recomendado para arte de loja)
Use quando o ambiente oferecer ferramenta ou subagente de geração de imagens (ex.: Nano Banana, Imagen, DALL-E, Flux, etc.):
1. **Defina uma direção de arte única** para o título (paleta, clima, estilo: ex. minimalista geométrico, neon orgânico, retrô-futurista quente) e reutilize os mesmos descritores nos 3 prompts para manter coesão visual.
2. **Proíba texto embaralhado no prompt** (`"no text, no watermark, no logos, no UI overlays"`), pois a OGV Store já exibe o título do jogo sobre o banner/capa.
3. **Peça proporções compatíveis:**
   - **Ícone (`icon.png`):** `1:1` — foco central limpo, bordas com respiro (safe zone de ~15%), legível mesmo em `36×36 px`.
   - **Capa (`cover.png`):** `16:9` — cena icônica com boa leitura em cards pequenos e contraste equilibrado.
   - **Banner (`banner.png`):** `21:9` (ou ultra-wide) — composição panorâmica com **área calma à esquerda** (onde a interface do console posiciona título e botões!) e ação/destaque principal à direita.
4. **Normalize para PNG exato** (muitas IAs devolvem JPEG/WebP ou proporção aproximada, ex. `16:9` em vez de `21:9`): converta, recorte centralizado (cover-crop) e redimensione com filtro de alta qualidade (Lanczos) para `512×512`, `1280×720` e `1680×720` em **PNG real**.

### Estratégia B — Capturas / prints programáticas do app real
Ideal para `screenshots[]` e aplicativos utilitários (calculadora, notas, diagnóstico):
1. Renderize `index.html` localmente em viewport `1280×720` (`deviceScaleFactor: 1`).
2. Aguarde a inicialização visual e capture PNG real (ex.: Playwright `page.screenshot({ path: 'assets/screenshot-1.png', type: 'png' })`).
3. Para `cover.png`, use captura limpa da tela principal ou composição `1280×720` com moldura estilizada em fundo coerente.
4. Para `banner.png`, componha em canvas/Pillow `1680×720` com o elemento principal à direita e gradiente limpo à esquerda.

### Estratégia C — Geração procedural em código (fallback zero-dependências)
Quando não houver IA de imagens nem browser headless:
- No SDK/Node: use `createProceduralOgvPng({ kind: 'icon' | 'cover' | 'banner', seed, title })` de `@brnalemusic/ogv-sdk/format`.
- Para artes mais ricas em Python: gere em **Pillow (`PIL`)** usando gradientes radiais, formas vetoriais anti-aliased (supersampling `2×` + Lanczos) e paletas harmoniosas.

## APIs disponíveis
- `@brnalemusic/ogv-sdk/format`: `OGV_MEDIA_SPECS`, `parsePngInfo`, `validateOgvMediaPath`, `validateOgvMediaPng`, `createProceduralOgvPng`.
- CLI: `ogv validate <pasta>`, `ogv test <pasta>`, `ogv pack <pasta> --out <arquivo.ogv>`, `ogv inspect <arquivo.ogv>`.

## Exemplos executáveis

### Normalizar imagens geradas por IA para PNG exato (Python + Pillow)
```python
from pathlib import Path
from PIL import Image, ImageOps

def export_ogv_png(src: str, dst: str, size: tuple[int, int], centering=(0.5, 0.5)):
    img = Image.open(src).convert("RGBA")
    fitted = ImageOps.fit(img, size, method=Image.Resampling.LANCZOS, centering=centering)
    Path(dst).parent.mkdir(parents=True, exist_ok=True)
    fitted.save(dst, format="PNG", optimize=True)

export_ogv_png("raw_icon.png",   "assets/icon.png",   (512, 512))
export_ogv_png("raw_cover.png",  "assets/cover.png",  (1280, 720))
# Para banner, priorize ligeiramente o lado direito para deixar respiro ao título na esquerda:
export_ogv_png("raw_banner.png", "assets/banner.png", (1680, 720), centering=(0.65, 0.5))
```

### Gerar fallback procedural com o SDK real (Node.js)
```js
import fs from 'node:fs/promises';
import { createProceduralOgvPng } from '@brnalemusic/ogv-sdk/format';

await fs.mkdir('assets', { recursive: true });
await fs.writeFile('assets/icon.png', createProceduralOgvPng({ kind: 'icon', title: 'Meu Jogo' }));
await fs.writeFile('assets/cover.png', createProceduralOgvPng({ kind: 'cover', title: 'Meu Jogo' }));
await fs.writeFile('assets/banner.png', createProceduralOgvPng({ kind: 'banner', title: 'Meu Jogo' }));
```

### Validar com a CLI real
```bash
ogv validate ./meu-jogo
ogv test ./meu-jogo
ogv pack ./meu-jogo --out ./dist/meu-jogo-0.1.0.ogv
ogv inspect ./dist/meu-jogo-0.1.0.ogv
```

## Restrições
- Nunca use `.svg`, `.jpg`, `.jpeg` ou `.webp` nos campos obrigatórios (`icons.default`, `covers.landscape`, `covers.banner`).
- Nunca renomeie um JPEG/SVG para `.png` — o inspetor valida os bytes reais (assinatura `89 50 4E 47 0D 0A 1A 0A`, `IHDR`, `IDAT`, `IEND`).
- Todas as imagens devem estar **dentro de `assets/`**, com caminhos relativos simples (sem `..` nem `/` inicial).
- Respeite as dimensões mínimas/máximas e o limite de peso (2 MiB ícone / 5 MiB capa, banner e screenshots).

## Erros comuns
- **Aspect-ratio inválido no banner:** enviar uma imagem `16:9` como `banner.png` (`21:9`). Use `ImageOps.fit(..., (1680, 720))` para recortar corretamente.
- **Texto ilegível gerado por IA:** inclua sempre `"no text, no typography, no watermark"` nos prompts.
- **Esquecer `covers.banner` no `manifest.json`:** o campo é obrigatório em toda nova validação/upload.
- **Área esquerda poluída no banner:** a Home e o Destaque da Loja sobrepõem título, ícone e botões na esquerda do banner.

## Critérios de validação
- `ogv validate <pasta>` sem erros de mídia.
- `ogv test <pasta>` com check `store-media` em `PASS`.
- `ogv inspect <arquivo.ogv>` retornando `valid: true` e `mediaReport` preenchido com `icon`, `cover` e `banner`.

## Referências
- `docs/OGV_FORMAT_SPEC.md`
- `skills/ogv-packaging/SKILL.md`
- `skills/ogv-publishing/SKILL.md`
