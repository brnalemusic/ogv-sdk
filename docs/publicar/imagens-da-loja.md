# Imagens da Loja

As imagens vão dentro do pacote, em `assets/`, e são declaradas no manifesto. Todas são **PNG**.

| Campo do manifesto | Obrigatória | Proporção | Ideal |
| --- | --- | --- | --- |
| `icons.default` | Sim | 1:1 | 512 × 512 |
| `covers.landscape` | Sim | 16:9 | 1280 × 720 |
| `covers.banner` | Sim | 21:9 | 1680 × 720 |
| `covers.portrait` | Não | 3:4 | 720 × 960 |
| `icons.maskable` | Não | 1:1 | 512 × 512 |
| `screenshots` | Não | 16:9 | 1280 × 720 |

`ogv media check` mostra o tamanho aceito e o que está fora em cada uma.

## Gere os tamanhos

A partir de uma arte de pelo menos 1680 × 720:

```bash
ogv media resize arte.png meu-jogo --force
ogv media check meu-jogo
```

O corte é central, e o manifesto é atualizado. Se o ícone precisar de outro enquadramento, use uma arte própria:

```bash
ogv media resize icone.png meu-jogo --slot icon --force
```

`ogv media generate` cria imagens abstratas provisórias. Elas passam na validação, mas troque-as antes de publicar.

## O que funciona

- **Ícone:** um símbolo só, reconhecível com 64 px, longe das bordas.
- **Capa:** o momento que melhor explica o jogo.
- **Banner:** deixe o lado esquerdo calmo. O console põe o nome e os botões ali.
- **Capturas:** o jogo de verdade, em situações diferentes. Sem painéis de depuração nem dados pessoais.

Evite texto dentro das imagens: ele some nos tamanhos menores, e o console já mostra o nome.

## Erros comuns

- **Renomear `.jpg` para `.png` não converte.** O conteúdo é conferido.
- **Esticar a capa para virar banner** deforma a arte. Recorte.
- **Usar uma imagem de outra pessoa** sem licença pode reprovar o jogo na revisão.
- **Trocar a imagem depois de publicar** exige uma versão nova, porque ela faz parte do pacote.
