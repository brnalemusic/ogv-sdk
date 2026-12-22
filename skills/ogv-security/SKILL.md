---
name: ogv-security
version: "0.2.0-beta"
description: Regras obrigatórias de segurança, sandbox, CSP, assinaturas Ed25519, análise diferencial e revogações no OGV.
triggers: [seguranca, security, sandbox, csp, xss, permissoes, rpc, zip, assinatura, ed25519, revogacao, rollback, diff]
---

# Skill: `ogv-security`

## Objetivo
Garantir que pacotes OGV e atualizações funcionem dentro do sandbox de origem opaca e preservem a cadeia criptográfica de confiança.

## Condições de utilização
Use ao revisar código, declarar permissões, assinar releases, auditar diffs entre versões ou investigar bloqueios de CSP/revogação.

## Instruções
1. Nunca confie em `innerHTML` com dados não sanitizados; use `textContent` ou criação explícita de nós DOM.
2. Declare **apenas** permissões realmente utilizadas em `manifest.json`.
3. Não tente contornar o sandbox (`allow-same-origin` nunca é concedido).
4. Não inclua scripts externos (`<script src="https://...">`) nem chamadas `fetch('https://...')`.
5. Evite `eval()` e `new Function()`; ambos disparam alertas críticos de segurança na inspeção.
6. Não inclua executáveis (`.exe`, `.dll`, `.sh`, `.bat`, `.apk`).
7. Assine releases com chave Ed25519 privada local (`ogv release sign`), mantendo a chave fora do código-fonte e de prompts de IA.
8. Audite sempre o relatório diferencial (`ogv release validate --base`) antes de submeter — pequenas atualizações não são automaticamente seguras.

## APIs disponíveis
- `OGV.permissions.list()`, `has()`, `request()`
- `OGV.system.getAssetUrl(path)`, `readAsset(path)`
- SDK Trust: `@brnalemusic/ogv-sdk/trust` (`verifyReleaseDeveloperSignature`, `verifySignedDistributionMetadata`, `validateRollbackEligibility`)
- SDK Diff: `@brnalemusic/ogv-sdk/diff` (`compareOgvPackages`)

## Exemplos executáveis
```js
if (window.OGV.permissions.has('notifications')) {
  await window.OGV.notifications.show({ title: 'Recorde!', body: 'Nova marca alcançada.' });
}
```

## Restrições
- `connect-src 'none'`, `frame-src 'none'`, `object-src 'none'`, `form-action 'none'`.
- `window.open` é neutralizado pelo bootstrap.
- Nenhum acesso a cookies, tokens, créditos ou armazenamento do Shell.
- Tokens CI/CD (`ogv_ci_...`) nunca escalam para privilégios administrativos nem ignoram revisão/contrassinatura.
- Rollbacks e metadados antigos são bloqueados por sequência monotônica e exigem autorização explícita da OGV Trust Authority.

## Erros comuns
- Pedir `notifications` ou `fullscreen` sem necessidade.
- Inserir texto de entrada do usuário via `innerHTML`.
- Reaproveitar chave Ed25519 revogada ou commitar `.ogv-key.json`.

## Critérios de validação
- `ogv validate`, `ogv inspect` e `ogv release validate --base` sem `securityAlerts` de severidade `critical`.

## Referências
- `docs/OGV_FORMAT_SPEC.md`
- `docs/SDK_REFERENCE.md`
- `docs/ogv/SECURITY_REPORT.md`
