# Open Gaming Vespera Software Development Kit

Leia no site, com busca e exemplos copiáveis: [chatvespera.vercel.app/ogv/docs](https://chatvespera.vercel.app/ogv/docs).

Novo por aqui? Comece por [um jogo rodando em cinco minutos](comecar/cinco-minutos.md). Com um erro na tela? Vá para [solução de problemas](referencia/solucao-de-problemas.md).

<!-- indice -->

## Começar

- [Um jogo rodando em cinco minutos](comecar/cinco-minutos.md): Instale a CLI, escolha um modelo e jogue no sandbox do console.
- [Como o OGV funciona](comecar/como-funciona.md): O pacote, o console, a conta e o que cada parte faz.
- [Tutorial: do init à Loja](comecar/primeiro-jogo.md): Construa um jogo completo em sete partes e envie para revisão.
- [Criar com agentes e no Studio](comecar/com-agentes.md): Instale as skills no seu agente ou use o OGV Studio no navegador.
- [Migrar da versão 1 para a 2](comecar/migrar-para-2.md): O que muda nos comandos, nas chaves e nos testes.

## Construir

- [Estrutura do projeto](construir/estrutura-do-projeto.md): Arquivos, scripts, bibliotecas, bundlers e o que entra no pacote.
- [Início, pausa e saída](construir/ciclo-de-vida.md): Quando chamar ready() e como parar o jogo sem perder nada.
- [Teclado, controle e toque](construir/entrada.md): As mesmas ações em qualquer dispositivo, e o teclado virtual.
- [Salvar progresso](construir/saves.md): Slots, versões de save, migração e backup.
- [Imagens, dados e áudio](construir/arquivos-e-audio.md): Como ler arquivos do pacote e tocar som dentro do console.
- [Tela e acessibilidade](construir/tela-e-acessibilidade.md): Celular, TV, áreas seguras, tela cheia e movimento reduzido.
- [Desempenho](construir/desempenho.md): Meça primeiro e corte o que mais pesa.
- [Aplicativos](construir/aplicativos.md): Editores, calculadoras e utilitários no mesmo formato.

## Kit

- [Primeiros passos com o kit](kit/primeiros-passos.md): Inclua o arquivo, crie um jogo e entenda as cenas.
- [Entrada, arquivos e saves no kit](kit/entrada-e-recursos.md): Ações, botões na tela, carregamento, som e progresso.
- [Receitas](kit/receitas.md): Colisão, câmera, partículas, inimigos, menu, placar, som e dificuldade.
- [API do kit](kit/api.md): Todas as funções, com parâmetros e retorno.

## Testar

- [Testar com ogv dev](testar/ogv-dev.md): O sandbox do console com recarga e um jogador simulado.
- [Testes automáticos](testar/testes-automaticos.md): Rode a sessão real do console em Node, sem navegador.
- [Lista antes de publicar](testar/antes-de-publicar.md): O que conferir, em qual dispositivo e com qual ferramenta.

## Assinar

- [Chaves de assinatura](assinar/chaves.md): Crie, importe, registre e use qualquer chave Ed25519.
- [Guardar, trocar e revogar chaves](assinar/guardar-e-trocar.md): Cópia de segurança, troca planejada, perda e vazamento.

## Publicar

- [Enviar um jogo](publicar/enviar.md): Um comando na CLI, ou o Portal pelo navegador.
- [Imagens da Loja](publicar/imagens-da-loja.md): Ícone, capa, banner e capturas: tamanhos e composição.
- [Revisão](publicar/revisao.md): O que acontece depois do envio e como responder a um pedido de ajuste.
- [Publicar pelo CI](publicar/ci-cd.md): Pipeline com token restrito e chave no cofre.

## Operar

- [Versões e identidade](operar/versoes.md): Qual número usar e o que nunca pode mudar.
- [Canais e distribuição gradual](operar/canais-e-distribuicao.md): Beta, alpha, promoção e porcentagens.
- [Voltar uma versão ou revogar](operar/voltar-e-revogar.md): O que fazer quando uma versão quebra ou é insegura.
- [Equipe, tokens e transferência](operar/equipe-e-tokens.md): Papéis, acessos de automação e troca de dono.

## Referência

- [window.OGV](referencia/sdk.md): Os 11 módulos da API do console, com permissões e retornos.
- [Comandos da CLI](referencia/cli.md): Todos os comandos, opções e variáveis de ambiente.
- [Manifesto e formato .ogv](referencia/manifesto-e-formato.md): Campos, limites e regras do pacote.
- [Sandbox e permissões](referencia/seguranca.md): O que o console bloqueia e como as permissões funcionam.
- [API HTTP](referencia/api-http.md): Rotas da Loja, do Developer Center e do Studio.
- [Índice de erros](referencia/erros.md): Causa e correção de cada código.
- [Solução de problemas](referencia/solucao-de-problemas.md): Comece pelo sintoma e chegue à correção.
- [Perguntas frequentes](referencia/perguntas-frequentes.md): Respostas curtas sobre o SDK, chaves, envio e Loja.

<!-- /indice -->

Este índice e o [índice de erros](referencia/erros.md) são gerados por `npm run docs`. A ordem das páginas fica em `index.json`.
