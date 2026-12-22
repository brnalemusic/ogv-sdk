# Guia do Desenvolvedor OGV (`SDK 1.0.0`)

> **Status:** o **OGV SDK (`1.0.0`)** é **estável** (formato `.ogv`, CLI, validação de imagens PNG, Release Management e assinatura Ed25519). O **console Open Gaming Vespera (OGV)** permanece em **fase beta**.

## 1. Introdução
O OGV é o subsistema operacional de jogos e aplicativos do Vespera (`/ogv`). Ele executa pacotes `.ogv` em um sandbox de origem opaca no navegador, com suporte a teclado, mouse, controle de videogame e touch.

## 2. Quickstart
```bash
npm run ogv -- init ./meu-jogo --id meu-jogo --name "Meu Jogo" --type game --developer "Seu Nome"
npm run ogv -- validate ./meu-jogo
npm run ogv -- pack ./meu-jogo --out ./dist/meu-jogo-0.1.0.ogv
npm run ogv -- inspect ./dist/meu-jogo-0.1.0.ogv
```

## 3. Criando seu primeiro jogo
Use `type: "game"`, `<canvas>` responsivo, `requestAnimationFrame` com delta time limitado, suporte a pausa/retomada (`OGV.lifecycle.onPause` / `onResume`), recorde persistente (`OGV.storage` ou `OGV.saves`) e suporte a teclado + controle (`OGV.input.onGamepadAction`) + touch.

## 4. Criando seu primeiro aplicativo
Use `type: "application"`. Aplicativos utilitários (calculadoras, editores, diagnósticos) são entidades de primeira classe no OGV. Persista o estado automaticamente e use `OGV.keyboard.requestInput()` quando precisar de texto em modo controle.

## 5. Estrutura de projeto e manifesto
Todo pacote precisa de `manifest.json` na raiz, `index.html` e as **3 imagens PNG obrigatórias em `assets/`**:
- `icons.default` → `assets/icon.png` (`1:1`, mín. `256×256`, rec. `512×512`)
- `covers.landscape` → `assets/cover.png` (`16:9`, mín. `640×360`, rec. `1280×720`)
- `covers.banner` → `assets/banner.png` (`21:9`, mín. `1050×450`, rec. `1680×720`)

Uploads sem essas imagens em PNG real ou fora do aspect-ratio são recusados automaticamente pelo OGV Studio, pela CLI e pela Loja. Veja todos os campos em [`OGV_FORMAT_SPEC.md`](./OGV_FORMAT_SPEC.md).

## 6. Referência do SDK
Consulte [`SDK_REFERENCE.md`](./SDK_REFERENCE.md) para os 11 módulos reais: `system`, `lifecycle`, `input`, `storage`, `saves`, `display`, `audio`, `keyboard`, `notifications`, `achievements` e `permissions`.

## 7. Sistema de entrada e teclado virtual
O Input Manager detecta o método ativo pela última interação intencional (conectar um controle não abre o teclado virtual). No seu app, escute `OGV.input.onMethodChange()` e `OGV.input.onGamepadAction()`.

## 8. Saves e persistência
Cada app recebe armazenamento isolado de até 4 MiB e até 20 slots em `OGV.saves`. Nenhum aplicativo enxerga dados de outro aplicativo ou do Shell. Lembre-se de que navegadores podem limpar armazenamento local sob pressão de disco.

## 9. Ciclo de vida
Estados: `installed` → `initializing` → `running` ↔ `background` / `suspended` → `terminating` → `terminated` / `failed`. Chame `OGV.lifecycle.ready()` assim que o primeiro frame estiver pronto.

## 10. Renderização e Áudio
O Runtime suporta HTML5, Canvas 2D, WebGL, WebGPU (quando disponível no navegador) e WebAssembly. Prefira Web Audio API ou arquivos `.ogg`/`.mp3` empacotados localmente e respeite `OGV.audio.getVolume()` e `isMuted()`.

