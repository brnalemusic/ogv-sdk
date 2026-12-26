# Versões e identidade

## Que número usar

As versões seguem o [SemVer](https://semver.org/lang/pt-BR/): três números, sem `v`.

| Mudança | Comando | Exemplo |
| --- | --- | --- |
| Correção | `ogv bump` | 1.2.0 → 1.2.1 |
| Novidade | `ogv bump minor` | 1.2.1 → 1.3.0 |
| Quebra saves ou muda o jogo a fundo | `ogv bump major` | 1.3.0 → 2.0.0 |
| Teste antes de uma versão | `ogv bump beta` | 1.3.0 → 1.3.1-beta.1 |

A comparação é numérica, não alfabética:

```text
2.0.0-alpha.1 < 2.0.0-beta.2 < 2.0.0-beta.10 < 2.0.0-rc.1 < 2.0.0
```

O que vem depois de `+`, como em `1.0.0+build.7`, não conta na comparação.

## O que nunca muda

- **O `id`.** Mudá-lo cria outro jogo, sem saves nem histórico. Nome, descrição e imagens podem mudar a cada versão.
- **Uma versão aprovada.** O arquivo fica ligado ao seu SHA-256. Qualquer correção, mesmo em uma imagem, é uma versão nova.

Antes da submissão, o rascunho pode ser substituído quantas vezes você quiser.

## Regras do servidor

| Código | Motivo |
| --- | --- |
| `VERSION_NOT_MONOTONIC` | A versão é igual ou menor que a ativa **naquele canal** |
| `DUPLICATE_VERSION` | Essa versão já existe com outro conteúdo |
| `APP_ID_MISMATCH` | O `id` do pacote não é o do app escolhido |
| `APP_ID_TAKEN` | O `id` pertence a outra conta |

## Os identificadores

| Nome | Quem define | Exemplo |
| --- | --- | --- |
| `id`, ou `packageId` | Você, uma vez | `seu-estudio.farol` |
| `version` | Você, a cada release | `1.3.0` |
| `versionId` | O servidor, a cada rascunho | `ver_…` |
| `releaseNumber` | O servidor, em sequência | `7` |
| `internalId` | O servidor, para sempre | `app_…` |
| SHA-256 | O conteúdo do arquivo | |

Para pedir ajuda, informe `id`, `version`, `versionId` e o SHA-256. Com isso, não há dúvida sobre qual arquivo está em questão.

## Uma atualização, do começo ao fim

```bash
ogv bump meu-jogo minor --notes "Modo para dois jogadores"
ogv release validate meu-jogo --base meu-jogo-1.2.1.ogv
ogv publish meu-jogo
```

Guarde o `.ogv` de cada versão publicada. Ele serve de base para a próxima comparação.
