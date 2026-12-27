# Imagens, dados e áudio

Os arquivos do pacote não têm URL. O console os entrega ao jogo quando a sessão conecta, e você os pede pelo caminho. O [carregador do kit](https://chatvespera.vercel.app/ogv/docs/kit/entrada-e-recursos#carregar-arquivos) faz isso por você.

## Espere a conexão

`getAssetUrl` e `readAsset` devolvem `null` até o console conectar. Aguarde qualquer chamada antes:

```js
async function loadImage(path) {
  await window.OGV.system.getInfo();
  const url = window.OGV.system.getAssetUrl(path);
  if (!url) throw new Error(`Arquivo não encontrado: ${path}`);
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}
```

O caminho parte da raiz do projeto, com maiúsculas e minúsculas exatas: `assets/hero.png`.

A URL vale só para a sessão atual. Não a guarde em saves.

## Dados

```js
async function loadLevel(path) {
  await window.OGV.system.getInfo();
  const bytes = await window.OGV.system.readAsset(path);
  if (!bytes) throw new Error(`Arquivo não encontrado: ${path}`);
  return JSON.parse(new TextDecoder().decode(bytes));
}
```

Dados pequenos podem ir direto em um arquivo `.js`, sem carregamento nenhum.

## No HTML e no CSS

Uma imagem declarada no HTML não aparece. Defina o endereço pelo código:

```js
async function fillImages() {
  await window.OGV.system.getInfo();
  for (const image of document.querySelectorAll('img[data-src]')) {
    image.src = window.OGV.system.getAssetUrl(image.dataset.src) ?? '';
  }
}
```

Para fundos e ícones do CSS, use gradientes, SVG embutido (`data:`) ou defina uma variável com a URL.

## Fontes

```js
async function loadFont(name, path) {
  await window.OGV.system.getInfo();
  const bytes = await window.OGV.system.readAsset(path);
  const font = new FontFace(name, bytes);
  document.fonts.add(await font.load());
}
```

Confira se a licença permite distribuir a fonte com o jogo.

## Áudio

Três regras valem para todo jogo:

1. **O som começa depois de um gesto.** O navegador bloqueia antes disso.
2. **O volume é do console.** Multiplique o seu por `OGV.audio.getVolume()` e respeite `isMuted()`.
3. **Pausa é silêncio.** Suspenda o contexto em `onPause`.

```js
const audio = new AudioContext();
const master = audio.createGain();
master.connect(audio.destination);

const applyVolume = () => {
  const ogv = window.OGV;
  master.gain.value = ogv?.audio.isMuted() ? 0 : (ogv?.audio.getVolume() ?? 1);
};

applyVolume();
window.OGV?.audio.onVolumeChange(applyVolume);
window.OGV?.lifecycle.onPause(() => audio.suspend());
window.OGV?.lifecycle.onResume(() => audio.resume());
window.addEventListener('pointerdown', () => audio.resume(), { once: true });
```

`createAudio`, do kit, é exatamente isso, com carregamento e efeitos sintetizados.

### Formatos

MP3 toca em todos os navegadores. Ogg Vorbis não toca em versões antigas do Safari. Para efeitos curtos, prefira arquivos mono.