## 11. Responsividade
Configure `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />`, consulte `OGV.display.getSafeArea()` e suporte layouts portrait e landscape.

## 12. Permissões e Segurança
O código roda em iframe `sandbox="allow-scripts allow-pointer-lock"` (origem nula, sem `allow-same-origin`) com CSP `connect-src 'none'`. Não carregue scripts externos, não use `eval()` e solicite apenas as permissões necessárias.

## 13. Build, Empacotamento e Testes
A mesma pipeline (`lib/ogv/format/packager.ts`) é usada pela CLI, pelo Developer Center e pelo OGV Studio:
- `validate` — valida manifesto, arquivos obrigatórios e segurança.
- `build` — verifica referências relativas em `index.html` e gera saída normalizada.
- `pack` — gera `.ogv` determinístico e imprime o hash SHA-256.
- `inspect` — extrai com proteção anti-ZIP bomb e audita integridade CRC-32.

## 14. Testes em Modo Dev
Use o Inspetor em `/ogv/developer` (Modo Dev autorizado) ou `ogv test` na CLI para validar o pacote localmente antes de enviar para revisão na OGV Store.

## 15. Publicação, Atualização e CI/CD (`ogv release`)
1. Crie o registro no Developer Center (`/ogv/developer`) e cadastre sua chave pública Ed25519 em `/ogv/developer/security`.
2. Gere o par de chaves localmente (nunca commite a chave privada):
   ```bash
   ogv release keygen --out .ogv-key.json
   ```
3. Valide a nova versão SemVer 2.0.0 e compare com o pacote anterior:
   ```bash
   ogv release validate ./dist/meu-jogo-0.2.0.ogv --base ./dist/meu-jogo-0.1.0.ogv
   ```
4. Assine o artefato e envie para quarentena com um token CI/CD de escopo restrito (`OGV_TOKEN`):
   ```bash
   ogv release sign ./dist/meu-jogo-0.2.0.ogv --key .ogv-key.json
   ogv release create ./dist/meu-jogo-0.2.0.ogv --upload --app meu-jogo --channel beta --signature ./dist/meu-jogo-0.2.0.ogv.sig.json
   ```
5. Submeta para análise administrativa confirmando o prazo estimado:
   ```bash
   ogv release submit --app meu-jogo --version-id <versionId> --channel beta --confirm-review-terms
   ```
   > **Prazo estimado:** *Seu jogo ou aplicativo será analisado pela equipe administrativa do Vespera. O prazo estimado de análise é de aproximadamente 10 dias úteis.* (Estimativa, não garantia; nenhuma aprovação é automática.)
6. Acompanhe com `ogv release status` / `history`, promova versões aprovadas sem reconstrução com `ogv release promote --to stable` e gerencie a liberação progressiva com `ogv release rollout`.

O comando `ogv release status --app meu-jogo --version-id <versionId>` exibe feedback administrativo e histórico no terminal. Para automação, `--json` (ou saída redirecionada) preserva os campos de release e adiciona `reviewByVersion` (mapa por ID da release: status da submissão, `reviewerNote`, data e histórico, ou null se não houver submissão). `reviewLookup: "unavailable"` indica que não foi possível obter o feedback; o status da release ainda é retornado. O token precisa de `release:status`.

## 16. Solução de problemas
- **Timeout de inicialização (12s):** verifique se `OGV.lifecycle.ready()` é chamado e se não há erros no console de logs da sessão.
- **Recurso não encontrado:** use caminhos relativos (`./styles.css`), sem `../` ou `/`.
- **Erro `RPC_PERMISSION_DENIED`:** adicione a permissão correspondente em `manifest.permissions`.
- **Requisição bloqueada:** `connect-src 'none'` impede acesso HTTP externo; empacote todos os assets no `.ogv`.

## 17. Skills Oficiais para Agentes de IA
O repositório inclui 11 skills em `docs/ogv/skills/*/SKILL.md` com descoberta seletiva via `lib/ogv/skills/registry.ts` para agentes externos e para o OGV Studio.
