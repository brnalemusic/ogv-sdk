# Índice de erros

Procure o código com Ctrl+K, ou pergunte ao terminal, mesmo sem internet:

```bash
ogv explain KEY_NOT_REGISTERED
```

## Manifesto

### MANIFEST_FIELD_MISSING

Falta um campo obrigatório que aponta para um arquivo.

**Como corrigir:** Preencha o campo indicado com um caminho dentro do projeto.

### MANIFEST_GAME_NO_GAMEPAD

O jogo não declara suporte a controle.

**Como corrigir:** É um aviso. Implemente o controle e inclua "gamepad" em inputMethods.

### MANIFEST_INVALID_AGE_RATING

A classificação indicativa não é reconhecida.

**Como corrigir:** Use L, 10, 12, 14, 16 ou 18.

### MANIFEST_INVALID_CATEGORIES

categories não é uma lista válida.

**Como corrigir:** Use uma lista curta de textos.

### MANIFEST_INVALID_COVERS

Faltam as capas da Loja.

**Como corrigir:** Informe covers.landscape (16:9) e covers.banner (21:9) em assets/.

### MANIFEST_INVALID_DESCRIPTION

A descrição está curta ou longa demais.

**Como corrigir:** Escreva uma descrição dentro do limite indicado.

### MANIFEST_INVALID_DEVELOPER

Falta o objeto developer.

**Como corrigir:** Adicione "developer": { "id": "...", "name": "..." }.

### MANIFEST_INVALID_DEVELOPER_ID

developer.id está fora do formato.

**Como corrigir:** Use de 2 a 64 caracteres.

### MANIFEST_INVALID_DEVELOPER_NAME

developer.name está vazio ou longo demais.

**Como corrigir:** Informe seu nome ou o do estúdio.

### MANIFEST_INVALID_DEVELOPER_URL

developer.url não é um endereço seguro.

**Como corrigir:** Use uma URL completa com https:// ou remova o campo.

### MANIFEST_INVALID_ENTRY_EXT

entry não aponta para um arquivo HTML.

**Como corrigir:** Use "entry": "index.html".

### MANIFEST_INVALID_ICONS

Falta icons.default.

**Como corrigir:** Aponte para um PNG quadrado em assets/ ou rode "ogv media generate".

### MANIFEST_INVALID_ID

O id está fora do formato.

**Como corrigir:** Use letras minúsculas, números, ponto, hífen ou sublinhado, com 3 a 64 caracteres.

### MANIFEST_INVALID_INPUT_METHODS

inputMethods está vazio ou não é uma lista.

**Como corrigir:** Liste as entradas que o jogo realmente aceita.

### MANIFEST_INVALID_JSON

O manifest.json tem um erro de sintaxe.

**Como corrigir:** Confira vírgulas e aspas; JSON não aceita comentários nem vírgula no fim.

### MANIFEST_INVALID_MIN_RUNTIME

minRuntimeVersion não segue o SemVer.

**Como corrigir:** Use "0.1.0" se não depende de um Runtime mais novo.

### MANIFEST_INVALID_MIN_SAVE_VERSION

minCompatibleSaveVersion é inválido ou maior que storageSchemaVersion.

**Como corrigir:** Use um inteiro entre 1 e storageSchemaVersion.

### MANIFEST_INVALID_NAME

O nome está vazio ou longo demais.

**Como corrigir:** Informe o nome do jogo dentro do limite indicado.

### MANIFEST_INVALID_OFFLINE_FLAG

offlineCompatible não é booleano.

**Como corrigir:** Use true ou false, sem aspas.

### MANIFEST_INVALID_ORIENTATIONS

orientations está vazio ou não é uma lista.

**Como corrigir:** Use ["any"] se o jogo se adapta às duas.

### MANIFEST_INVALID_PATH

Um caminho do manifesto sai da pasta do projeto ou tem caracteres proibidos.

**Como corrigir:** Use caminhos relativos com /, sem .. e sem / no início.

### MANIFEST_INVALID_PERMISSIONS

permissions não é uma lista.

**Como corrigir:** Use [] se o jogo não precisa de nenhuma.

### MANIFEST_INVALID_SCREENSHOTS

screenshots não é uma lista válida.

**Como corrigir:** Liste caminhos de PNG em assets/, dentro do limite indicado.

### MANIFEST_INVALID_SDK_VERSION

sdkVersion não segue o SemVer.

**Como corrigir:** Use a versão que "ogv version" mostra.

### MANIFEST_INVALID_STORAGE_SCHEMA

O valor precisa ser um número inteiro dentro do intervalo aceito.

