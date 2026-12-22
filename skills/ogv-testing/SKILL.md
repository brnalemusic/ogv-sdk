---
name: ogv-testing
description: Verifique manifesto, build, pacote, smoke do Studio e funcionamento no Runtime real.
---

## Objetivo

Produzir evidência verificável para o artefato que será entregue.

1. Rode `ogv validate`, `ogv test`, `ogv pack` e `ogv inspect` após a última edição. No Studio, execute `build_and_pack` e `run_smoke_tests`.
2. Examine diagnóstico, `mediaReport`, alertas e SHA-256. Checks estáticos e smoke não provam comportamento de GPU, mídia, áudio ou periféricos.
3. Abra o pacote no Runtime e exercite boot, teclado/controle/toque, pausa, retomada e reabertura. Com saves, teste instalação nova, migração e recusa de `storage`.
   Para upload assinado, preserve o SHA-256 testado, exija sucesso de `release create --key` (ou `--sign` com segredo do CI) e de `release verify --fingerprint` no mesmo pacote e versionId. Verifique rejeição de chave errada/ausente e hash divergente em ambiente de teste; não crie releases reais apenas para smoke tests. Registre separadamente validade criptográfica, estado de revisão e contrassinatura.
4. Registre dispositivo, versão, hash, resultado e cenários ainda não executados.

## Critérios de validação

Use o mesmo artefato no aceite e no envio. Reporte testes realmente executados.

Consulte [Testes](https://chatvespera.vercel.app/ogv/docs?doc=testes).
