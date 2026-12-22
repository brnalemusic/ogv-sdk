---
name: ogv-packaging
version: "0.1.0-beta"
description: Como estruturar, compilar, empacotar, gerar SHA-256 e inspecionar arquivos .ogv via CLI ou API.
triggers: [empacotar, pack, zip, ogv, cli, build, hash, sha256, inspect]
---

# Skill: `ogv-packaging`

## Objetivo
Gerar pacotes `.ogv` válidos, determinísticos e prontos para instalação local ou envio à OGV Store.

## Condições de utilização
Use ao empacotar projetos, automatizar builds ou depurar erros de ZIP/manifesto.

## Instruções
1. Certifique-se de que `manifest.json` está na raiz do projeto.
2. Remova arquivos desnecessários (`node_modules`, `.git`, arquivos temporários).
3. Execute `npm run ogv -- pack <pasta> --out <arquivo.ogv>`.
4. Guarde o hash SHA-256 exibido pelo comando — ele vincula a integridade do pacote.
5. Inspecione o artefato final com `npm run ogv -- inspect <arquivo.ogv>`.

## APIs disponíveis
- CLI: `npm run ogv -- init | validate | build | pack | inspect`
- Programática: `createZipArchive`, `extractZipArchive`, `buildProject`, `packProject`, `inspectOgvPackage` (`lib/ogv/format`).

## Exemplos executáveis
```bash
npm run ogv -- pack ./examples/ogv-snake --out ./artifacts/ogv/ogv-snake-0.1.0.ogv
npm run ogv -- inspect ./artifacts/ogv/ogv-snake-0.1.0.ogv
```

## Restrições
- Limites: máx. 50 MiB comprimido, 150 MiB descomprimido, 30 MiB por arquivo, 2000 entradas, razão máx. 100:1.
- Proibido: symlinks, arquivos encriptados, duplicatas ou caminhos com `..`.

## Erros comuns
- Empacotar a pasta-pai em vez da pasta que contém `manifest.json`.
- Esquecer de atualizar `version` ao gerar nova release.

## Critérios de validação
- Hash SHA-256 determinístico e `inspectOgvPackage` retornando `valid: true`.

## Referências
- `docs/ogv/OGV_FORMAT_SPEC.md`