**Como corrigir:** Use um inteiro a partir de 1.

### MANIFEST_INVALID_STORAGE_SCHEMA_VERSION

O valor precisa ser um número inteiro dentro do intervalo aceito.

**Como corrigir:** Use um inteiro a partir de 1.

### MANIFEST_INVALID_TYPE

type não é reconhecido.

**Como corrigir:** Use "game" ou "application".

### MANIFEST_INVALID_VERSION

A versão não segue o SemVer.

**Como corrigir:** Use três números, como 1.0.0, ou rode "ogv bump".

### MANIFEST_MEDIA_NOT_IN_ASSETS

Uma imagem da Loja está fora de assets/.

**Como corrigir:** Mova o arquivo para assets/ e corrija o manifesto.

### MANIFEST_MEDIA_NOT_PNG

Uma imagem da Loja não é PNG.

**Como corrigir:** Converta para PNG; trocar só a extensão não basta.

### MANIFEST_MISSING

Não há manifest.json na raiz do projeto.

**Como corrigir:** Rode o comando na pasta do jogo ou crie um projeto com "ogv init".

### MANIFEST_NOT_OBJECT

O manifest.json não é um objeto.

**Como corrigir:** O arquivo deve começar com { e terminar com }.

### MANIFEST_NO_TOUCH

O jogo não declara suporte a toque.

**Como corrigir:** É um aviso. Implemente o toque e inclua "touch" em inputMethods.

### MANIFEST_PRICING_UNSUPPORTED

A Loja só aceita jogos gratuitos.

**Como corrigir:** Use "pricingTier": "free".

### MANIFEST_UNKNOWN_INPUT_METHOD

inputMethods tem um valor desconhecido.

**Como corrigir:** Use keyboard, mouse, gamepad ou touch.

### MANIFEST_UNKNOWN_ORIENTATION

orientations tem um valor desconhecido.

**Como corrigir:** Use any, landscape ou portrait.

### MANIFEST_UNKNOWN_PERMISSION

permissions tem um valor desconhecido.

**Como corrigir:** Use storage, audio, gamepad, keyboard, notifications, fullscreen, achievements, clipboard-write ou microphone.

### MANIFEST_UNSUPPORTED_SCHEMA

schemaVersion não é suportado.

**Como corrigir:** Use "schemaVersion": 1.

## Imagens

### MEDIA_FILE_TOO_LARGE

O arquivo da imagem passa do limite.

**Como corrigir:** Reduza a resolução ou otimize o PNG.

### MEDIA_INVALID_ASPECT_RATIO

A imagem está na proporção errada.

**Como corrigir:** Rode "ogv media resize <arte.png>" para gerar os tamanhos certos.

### MEDIA_INVALID_PNG

O arquivo não é um PNG íntegro.

**Como corrigir:** Exporte o PNG de novo.

### MEDIA_RESOLUTION_TOO_HIGH

A imagem é grande demais.

**Como corrigir:** Rode "ogv media resize <arte.png>".

### MEDIA_RESOLUTION_TOO_LOW

A imagem é pequena demais.

**Como corrigir:** Exporte a arte em resolução maior; ampliar deixa a imagem borrada.

## Arquivo .ogv

### DEFLATE_UNSUPPORTED

Este ambiente não tem suporte a compressão deflate.

**Como corrigir:** Use Node.js 20 ou mais novo.

### ZIP_BOMB_RATIO

O conteúdo descompactado é grande demais para o tamanho do arquivo.

**Como corrigir:** Gere o pacote com "ogv pack" e reduza arquivos muito repetitivos ou vazios.

### ZIP_BOMB_SIZE_EXCEEDED

O conteúdo descompactado é grande demais para o tamanho do arquivo.

**Como corrigir:** Gere o pacote com "ogv pack" e reduza arquivos muito repetitivos ou vazios.

### ZIP_CRC_MISMATCH

O arquivo .ogv está truncado, corrompido ou não é um ZIP válido.

**Como corrigir:** Gere o arquivo de novo com "ogv pack". Se ele foi baixado, baixe outra vez.

### ZIP_DATA_OUT_OF_BOUNDS

O arquivo .ogv está truncado, corrompido ou não é um ZIP válido.

**Como corrigir:** Gere o arquivo de novo com "ogv pack". Se ele foi baixado, baixe outra vez.

### ZIP_DECOMPRESS_FAILED

O arquivo .ogv está truncado, corrompido ou não é um ZIP válido.

**Como corrigir:** Gere o arquivo de novo com "ogv pack". Se ele foi baixado, baixe outra vez.

