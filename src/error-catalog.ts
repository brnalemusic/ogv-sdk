/** Cause and fix for every code the SDK, the CLI, the Runtime and the API can show. Works offline. */
import { OGV_ERRORS, type OgvErrorCode } from './errors.js';

export interface OgvErrorExplanation {
  code: string;
  cause: string;
  action: string;
  /** HTTP status when the code comes from the API. */
  status?: number;
}

const API_CAUSES: Record<OgvErrorCode, string> = {
  AUTH_REQUIRED: 'O pedido chegou ao servidor sem login nem token.',
  TOKEN_INVALID: 'O token não existe ou foi copiado incompleto.',
  TOKEN_EXPIRED: 'O prazo do token acabou.',
  TOKEN_REVOKED: 'O token foi revogado no Developer Center.',
  TOKEN_NOT_ALLOWED: 'Esta operação não aceita tokens, só a sua conta.',
  SCOPE_MISSING: 'O token é válido, mas não tem o escopo desta operação.',
  TOKEN_APP_MISMATCH: 'O token foi restrito a outro aplicativo.',
  ACCOUNT_REQUIRED: 'A sessão é anônima.',
  FORBIDDEN: 'Sua conta não tem o papel necessário neste aplicativo.',
  FORBIDDEN_ROLE: 'Só a equipe de revisão pode fazer esta mudança de estado.',
  PRIVILEGE_ESCALATION_BLOCKED: 'Você tentou dar um papel maior que o seu.',
  REAUTH_REQUIRED: 'A operação é sensível e o seu login não é recente.',
  APP_ID_TAKEN: 'O id do manifesto já pertence a outra conta.',
  APP_NOT_FOUND: 'Não existe um aplicativo com este id para a sua conta.',
  RELEASE_NOT_FOUND: 'A release não existe ou pertence a outro aplicativo.',
  KEY_NOT_FOUND: 'A chave não está registrada na sua conta.',
  VAULT_NOT_FOUND: 'Esta chave nunca foi guardada na conta, ou a cópia foi apagada.',
  INVALID_PUBLIC_KEY: 'A chave pública está incompleta ou em um formato desconhecido.',
  UNSUPPORTED_ALGORITHM: 'A chave não é Ed25519. RSA e ECDSA não são aceitas.',
  PRIVATE_KEY_NOT_ALLOWED: 'Uma chave privada foi enviada no lugar da pública.',
  KEY_NOT_REGISTERED: 'A assinatura é válida, mas a conta ainda não conhece esta chave.',
  KEY_OWNER_MISMATCH: 'A chave está registrada em outra conta.',
  KEY_ALREADY_REGISTERED: 'Outra conta já registrou esta chave.',
  KEY_REVOKED: 'A chave foi revogada e não vale mais para nenhuma release.',
  KEY_RETIRED: 'A chave foi aposentada: releases antigas valem, novas não podem ser assinadas.',
  KEY_MISMATCH: 'A chave privada e a pública não formam um par, ou a assinatura é de outra chave.',
  KEY_FINGERPRINT_MISMATCH: 'O fingerprint do arquivo de assinatura não corresponde à chave pública dele.',
  KEY_PROOF_REQUIRED: 'O registro chegou sem a prova de que você tem a chave privada.',
  KEY_PROOF_INVALID: 'A prova de posse foi assinada com outra chave.',
  CHALLENGE_EXPIRED: 'O desafio do registro venceu antes de ser usado.',
  INVALID_VAULT_ENVELOPE: 'A cópia da chave não está cifrada no formato esperado.',
  SIGNATURE_REQUIRED: 'Esta etapa exige uma release assinada.',
  INVALID_SIGNATURE: 'A assinatura não corresponde a este arquivo. Reempacotar muda o hash.',
  MALFORMED_SIGNATURE: 'O arquivo de assinatura não é um .sig.json do OGV.',
  CHANNEL_LOCKED_BY_SIGNATURE: 'A assinatura v1 inclui o canal, e trocá-lo a invalidaria.',
  ARTIFACT_IMMUTABLE: 'O pacote de uma release submetida ou publicada não pode mudar.',
  INVALID_PACKAGE: 'O pacote não passou na validação do servidor.',
  SECURITY_BLOCK: 'O pacote contém algo proibido, como uma chave privada ou um executável.',
  APP_ID_MISMATCH: 'O id do manifesto é diferente do aplicativo informado.',
  VERSION_MISMATCH: 'O pacote substituto tem outra versão.',
  DUPLICATE_VERSION: 'Já existe uma release com esta versão e outro conteúdo.',
  VERSION_NOT_MONOTONIC: 'A versão não é maior que a versão anterior.',
  INVALID_TRANSITION: 'O estado atual da release não permite esta operação.',
  NO_OP_TRANSITION: 'A release já está no estado pedido.',
  NOTE_REQUIRED: 'Esta operação exige uma justificativa.',
  TERMS_NOT_CONFIRMED: 'A submissão exige aceitar os termos de revisão.',
  WRITE_CONFLICT: 'Duas operações alteraram o mesmo registro ao mesmo tempo.',
  INVALID_REQUEST: 'Falta um campo ou um valor é inválido.',
  UPLOAD_TOO_LARGE: 'O pacote passa de 200 MiB.',
  UPLOAD_USE_PARTS: 'O pacote é grande demais para um envio único.',
  UPLOAD_TICKET_INVALID: 'O tíquete do upload foi alterado ou é de outra conta.',
  UPLOAD_EXPIRED: 'O upload ficou parado por mais de 24 horas.',
  UPLOAD_PART_INVALID: 'Uma parte chegou incompleta ou corrompida.',
  UPLOAD_INCOMPLETE: 'Ainda faltam partes do pacote no servidor.',
  UPLOAD_HASH_MISMATCH: 'O arquivo montado no servidor é diferente do anunciado.',
  LOGIN_CODE_INVALID: 'O código de login não corresponde a este computador.',
  LOGIN_CODE_EXPIRED: 'O código de login vale 2 minutos.',
  LOGIN_CODE_USED: 'Cada código de login só vale uma vez.',
  SERVICE_UNAVAILABLE: 'O serviço está temporariamente fora do ar.',
};

