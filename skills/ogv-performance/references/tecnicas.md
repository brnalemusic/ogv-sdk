# Técnicas de desempenho

Aplique uma por vez e meça antes e depois. Cada trecho é independente.

## Cenário fixo em uma camada

Desenhe uma vez, copie a cada quadro. Vale para mapas, fundos e grades.

```js
function createLayer(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width * 2; // nítido em telas densas
  canvas.height = height * 2;
  const ctx = canvas.getContext('2d');
  ctx.scale(2, 2);
  draw(ctx);
  return { draw: (target, x = 0, y = 0) => target.drawImage(canvas, x, y, width, height) };
}
```

Crie em `enter`, nunca em `render`. Se um bloco do mapa mudar, crie a camada de novo só nesse momento.

## Reaproveitar objetos

Criar centenas de partículas por segundo provoca pausas da coleta de lixo.

```js
function createPool(size, create) {
  const items = Array.from({ length: size }, () => ({ ...create(), active: false }));
  let next = 0;
  return {
    items,
    /** Reusa o mais antigo quando todos estão ocupados. */
    spawn(values) {
      const item = items[next];
      next = (next + 1) % size;
      return Object.assign(item, values, { active: true });
    },
    each(run) {
      for (const item of items) if (item.active) run(item);
    },
  };
}
```

Desative com `item.active = false`. O tamanho fixo também é o limite de quantos aparecem.

## Colisão com muitos objetos

Comparar todos com todos cresce ao quadrado: 500 objetos são 125 mil pares por passo. A grade compara só os próximos.

```js
function createSpatialGrid(cellSize) {
  const cells = new Map();
  const key = (column, row) => column * 73856093 + row;
  return {
    clear: () => cells.clear(),
    insert(item) {
      const id = key(Math.floor(item.x / cellSize), Math.floor(item.y / cellSize));
      const cell = cells.get(id);
      if (cell) cell.push(item);
      else cells.set(id, [item]);
    },
    /** Itens nas nove casas em volta do ponto. */
    near(x, y) {
      const column = Math.floor(x / cellSize);
      const row = Math.floor(y / cellSize);
      const found = [];
      for (let dx = -1; dx <= 1; dx += 1) {
        for (let dy = -1; dy <= 1; dy += 1) found.push(...(cells.get(key(column + dx, row + dy)) ?? []));
      }
      return found;
    },
  };
}
```

`cellSize` precisa ser pelo menos a soma dos dois maiores raios. A cada passo: `clear()`, `insert` de todos, depois `near` para cada um.

## Só o que aparece

```js
const visible = (item, camera, width, height, margin = 40) =>
  item.x > camera.x - margin && item.x < camera.x + width + margin && item.y > camera.y - margin && item.y < camera.y + height + margin;
```

Em um mapa de blocos, calcule a primeira e a última coluna visíveis e percorra só esse intervalo.

## Medir dentro do jogo

```js
const frameTimes = [];

function measure(run) {
  const start = performance.now();
  run();
  frameTimes.push(performance.now() - start);
  if (frameTimes.length < 300) return null;
  const sorted = frameTimes.splice(0).sort((a, b) => a - b);
  return { median: sorted[150], worst: sorted[297] };
}
```

O valor `worst` (percentil 99) é o que o jogador sente. Remova a medição antes de publicar.