### ZIP_DUPLICATE_ENTRY

Dois arquivos do pacote têm o mesmo caminho.

**Como corrigir:** Gere o pacote com "ogv pack".

### ZIP_ENCRYPTED_ENTRY

O pacote tem um arquivo com senha.

**Como corrigir:** Gere o pacote com "ogv pack".

### ZIP_FILE_TOO_LARGE

Um arquivo passa de 100 MiB.

**Como corrigir:** Divida ou comprima o arquivo indicado.

### ZIP_INVALID

O arquivo .ogv está truncado, corrompido ou não é um ZIP válido.

**Como corrigir:** Gere o arquivo de novo com "ogv pack". Se ele foi baixado, baixe outra vez.

### ZIP_INVALID_CD

O arquivo .ogv está truncado, corrompido ou não é um ZIP válido.

**Como corrigir:** Gere o arquivo de novo com "ogv pack". Se ele foi baixado, baixe outra vez.

### ZIP_INVALID_CD_SIG

O arquivo .ogv está truncado, corrompido ou não é um ZIP válido.

**Como corrigir:** Gere o arquivo de novo com "ogv pack". Se ele foi baixado, baixe outra vez.

### ZIP_INVALID_LFH_SIG

O arquivo .ogv está truncado, corrompido ou não é um ZIP válido.

**Como corrigir:** Gere o arquivo de novo com "ogv pack". Se ele foi baixado, baixe outra vez.

### ZIP_INVALID_LOCAL_OFFSET

O arquivo .ogv está truncado, corrompido ou não é um ZIP válido.

**Como corrigir:** Gere o arquivo de novo com "ogv pack". Se ele foi baixado, baixe outra vez.

### ZIP_MULTIDISK_UNSUPPORTED

O arquivo .ogv está truncado, corrompido ou não é um ZIP válido.

**Como corrigir:** Gere o arquivo de novo com "ogv pack". Se ele foi baixado, baixe outra vez.

### ZIP_NO_EOCD

O arquivo .ogv está truncado, corrompido ou não é um ZIP válido.

**Como corrigir:** Gere o arquivo de novo com "ogv pack". Se ele foi baixado, baixe outra vez.

### ZIP_SYMLINK_REJECTED

O pacote tem um link simbólico.

**Como corrigir:** Gere o pacote com "ogv pack".

### ZIP_TOO_LARGE

O pacote passa de 200 MiB.

**Como corrigir:** Comprima áudio e imagens ou remova arquivos com .ogvignore.

### ZIP_TOO_MANY_ENTRIES

O pacote tem mais de 2.000 arquivos.

**Como corrigir:** Junte imagens em atlas e exclua fontes com .ogvignore.

### ZIP_TOTAL_SIZE_EXCEEDED

O conteúdo descompactado passa de 600 MiB.

**Como corrigir:** Reduza ou remova os maiores arquivos.

### ZIP_TRUNCATED_CD

O arquivo .ogv está truncado, corrompido ou não é um ZIP válido.

**Como corrigir:** Gere o arquivo de novo com "ogv pack". Se ele foi baixado, baixe outra vez.

### ZIP_TRUNCATED_CD_ENTRY

O arquivo .ogv está truncado, corrompido ou não é um ZIP válido.

**Como corrigir:** Gere o arquivo de novo com "ogv pack". Se ele foi baixado, baixe outra vez.

### ZIP_UNSAFE_PATH

Um caminho do pacote sai da pasta do jogo.

**Como corrigir:** Gere o pacote com "ogv pack".

### ZIP_UNSUPPORTED_METHOD

O pacote usa uma compressão não suportada.

**Como corrigir:** Gere o pacote com "ogv pack".

## Runtime

### BOOT_TIMEOUT

O jogo não chamou OGV.lifecycle.ready() em 12 segundos.

**Como corrigir:** Chame ready() quando a primeira tela aparecer e veja no log se um erro interrompeu o início.

### RPC_APP_MISMATCH

A mensagem não veio da sessão atual do Runtime.

**Como corrigir:** Use apenas window.OGV. Não monte mensagens RPC à mão.

### RPC_HANDLER_ERROR

O Runtime aceitou a chamada, mas ela falhou.

**Como corrigir:** Leia a mensagem. O caso mais comum é a cota de saves cheia.

### RPC_INVALID_CHANNEL

A mensagem não veio da sessão atual do Runtime.

**Como corrigir:** Use apenas window.OGV. Não monte mensagens RPC à mão.

### RPC_INVALID_ENVELOPE

