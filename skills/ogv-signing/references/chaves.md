# Chaves de assinatura

Uma assinatura prova duas coisas: o pacote veio de quem tem a chave, e nenhum byte mudou desde então. Todo jogo publicado com `ogv publish` é assinado.

A chave é um par. A **privada** assina e nunca sai do seu controle. A **pública** fica na sua conta e serve para conferir.

## Crie a sua

```bash
ogv login
ogv keys new --label "Estúdio" --register
```

O comando pede uma senha para proteger o arquivo, guarda a chave em `~/.ogv/keys`, longe da pasta do jogo, e registra a parte pública na conta. A primeira chave vira a padrão, e `ogv publish` passa a usá-la.

## Ou use uma que você já tem

Qualquer chave **Ed25519** serve:

```bash
ogv keys import ~/.ssh/id_ed25519 --label "Notebook"
ogv keys register Notebook
```

| Formato | Aceito |
| --- | --- |
| JSON do OGV (CLI ou Portal) | Sim |
| PEM PKCS#8 | Sim, sem senha |
| JWK | Sim |
| OpenSSH | Sim, sem senha |
| RSA, ECDSA | Não. São outros algoritmos |

Se a chave SSH tem senha, exporte uma cópia sem senha, importe e apague a cópia. O OGV pode protegê-la de novo com uma senha própria.

<!-- abas -->

#### CLI

```bash
ogv keys register Notebook
```

#### Portal

Abra [Chaves e tokens](https://chatvespera.vercel.app/ogv/developer/security), escolha registrar uma chave existente e selecione o arquivo. A chave privada é lida só no navegador, para gerar a prova; ela não é enviada.

#### CI

O CI não registra chaves. Registre pela CLI ou pelo Portal e entregue a chave ao pipeline pela variável `OGV_SIGNING_KEY`. Veja [publicar pelo CI](https://chatvespera.vercel.app/ogv/docs/publicar/ci-cd).

<!-- /abas -->

## Como uma chave é reconhecida

O servidor reconhece a chave pelo **conteúdo**, nunca pelo nome do arquivo ou pelo rótulo. O **fingerprint** é o SHA-256 da chave pública, e o `keyId` é `ogvkey_` seguido dos 16 primeiros caracteres dele. A mesma chave tem sempre o mesmo `keyId`, em qualquer formato.

No registro, o servidor envia um desafio, e a sua chave precisa assiná-lo. Ninguém registra uma chave pública copiada de outra pessoa.

## A chave está certa?

```bash
ogv keys verify
```

O comando confere se as duas metades combinam e se a conta aceita a chave. Quando algo está errado, ele diz o quê:

| Código | Significa | Faça |
| --- | --- | --- |
| `KEY_NOT_REGISTERED` | A chave é boa, mas a conta não a conhece | `ogv keys register` |
| `KEY_RETIRED` | Você a aposentou | Use outra, ou `ogv keys reactivate` |
| `KEY_REVOKED` | Foi revogada para sempre | Crie outra |
| `KEY_OWNER_MISMATCH` | Está registrada em outra conta | Entre na conta certa |
| `UNSUPPORTED_ALGORITHM` | Não é Ed25519 | Crie com `ogv keys new` |

## Qual chave assina

A primeira que existir, nesta ordem:

1. `--key`, com um arquivo, um rótulo ou um `keyId`;
2. a variável `OGV_SIGNING_KEY`;
3. a chave escolhida para este jogo: `ogv keys use Estúdio --app meu-jogo`;
4. a chave padrão: `ogv keys use Estúdio`;
5. a única chave do computador.

Se houver mais de uma possível e nenhuma escolhida, a CLI pergunta em vez de adivinhar.

## Antes ou depois do envio

`ogv publish` assina antes de enviar. Também dá para separar:

```bash
ogv release sign meu-jogo-1.0.0.ogv
```

O resultado é um `.sig.json`, que vale para aquele arquivo exato em qualquer canal. No Portal, você pode assinar um rascunho que já está lá, com um arquivo ou com a cópia da conta.

> [!IMPORTANT]
> Assine o arquivo final. Gerar o pacote de novo pode mudar os bytes, e a assinatura antiga deixa de valer.

## Duas assinaturas diferentes

A **sua** diz quem fez o pacote. Depois da aprovação, o OGV acrescenta a **contrassinatura**, que diz que aquele arquivo foi revisado. O console do jogador confere a contrassinatura e o hash antes de instalar.
