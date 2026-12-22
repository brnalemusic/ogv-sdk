---
name: ogv-sdk
description: Integre window.OGV respeitando métodos reais, permissões, eventos e retornos.
---

## Objetivo

Usar o SDK injetado pelo Runtime sem presumir APIs ou permissões.

1. Consulte o módulo relevante no guia `sdk-referencia`. Diferencie getters síncronos, Promises RPC, erros, retornos nulos e funções de unsubscribe.
2. Verifique permissões declaradas e concedidas: `storage` para storage/saves, `gamepad` para vibração, `fullscreen`, `notifications` e `achievements` para módulos correspondentes.
3. Faça persistência durante o uso. Para migrar, compare o schema local, preserve backup e trate `migrated`, `rolledBack` e `error`.
4. Use VFS para assets locais após handshake; teste no Runtime real. O helper standalone não comprova RPC, permissões ou persistência.

## Critérios de validação

Exercite chamada bem-sucedida e falha ou recusa recuperável. Verifique listeners e estado após pausa/saída.

Consulte [SDK](https://chatvespera.vercel.app/ogv/docs?doc=sdk-referencia) e [Saves](https://chatvespera.vercel.app/ogv/docs?doc=migracao-de-saves).