A mensagem não veio da sessão atual do Runtime.

**Como corrigir:** Use apenas window.OGV. Não monte mensagens RPC à mão.

### RPC_INVALID_ID

A mensagem não veio da sessão atual do Runtime.

**Como corrigir:** Use apenas window.OGV. Não monte mensagens RPC à mão.

### RPC_INVALID_PARAMS

Os parâmetros da chamada não são um objeto.

**Como corrigir:** Confira a assinatura do método na referência.

### RPC_NONCE_INVALID

A mensagem não veio da sessão atual do Runtime.

**Como corrigir:** Use apenas window.OGV. Não monte mensagens RPC à mão.

### RPC_NOTIFICATION_RATE_LIMIT

O jogo mostrou mais de 3 notificações em 10 segundos.

**Como corrigir:** Agrupe os avisos ou mostre-os dentro do jogo.

### RPC_PAYLOAD_TOO_LARGE

Uma chamada levou mais de 1 MiB de dados.

**Como corrigir:** Divida o save em slots menores.

### RPC_PERMISSION_DENIED

O jogo usou uma API sem ter a permissão.

**Como corrigir:** Declare a permissão no manifesto e trate a recusa do jogador.

### RPC_RATE_LIMIT

O jogo fez mais de 120 chamadas à API por segundo.

**Como corrigir:** Não chame OGV.* a cada quadro. Guarde o valor e use os eventos.

### RPC_REJECTED

A mensagem não veio da sessão atual do Runtime.

**Como corrigir:** Use apenas window.OGV. Não monte mensagens RPC à mão.

### RPC_SESSION_MISMATCH

A mensagem não veio da sessão atual do Runtime.

**Como corrigir:** Use apenas window.OGV. Não monte mensagens RPC à mão.

### RPC_UNKNOWN_METHOD

Este método não existe no Runtime.

**Como corrigir:** Confira o nome na referência do SDK.

### RPC_UNSERIALIZABLE

O valor enviado não pode virar JSON.

**Como corrigir:** Envie objetos simples, sem funções nem referências circulares.

## Distribuição e versões anteriores

### HALT_REASON_REQUIRED

Interromper a distribuição exige um motivo.

**Como corrigir:** Informe --reason com 3 caracteres ou mais.

### INVALID_COUNTERSIGNATURE

A contrassinatura não corresponde ao pacote.

**Como corrigir:** Não instale o pacote. Baixe-o de novo pela Loja.

### INVALID_METADATA_SIGNATURE

Os metadados de distribuição foram alterados.

**Como corrigir:** Atualize a Loja e tente de novo.

### INVALID_ROLLOUT_PERCENTAGE

A porcentagem não é aceita.

**Como corrigir:** Use 1, 5, 10, 25, 50 ou 100.

### METADATA_EXPIRED

Os metadados de distribuição venceram.

**Como corrigir:** Confira o relógio do computador e atualize a Loja.

### METADATA_REPLAY_OR_DOWNGRADE

Os metadados são mais antigos que os já vistos.

**Como corrigir:** Atualize a Loja. Se persistir, pode haver interferência na rede.

### ROLLBACK_HASH_MISMATCH

A versão escolhida não pode voltar a ser a ativa.

**Como corrigir:** Escolha uma versão já publicada, não revogada e compatível com os saves atuais.

### ROLLBACK_NOT_AUTHORIZED

A versão escolhida não pode voltar a ser a ativa.

**Como corrigir:** Escolha uma versão já publicada, não revogada e compatível com os saves atuais.

### ROLLBACK_RUNTIME_INCOMPATIBLE

A versão escolhida não pode voltar a ser a ativa.

**Como corrigir:** Escolha uma versão já publicada, não revogada e compatível com os saves atuais.

### ROLLBACK_TARGET_NOT_FOUND

A versão escolhida não pode voltar a ser a ativa.

**Como corrigir:** Escolha uma versão já publicada, não revogada e compatível com os saves atuais.

### ROLLBACK_TARGET_REVOKED

A versão escolhida não pode voltar a ser a ativa.

**Como corrigir:** Escolha uma versão já publicada, não revogada e compatível com os saves atuais.

### ROLLOUT_ALREADY_COMPLETED

A distribuição já chegou a 100%.

**Como corrigir:** Nada a fazer. Para mudar, publique outra versão.

### ROLLOUT_DECREASE_FORBIDDEN

A distribuição não pode diminuir.

**Como corrigir:** Pause a distribuição ou publique uma correção.

### ROLLOUT_HALTED

A distribuição foi interrompida e não pode continuar.

