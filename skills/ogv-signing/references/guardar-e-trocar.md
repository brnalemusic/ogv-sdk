# Guardar, trocar e revogar chaves

## Faça uma cópia

Se o computador quebrar, a chave vai junto. Escolha ao menos uma cópia.

**Na conta, cifrada:**

```bash
ogv keys push
```

Você define uma senha de 12 caracteres ou mais. A chave é cifrada no seu computador antes de sair, e o Vespera recebe só o resultado. Em outro computador:

```bash
ogv login
ogv keys pull ogvkey_0123456789abcdef
```

> [!WARNING]
> O Vespera não conhece a senha e não consegue recuperá-la. Sem ela, a cópia não abre mais.

**Em um cofre de senhas:**

```bash
ogv keys export Estúdio --out chave.json
```

O arquivo sai **sem senha**. Guarde no cofre e apague do disco.

## Três jeitos de parar de usar uma chave

| | Aposentar | Trocar | Revogar |
| --- | --- | --- | --- |
| Comando | `retire` | `rotate` | `revoke` |
| Assina coisas novas | Não | A nova, sim | Não |
| Releases antigas | Continuam válidas | Continuam válidas | **Deixam de valer** |
| Tem volta | Sim, `reactivate` | Sim | **Não** |
| Use quando | A chave não é mais necessária | Alguém saiu, ou por rotina | A chave vazou |

## Troca planejada

```bash
ogv keys rotate Estúdio --label "Estúdio 2027"
```

A CLI cria a chave nova, registra, define como padrão e só então aposenta a anterior. Atualize `OGV_SIGNING_KEY` no CI logo depois.

## Perdi a chave

Seus jogos publicados continuam funcionando, e você continua dono deles: quem manda no app é a **conta**, não a chave.

1. Crie outra: `ogv keys new --register`.
2. Aposente a perdida em [Chaves e tokens](https://chatvespera.vercel.app/ogv/developer/security).
3. Publique a próxima versão com a chave nova.

Não revogue uma chave só porque a perdeu. A revogação invalida o que ela já assinou.

## A chave vazou

Vazou se foi para um repositório, uma conversa, um log ou dentro de um pacote enviado. Apagar o arquivo não resolve: aja como se alguém já tivesse copiado.

```bash
ogv keys new --label "Nova" --register
ogv keys revoke Estúdio --reason "Vazou no repositório"
```

A revogação vale na hora. Depois dela:

1. Troque `OGV_SIGNING_KEY` no CI.
2. Rascunhos e pedidos de revisão assinados com a chave antiga precisam ser assinados e enviados de novo.
3. Publique uma versão nova dos jogos ativos.
4. Confira em [Submissões](https://chatvespera.vercel.app/ogv/developer/submissions) se há algum envio que você não reconhece.

## Em equipe

Cada pessoa usa a própria conta e a própria chave. Não compartilhe uma chave por mensagem. Para o CI, crie uma chave separada: se o pipeline vazar, você revoga só aquela.
