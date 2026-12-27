# Um jogo rodando em cinco minutos

Você vai instalar a CLI, criar um jogo a partir de um modelo e abri-lo no mesmo sandbox que o console usa. Não precisa de conta.

## Instale a CLI

Você precisa do [Node.js](https://nodejs.org) 20 ou mais novo.

```bash
npm install -g https://github.com/brnalemusic/ogv-sdk/releases/latest/download/ogv-sdk.tgz
ogv version
```

## Crie o jogo

```bash
ogv init meu-jogo --template platformer --name "Meu Jogo"
```

Há cinco modelos. Todos aceitam teclado, controle e toque, e já salvam o progresso.

| Modelo | O que vem pronto |
| --- | --- |
| `canvas` | Arcade de desviar e coletar, com menu, recorde e dificuldade crescente |
| `platformer` | Plataforma com fases escritas em texto, câmera e pulo ajustado |
| `puzzle` | Quebra-cabeça em grade, com cursor para controle |
| `webgl` | WebGL 2 com shader próprio e recuperação de contexto |
| `app` | Lista de tarefas acessível, para começar um aplicativo |

## Jogue

```bash
ogv dev meu-jogo
```

O navegador abre com o jogo rodando. Troque uma cor em `main.js`, salve e veja o jogo recarregar. Os botões ao lado simulam controle, pausa, volume, permissões e tamanhos de tela.

> [!NOTE]
> Abrir o `index.html` direto no navegador também mostra o jogo, mas sem o console: não há saves, permissões nem as restrições do sandbox. Use `ogv dev` para testar.

## Confira o pacote

```bash
ogv test meu-jogo
```

`OK` significa que o manifesto, as imagens e os arquivos estão certos e que o pacote pode ser gerado.

## Próximo passo

- Para aprender construindo, siga o [tutorial completo](primeiro-jogo.md).
- Para entender as peças, leia [como o OGV funciona](como-funciona.md).
- Para publicar o que você acabou de criar, vá para [enviar um jogo](../publicar/enviar.md).
