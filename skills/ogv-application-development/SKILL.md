---
name: ogv-application-development
description: Implemente aplicativos OGV como editores, calculadoras e utilitários, com persistência e foco.
---

## Objetivo

Criar um título `type: "application"` utilizável com teclado, controle e toque.

1. Use HTML semântico, rótulos visíveis e foco previsível. Para controle, use `OGV.keyboard.requestInput()` por ação explícita; respeite `submitted`.
2. Use `storage` para strings e `saves` para dados estruturados. Declare a permissão `storage`, aguarde as escritas e mostre erro ou modo temporário quando necessário.
3. Grave durante o uso, com debounce quando apropriado. `onBeforeExit` não garante que uma escrita assíncrona termine. Antes de sair por ação explícita, aguarde o save.
4. Para atualização de dados persistidos, declare o schema e migre preservando a versão anterior.

## Critérios de validação

Tarefa principal completa nas entradas anunciadas; vazio, reabertura, negação de permissão e erro de save verificados.

Consulte [Aplicativos](https://chatvespera.vercel.app/ogv/docs?doc=primeiro-app) e [Migração](https://chatvespera.vercel.app/ogv/docs?doc=migracao-de-saves).
