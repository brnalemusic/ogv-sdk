---
name: ogv-signing
description: Crie, importe, registre, verifique, troque e revogue chaves Ed25519 e assine pacotes .ogv sem expor segredos. Use quando uma chave ou assinatura é recusada, ao preparar a primeira publicação, ao configurar o CI ou quando houver suspeita de vazamento.
---

# Chaves e assinatura

Uma assinatura prova quem fez o pacote e que nenhum byte mudou. O servidor reconhece a chave pelo **conteúdo** (fingerprint), nunca pelo nome do arquivo.

## Quando usar

- `KEY_NOT_REGISTERED`, `INVALID_SIGNATURE`, `KEY_RETIRED` e parecidos.
- Primeira publicação, computador novo, CI, vazamento.

Para enviar e submeter, use `ogv-publishing`: `ogv publish` já assina sozinho.

## Contrato

**Regras que você, agente, não quebra:**

1. Nunca abra, mostre, copie nem peça uma chave privada, senha ou token. Não use `cat` em `~/.ogv/keys`. A CLI usa a chave sem que você a leia.
2. Nunca grave uma chave dentro da pasta do jogo.
3. `ogv login`, senhas e confirmações no navegador são da pessoa. Peça que ela rode e espere.
4. **Revogar é definitivo** e invalida as releases já assinadas. Só com um pedido explícito, para aquela chave.
5. Registrar, aposentar e trocar mudam a conta da pessoa: confirme antes.

**O que é aceito:** qualquer par Ed25519, em JSON do OGV, PEM PKCS#8, JWK ou OpenSSH. PEM e OpenSSH precisam estar sem senha para importar. RSA e ECDSA não servem.

**Qual chave assina**, na ordem: `--key`; `OGV_SIGNING_KEY`; a escolhida para o jogo (`ogv keys use <chave> --app <id>`); a padrão; a única do computador.

**A assinatura vale para os bytes exatos do arquivo**, em qualquer canal. Gerar o pacote de novo exige assinar de novo.

## Fluxo

### Diagnóstico, sempre primeiro

```bash
ogv doctor meu-jogo --json
ogv keys verify --json
```

`verify` confere se as duas metades combinam e se a conta aceita a chave. Só consulta; não altera nada.

| Código | Causa | Correção |
| --- | --- | --- |
| `KEY_NOT_REGISTERED` | A chave é boa, a conta não a conhece | `ogv keys register <chave>` |
| `KEY_RETIRED` | Foi aposentada | `ogv keys reactivate <chave>`, ou outra chave |
| `KEY_REVOKED` | Revogada para sempre | `ogv keys new --register` |
| `KEY_OWNER_MISMATCH` | Pertence a outra conta | Entrar na conta certa |
| `UNSUPPORTED_ALGORITHM` | Não é Ed25519 | `ogv keys new` |
| `INVALID_SIGNATURE` | O pacote mudou depois de assinado | Assinar o arquivo final |
| `LOGIN_REQUIRED` | Sem acesso à conta | A pessoa roda `ogv login` |

Outro código? `ogv explain CODIGO`.

### Primeira chave

A pessoa roda, porque os dois comandos pedem confirmação ou senha:

```bash
ogv login
ogv keys new --label "Estúdio" --register
```

A chave fica em `~/.ogv/keys`, protegida por senha, e vira a padrão. Sugira uma cópia: `ogv keys push` guarda na conta, cifrada com uma senha que **ninguém recupera**.

### Usar uma chave que já existe

```bash
ogv keys import ~/.ssh/id_ed25519 --label "Notebook"
ogv keys register Notebook
ogv keys verify Notebook
```

O registro inclui uma prova de posse, feita no computador. A parte privada não é enviada.

### Assinar em separado

Só quando a assinatura acontece longe do envio:

```bash
ogv pack meu-jogo --out jogo.ogv
ogv release sign jogo.ogv --out jogo.sig.json
ogv release create jogo.ogv --upload --signature jogo.sig.json --json
```

### CI

Uma chave própria, sem senha, entregue como segredo:

```bash
ogv keys new --label "CI" --no-passphrase --register
ogv keys export CI --out chave-ci.json
```

A pessoa copia o **conteúdo** do arquivo para o segredo `OGV_SIGNING_KEY` e apaga o arquivo. Faça isso fora da pasta do jogo.

### Vazou

Vazou se foi para repositório, conversa, log ou pacote enviado. Apagar o arquivo não resolve.

1. Diga à pessoa o que vazou e onde, sem repetir o conteúdo.
2. Crie e registre a nova: `ogv keys new --label "Nova" --register`.
3. Com o pedido explícito dela, revogue a antiga: `ogv keys revoke Estúdio --reason "Vazou no repositório"`.
4. Atualize o segredo do CI, assine os rascunhos de novo e publique uma versão nova dos jogos ativos.

Só **perdeu** a chave? Não revogue. Crie outra e aposente a perdida: as releases antigas continuam válidas. A comparação completa está em [guardar-e-trocar.md](references/guardar-e-trocar.md); formatos e ordem de escolha, em [chaves.md](references/chaves.md).

## Erros comuns

- **Criar outra chave quando a atual só não está registrada.** Rode `ogv keys verify` antes.
- **Colocar o caminho em `OGV_SIGNING_KEY`.** A variável recebe o conteúdo do JSON.
- **Assinar, empacotar de novo e enviar.** Assine por último, ou use `ogv publish`.
- **Comparar pelo nome.** Compare o fingerprint. Chaves da versão 1 criadas com `--prefix` aparecem com outro nome e continuam sendo as mesmas.
- **Ignorar `PRIVATE_KEY_EMBEDDED` com `.ogvignore`.** Mova o arquivo para fora da pasta.
- **Passar token ou senha na linha de comando.** Ficam no histórico e nos logs. Use variáveis de ambiente.
- **Confundir as duas assinaturas.** A sua diz quem fez; a contrassinatura do OGV, depois da revisão, é a que libera a instalação.

## Aceite

- [ ] `ogv keys verify` termina com sucesso para a chave que vai assinar.
- [ ] `ogv publish meu-jogo --dry-run` assina sem erro.
- [ ] Nenhum arquivo de chave está na pasta do jogo nem no Git: `ogv test` não acusa `PRIVATE_KEY_EMBEDDED`.
- [ ] A pessoa sabe onde está a cópia da chave.
- [ ] Nenhum segredo apareceu na conversa.
