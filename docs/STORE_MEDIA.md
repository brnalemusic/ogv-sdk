# Imagens e assets da OGV Store

O artefato é a fonte das imagens da listagem. Declare cada PNG no manifesto e inclua o arquivo correspondente dentro de `assets/`. Os nomes do scaffold são convenções; o slot é determinado pelo campo do manifesto.

| Slot do manifesto | Obrigatório | Proporção | Mínimo | Recomendado | Máximo | Peso máx. |
| --- | --- | --- | --- | --- | --- | --- |
| `icons.default` | Sim | 1:1 ±2% | 256×256 | 512×512 | 2048×2048 | 2 MiB |
| `icons.maskable` | Não | 1:1 ±2% | 256×256 | 512×512 | 2048×2048 | 2 MiB |
| `covers.landscape` | Sim | 16:9 ±3% | 640×360 | 1280×720 | 3840×2160 | 5 MiB |
| `covers.banner` | Sim | 21:9 ±3% | 1050×450 | 1680×720 | 3840×1646 | 5 MiB |
| `covers.portrait` | Não | 3:4 ±3% | 480×640 | 720×960 | 2160×2880 | 5 MiB |
| `screenshots[i]` | Não | 16:9 ±3% | 640×360 | 1280×720 | 3840×2160 | 5 MiB |

O inspetor verifica o caminho, os bytes PNG, a estrutura de chunks, dimensões, proporção e peso. Renomear JPEG, WebP ou SVG para `.png` não converte o arquivo. As dez primeiras capturas do manifesto são processadas.

## Composição recomendada

- **Ícone:** símbolo simples, centralizado, com contraste e legibilidade no menor card. Reserve margem para recortes.
- **Capa:** destaque uma ação ou elemento principal que continue legível em tamanho reduzido.
- **Banner:** deixe respiro à esquerda para nome e ações do console; não dependa de texto embutido na imagem.
- **Capturas:** mostre o título real em operação. Capture após a interface estar pronta e evite dados pessoais, estados vazios acidentais e sobreposição de debug.

Ao exportar de editor ou gerador de imagens, recorte proporcionalmente para a resolução de destino e só então exporte em PNG. Evite esticar um banner de 16:9 para 21:9. Para conteúdo de terceiros, confirme direitos de distribuição antes de publicar.

## Placeholder reproduzível (Node.js)

Após instalar o pacote ESM, salve este script fora da pasta que será empacotada e execute-o a partir da raiz do projeto. Ele cria ou substitui a mídia padrão.

```js
import { mkdir, writeFile } from 'node:fs/promises';
import { createProceduralOgvPng } from '@brnalemusic/ogv-sdk/format';

await mkdir('assets', { recursive: true });
for (const kind of ['icon', 'cover', 'banner']) {
  await writeFile(
    `assets/${kind}.png`,
    createProceduralOgvPng({ kind, seed: 'meu-jogo', accentHex: '#38bdf8' }),
  );
}
```

No Studio, a ferramenta correspondente é `generate_procedural_asset`. A CLI `ogv init` já gera os três PNGs do scaffold.

## Validação e entrega

1. `ogv validate <pasta>` valida o manifesto e cada imagem referenciada.
2. `ogv test <pasta>` deve passar em `store-media`.
3. `ogv inspect <arquivo.ogv>` deve apresentar as imagens corretas no `mediaReport`.
4. Verifique a aparência na Biblioteca, no destaque e na Loja depois que a versão for publicada. Uma imagem diferente no disco não modifica a mídia de um artefato já aprovado.