**Como corrigir:** Publique uma nova versão corrigida.

### ROLLOUT_NOT_PAUSED

A distribuição não está pausada.

**Como corrigir:** Use "resume" somente depois de "pause".

### RUNTIME_VERSION_INCOMPATIBLE

O jogo pede um Runtime mais novo que o disponível.

**Como corrigir:** Reduza minRuntimeVersion se o jogo não depende do recurso novo.

### SAVE_SCHEMA_INCOMPATIBLE

A versão escolhida não pode voltar a ser a ativa.

**Como corrigir:** Escolha uma versão já publicada, não revogada e compatível com os saves atuais.

### UNTRUSTED_AUTHORITY

A contrassinatura não é da autoridade oficial do OGV.

**Como corrigir:** Não instale o pacote. Baixe-o de novo pela Loja.

## Mudanças entre versões

### COMMUNICATION_API_ADDED

O código passou a usar APIs de comunicação em relação à versão anterior.

**Como corrigir:** É um aviso para a revisão. Explique a mudança nas notas da versão.

### ENTRY_CHANGED

O arquivo de entrada mudou em relação à versão anterior.

**Como corrigir:** É um aviso para a revisão. Explique a mudança nas notas da versão.

### EXTERNAL_DEPENDENCY_ADDED

Há uma dependência externa nova em relação à versão anterior.

**Como corrigir:** É um aviso para a revisão. Explique a mudança nas notas da versão.

### MIN_SAVE_VERSION_RAISED

Saves antigos deixaram de ser aceitos em relação à versão anterior.

**Como corrigir:** É um aviso para a revisão. Explique a mudança nas notas da versão.

### NEW_CRITICAL_SECURITY_ALERT

Há um alerta crítico novo em relação à versão anterior.

**Como corrigir:** É um aviso para a revisão. Explique a mudança nas notas da versão.

### NEW_WARNING_SECURITY_ALERT

Há um alerta de segurança novo em relação à versão anterior.

**Como corrigir:** É um aviso para a revisão. Explique a mudança nas notas da versão.

### PERMISSIONS_EXPANDED

O jogo pede permissões novas em relação à versão anterior.

**Como corrigir:** É um aviso para a revisão. Explique a mudança nas notas da versão.

### RUNTIME_COMPATIBILITY_CHANGED

A versão mínima do Runtime mudou em relação à versão anterior.

**Como corrigir:** É um aviso para a revisão. Explique a mudança nas notas da versão.

### STORAGE_SCHEMA_CHANGED

O formato dos saves mudou em relação à versão anterior.

**Como corrigir:** É um aviso para a revisão. Explique a mudança nas notas da versão.

## Envio

### UPLOAD_EXPIRED

O upload ficou parado por mais de 24 horas.

**Como corrigir:** O upload expirou. Inicie de novo.

### UPLOAD_HASH_MISMATCH

O arquivo montado no servidor é diferente do anunciado.

**Como corrigir:** O arquivo mudou ou foi corrompido. Inicie o upload de novo.

### UPLOAD_INCOMPLETE

Ainda faltam partes do pacote no servidor.

**Como corrigir:** Envie as partes que faltam e conclua de novo.

### UPLOAD_PART_INVALID

Uma parte chegou incompleta ou corrompida.

**Como corrigir:** Reenvie a parte indicada.

### UPLOAD_TICKET_INVALID

O tíquete do upload foi alterado ou é de outra conta.

**Como corrigir:** Inicie o upload de novo.

### UPLOAD_TOO_LARGE

O pacote passa de 200 MiB.

**Como corrigir:** Reduza o pacote para até 200 MiB.

### UPLOAD_USE_PARTS

O pacote é grande demais para um envio único.

**Como corrigir:** Envie este pacote em partes por /api/ogv/developer/upload/parts.

## Chaves e assinatura

### CHALLENGE_EXPIRED

O desafio do registro venceu antes de ser usado.

**Como corrigir:** Peça um novo desafio e repita o registro.

### CHANNEL_LOCKED_BY_SIGNATURE

A assinatura v1 inclui o canal, e trocá-lo a invalidaria.

**Como corrigir:** Submeta sem --channel ou assine de novo para o canal desejado.

### ENCRYPTED_KEY

A chave PEM ou OpenSSH está protegida por senha.

**Como corrigir:** Importe uma cópia sem senha com "ogv keys import"; o chaveiro do OGV pode protegê-la de novo.

### INVALID_PRIVATE_KEY

O arquivo não é uma chave privada Ed25519 legível.

**Como corrigir:** Use JSON do OGV, PEM PKCS#8, JWK ou OpenSSH sem senha.

