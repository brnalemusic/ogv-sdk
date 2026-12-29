# Perguntas frequentes

## Começar

### Preciso pagar?
Não. O SDK é gratuito, com código aberto. O Studio usa créditos do Vespera, mas é opcional.

### Preciso de uma conta para testar?
Não. `ogv init`, `ogv dev`, `ogv test` e `ogv pack` funcionam sem conta. Ela é necessária para enviar.

### Posso vender o meu jogo?
Ainda não. A Loja só aceita jogos gratuitos.

### Preciso usar o kit?
Não. Ele é um arquivo JavaScript opcional. Você pode usar outra biblioteca ou nenhuma.

### Preciso saber TypeScript?
Não. Os modelos são em JavaScript comum. Os tipos existem para quem quiser.

### Do que preciso no computador?
Node.js 20 ou mais novo e um navegador atual.

## Construir

### Posso usar Three.js, Phaser ou PixiJS?
Sim, incluídos no pacote. Veja [bibliotecas](../construir/estrutura-do-projeto.md#bibliotecas).

### E Unity ou Godot?
A exportação para web dessas engines carrega arquivos por URL, o que o console bloqueia. Só funciona com adaptação.

### Posso usar React, Vue ou Svelte?
Sim, com um bundler que gere um único arquivo JavaScript.

### Posso fazer um jogo online?
Não. O jogo não acessa a rede. Partidas no mesmo aparelho, com vários controles, funcionam: `onGamepadAction` informa o `index` de cada um.

### Posso ter um placar mundial?
Não, pelo mesmo motivo. O recorde é local.

### Posso mostrar anúncios ou medir o uso?
Não. O jogo não carrega scripts externos nem envia dados.

### Os saves vão para a nuvem?
Não. Ficam no navegador do jogador.

### O jogador pode levar o progresso para outro computador?
Só se o jogo oferecer, por exemplo mostrando um código que possa ser digitado no outro.

### Quanto posso guardar?
4 MiB por jogo, em até 20 slots.

### Posso usar `localStorage` como reserva?
Não. Ele não existe no sandbox. Fora do console, o kit guarda em memória.

### Qual é o tamanho máximo do pacote?
200 MiB compactado, 600 MiB descompactado e 2.000 arquivos.

### Por que a minha `<img>` não aparece?
O console não serve arquivos por URL. [Veja como carregar](../construir/arquivos-e-audio.md#no-html-e-no-css).

## Chaves

### Para que serve a assinatura?
Para provar que o pacote é seu e que ninguém o alterou.

### Posso usar a minha chave SSH?
Sim, se for Ed25519 e sem senha. `ogv keys import` aceita o arquivo.

### Posso usar a mesma chave em vários jogos?
Sim. Também pode ter uma por jogo, com `ogv keys use <chave> --app <id>`.

### Quantas chaves devo ter?
Uma por pessoa e uma para o CI é um bom começo.

### O Vespera vê a minha chave privada?
Não. A cópia opcional na conta é cifrada no seu computador, com uma senha que não enviamos.

### Perdi a chave. Perdi o jogo?
Não. O jogo pertence à sua conta. [Crie outra chave](../assinar/guardar-e-trocar.md#perdi-a-chave).

### Aposentar ou revogar?
Aposente se só quer parar de usar. Revogue se a chave vazou.

### `ogv login` e chave são a mesma coisa?
Não. O login diz quem está enviando. A chave diz quem fez o pacote.

## Publicar

### Quanto tempo leva a revisão?
Cerca de 10 dias úteis. É uma estimativa, e não há aprovação automática.

### Posso trocar o arquivo depois de enviar?
Enquanto for rascunho, sim, com `--replace`. Depois de submetido, só com uma versão nova ou se a revisão pedir ajustes.

### Posso mudar o nome do jogo?
Sim, em uma versão nova. O `id` é que não pode mudar.

### Posso mudar o `id`?
Não. Outro `id` é outro jogo, sem os saves.

### O código do jogo fica visível?
Sim. É JavaScript, e quem instala pode ler. Não coloque segredos nele.

### Posso publicar só para amigos?
Não há canal privado. Envie o arquivo `.ogv` a eles, para abrir em Modo Dev.

### Posso publicar um jogo feito com IA?
Sim, se você tem direito de distribuir tudo o que está nele. A revisão é a mesma.

### Os jogadores são obrigados a atualizar?
Não, a menos que a equipe do OGV marque a atualização como crítica por segurança.

### Como tiro o jogo da Loja?
O dono pede a retirada na página do app.

## Ajuda

### O que significa um código de erro?
Rode `ogv explain CODIGO` ou veja o [índice](erros.md).

### Onde relato um defeito?
Nas [issues do repositório](https://github.com/brnalemusic/ogv-sdk/issues), com a saída de `ogv doctor --json`.