type Entry = readonly [cause: string, action: string];

const zipDamaged: Entry = ['O arquivo .ogv está truncado, corrompido ou não é um ZIP válido.', 'Gere o arquivo de novo com "ogv pack". Se ele foi baixado, baixe outra vez.'];
const zipBomb: Entry = ['O conteúdo descompactado é grande demais para o tamanho do arquivo.', 'Gere o pacote com "ogv pack" e reduza arquivos muito repetitivos ou vazios.'];
const integer: Entry = ['O valor precisa ser um número inteiro dentro do intervalo aceito.', 'Use um inteiro a partir de 1.'];
const rpcIdentity: Entry = ['A mensagem não veio da sessão atual do Runtime.', 'Use apenas window.OGV. Não monte mensagens RPC à mão.'];
const rollback: Entry = ['A versão escolhida não pode voltar a ser a ativa.', 'Escolha uma versão já publicada, não revogada e compatível com os saves atuais.'];
const diffInfo = (what: string): Entry => [`${what} em relação à versão anterior.`, 'É um aviso para a revisão. Explique a mudança nas notas da versão.'];

const LOCAL: Record<string, Entry> = {
  // Project and manifest
  MANIFEST_MISSING: ['Não há manifest.json na raiz do projeto.', 'Rode o comando na pasta do jogo ou crie um projeto com "ogv init".'],
  MANIFEST_INVALID_JSON: ['O manifest.json tem um erro de sintaxe.', 'Confira vírgulas e aspas; JSON não aceita comentários nem vírgula no fim.'],
  MANIFEST_NOT_OBJECT: ['O manifest.json não é um objeto.', 'O arquivo deve começar com { e terminar com }.'],
  MANIFEST_UNSUPPORTED_SCHEMA: ['schemaVersion não é suportado.', 'Use "schemaVersion": 1.'],
  MANIFEST_FIELD_MISSING: ['Falta um campo obrigatório que aponta para um arquivo.', 'Preencha o campo indicado com um caminho dentro do projeto.'],
  MANIFEST_INVALID_PATH: ['Um caminho do manifesto sai da pasta do projeto ou tem caracteres proibidos.', 'Use caminhos relativos com /, sem .. e sem / no início.'],
  MANIFEST_INVALID_ENTRY_EXT: ['entry não aponta para um arquivo HTML.', 'Use "entry": "index.html".'],
  MANIFEST_INVALID_ID: ['O id está fora do formato.', 'Use letras minúsculas, números, ponto, hífen ou sublinhado, com 3 a 64 caracteres.'],
  MANIFEST_INVALID_NAME: ['O nome está vazio ou longo demais.', 'Informe o nome do jogo dentro do limite indicado.'],
  MANIFEST_INVALID_DESCRIPTION: ['A descrição está curta ou longa demais.', 'Escreva uma descrição dentro do limite indicado.'],
  MANIFEST_INVALID_VERSION: ['A versão não segue o SemVer.', 'Use três números, como 1.0.0, ou rode "ogv bump".'],
  MANIFEST_INVALID_DEVELOPER: ['Falta o objeto developer.', 'Adicione "developer": { "id": "...", "name": "..." }.'],
  MANIFEST_INVALID_DEVELOPER_ID: ['developer.id está fora do formato.', 'Use de 2 a 64 caracteres.'],
  MANIFEST_INVALID_DEVELOPER_NAME: ['developer.name está vazio ou longo demais.', 'Informe seu nome ou o do estúdio.'],
  MANIFEST_INVALID_DEVELOPER_URL: ['developer.url não é um endereço seguro.', 'Use uma URL completa com https:// ou remova o campo.'],
  MANIFEST_INVALID_TYPE: ['type não é reconhecido.', 'Use "game" ou "application".'],
  MANIFEST_INVALID_MIN_RUNTIME: ['minRuntimeVersion não segue o SemVer.', 'Use "0.1.0" se não depende de um Runtime mais novo.'],
  MANIFEST_INVALID_SDK_VERSION: ['sdkVersion não segue o SemVer.', 'Use a versão que "ogv version" mostra.'],
  MANIFEST_INVALID_INPUT_METHODS: ['inputMethods está vazio ou não é uma lista.', 'Liste as entradas que o jogo realmente aceita.'],
  MANIFEST_UNKNOWN_INPUT_METHOD: ['inputMethods tem um valor desconhecido.', 'Use keyboard, mouse, gamepad ou touch.'],
  MANIFEST_INVALID_ORIENTATIONS: ['orientations está vazio ou não é uma lista.', 'Use ["any"] se o jogo se adapta às duas.'],
  MANIFEST_UNKNOWN_ORIENTATION: ['orientations tem um valor desconhecido.', 'Use any, landscape ou portrait.'],
  MANIFEST_INVALID_PERMISSIONS: ['permissions não é uma lista.', 'Use [] se o jogo não precisa de nenhuma.'],
  MANIFEST_UNKNOWN_PERMISSION: ['permissions tem um valor desconhecido.', 'Use storage, audio, gamepad, keyboard, notifications, fullscreen, achievements, clipboard-write ou microphone.'],
  MANIFEST_INVALID_ICONS: ['Falta icons.default.', 'Aponte para um PNG quadrado em assets/ ou rode "ogv media generate".'],
  MANIFEST_INVALID_COVERS: ['Faltam as capas da Loja.', 'Informe covers.landscape (16:9) e covers.banner (21:9) em assets/.'],
  MANIFEST_INVALID_OFFLINE_FLAG: ['offlineCompatible não é booleano.', 'Use true ou false, sem aspas.'],
  MANIFEST_INVALID_STORAGE_SCHEMA: integer,
  MANIFEST_INVALID_STORAGE_SCHEMA_VERSION: integer,
  MANIFEST_INVALID_MIN_SAVE_VERSION: ['minCompatibleSaveVersion é inválido ou maior que storageSchemaVersion.', 'Use um inteiro entre 1 e storageSchemaVersion.'],
  MANIFEST_INVALID_SCREENSHOTS: ['screenshots não é uma lista válida.', 'Liste caminhos de PNG em assets/, dentro do limite indicado.'],
  MANIFEST_INVALID_CATEGORIES: ['categories não é uma lista válida.', 'Use uma lista curta de textos.'],
  MANIFEST_PRICING_UNSUPPORTED: ['A Loja só aceita jogos gratuitos.', 'Use "pricingTier": "free".'],
  MANIFEST_INVALID_AGE_RATING: ['A classificação indicativa não é reconhecida.', 'Use L, 10, 12, 14, 16 ou 18.'],
  MANIFEST_GAME_NO_GAMEPAD: ['O jogo não declara suporte a controle.', 'É um aviso. Implemente o controle e inclua "gamepad" em inputMethods.'],
  MANIFEST_NO_TOUCH: ['O jogo não declara suporte a toque.', 'É um aviso. Implemente o toque e inclua "touch" em inputMethods.'],
  MANIFEST_MEDIA_NOT_IN_ASSETS: ['Uma imagem da Loja está fora de assets/.', 'Mova o arquivo para assets/ e corrija o manifesto.'],
  MANIFEST_MEDIA_NOT_PNG: ['Uma imagem da Loja não é PNG.', 'Converta para PNG; trocar só a extensão não basta.'],
  REQUIRED_FILE_MISSING: ['O manifesto aponta para um arquivo que não existe.', 'Crie o arquivo ou corrija o caminho. Maiúsculas e minúsculas contam.'],
  INVALID_FILE_PATH: ['O nome de um arquivo não é aceito no pacote.', 'Renomeie sem caracteres especiais, sem .. e com até 256 caracteres.'],
  RUNTIME_VERSION_INCOMPATIBLE: ['O jogo pede um Runtime mais novo que o disponível.', 'Reduza minRuntimeVersion se o jogo não depende do recurso novo.'],

  // Store media
  MEDIA_INVALID_PNG: ['O arquivo não é um PNG íntegro.', 'Exporte o PNG de novo.'],
  MEDIA_INVALID_ASPECT_RATIO: ['A imagem está na proporção errada.', 'Rode "ogv media resize <arte.png>" para gerar os tamanhos certos.'],
  MEDIA_RESOLUTION_TOO_LOW: ['A imagem é pequena demais.', 'Exporte a arte em resolução maior; ampliar deixa a imagem borrada.'],
  MEDIA_RESOLUTION_TOO_HIGH: ['A imagem é grande demais.', 'Rode "ogv media resize <arte.png>".'],
  MEDIA_FILE_TOO_LARGE: ['O arquivo da imagem passa do limite.', 'Reduza a resolução ou otimize o PNG.'],

  // Content and security
  PRIVATE_KEY_EMBEDDED: ['Há uma chave privada dentro do projeto ou do pacote.', 'Tire o arquivo da pasta do jogo. Se o pacote já saiu do seu computador, revogue a chave.'],
  CI_TOKEN_EMBEDDED: ['Há um token de acesso dentro do projeto ou do pacote.', 'Remova o token. Se o pacote já saiu do seu computador, revogue-o no Developer Center.'],
  DISALLOWED_BINARY_EXTENSION: ['O projeto contém um executável.', 'Remova o arquivo ou exclua-o com .ogvignore.'],
  PARENT_WINDOW_ACCESS_ATTEMPT: ['O código tenta acessar a janela do console.', 'Use window.OGV. O acesso a parent e top é bloqueado.'],
  COOKIE_ACCESS_ATTEMPT: ['O código usa cookies, que não existem no Runtime.', 'Use OGV.storage ou OGV.saves.'],
  EXTERNAL_SCRIPT_SRC: ['O HTML carrega um script da internet, que o Runtime bloqueia.', 'Baixe a biblioteca para dentro do projeto.'],
  EXTERNAL_FETCH_REFERENCE: ['O código faz pedidos à internet, que o Runtime bloqueia.', 'Inclua os dados no pacote e leia com OGV.system.readAsset().'],
  EXTERNAL_DEPENDENCY_ADDED: diffInfo('Há uma dependência externa nova'),
  DYNAMIC_CODE_EVAL: ['O código usa eval ou new Function.', 'Reescreva sem gerar código em tempo de execução.'],
  BROKEN_RELATIVE_REF: ['O HTML ou CSS aponta para um caminho inválido.', 'Corrija o caminho relativo indicado.'],
  MISSING_REFERENCED_ASSET: ['O HTML ou CSS aponta para um arquivo que não está no projeto.', 'Adicione o arquivo ou corrija o caminho. Confira também o .ogvignore.'],
  RELATIVE_MODULE_IMPORT: ['Um módulo importa outro arquivo por caminho relativo. O Runtime embute os scripts no HTML, e esse import não resolve.', 'Junte os módulos com um bundler ou use scripts comuns, em ordem, no HTML.'],
  FORM_SUBMIT_BLOCKED: ['O jogo usa <form>. O sandbox do console bloqueia o envio, e o evento submit não acontece.', 'Trate o clique do botão e a tecla Enter do campo.'],
  RELATIVE_MEDIA_SRC: ['Uma tag de mídia ou o CSS usa um caminho relativo. O Runtime não serve arquivos por URL, e a mídia não aparece.', 'Use OGV.system.getAssetUrl() depois de OGV.system.getInfo(), ou o carregador do kit.'],

  // Package
  ZIP_INVALID: zipDamaged, ZIP_NO_EOCD: zipDamaged, ZIP_INVALID_CD: zipDamaged, ZIP_TRUNCATED_CD: zipDamaged,
  ZIP_INVALID_CD_SIG: zipDamaged, ZIP_TRUNCATED_CD_ENTRY: zipDamaged, ZIP_INVALID_LOCAL_OFFSET: zipDamaged,
  ZIP_INVALID_LFH_SIG: zipDamaged, ZIP_DATA_OUT_OF_BOUNDS: zipDamaged, ZIP_DECOMPRESS_FAILED: zipDamaged,
  ZIP_CRC_MISMATCH: zipDamaged, ZIP_MULTIDISK_UNSUPPORTED: zipDamaged,
  ZIP_BOMB_RATIO: zipBomb, ZIP_BOMB_SIZE_EXCEEDED: zipBomb,
  ZIP_TOO_LARGE: ['O pacote passa de 200 MiB.', 'Comprima áudio e imagens ou remova arquivos com .ogvignore.'],
  ZIP_TOTAL_SIZE_EXCEEDED: ['O conteúdo descompactado passa de 600 MiB.', 'Reduza ou remova os maiores arquivos.'],
  ZIP_FILE_TOO_LARGE: ['Um arquivo passa de 100 MiB.', 'Divida ou comprima o arquivo indicado.'],
  ZIP_TOO_MANY_ENTRIES: ['O pacote tem mais de 2.000 arquivos.', 'Junte imagens em atlas e exclua fontes com .ogvignore.'],
  ZIP_ENCRYPTED_ENTRY: ['O pacote tem um arquivo com senha.', 'Gere o pacote com "ogv pack".'],
  ZIP_SYMLINK_REJECTED: ['O pacote tem um link simbólico.', 'Gere o pacote com "ogv pack".'],
  ZIP_UNSAFE_PATH: ['Um caminho do pacote sai da pasta do jogo.', 'Gere o pacote com "ogv pack".'],
  ZIP_DUPLICATE_ENTRY: ['Dois arquivos do pacote têm o mesmo caminho.', 'Gere o pacote com "ogv pack".'],
  ZIP_UNSUPPORTED_METHOD: ['O pacote usa uma compressão não suportada.', 'Gere o pacote com "ogv pack".'],
  DEFLATE_UNSUPPORTED: ['Este ambiente não tem suporte a compressão deflate.', 'Use Node.js 20 ou mais novo.'],

  // Keys and login on this computer
  INVALID_PRIVATE_KEY: ['O arquivo não é uma chave privada Ed25519 legível.', 'Use JSON do OGV, PEM PKCS#8, JWK ou OpenSSH sem senha.'],
  NO_PRIVATE_KEY: ['O arquivo só tem a chave pública.', 'Escolha o arquivo com a chave privada.'],
  ENCRYPTED_KEY: ['A chave PEM ou OpenSSH está protegida por senha.', 'Importe uma cópia sem senha com "ogv keys import"; o chaveiro do OGV pode protegê-la de novo.'],
  WEAK_PASSPHRASE: ['A senha é curta demais.', 'Use 12 caracteres ou mais. Uma frase é mais fácil de lembrar.'],
  VAULT_DECRYPT_FAILED: ['A senha está errada ou o arquivo foi alterado.', 'Tente de novo. Sem a senha não há recuperação: crie outra chave e revogue esta.'],
  PASSPHRASE_REQUIRED: ['A chave tem senha e não há terminal para pedi-la.', 'Defina OGV_KEY_PASSPHRASE ou use OGV_SIGNING_KEY no CI.'],
  SIGNING_KEY_NOT_FOUND: ['Nenhuma chave de assinatura foi encontrada neste computador.', 'Rode "ogv keys new", ou informe --key ou OGV_SIGNING_KEY.'],
  SIGNING_KEY_AMBIGUOUS: ['Há mais de uma chave possível.', 'Escolha uma com "ogv keys use <chave>" ou informe --key.'],
  LOGIN_REQUIRED: ['Este computador não está conectado à sua conta.', 'Rode "ogv login" ou defina OGV_TOKEN.'],
  LOGIN_DENIED: ['O acesso foi recusado no navegador.', 'Rode "ogv login" de novo e escolha Conectar.'],
  LOGIN_TIMEOUT: ['Ninguém confirmou o acesso no navegador em 5 minutos.', 'Rode "ogv login" de novo.'],
  NETWORK_ERROR: ['Não foi possível falar com o servidor.', 'Confira a internet, proxy ou VPN e rode "ogv doctor".'],
  INSECURE_SERVER: ['O endereço do servidor não usa HTTPS.', 'Use https://. HTTP só é aceito em localhost.'],
  HTTP_ERROR: ['O servidor respondeu com um erro sem detalhes.', 'Tente de novo em instantes. Se repetir, rode "ogv doctor".'],
  ABORTED: ['A operação foi cancelada.', 'Repita o comando; o envio continua de onde parou.'],

  // Release and trust
  INVALID_SEMVER: ['O texto não é uma versão SemVer.', 'Use três números, como 1.2.3, ou 1.2.3-beta.1.'],
  UNTRUSTED_AUTHORITY: ['A contrassinatura não é da autoridade oficial do OGV.', 'Não instale o pacote. Baixe-o de novo pela Loja.'],
  INVALID_COUNTERSIGNATURE: ['A contrassinatura não corresponde ao pacote.', 'Não instale o pacote. Baixe-o de novo pela Loja.'],
  INVALID_METADATA_SIGNATURE: ['Os metadados de distribuição foram alterados.', 'Atualize a Loja e tente de novo.'],
  METADATA_EXPIRED: ['Os metadados de distribuição venceram.', 'Confira o relógio do computador e atualize a Loja.'],
  METADATA_REPLAY_OR_DOWNGRADE: ['Os metadados são mais antigos que os já vistos.', 'Atualize a Loja. Se persistir, pode haver interferência na rede.'],
  ROLLBACK_NOT_AUTHORIZED: rollback, ROLLBACK_TARGET_NOT_FOUND: rollback, ROLLBACK_TARGET_REVOKED: rollback,
  ROLLBACK_HASH_MISMATCH: rollback, ROLLBACK_RUNTIME_INCOMPATIBLE: rollback, SAVE_SCHEMA_INCOMPATIBLE: rollback,
  INVALID_ROLLOUT_PERCENTAGE: ['A porcentagem não é aceita.', 'Use 1, 5, 10, 25, 50 ou 100.'],
  ROLLOUT_DECREASE_FORBIDDEN: ['A distribuição não pode diminuir.', 'Pause a distribuição ou publique uma correção.'],
  ROLLOUT_HALTED: ['A distribuição foi interrompida e não pode continuar.', 'Publique uma nova versão corrigida.'],
  ROLLOUT_ALREADY_COMPLETED: ['A distribuição já chegou a 100%.', 'Nada a fazer. Para mudar, publique outra versão.'],
  ROLLOUT_NOT_PAUSED: ['A distribuição não está pausada.', 'Use "resume" somente depois de "pause".'],
  HALT_REASON_REQUIRED: ['Interromper a distribuição exige um motivo.', 'Informe --reason com 3 caracteres ou mais.'],

  // Package comparison
  PERMISSIONS_EXPANDED: diffInfo('O jogo pede permissões novas'),
  COMMUNICATION_API_ADDED: diffInfo('O código passou a usar APIs de comunicação'),
  NEW_CRITICAL_SECURITY_ALERT: diffInfo('Há um alerta crítico novo'),
  NEW_WARNING_SECURITY_ALERT: diffInfo('Há um alerta de segurança novo'),
  ENTRY_CHANGED: diffInfo('O arquivo de entrada mudou'),
  RUNTIME_COMPATIBILITY_CHANGED: diffInfo('A versão mínima do Runtime mudou'),
  STORAGE_SCHEMA_CHANGED: diffInfo('O formato dos saves mudou'),
  MIN_SAVE_VERSION_RAISED: diffInfo('Saves antigos deixaram de ser aceitos'),

  // Runtime
  RPC_PERMISSION_DENIED: ['O jogo usou uma API sem ter a permissão.', 'Declare a permissão no manifesto e trate a recusa do jogador.'],
  RPC_RATE_LIMIT: ['O jogo fez mais de 120 chamadas à API por segundo.', 'Não chame OGV.* a cada quadro. Guarde o valor e use os eventos.'],
  RPC_NOTIFICATION_RATE_LIMIT: ['O jogo mostrou mais de 3 notificações em 10 segundos.', 'Agrupe os avisos ou mostre-os dentro do jogo.'],
  RPC_PAYLOAD_TOO_LARGE: ['Uma chamada levou mais de 1 MiB de dados.', 'Divida o save em slots menores.'],
  RPC_UNSERIALIZABLE: ['O valor enviado não pode virar JSON.', 'Envie objetos simples, sem funções nem referências circulares.'],
  RPC_UNKNOWN_METHOD: ['Este método não existe no Runtime.', 'Confira o nome na referência do SDK.'],
  RPC_INVALID_PARAMS: ['Os parâmetros da chamada não são um objeto.', 'Confira a assinatura do método na referência.'],
  RPC_HANDLER_ERROR: ['O Runtime aceitou a chamada, mas ela falhou.', 'Leia a mensagem. O caso mais comum é a cota de saves cheia.'],
  RPC_REJECTED: rpcIdentity, RPC_INVALID_ENVELOPE: rpcIdentity, RPC_INVALID_CHANNEL: rpcIdentity,
  RPC_SESSION_MISMATCH: rpcIdentity, RPC_APP_MISMATCH: rpcIdentity, RPC_NONCE_INVALID: rpcIdentity, RPC_INVALID_ID: rpcIdentity,
  BOOT_TIMEOUT: ['O jogo não chamou OGV.lifecycle.ready() em 12 segundos.', 'Chame ready() quando a primeira tela aparecer e veja no log se um erro interrompeu o início.'],
};

export const OGV_ERROR_CODES: readonly string[] = [...new Set([...Object.keys(OGV_ERRORS), ...Object.keys(LOCAL)])].sort();

export function explainOgvError(input: string): OgvErrorExplanation | null {
  const code = input.trim().toUpperCase().replace(/-/g, '_');
  if (Object.hasOwn(OGV_ERRORS, code)) {
    const { status, action } = OGV_ERRORS[code as OgvErrorCode];
    return { code, cause: API_CAUSES[code as OgvErrorCode], action, status };
  }
  if (!Object.hasOwn(LOCAL, code)) return null;
  const [cause, action] = LOCAL[code];
  return { code, cause, action };
}