### INVALID_PUBLIC_KEY

A chave pública está incompleta ou em um formato desconhecido.

**Como corrigir:** Envie uma chave pública Ed25519 em SPKI Base64, PEM, OpenSSH ou JWK.

### INVALID_SIGNATURE

A assinatura não corresponde a este arquivo. Reempacotar muda o hash.

**Como corrigir:** Assine o arquivo .ogv exato que foi enviado.

### INVALID_VAULT_ENVELOPE

A cópia da chave não está cifrada no formato esperado.

**Como corrigir:** Cifre a chave no dispositivo antes de enviá-la.

### KEY_ALREADY_REGISTERED

Outra conta já registrou esta chave.

**Como corrigir:** Gere uma chave nova para esta conta.

### KEY_FINGERPRINT_MISMATCH

O fingerprint do arquivo de assinatura não corresponde à chave pública dele.

**Como corrigir:** Gere a assinatura de novo; o arquivo foi alterado.

### KEY_MISMATCH

A chave privada e a pública não formam um par, ou a assinatura é de outra chave.

**Como corrigir:** Assine com a chave registrada.

### KEY_NOT_FOUND

A chave não está registrada na sua conta.

**Como corrigir:** Confira o keyId na lista de chaves da sua conta.

### KEY_NOT_REGISTERED

A assinatura é válida, mas a conta ainda não conhece esta chave.

**Como corrigir:** Registre a chave pública na sua conta e tente de novo.

### KEY_OWNER_MISMATCH

A chave está registrada em outra conta.

**Como corrigir:** Use uma chave da sua conta ou do proprietário do aplicativo.

### KEY_PROOF_INVALID

A prova de posse foi assinada com outra chave.

**Como corrigir:** Assine o desafio com a chave privada que corresponde à chave pública enviada.

### KEY_PROOF_REQUIRED

O registro chegou sem a prova de que você tem a chave privada.

**Como corrigir:** Peça um desafio e assine-o com a chave privada correspondente.

### KEY_RETIRED

A chave foi aposentada: releases antigas valem, novas não podem ser assinadas.

**Como corrigir:** Reative a chave ou assine com outra chave ativa.

### KEY_REVOKED

A chave foi revogada e não vale mais para nenhuma release.

**Como corrigir:** Gere uma chave nova, registre-a e assine de novo.

### MALFORMED_SIGNATURE

O arquivo de assinatura não é um .sig.json do OGV.

**Como corrigir:** Envie o arquivo .sig.json gerado pela CLI, sem alterações.

### NO_PRIVATE_KEY

O arquivo só tem a chave pública.

**Como corrigir:** Escolha o arquivo com a chave privada.

### PASSPHRASE_REQUIRED

A chave tem senha e não há terminal para pedi-la.

**Como corrigir:** Defina OGV_KEY_PASSPHRASE ou use OGV_SIGNING_KEY no CI.

### PRIVATE_KEY_EMBEDDED

Há uma chave privada dentro do projeto ou do pacote.

**Como corrigir:** Tire o arquivo da pasta do jogo. Se o pacote já saiu do seu computador, revogue a chave.

### PRIVATE_KEY_NOT_ALLOWED

Uma chave privada foi enviada no lugar da pública.

**Como corrigir:** Envie somente a chave pública. Se a privada foi exposta, revogue-a.

### SIGNATURE_REQUIRED

Esta etapa exige uma release assinada.

**Como corrigir:** Assine a release e envie de novo.

### SIGNING_KEY_AMBIGUOUS

Há mais de uma chave possível.

**Como corrigir:** Escolha uma com "ogv keys use <chave>" ou informe --key.

### SIGNING_KEY_NOT_FOUND

Nenhuma chave de assinatura foi encontrada neste computador.

**Como corrigir:** Rode "ogv keys new", ou informe --key ou OGV_SIGNING_KEY.

### UNSUPPORTED_ALGORITHM

A chave não é Ed25519. RSA e ECDSA não são aceitas.

**Como corrigir:** Gere uma chave Ed25519 com "ogv release keygen".

### VAULT_DECRYPT_FAILED

A senha está errada ou o arquivo foi alterado.

**Como corrigir:** Tente de novo. Sem a senha não há recuperação: crie outra chave e revogue esta.

### VAULT_NOT_FOUND

Esta chave nunca foi guardada na conta, ou a cópia foi apagada.

**Como corrigir:** Esta chave não tem cópia na conta. Use o arquivo local da chave.

### WEAK_PASSPHRASE

A senha é curta demais.

