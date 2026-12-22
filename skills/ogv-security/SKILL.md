---
name: ogv-security
version: "0.1.0-beta"
description: Regras obrigatórias de segurança, isolamento de sandbox, CSP e permissões mínimas no OGV.
triggers: [seguranca, security, sandbox, csp, xss, permissoes, rpc, zip]
---

# Skill: `ogv-security`

## Objetivo
Garantir que pacotes OGV funcionem perfeitamente dentro do sandbox de origem opaca e passem na revisão administrativa.

## Condições de utilização
Use ao revisar código, declarar permissões, manipular dados do usuário ou investigar bloqueios de CSP.

## Instruções
1. Nunca confie em `innerHTML` com dados não sanitizados; use `textContent` ou criação explícita de nós DOM.
2. Declare **apenas** permissões realmente utilizadas em `manifest.json`.
3. Não tente contornar o sandbox (`allow-same-origin` nunca é concedido).
4. Não inclua scripts externos (`<script src="https://...">`) nem chamadas `fetch('https://...')`.
5. Evite `eval()` e `new Function()`; ambos disparam alertas de segurança na inspeção.
6. Não inclua executáveis (`.exe`, `.dll`, `.sh`, `.bat`, `.apk`).

## APIs disponíveis
- `OGV.permissions.list()`, `has()`, `request()`
- `OGV.system.getAssetUrl(path)`, `readAsset(path)`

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

## Erros comuns
- Pedir `notifications` ou `fullscreen` sem necessidade.
- Inserir texto de entrada do usuário via `innerHTML`.

## Critérios de validação
- `ogv validate` e `ogv inspect` sem `securityAlerts` de severidade `critical`.

## Referências
- `docs/ogv/OGV_FORMAT_SPEC.md`
- `docs/ogv/SDK_REFERENCE.md`
