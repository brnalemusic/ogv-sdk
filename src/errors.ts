/** Stable API error codes: HTTP status and the action that resolves each one. */
export interface OgvErrorDefinition {
  status: number;
  action: string;
}

const define = (status: number, action: string): OgvErrorDefinition => ({ status, action });

export const OGV_ERRORS = {
  AUTH_REQUIRED: define(401, 'Entre na sua conta ou informe um token em OGV_TOKEN.'),
  TOKEN_INVALID: define(401, 'Confira se o token foi copiado por inteiro ou crie outro no Developer Center.'),
  TOKEN_EXPIRED: define(401, 'Crie um novo token no Developer Center.'),
  TOKEN_REVOKED: define(401, 'Este token foi revogado. Crie outro no Developer Center.'),
  TOKEN_NOT_ALLOWED: define(403, 'Faça esta operação com a sua conta no Developer Center.'),
  SCOPE_MISSING: define(403, 'Crie um token que inclua o escopo indicado.'),
  TOKEN_APP_MISMATCH: define(403, 'Use um token deste aplicativo ou um token sem restrição de aplicativo.'),
  ACCOUNT_REQUIRED: define(403, 'Entre com uma conta Vespera.'),
  FORBIDDEN: define(403, 'Peça ao proprietário do aplicativo o papel necessário.'),
  FORBIDDEN_ROLE: define(403, 'Esta mudança de estado depende da equipe de revisão.'),
  PRIVILEGE_ESCALATION_BLOCKED: define(403, 'Peça ao proprietário para alterar este papel.'),
  REAUTH_REQUIRED: define(403, 'Entre de novo na sua conta e repita a operação.'),
  APP_ID_TAKEN: define(403, 'Escolha outro id no manifesto ou peça acesso ao proprietário.'),
  APP_NOT_FOUND: define(404, 'Confira o id do aplicativo.'),
  RELEASE_NOT_FOUND: define(404, 'Confira o versionId e o aplicativo.'),
  KEY_NOT_FOUND: define(404, 'Confira o keyId na lista de chaves da sua conta.'),
  VAULT_NOT_FOUND: define(404, 'Esta chave não tem cópia na conta. Use o arquivo local da chave.'),

  INVALID_PUBLIC_KEY: define(400, 'Envie uma chave pública Ed25519 em SPKI Base64, PEM, OpenSSH ou JWK.'),
  UNSUPPORTED_ALGORITHM: define(400, 'Gere uma chave Ed25519 com "ogv release keygen".'),
  PRIVATE_KEY_NOT_ALLOWED: define(400, 'Envie somente a chave pública. Se a privada foi exposta, revogue-a.'),
  KEY_NOT_REGISTERED: define(400, 'Registre a chave pública na sua conta e tente de novo.'),
  KEY_OWNER_MISMATCH: define(403, 'Use uma chave da sua conta ou do proprietário do aplicativo.'),
  KEY_ALREADY_REGISTERED: define(409, 'Gere uma chave nova para esta conta.'),
  KEY_REVOKED: define(400, 'Gere uma chave nova, registre-a e assine de novo.'),
  KEY_RETIRED: define(400, 'Reative a chave ou assine com outra chave ativa.'),
  KEY_MISMATCH: define(400, 'Assine com a chave registrada.'),
  KEY_FINGERPRINT_MISMATCH: define(400, 'Gere a assinatura de novo; o arquivo foi alterado.'),
  KEY_PROOF_REQUIRED: define(400, 'Peça um desafio e assine-o com a chave privada correspondente.'),
  KEY_PROOF_INVALID: define(400, 'Assine o desafio com a chave privada que corresponde à chave pública enviada.'),
  CHALLENGE_EXPIRED: define(400, 'Peça um novo desafio e repita o registro.'),
  INVALID_VAULT_ENVELOPE: define(400, 'Cifre a chave no dispositivo antes de enviá-la.'),

  SIGNATURE_REQUIRED: define(400, 'Assine a release e envie de novo.'),
  INVALID_SIGNATURE: define(400, 'Assine o arquivo .ogv exato que foi enviado.'),
  MALFORMED_SIGNATURE: define(400, 'Envie o arquivo .sig.json gerado pela CLI, sem alterações.'),
  CHANNEL_LOCKED_BY_SIGNATURE: define(409, 'Submeta sem --channel ou assine de novo para o canal desejado.'),
  ARTIFACT_IMMUTABLE: define(409, 'Incremente a versão e envie uma nova release.'),

  INVALID_PACKAGE: define(400, 'Corrija os erros listados e empacote de novo.'),
  SECURITY_BLOCK: define(400, 'Remova o conteúdo indicado e empacote de novo.'),
  APP_ID_MISMATCH: define(400, 'Use o aplicativo com o mesmo id do manifesto.'),
  VERSION_MISMATCH: define(400, 'Crie uma nova release para mudar a versão.'),
  DUPLICATE_VERSION: define(409, 'Incremente "version" no manifesto.'),
  VERSION_NOT_MONOTONIC: define(409, 'Use uma versão maior que a ativa no canal.'),
  INVALID_TRANSITION: define(409, 'Envie o pacote de novo para criar outro rascunho.'),
  NO_OP_TRANSITION: define(409, 'A release já está neste estado; consulte o status.'),
  NOTE_REQUIRED: define(400, 'Informe uma justificativa.'),
  TERMS_NOT_CONFIRMED: define(400, 'Confirme os termos de revisão.'),
  WRITE_CONFLICT: define(409, 'Outra operação alterou o aplicativo. Tente de novo.'),

  INVALID_REQUEST: define(400, 'Confira os campos enviados.'),
  UPLOAD_TOO_LARGE: define(413, 'Reduza o pacote para até 200 MiB.'),
  UPLOAD_USE_PARTS: define(413, 'Envie este pacote em partes por /api/ogv/developer/upload/parts.'),
  UPLOAD_TICKET_INVALID: define(400, 'Inicie o upload de novo.'),
  UPLOAD_EXPIRED: define(410, 'O upload expirou. Inicie de novo.'),
  UPLOAD_PART_INVALID: define(400, 'Reenvie a parte indicada.'),
  UPLOAD_INCOMPLETE: define(409, 'Envie as partes que faltam e conclua de novo.'),
  UPLOAD_HASH_MISMATCH: define(400, 'O arquivo mudou ou foi corrompido. Inicie o upload de novo.'),
  LOGIN_CODE_INVALID: define(400, 'Repita o login pelo navegador.'),
  LOGIN_CODE_EXPIRED: define(400, 'O código expirou. Repita o login pelo navegador.'),
  LOGIN_CODE_USED: define(409, 'O código já foi usado. Repita o login pelo navegador.'),
  SERVICE_UNAVAILABLE: define(503, 'Tente de novo em instantes.'),
} as const satisfies Record<string, OgvErrorDefinition>;

export type OgvErrorCode = keyof typeof OGV_ERRORS;

export class OgvApiError extends Error {
  constructor(
    readonly code: OgvErrorCode,
    message: string,
    readonly details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'OgvApiError';
  }
}

export function getOgvErrorDefinition(code: unknown): OgvErrorDefinition | null {
  return typeof code === 'string' && Object.hasOwn(OGV_ERRORS, code) ? OGV_ERRORS[code as OgvErrorCode] : null;
}