**Como corrigir:** Use 12 caracteres ou mais. Uma frase é mais fácil de lembrar.

## Conta e acesso

### ACCOUNT_REQUIRED

A sessão é anônima.

**Como corrigir:** Entre com uma conta Vespera.

### AUTH_REQUIRED

O pedido chegou ao servidor sem login nem token.

**Como corrigir:** Entre na sua conta ou informe um token em OGV_TOKEN.

### FORBIDDEN

Sua conta não tem o papel necessário neste aplicativo.

**Como corrigir:** Peça ao proprietário do aplicativo o papel necessário.

### FORBIDDEN_ROLE

Só a equipe de revisão pode fazer esta mudança de estado.

**Como corrigir:** Esta mudança de estado depende da equipe de revisão.

### LOGIN_CODE_EXPIRED

O código de login vale 2 minutos.

**Como corrigir:** O código expirou. Repita o login pelo navegador.

### LOGIN_CODE_INVALID

O código de login não corresponde a este computador.

**Como corrigir:** Repita o login pelo navegador.

### LOGIN_CODE_USED

Cada código de login só vale uma vez.

**Como corrigir:** O código já foi usado. Repita o login pelo navegador.

### LOGIN_DENIED

O acesso foi recusado no navegador.

**Como corrigir:** Rode "ogv login" de novo e escolha Conectar.

### LOGIN_REQUIRED

Este computador não está conectado à sua conta.

**Como corrigir:** Rode "ogv login" ou defina OGV_TOKEN.

### LOGIN_TIMEOUT

Ninguém confirmou o acesso no navegador em 5 minutos.

**Como corrigir:** Rode "ogv login" de novo.

### PRIVILEGE_ESCALATION_BLOCKED

Você tentou dar um papel maior que o seu.

**Como corrigir:** Peça ao proprietário para alterar este papel.

### REAUTH_REQUIRED

A operação é sensível e o seu login não é recente.

**Como corrigir:** Entre de novo na sua conta e repita a operação.

### SCOPE_MISSING

O token é válido, mas não tem o escopo desta operação.

**Como corrigir:** Crie um token que inclua o escopo indicado.

### TOKEN_APP_MISMATCH

O token foi restrito a outro aplicativo.

**Como corrigir:** Use um token deste aplicativo ou um token sem restrição de aplicativo.

### TOKEN_EXPIRED

O prazo do token acabou.

**Como corrigir:** Crie um novo token no Developer Center.

### TOKEN_INVALID

O token não existe ou foi copiado incompleto.

**Como corrigir:** Confira se o token foi copiado por inteiro ou crie outro no Developer Center.

### TOKEN_NOT_ALLOWED

Esta operação não aceita tokens, só a sua conta.

**Como corrigir:** Faça esta operação com a sua conta no Developer Center.

### TOKEN_REVOKED

O token foi revogado no Developer Center.

**Como corrigir:** Este token foi revogado. Crie outro no Developer Center.

## Projeto e código do jogo

### BROKEN_RELATIVE_REF

O HTML ou CSS aponta para um caminho inválido.

**Como corrigir:** Corrija o caminho relativo indicado.

### CI_TOKEN_EMBEDDED

Há um token de acesso dentro do projeto ou do pacote.

**Como corrigir:** Remova o token. Se o pacote já saiu do seu computador, revogue-o no Developer Center.

### COOKIE_ACCESS_ATTEMPT

O código usa cookies, que não existem no Runtime.

**Como corrigir:** Use OGV.storage ou OGV.saves.

### DISALLOWED_BINARY_EXTENSION

O projeto contém um executável.

**Como corrigir:** Remova o arquivo ou exclua-o com .ogvignore.

### DYNAMIC_CODE_EVAL

O código usa eval ou new Function.

**Como corrigir:** Reescreva sem gerar código em tempo de execução.

### EXTERNAL_FETCH_REFERENCE

O código faz pedidos à internet, que o Runtime bloqueia.

**Como corrigir:** Inclua os dados no pacote e leia com OGV.system.readAsset().

### EXTERNAL_SCRIPT_SRC

O HTML carrega um script da internet, que o Runtime bloqueia.

**Como corrigir:** Baixe a biblioteca para dentro do projeto.

### FORM_SUBMIT_BLOCKED

O jogo usa <form>. O sandbox do console bloqueia o envio, e o evento submit não acontece.

**Como corrigir:** Trate o clique do botão e a tecla Enter do campo.

### INVALID_FILE_PATH

O nome de um arquivo não é aceito no pacote.

