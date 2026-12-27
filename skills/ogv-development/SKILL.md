---
name: ogv-development
description: Ponto de partida para criar ou retomar um jogo ou aplicativo do Open Gaming Vespera (.ogv). Use ao iniciar um projeto, escolher o modelo, escrever o manifest.json, entender o que funciona dentro do console ou decidir qual outra skill ogv-* carregar.
---

# Começar um projeto OGV

Um título OGV é uma página HTML com um `manifest.json`, empacotada em `.ogv` e aberta em um sandbox **sem rede**. O console entrega a API `window.OGV`. O kit `vendor/ogv-kit.js` cuida do que todo jogo repete.

## Quando usar

- Criar um projeto, ou entender um que já existe.
- Dúvida sobre estrutura, manifesto ou o que o console bloqueia.

Já sabe o que falta? Vá direto:

| Tarefa | Skill |
| --- | --- |
| Construir um jogo | `ogv-game-development`, com `ogv-kit` |
| Sistema pronto: pulo, ondas, grade, menu | `ogv-game-recipes` |
| Construir um aplicativo | `ogv-application-development` |
| Consultar um método de `window.OGV` | `ogv-sdk` |
| Algo quebrou | `ogv-debugging` |
| Provar que funciona | `ogv-testing` |
| Imagens da Loja | `ogv-media` |
| Assinar e enviar | `ogv-signing`, `ogv-publishing` |

## Contrato

O que muda em relação a uma página comum:

| Você escreveria | No OGV |
| --- | --- |
| `import './outro.js'` | Vários `<script src>` comuns, na ordem, ou um bundler |
| `<img src="./a.png">`, `url(a.png)` | `assets` do kit, ou `OGV.system.getAssetUrl` |
| `fetch`, CDN, Google Fonts | Arquivos dentro da pasta |
| `localStorage` | `save` do kit, ou `OGV.saves` |
| `<form>`, `alert`, `prompt` | Clique e tecla Enter; janela feita pelo jogo |
| `eval`, `new Function` | Código comum |

Regras do manifesto que mais causam erro:

- `schemaVersion` é sempre `1`. Mantenha `minRuntimeVersion` e `sdkVersion` como `ogv init` gerou: aumentar o primeiro impede o jogo de abrir.
- `id` é definitivo: identifica o jogo e os saves. Use `estudio.jogo`, em minúsculas.
- `description` tem de 10 a 2.000 caracteres. `orientations` aceita `any` (qualquer posição), `landscape` e `portrait`; deixe só o que o layout aguenta.
- `inputMethods` só pode listar o que o jogo realmente aceita.
- `permissions` lista só o que o código usa: `storage`, `gamepad` (vibração), `fullscreen`, `notifications`, `achievements`.

O contrato completo está em [manifesto-e-formato.md](references/manifesto-e-formato.md).

## Fluxo

1. **Crie a partir do modelo mais próximo.** Nunca escreva o manifesto e as imagens do zero.

   ```bash
   ogv init meu-jogo --template platformer --name "Meu Jogo" --id seu-estudio.meu-jogo
   ```

   | Modelo | Escolha quando |
   | --- | --- |
   | `canvas` | Arcade, tiro, desviar, corrida. O padrão na dúvida |
   | `platformer` | Pulo, fases com blocos, câmera |
   | `puzzle` | Grade, turnos, lógica |
   | `webgl` | Shaders ou 3D próprios |
   | `app` | Ferramentas com HTML |

2. **Leia o `main.js` gerado** antes de mudar. Ele já mostra cenas, entrada e save do jeito certo. O `puzzle` abre direto na partida: acrescente a tela inicial.
3. **Ajuste o manifesto:** `description`, `categories`, `orientations`.
4. **Construa em partes que rodam.** Depois de cada uma:

   ```bash
   ogv test meu-jogo
   ```

   A última linha precisa ser `[ogv test] OK`. Um `FAIL` traz o código; `ogv explain CODIGO` diz a correção.
5. **Prove que joga**, com a skill `ogv-testing`. `ogv test` confere o pacote, não a partida.
6. **Mostre à pessoa:** `ogv dev meu-jogo` abre o jogo no sandbox real e recarrega ao salvar. O comando não termina sozinho: rode em segundo plano, com `--no-open` se não houver tela.

### Em um projeto que já existe

Todos os comandos estão em [cli.md](references/cli.md). Leia `manifest.json`, o HTML de `entry` e os scripts na ordem em que aparecem. Rode `ogv doctor pasta` e `ogv test pasta` **antes** de editar, para separar os problemas antigos dos seus. Não mude o `id`. `ogv init` não substitui arquivos; não use `--force` em um projeto com trabalho da pessoa.

### Com bundler

Gere um único arquivo e aponte os comandos para a pasta de saída, que precisa ter `manifest.json`, o HTML e `assets/`:

```bash
npx esbuild src/main.ts --bundle --format=iife --minify --outfile=dist/main.js
ogv test dist
```

Detalhes em [estrutura-do-projeto.md](references/estrutura-do-projeto.md).

## Erros comuns

- **Inventar APIs.** Se um método não está na skill `ogv-sdk` ou `ogv-kit`, ele não existe.
- **Editar `vendor/ogv-kit.js`.** Ele é gerado; escreva no seu código.
- **Dividir em módulos ES.** `import` relativo não resolve no console. Use scripts comuns: eles dividem o mesmo escopo global, então dois arquivos não podem declarar a mesma `const`.
- **Deixar arquivos de trabalho na pasta.** Liste-os no `.ogvignore`; o `.gitignore` não é usado.
- **Anunciar sem testar.** Só diga que aceita toque, controle ou pausa depois de exercitar.
- **Guardar chave ou token na pasta.** O empacotamento para com `PRIVATE_KEY_EMBEDDED`.

## Aceite

```bash
ogv test meu-jogo
ogv pack meu-jogo --out meu-jogo.ogv
ogv inspect meu-jogo.ogv
```

- [ ] `ogv test` termina com `OK`, e cada `WARN` foi resolvido ou explicado.
- [ ] `ogv inspect` mostra `"valid": true` e nenhum alerta de segurança.
- [ ] Nome, descrição e imagens são do jogo, não do modelo.
- [ ] O relato final diz o que foi testado e o que **não** foi.
