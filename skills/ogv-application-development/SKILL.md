---
name: ogv-application-development
version: "0.1.0-beta"
description: Padrões para aplicativos utilitários, editores, calculadoras e ferramentas no OGV.
triggers: [aplicativo, app, utilitario, editor, calculadora, notas, produtividade]
---

# Skill: `ogv-application-development`

## Objetivo
Criar aplicativos de primeira classe (`type: "application"`) com persistência confiável, foco limpo e suporte completo a desktop, mobile e controle.

## Condições de utilização
Use quando `manifest.type === "application"` (editores, calculadoras, diagnósticos, players, ferramentas).

## Instruções
1. Defina `type: "application"` e `offlineCompatible: true` quando não depender de rede.
2. Persista estado automaticamente (com debounce) em `OGV.storage` ou `OGV.saves`.
3. Use `OGV.keyboard.requestInput()` quando precisar de entrada textual em sessões comandadas por controle.
4. Garanta áreas de toque confortáveis (mínimo 44px) e layout fluido em portrait e landscape.
5. Respeite `OGV.display.isReducedMotion()` para transições discretas.

## APIs disponíveis
- `OGV.storage.*`, `OGV.saves.*`
- `OGV.keyboard.requestInput()`, `dismiss()`
- `OGV.notifications.show()` (com permissão `"notifications"`)
- `OGV.display.getSafeArea()`, `isReducedMotion()`

## Exemplos executáveis
```js
async function renameDocument(current) {
  const res = await window.OGV?.keyboard.requestInput({
    initialValue: current,
    placeholder: 'Nome do documento',
    maxLength: 64,
  });
  return res?.submitted ? res.value : current;
}
```

## Restrições
- Não assuma que todo usuário está em desktop com mouse.
- Respeite a cota de armazenamento de 4 MiB por app (`OGV.storage.getQuota()`).

## Erros comuns
- Perder rascunhos ao sair sem debounce/save em `OGV.lifecycle.onBeforeExit()`.
- Esconder botões essenciais em viewports estreitos.

## Critérios de validação
- Estado persiste após fechar e reabrir o aplicativo.
- UI utilizável com teclado, mouse, controle e touch.

## Referências
- `docs/ogv/SDK_REFERENCE.md`
- `docs/ogv/GETTING_STARTED.md`