**Como corrigir:** Renomeie sem caracteres especiais, sem .. e com até 256 caracteres.

### MISSING_REFERENCED_ASSET

O HTML ou CSS aponta para um arquivo que não está no projeto.

**Como corrigir:** Adicione o arquivo ou corrija o caminho. Confira também o .ogvignore.

### PARENT_WINDOW_ACCESS_ATTEMPT

O código tenta acessar a janela do console.

**Como corrigir:** Use window.OGV. O acesso a parent e top é bloqueado.

### RELATIVE_MEDIA_SRC

Uma tag de mídia ou o CSS usa um caminho relativo. O Runtime não serve arquivos por URL, e a mídia não aparece.

**Como corrigir:** Use OGV.system.getAssetUrl() depois de OGV.system.getInfo(), ou o carregador do kit.

### RELATIVE_MODULE_IMPORT

Um módulo importa outro arquivo por caminho relativo. O Runtime embute os scripts no HTML, e esse import não resolve.

**Como corrigir:** Junte os módulos com um bundler ou use scripts comuns, em ordem, no HTML.

### REQUIRED_FILE_MISSING

O manifesto aponta para um arquivo que não existe.

**Como corrigir:** Crie o arquivo ou corrija o caminho. Maiúsculas e minúsculas contam.

## Releases e pedidos

### ABORTED

A operação foi cancelada.

**Como corrigir:** Repita o comando; o envio continua de onde parou.

### APP_ID_MISMATCH

O id do manifesto é diferente do aplicativo informado.

**Como corrigir:** Use o aplicativo com o mesmo id do manifesto.

### APP_ID_TAKEN

O id do manifesto já pertence a outra conta.

**Como corrigir:** Escolha outro id no manifesto ou peça acesso ao proprietário.

### APP_NOT_FOUND

Não existe um aplicativo com este id para a sua conta.

**Como corrigir:** Confira o id do aplicativo.

### ARTIFACT_IMMUTABLE

O pacote de uma release submetida ou publicada não pode mudar.

**Como corrigir:** Incremente a versão e envie uma nova release.

### DUPLICATE_VERSION

Já existe uma release com esta versão e outro conteúdo.

**Como corrigir:** Incremente "version" no manifesto.

### HTTP_ERROR

O servidor respondeu com um erro sem detalhes.

**Como corrigir:** Tente de novo em instantes. Se repetir, rode "ogv doctor".

### INSECURE_SERVER

O endereço do servidor não usa HTTPS.

**Como corrigir:** Use https://. HTTP só é aceito em localhost.

### INVALID_PACKAGE

O pacote não passou na validação do servidor.

**Como corrigir:** Corrija os erros listados e empacote de novo.

### INVALID_REQUEST

Falta um campo ou um valor é inválido.

**Como corrigir:** Confira os campos enviados.

### INVALID_SEMVER

O texto não é uma versão SemVer.

**Como corrigir:** Use três números, como 1.2.3, ou 1.2.3-beta.1.

### INVALID_TRANSITION

O estado atual da release não permite esta operação.

**Como corrigir:** Envie o pacote de novo para criar outro rascunho.

### NETWORK_ERROR

Não foi possível falar com o servidor.

**Como corrigir:** Confira a internet, proxy ou VPN e rode "ogv doctor".

### NOTE_REQUIRED

Esta operação exige uma justificativa.

**Como corrigir:** Informe uma justificativa.

### NO_OP_TRANSITION

A release já está no estado pedido.

**Como corrigir:** A release já está neste estado; consulte o status.

### RELEASE_NOT_FOUND

A release não existe ou pertence a outro aplicativo.

**Como corrigir:** Confira o versionId e o aplicativo.

### SECURITY_BLOCK

O pacote contém algo proibido, como uma chave privada ou um executável.

**Como corrigir:** Remova o conteúdo indicado e empacote de novo.

### SERVICE_UNAVAILABLE

O serviço está temporariamente fora do ar.

**Como corrigir:** Tente de novo em instantes.

### TERMS_NOT_CONFIRMED

A submissão exige aceitar os termos de revisão.

**Como corrigir:** Confirme os termos de revisão.

### VERSION_MISMATCH

O pacote substituto tem outra versão.

**Como corrigir:** Crie uma nova release para mudar a versão.

### VERSION_NOT_MONOTONIC

A versão não é maior que a versão anterior.

**Como corrigir:** Use uma versão maior que a ativa no canal.

### WRITE_CONFLICT

Duas operações alteraram o mesmo registro ao mesmo tempo.

**Como corrigir:** Outra operação alterou o aplicativo. Tente de novo.
